import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase";
import { createAdminNotification } from "@/lib/adminNotifications";
import { toKurus } from "@/lib/pricing";

export async function POST(req: NextRequest) {
  try {
    const body = Object.fromEntries(await req.formData()) as Record<string, string>;
    const key = process.env.PAYTR_MERCHANT_KEY;
    const salt = process.env.PAYTR_MERCHANT_SALT;
    if (!key || !salt) return new NextResponse("Configuration unavailable", { status: 503 });
    const expected = createHmac("sha256", key)
      .update(`${body.merchant_oid}${salt}${body.status}${body.total_amount}`).digest("base64");
    if (typeof body.hash !== "string" || Buffer.byteLength(body.hash) !== Buffer.byteLength(expected) ||
      !timingSafeEqual(Buffer.from(body.hash), Buffer.from(expected)))
      return new NextResponse("Invalid signature", { status: 400 });
    if (!["success", "failed"].includes(body.status)) return new NextResponse("Invalid status", { status: 400 });
    const { data: order, error } = await supabaseAdmin.from("orders").select("id,total,status,payment_method")
      .eq("order_no", body.merchant_oid).maybeSingle();
    if (error) throw error;
    if (!order) return new NextResponse("Unknown order", { status: 404 });
    if (body.status === "success") {
      const paid = Number(body.total_amount);
      const expectedAmount = toKurus(Number(order.total));
      // PayTR can add installment charges; signed collection must cover the order.
      if (!Number.isSafeInteger(paid) || expectedAmount <= 0 || paid < expectedAmount ||
        Number(body.payment_amount) !== expectedAmount || !["TL", "TRY"].includes(body.currency))
        return new NextResponse("Payment amount mismatch", { status: 409 });
      if (process.env.PAYTR_TEST_MODE === "0" && body.test_mode === "1")
        return new NextResponse("Test payment rejected", { status: 409 });
    }
    if (order.status !== "Beklemede") return new NextResponse("OK");
    if (order.payment_method !== "PayTR") return new NextResponse("Invalid payment method", { status: 409 });
    const status = body.status === "success" ? "İşleniyor" : "İptal";
    const result = await supabaseAdmin.from("orders").update({ status,
      ...(body.status === "success" ? { payment_method: body.payment_type } : {}) })
      .eq("id", order.id).eq("status", "Beklemede");
    if (result.error) throw result.error;
    if (body.status === "failed") {
      await createAdminNotification({ type: "failed_payment", title: "Başarısız ödeme",
        message: `${body.merchant_oid} numaralı PayTR ödemesi başarısız oldu.`, href: "/admin/siparisler" }).catch(() => {});
    }
    return new NextResponse("OK");
  } catch {
    // Acknowledge only successful processing, allowing PayTR to retry database failures.
    return new NextResponse("Payment processing unavailable", { status: 503 });
  }
}
