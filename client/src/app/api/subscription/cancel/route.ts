
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';

import prisma from '@/lib/prisma';
import { paypalFetch } from '@/lib/paypal';
import { authOptions } from '../../auth/[...nextauth]/authOptions';

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  
  const sub = await prisma.subscription.findUnique({ where: { userId: session.user.id } });
  if (!sub?.paypalSubscriptionId) {
    return NextResponse.json({ error: 'No active PayPal subscription' }, { status: 400 });
  }

  try {
    await paypalFetch(`/v1/billing/subscriptions/${sub.paypalSubscriptionId}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason: 'User requested cancellation' }),
    });
  } catch (error) {
    // bubble up so UI can retry/show error
    return NextResponse.json({ error: 'paypal_cancel_failed' + error }, { status: 502 });
  }
  
  await prisma.subscription.update({
    where: { userId: session.user.id },
    data: { status: 'CANCELLED', cancelAtPeriodEnd: true },
  });

  return NextResponse.json({ ok: true });
}
