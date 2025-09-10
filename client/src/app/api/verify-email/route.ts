import prisma from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { token } = body;

    if (!token) {
      return NextResponse.json(
        { message: "Verification token is required" },
        { status: 400 }
      );
    }

    // Find the verification record
    const verification = await prisma.emailVerification.findUnique({
      where: { token },
    });
    
    if (!verification) {
      return NextResponse.json(
        { message: "Invalid verification token" },
        { status: 400 }
      );
    }

    // Check if token has expired
    if (new Date() > verification.expiresAt) {
      // Clean up expired token
      await prisma.emailVerification.delete({
        where: { token },
      });
      
      return NextResponse.json(
        { message: "Verification token has expired" },
        { status: 400 }
      );
    }

    // Use transaction to update user and delete verification record
    const updatedUser = await prisma.$transaction(async (tx) => {
      // Update user's email verification status
      const user = await tx.user.update({
        where: { email: verification.email },
        data: { emailVerified: true },
        select: {
          id: true,
          email: true,
          name: true,
          emailVerified: true,
        },
      });

      // Delete the verification record
      await tx.emailVerification.delete({
        where: { token },
      });

      return user;
    });

    return NextResponse.json(
      { 
        message: "Email verified successfully", 
        user: updatedUser 
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Email verification error:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}