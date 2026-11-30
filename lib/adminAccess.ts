import type { NextRequest } from "next/server";
export function isAdmin(req: NextRequest) {
  const secret = process.env.ADMIN_SECRET;
  return !!secret && req.cookies.get("admin_token")?.value === secret;
}
