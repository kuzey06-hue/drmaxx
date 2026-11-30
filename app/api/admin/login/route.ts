import { NextRequest, NextResponse } from "next/server";

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
const ADMIN_SECRET   = process.env.ADMIN_SECRET || "";

const storeManagers = [
  {
    username: process.env.STORE_MANAGER_1_USERNAME || "muhasebe",
    password: process.env.STORE_MANAGER_1_PASSWORD || "",
  },
  {
    username: process.env.STORE_MANAGER_2_USERNAME || "aycan",
    password: process.env.STORE_MANAGER_2_PASSWORD || "",
  },
];

export async function POST(req: NextRequest) {
  const { username, password } = await req.json();
  const inputUsername = typeof username === "string" ? username.trim() : "";
  const inputPassword = typeof password === "string" ? password.trim() : "";
  const envUsername = ADMIN_USERNAME.trim();
  const envPassword = ADMIN_PASSWORD.trim();

  const envMatch = !!envPassword && inputUsername === envUsername && inputPassword === envPassword;
  const managerMatch = storeManagers.find(
    (user) => !!user.password && inputUsername === user.username.trim() && inputPassword === user.password.trim()
  );

  if (ADMIN_SECRET && (envMatch || managerMatch)) {
    const role = managerMatch ? "store_manager" : "admin";
    const res = NextResponse.json({ ok: true });
    res.cookies.set("admin_token", ADMIN_SECRET, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });
    res.cookies.set("admin_role", role, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  }

  return NextResponse.json(
    { error: "Kullanıcı adı veya şifre hatalı." },
    { status: 401 }
  );
}
