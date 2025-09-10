/* eslint-disable @typescript-eslint/no-explicit-any */
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
        });
        if (!user) return null;

        if (!user.emailVerified) {
          // This will redirect to pages.error (see route.ts)
          throw new Error(
            "Please verify your email before signing in. Check your email for verification link."
          );
        }

        const ok = !!user.password && (await bcrypt.compare(credentials.password, user.password));
        if (!ok) return null;

        return {
          id: user.id,
          email: user.email!,
          name: user.name ?? undefined,
          // we’ll mirror this onto the JWT & session in callbacks
          emailVerified: user.emailVerified,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any;
      },
    }),
  ],
  session: { strategy: "jwt" },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        // carry through our custom flag
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (token as any).emailVerified = (user as any).emailVerified;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        // add id + emailVerified onto the session.user (with type augmentation below)
        (session.user as any).id = token.sub as string;
        (session.user as any).emailVerified = (token as any).emailVerified as boolean;
      }
      return session;
    },
  },
  pages: {
    error: "/auth/error",
  },
};
