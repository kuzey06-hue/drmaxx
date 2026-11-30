import { NextRequest, NextResponse } from "next/server";

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
const ADMIN_SECRET   = process.env.ADMIN_SECRET   || "";

export async function POST(req: NextRequest) {
  const { username, password } = await req.json();
  const inputUsername = typeof username === "string" ? username.trim() : "";
  const inputPassword = typeof password === "string" ? password.trim() : "";
  const envUsername = ADMIN_USERNAME.trim();
  const envPassword = ADMIN_PASSWORD.trim();

  const envMatch = inputUsername === envUsername && inputPassword === envPassword;
  if (envUsername && envPassword && ADMIN_SECRET && envMatch) {
    const res = NextResponse.json({ ok: true });
    res.cookies.set("admin_token", ADMIN_SECRET, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });
    return res;
  }

  return NextResponse.json(
    { error: "Kullanıcı adı veya şifre hatalı." },
    { status: 401 }
  );
}
