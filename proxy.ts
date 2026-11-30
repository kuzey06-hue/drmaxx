import { NextRequest, NextResponse } from "next/server";

const ADMIN_SECRET = process.env.ADMIN_SECRET || "";

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname === "/kontrol.php") {
    const target = req.nextUrl.clone();
    target.pathname = "/orijinallik-sorgulama";
    return NextResponse.redirect(target, 301);
  }

  if (pathname === "/admin/login") {
    const token = req.cookies.get("admin_token")?.value;
    if (ADMIN_SECRET && token === ADMIN_SECRET) {
      return NextResponse.redirect(new URL("/admin", req.url));
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/admin")) {
    const token = req.cookies.get("admin_token")?.value;
    if (!ADMIN_SECRET || !token || token !== ADMIN_SECRET) {
      const loginUrl = new URL("/admin/login", req.url);
      loginUrl.searchParams.set("from", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/kontrol.php"],
};
