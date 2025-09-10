// app/api/forgot-password/reset/route.ts
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, code, newPassword } = body;

    if (!email || !code || !newPassword) {
      return NextResponse.json(
        { message: "Email, verification code, and new password are required" },
        { status: 400 }
      );
    }

    // Validate password length
    if (newPassword.length < 6) {
      return NextResponse.json(
        { message: "Password must be at least 6 characters long" },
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

    // Check if user exists
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return NextResponse.json(
        { message: "User not found" },
        { status: 404 }
      );
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Use a transaction to update the password and mark the reset code as used
    await prisma.$transaction([
      // Update user's password
      prisma.user.update({
        where: { email },
        data: { password: hashedPassword },
      }),
      // Mark the reset code as used
      prisma.passwordReset.update({
        where: { email },
        data: { used: true },
      }),
    ]);

    return NextResponse.json(
      { message: "Password reset successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Reset password error:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}