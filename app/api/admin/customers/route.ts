import { isAdmin } from "@/lib/adminAccess";
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export async function DELETE(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Yetkisiz işlem." }, { status: 401 });
  const params = new URL(req.url).searchParams;
  const all = params.get("all") === "1";
  const email = params.get("email") ?? "";

  if (all) {
    await supabaseAdmin.from("orders").delete().not("id", "is", null);
    await supabaseAdmin.from("app_users").delete().not("id", "is", null);
    return NextResponse.json({ ok: true });
  }

  if (!email) return NextResponse.json({ error: "email zorunlu" }, { status: 400 });

  await supabaseAdmin.from("orders").delete().eq("email", email);
  await supabaseAdmin.from("app_users").delete().eq("email", email.toLowerCase());
  return NextResponse.json({ ok: true });
}
