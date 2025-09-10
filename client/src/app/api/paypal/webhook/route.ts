/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { z } from 'zod';

const WEBHOOK_ID = process.env.PAYPAL_WEBHOOK_ID!;
const PAYPAL_CLIENT_ID = process.env.PAYPAL_CLIENT_ID!;
const PAYPAL_CLIENT_SECRET = process.env.PAYPAL_CLIENT_SECRET!;
const PAYPAL_BASE = process.env.PAYPAL_ENV === 'live'
  ? 'https://api-m.paypal.com'
  : 'https://api-m.sandbox.paypal.com';

const bucket = new Map<string, { count: number; ts: number }>();
function rateLimit(ip: string, limit = 60, windowMs = 60_000) {
  const now = Date.now();
  const b = bucket.get(ip);
  if (!b || now - b.ts > windowMs) {
    bucket.set(ip, { count: 1, ts: now });
    return true;
  }
  if (b.count >= limit) return false;
  b.count += 1;
  return true;
}

async function getAccessToken() {
  const res = await fetch(`${PAYPAL_BASE}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${PAYPAL_CLIENT_ID}:${PAYPAL_CLIENT_SECRET}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('paypal_oauth_failed');
  const data = await res.json();
  return data.access_token as string;
}

async function verifySignature(req: Request, raw: string) {
  const headers = Object.fromEntries(req.headers);
  const payload = {
    transmission_id: headers['paypal-transmission-id'],
    transmission_time: headers['paypal-transmission-time'],
    cert_url: headers['paypal-cert-url'],
    auth_algo: headers['paypal-auth-algo'],
    transmission_sig: headers['paypal-transmission-sig'],
    webhook_id: WEBHOOK_ID,
    webhook_event: JSON.parse(raw),
  };

  const access = await getAccessToken();
  const res = await fetch(`${PAYPAL_BASE}/v1/notifications/verify-webhook-signature`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  if (!res.ok) return false;
  const data = await res.json();
  return data.verification_status === 'SUCCESS';
}

function isRecent(transmissionTime: string | undefined, maxSkewMs = 5 * 60 * 1000) {
  if (!transmissionTime) return false;
  const t = new Date(transmissionTime).getTime();
  return Math.abs(Date.now() - t) <= maxSkewMs;
}

const ALLOWED_EVENTS = new Set([
  'BILLING.SUBSCRIPTION.ACTIVATED',
  'BILLING.SUBSCRIPTION.CANCELLED',
  'BILLING.SUBSCRIPTION.SUSPENDED',
  'BILLING.SUBSCRIPTION.EXPIRED',
]);


const EventSchema = z.object({
  id: z.string(),
  event_type: z.string(),
  resource: z.record(z.string(), z.any()).optional(),
});

export async function POST(req: Request) {
  try {
    // Basic rate limit
    const ip = (req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
    if (!rateLimit(ip)) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

    const ct = req.headers.get('content-type') || '';
    if (!ct.startsWith('application/json')) {
      return NextResponse.json({ error: 'unsupported_media_type' }, { status: 415 });
    }

    const raw = await req.text();
    if (!raw || raw.length > 512 * 1024) {
      return NextResponse.json({ error: 'bad_request' }, { status: 400 });
    }

    let eventBody: z.infer<typeof EventSchema>;
    try { eventBody = EventSchema.parse(JSON.parse(raw)); }
    catch { return NextResponse.json({ error: 'invalid_json' }, { status: 400 }); }

    const ok = await verifySignature(req, raw);
    if (!ok || !isRecent(req.headers.get('paypal-transmission-time') || undefined)) {
      return NextResponse.json({ error: 'invalid_signature' }, { status: 400 });
    }

    const eventId = eventBody.id;
    const already = await prisma.paypalEvent.findUnique({ where: { id: eventId } });
    if (already) return NextResponse.json({ ok: true }); // idempotent

    const eventType = eventBody.event_type;
    const resource = eventBody.resource;

    if (!eventType || !ALLOWED_EVENTS.has(eventType) || !resource) {
      await prisma.paypalEvent.create({ data: { id: eventId, type: eventType ?? 'UNKNOWN', raw: JSON.parse(raw) } });
      return NextResponse.json({ ok: true });
    }

    const subId = (resource as any)?.id || (resource as any)?.subscription_id;
    if (!subId) return NextResponse.json({ error: 'missing_subscription_id' }, { status: 400 });

    const access = await getAccessToken();
    const subRes = await fetch(`${PAYPAL_BASE}/v1/billing/subscriptions/${subId}`, {
      headers: { Authorization: `Bearer ${access}` },
      cache: 'no-store',
    });
    if (!subRes.ok) return NextResponse.json({ error: 'paypal_fetch_failed' }, { status: 502 });
    const subJson: any = await subRes.json();

    const result = await prisma.$transaction(async (tx) => {
      const sub = await tx.subscription.findUnique({ where: { paypalSubscriptionId: subId } });
      if (!sub) {
        await tx.paypalEvent.create({ data: { id: eventId, type: eventType, raw: JSON.parse(raw), note: 'subscription_not_found' } });
        return null;
      }

      const canonical = (subJson.status as string | undefined) ?? 'UNKNOWN';
      let data: any = {};
      if (canonical === 'ACTIVE') data = { status: 'ACTIVE', cancelAtPeriodEnd: false };
      else if (canonical === 'CANCELLED') data = { status: 'CANCELLED', cancelAtPeriodEnd: true };
      else if (canonical === 'SUSPENDED') data = { status: 'SUSPENDED' };
      else if (canonical === 'EXPIRED') data = { status: 'EXPIRED' };
      else data = { status: 'UNKNOWN' };

      await tx.subscription.update({ where: { id: sub.id }, data });
      await tx.paypalEvent.create({ data: { id: eventId, type: eventType, raw: JSON.parse(raw) } });
      return true;
    });

    return NextResponse.json({ ok: true, processed: Boolean(result) });
  } catch (err) {
    console.error('paypal_webhook_error', err);
    return NextResponse.json({ error: 'server_error' }, { status: 500 }); // ensure PayPal retries
  }
}
