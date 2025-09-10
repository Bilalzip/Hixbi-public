import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';

import prisma from '@/lib/prisma';
import { paypalFetch } from '@/lib/paypal';
import { PLANS } from '@/lib/billing';
import { authOptions } from '../../auth/[...nextauth]/authOptions';

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { planId } = await req.json();
  if (planId !== 'pro') {
    return NextResponse.json({ error: 'Only pro plan uses PayPal checkout' }, { status: 400 });
  }

  const paypalPlanId = PLANS.pro!;
  const returnUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/subscription/return`;
  const cancelUrl = `${process.env.NEXT_PUBLIC_APP_URL}/profile?canceled=1`;

console.log('Creating sub with plan_id =', planId, 'PAYPAL_BASE=', process.env.PAYPAL_BASE);
  
  const sub = await paypalFetch('/v1/billing/subscriptions', {
    method: 'POST',
    body: JSON.stringify({
      plan_id: paypalPlanId,
      application_context: {
        brand_name: 'Hixbi',
        user_action: 'SUBSCRIBE_NOW',
        return_url: returnUrl,
        cancel_url: cancelUrl,
      },
    }),
  });
  
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const approve = (sub?.links || []).find((l: any) => l.rel === 'approve')?.href;
  if (!approve) return NextResponse.json({ error: 'No approval link' }, { status: 500 });
  
  await prisma.subscription.upsert({
    where: { userId: session.user.id },
    create: {
      userId: session.user.id,
      plan: 'PRO',
      status: 'PENDING',
      paypalPlanId,
      paypalSubscriptionId: sub.id,
    },
    update: {
      plan: 'PRO',
      status: 'PENDING',
      paypalPlanId,
      paypalSubscriptionId: sub.id,
    },
  });

  return NextResponse.json({ redirectUrl: approve });
}
