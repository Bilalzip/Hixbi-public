import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

const authPages = ["/sign-in", "/sign-up"];
// Add protected routes here
const protectedPages = ["/", "/profile"];

export async function middleware(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  const url = req.nextUrl.clone();

  // Redirect logged-in users away from auth pages
  if (token && authPages.includes(url.pathname)) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  // If user is NOT logged in and tries to access protected pages
  if (!token && protectedPages.includes(url.pathname)) {
    return NextResponse.redirect(new URL("/sign-in", req.url));
  }

  // Allow everything else
  return NextResponse.next();
}

// 👇 Scope middleware only to routes you care about
export const config = {
  matcher: ["/", "/profile", "/sign-in", "/sign-up"], 
};
