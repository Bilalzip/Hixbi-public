/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import prisma from "@/lib/prisma";
import { authOptions } from "../auth/[...nextauth]/authOptions";



const oneMonthFromNowISO = () =>
  new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

export async function GET(req: NextRequest) {
  try {
    // 1) Auth
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        name: true,
        email: true,
        createdAt: true,
        subscription: {
          select: {
            plan: true,
            status: true,
            currentPeriodEnd: true,
            cancelAtPeriodEnd: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // 3) Normalize subscription fields (lowercase)
    const plan = user.subscription?.plan?.toLowerCase() ?? "free";
    const status = user.subscription?.status?.toLowerCase() ?? "active";

   
    const profile = {
      name: user.name ?? "",
      email: user.email ?? "",
      createdAt: user.createdAt.toISOString(),
      subscription: {
        plan, // 'free' | 'pro'
        status, // 'active' | 'cancelled' | 'expired' | 'suspended'
        currentPeriodEnd:
          user.subscription?.currentPeriodEnd?.toISOString() ?? oneMonthFromNowISO(),
        cancelAtPeriodEnd: user.subscription?.cancelAtPeriodEnd ?? false,
      },
    };

    return NextResponse.json(profile);
  } catch (err) {
    console.error("Profile fetch error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    if (name.length > 100) {
      return NextResponse.json(
        { error: "Name must be less than 100 characters" },
        { status: 400 }
      );
    }
    const updated = await prisma.user.update({
      where: { id: session.user.id },
      data: { name },
      select: {
        name: true,
        email: true,
        createdAt: true,
        subscription: {
          select: {
            plan: true,
            status: true,
            currentPeriodEnd: true,
            cancelAtPeriodEnd: true,
          },
        },
      },
    });

    // 4) Normalize subscription for response
    const plan = updated.subscription?.plan?.toLowerCase() ?? "free";
    const status = updated.subscription?.status?.toLowerCase() ?? "active";

    const profile = {
      name: updated.name ?? "",
      email: updated.email ?? "",
      createdAt: updated.createdAt.toISOString(),
      subscription: {
        plan,
        status,
        currentPeriodEnd:
          updated.subscription?.currentPeriodEnd?.toISOString() ?? oneMonthFromNowISO(),
        cancelAtPeriodEnd: updated.subscription?.cancelAtPeriodEnd ?? false,
      },
      // usage: (omitted on purpose)
    };

    return NextResponse.json(profile);
  } catch (err: any) {
    console.error("Profile update error:", err);
    if (err?.code === "P2025") {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
