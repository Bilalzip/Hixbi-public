// app/api/register/route.ts
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import crypto from "crypto";

const transporter = nodemailer.createTransport({
  host: "live.smtp.mailtrap.io",
  port: 587,
  secure: false, 
  auth: {
    user: process.env.MAILTRAP_USER as string,
    pass: process.env.MAILTRAP_API_TOKEN as string,
  },
  connectionTimeout: 20_000,
  greetingTimeout: 10_000,
  socketTimeout: 30_000,
  tls: { rejectUnauthorized: true },
});

function generateVerificationToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });

  const { email, password, name } = body;
  if (!email || !password) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  try {
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json({ error: "Email already in use" }, { status: 400 });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const verificationToken = generateVerificationToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h

    const result = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          email,
          password: hashedPassword,
          name: name || null,
          emailVerified: false,
        },
        select: { id: true, email: true, name: true, emailVerified: true },
      });

      await tx.emailVerification.create({
        data: { email, token: verificationToken, expiresAt },
      });

      return { user: newUser, token: verificationToken };
    });

    const verificationUrl = `https://hixbi.com/verify-email?token=${result.token}`;
    const mailOptions = {
      from: "noreply@hixbi.com",
      to: email,
      subject: "Please verify your email address",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Welcome${name ? ` ${name}` : ""}!</h2>
          <p>Thank you for creating an account. Please verify your email address to complete your registration.</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${verificationUrl}"
               style="background-color: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">
              Verify Email Address
            </a>
          </div>
          <p style="color: #666;">Or copy and paste this link into your browser:</p>
          <p style="word-break: break-all; color: #007bff;">${verificationUrl}</p>
          <p style="color: #666;">This verification link will expire in 24 hours.</p>
          <p style="color: #666;">If you didn't create this account, please ignore this email.</p>
          <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;">
          <p style="color: #999; font-size: 14px;">This is an automated message, please do not reply.</p>
        </div>
      `,
    } as const;

    await transporter.sendMail(mailOptions);

    return NextResponse.json(
      {
        message:
          "Your account has been created. Please check your email to verify your account.",
        user: result.user,
        requiresVerification: true,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json({ error: "Internal server error "+err }, { status: 500 });
  }
}
