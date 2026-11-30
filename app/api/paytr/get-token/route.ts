import { NextRequest, NextResponse } from "next/server";
import { getPayTRToken, PayTRConfig } from "@/lib/paytr";

import { supabaseAdmin } from "@/lib/supabase";
import { quoteCart } from "@/lib/serverPricing";
import { toKurus } from "@/lib/pricing";
import { verifyCheckoutProof } from "@/lib/checkoutProof";

/**
 * POST /api/paytr/get-token
 *
 * Body:
 * {
 *   user_name, user_address, user_phone, email,
 *   merchant_oid, payment_amount (kuruş),
 *   basket: [{ name, price, quantity }]
 * }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const merchantOid = String(body.merchant_oid ?? "");
    const { data: order, error } = await supabaseAdmin.from("orders").select("*").eq("order_no", merchantOid).maybeSingle();
    if (error) throw new Error("Sipariş doğrulanamadı.");
    if (!order || order.status !== "Beklemede" || order.payment_method !== "PayTR" ||
        !verifyCheckoutProof(body.checkoutProof, merchantOid, Number(order.total), order.items)) {
      return NextResponse.json({ status: "failed", reason: "Sipariş yetkisi veya süresi geçersiz." }, { status: 403 });
    }
    const quote = await quoteCart(order.items, order.kupon_kod, order.items.every((i: { couponReserved?: boolean }) => i.couponReserved === true));
    const currentItems = quote.items.map(i => ({ productId: i.id, productName: i.name, quantity: i.quantity, price: i.price }));
    if (quote.totalKurus !== toKurus(Number(order.total)) || !currentItems.every(i => order.items.some((old: { productId: string; quantity: number; price: number }) =>
      old.productId === i.productId && old.quantity === i.quantity && Number(old.price) === i.price))) {
      return NextResponse.json({ status: "failed", reason: "Sepetinizdeki ürünlerin fiyatları güncellenmiştir. Sepete dönüp yeniden deneyiniz." }, { status: 409 });
    }

    // Merchant bilgileri — gerçek projede .env'den okunur
    const config: PayTRConfig = {
      merchant_id: process.env.PAYTR_MERCHANT_ID ?? "",
      merchant_key: process.env.PAYTR_MERCHANT_KEY ?? "",
      merchant_salt: process.env.PAYTR_MERCHANT_SALT ?? "",
      test_mode: process.env.PAYTR_TEST_MODE === "0" ? 0 : 1,
      debug_on: process.env.NODE_ENV === "development" ? 1 : 0,
      no_installment: 0,
      max_installment: 0,
      timeout_limit: 30,
      lang: "tr",
    };

    if (!config.merchant_id || !config.merchant_key || !config.merchant_salt) {
      return NextResponse.json(
        { status: "failed", reason: "PayTR kimlik bilgileri eksik. Lütfen .env dosyasını kontrol edin." },
        { status: 400 }
      );
    }

    // Kullanıcı IP adresini al
    const forwarded = req.headers.get("x-forwarded-for");
    const user_ip = forwarded ? forwarded.split(",")[0].trim() : "127.0.0.1";

    const requestOrigin =
      req.headers.get("origin") ||
      `https://${req.headers.get("x-forwarded-host") || req.headers.get("host")}`;
    const baseUrl = (
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.NEXTAUTH_URL ||
      requestOrigin ||
      "https://drmaxx.vercel.app"
    ).replace(/\/+$/, "");

    const result = await getPayTRToken(config, {
      user_ip,
      user_name: order.customer,
      user_address: order.address,
      user_phone: order.phone,
      email: order.email,
      merchant_oid: merchantOid,
      payment_amount: quote.totalKurus,
      currency: "TL",
      merchant_ok_url: `${baseUrl}/odeme/basarili`,
      merchant_fail_url: `${baseUrl}/odeme/basarisiz`,
      basket: [{ name: `Sipariş ${merchantOid}`, price: quote.total.toFixed(2), quantity: 1 }],
    });

    return NextResponse.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Bilinmeyen hata";
    return NextResponse.json(
      { status: "failed", reason: message },
      { status: 500 }
    );
  }
}
