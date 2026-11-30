import { createHmac, timingSafeEqual } from "node:crypto";

function key() {
  const secret = process.env.NEXTAUTH_SECRET || process.env.PAYTR_MERCHANT_KEY;
  if (!secret) throw new Error("Ödeme doğrulama yapılandırması eksik.");
  return secret;
}
function canonicalItems(items: unknown) {
  if (!Array.isArray(items)) return [];
  return items.map(i => [i.productId, i.quantity, i.price]).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
}
export function createCheckoutProof(orderNo: string, total: number, items: unknown) {
  const expires = Date.now() + 30 * 60 * 1000;
  const signature = createHmac("sha256", key()).update(JSON.stringify([orderNo, total, canonicalItems(items), expires])).digest("hex");
  return `${expires}.${signature}`;
}
export function verifyCheckoutProof(proof: unknown, orderNo: string, total: number, items: unknown) {
  if (typeof proof !== "string") return false;
  const [expiry, signature] = proof.split(".");
  const expires = Number(expiry);
  if (!Number.isSafeInteger(expires) || expires < Date.now() || !/^[a-f0-9]{64}$/.test(signature ?? "")) return false;
  const expected = createHmac("sha256", key()).update(JSON.stringify([orderNo, total, canonicalItems(items), expires])).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}
