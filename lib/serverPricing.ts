import { supabaseAdmin } from "@/lib/supabase";
import { calculateQuote, selections, PricingError, type CatalogProduct, type Coupon } from "@/lib/pricing";

export async function quoteCart(input: unknown, code?: unknown, reservedCoupon = false) {
  const selected = selections(input);
  const { data, error } = await supabaseAdmin.from("products").select("id,name,slug,price,stock,active,image,color")
    .in("id", selected.map(i => i.productId));
  if (error) throw new Error("Güncel fiyatlar alınamadı. Lütfen yeniden deneyiniz.");
  let coupon: Coupon | null = null;
  const normalized = typeof code === "string" ? code.trim().toUpperCase() : "";
  if (normalized) {
    const result = await supabaseAdmin.from("coupons").select("*").eq("code", normalized).maybeSingle();
    if (result.error) throw new Error("Kupon doğrulanamadı.");
    if (!result.data) throw new PricingError("Geçersiz kupon kodu.");
    coupon = result.data as Coupon;
    if (reservedCoupon) coupon = { ...coupon, used_count: Math.max(0, coupon.used_count - 1) };
  }
  return calculateQuote(selected, data as CatalogProduct[], coupon);
}

// Compare-and-swap prevents two requests from claiming the final coupon use.
export async function reserveCoupon(code: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: coupon, error } = await supabaseAdmin.from("coupons").select("*").eq("code", code).maybeSingle();
    if (error || !coupon) throw new PricingError("Kupon doğrulanamadı.");
    if (!coupon.active || (coupon.expires_at && Date.parse(coupon.expires_at) < Date.now()) ||
      (coupon.max_uses !== null && coupon.used_count >= coupon.max_uses)) throw new PricingError("Kupon artık geçerli değil.");
    const result = await supabaseAdmin.from("coupons").update({ used_count: coupon.used_count + 1 })
      .eq("code", code).eq("used_count", coupon.used_count).eq("active", true).select("id");
    if (result.error) throw new Error("Kupon kullanımı kaydedilemedi.");
    if (result.data?.length) return;
  }
  throw new PricingError("Kupon kullanım limiti değişti. Yeniden deneyiniz.");
}
