import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { paypalFetch } from '@/lib/paypal';

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const subscriptionId = url.searchParams.get('subscription_id');

    if (!subscriptionId) {
      return NextResponse.redirect(new URL('/profile?error=missing_subscription', req.url));
    }

    // Pull latest details from PayPal
    const details = await paypalFetch(`/v1/billing/subscriptions/${subscriptionId}`, { method: 'GET' });

    // Find local sub row
    const userSub = await prisma.subscription.findFirst({
      where: { paypalSubscriptionId: subscriptionId },
    });
    if (!userSub) {
      return NextResponse.redirect(new URL('/profile?error=sub_not_found', req.url));
    }

    // Map status + next billing time
// Change just this line in your file:
const status = (details.status ?? 'UNKNOWN') as 'ACTIVE' | 'CANCELLED' | 'SUSPENDED' | 'EXPIRED' | 'UNKNOWN';
    const nextBillingTime = details.billing_info?.next_billing_time
      ? new Date(details.billing_info.next_billing_time)
      : new Date(Date.now() + 30 * 24 * 3600 * 1000);

    await prisma.subscription.update({
      where: { id: userSub.id },
      data: {
        status,
        plan: 'PRO',
        currentPeriodEnd: nextBillingTime,
        cancelAtPeriodEnd: false,
      },
    });
    return NextResponse.redirect(new URL('/profile', req.url));
  } catch (e) {
    console.log(e);
    return NextResponse.redirect(new URL('/profile?error=return_handler_failed', req.url));
  }
}
