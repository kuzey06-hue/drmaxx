// Pure pricing rules shared by server quotes and cart display. Money is calculated in kuruş.
export const QTY_TIERS = [
  { minQty: 2, percent: 5, label: "2 Al %5 İndirim" },
  { minQty: 3, percent: 10, label: "3 Al %10 İndirim" },
] as const;
export const getQtyDiscountPercent = (qty: number) => qty >= 3 ? 10 : qty >= 2 ? 5 : 0;
export const getNextQtyTier = (qty: number) => QTY_TIERS.find(t => qty < t.minQty) ?? null;
export const toKurus = (value: number) => Math.round(value * 100);
export const lineTotal = (price: number, quantity: number) =>
  Math.round(toKurus(price) * quantity * (100 - getQtyDiscountPercent(quantity)) / 100);

export class PricingError extends Error {}
export interface Selection { productId: string; quantity: number }
export interface CatalogProduct {
  id: string; name: string; slug: string; price: number; stock: number; active: boolean;
  image?: string; color?: string;
}
export interface Coupon {
  code: string; active: boolean; expires_at: string | null; max_uses: number | null;
  used_count: number; min_order: number; type: "percent" | "fixed"; value: number;
}

export function selections(input: unknown): Selection[] {
  if (!Array.isArray(input) || !input.length || input.length > 100) throw new PricingError("Sepet geçersiz veya boş.");
  const merged = new Map<string, number>();
  for (const raw of input) {
    if (!raw || typeof raw !== "object") throw new PricingError("Ürün bilgisi geçersiz.");
    // This catalog stores each sellable size as a product. Never silently price an unknown variant as its parent.
    if (raw.variantId != null || raw.variationId != null || raw.variant_id != null || raw.variation_id != null)
      throw new PricingError("Ürün varyasyonu doğrulanamadı. Ürünü yeniden seçiniz.");
    const productId = raw.productId ?? raw.id;
    if (typeof productId !== "string" || !productId || productId.length > 128 || !Number.isSafeInteger(raw.quantity) || raw.quantity < 1)
      throw new PricingError("Ürün veya adet geçersiz.");
    const quantity = (merged.get(productId) ?? 0) + raw.quantity;
    if (quantity > 1000) throw new PricingError("Ürün adedi çok yüksek.");
    merged.set(productId, quantity);
  }
  return [...merged].map(([productId, quantity]) => ({ productId, quantity }));
}

export function calculateQuote(input: unknown, products: CatalogProduct[], coupon: Coupon | null = null, now = Date.now()) {
  const items = selections(input).map(({ productId, quantity }) => {
    const product = products.find(p => String(p.id) === productId);
    if (!product || product.active !== true) throw new PricingError("Ürün artık satışta değil. Sepetinizi güncelleyiniz.");
    if (!Number.isSafeInteger(Number(product.stock)) || Number(product.stock) < quantity)
      throw new PricingError(`${product.name}: yeterli stok bulunmuyor.`);
    const price = Number(product.price);
    if (!Number.isFinite(price) || price <= 0 || !Number.isSafeInteger(toKurus(price) * quantity))
      throw new PricingError("Güncel ürün fiyatı doğrulanamadı.");
    return { id: productId, name: product.name, slug: product.slug, price, quantity,
      color: product.color ?? "#F97316", image: product.image,
      lineTotal: lineTotal(price, quantity) / 100 };
  });
  const gross = items.reduce((s, i) => s + toKurus(i.price) * i.quantity, 0);
  const subtotal = items.reduce((s, i) => s + toKurus(i.lineTotal), 0);
  // Preserve the existing checkout's shipping policy and tax-inclusive catalog prices.
  const shipping = subtotal >= 30000 ? 0 : 2990;
  const beforeCoupon = subtotal + shipping;
  let discount = 0;
  if (coupon) {
    const expiry = coupon.expires_at ? Date.parse(coupon.expires_at) : null;
    if (!coupon.active || (expiry !== null && (!Number.isFinite(expiry) || expiry < now)) ||
      (coupon.max_uses !== null && coupon.used_count >= coupon.max_uses)) throw new PricingError("Kupon artık geçerli değil.");
    if (beforeCoupon < toKurus(Number(coupon.min_order))) throw new PricingError("Kupon için minimum sipariş tutarı sağlanmıyor.");
    const value = Number(coupon.value);
    if (!Number.isFinite(value) || value < 0 || !["percent", "fixed"].includes(coupon.type) || (coupon.type === "percent" && value > 100))
      throw new PricingError("Kupon değeri geçersiz.");
    discount = Math.min(beforeCoupon, coupon.type === "percent" ? Math.round(beforeCoupon * value / 100) : toKurus(value));
  }
  const totalKurus = beforeCoupon - discount;
  if (totalKurus <= 0) throw new PricingError("Ödenecek tutar sıfırdan büyük olmalıdır.");
  return { items, subtotal: subtotal / 100, qtyDiscount: (gross - subtotal) / 100,
    shipping: shipping / 100, discount: discount / 100, total: totalKurus / 100, totalKurus,
    couponCode: coupon?.code ?? null };
}
export type Quote = ReturnType<typeof calculateQuote>;
