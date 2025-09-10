// app/api/forgot-password/verify-code/route.ts
import prisma from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, code } = body;

    if (!email || !code) {
      return NextResponse.json(
        { message: "Email and verification code are required" },
        { status: 400 }
      );
    }
    
    // Find the password reset record
    const passwordReset = await prisma.passwordReset.findUnique({
      where: { email },
    });
    
    if (!passwordReset) {
      return NextResponse.json(
        { message: "No password reset request found for this email" },
        { status: 404 }
      );
    }

    // Check if code has expired
    if (new Date() > passwordReset.expiresAt) {
      return NextResponse.json(
        { message: "Verification code has expired" },
        { status: 400 }
      );
    }

    // Check if code has already been used
    if (passwordReset.used) {
      return NextResponse.json(
        { message: "Verification code has already been used" },
        { status: 400 }
      );
    }

    // Verify the code
    if (passwordReset.code !== code) {
      return NextResponse.json(
        { message: "Invalid verification code" },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { message: "Verification code is valid" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Verify code error:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}