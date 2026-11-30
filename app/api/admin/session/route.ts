import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const role = req.cookies.get("admin_role")?.value === "store_manager" ? "store_manager" : "admin";
  return NextResponse.json({ role });
}
