import test from "node:test";
import assert from "node:assert/strict";
import { calculateQuote, selections, type CatalogProduct, type Coupon } from "../lib/pricing";
import { createCheckoutProof, verifyCheckoutProof } from "../lib/checkoutProof";
const product: CatalogProduct = { id: "b6", name: "B6 100 ml", slug: "b6", price: 1190, stock: 20, active: true };
const coupon: Coupon = { code: "VALID", active: true, expires_at: null, max_uses: 5, used_count: 0, min_order: 0, type: "percent", value: 10 };

test("980 TL historical price is ignored; current DB price is 1190 TL", () => {
  const old = [{ productId: "b6", quantity: 1, price: 980, total: 1, discount: 9999 }];
  const q = calculateQuote(old, [product]);
  assert.equal(q.total, 1190); assert.equal(q.items[0].price, 1190);
  assert.equal(old[0].price, 980);
});
test("multiple historical products and separately catalogued sizes use their own current prices", () => {
  const q = calculateQuote([{ productId: "b6", quantity: 2 }, { productId: "b6-50", quantity: 1 }],
    [product, { ...product, id: "b6-50", price: 650 }]);
  assert.equal(q.total, 2911); assert.equal(q.qtyDiscount, 119);
});
test("unknown variant cannot silently use its parent price", () => {
  for (const field of ["variantId", "variationId", "variant_id", "variation_id"])
    assert.throws(() => calculateQuote([{ productId: "b6", quantity: 1, [field]: "cheap" }], [product]));
});
test("persisted localStorage cart and later price changes are recalculated", () => {
  const old = [{ id: "b6", quantity: 1, price: 980 }];
  assert.equal(calculateQuote(old, [product]).total, 1190);
  assert.equal(calculateQuote(old, [{ ...product, price: 1290 }]).total, 1290);
});
test("duplicate lines aggregate before stock and quantity discount checks", () => {
  const input = [{ id: "b6", quantity: 2 }, { id: "b6", quantity: 2 }];
  assert.equal(calculateQuote(input, [product]).total, 4284);
  assert.throws(() => calculateQuote(input, [{ ...product, stock: 3 }]));
});
test("expired, inactive, exhausted, malformed and minimum-spend coupons fail closed", () => {
  for (const patch of [{ expires_at: "2020-01-01" }, { active: false }, { used_count: 5 },
    { expires_at: "not-a-date" }, { min_order: 2000 }, { value: 101 }]) {
    assert.throws(() => calculateQuote([{ id: "b6", quantity: 1 }], [product], { ...coupon, ...patch }));
  }
});
test("current coupon and quantity discounts match tax-inclusive charged total", () => {
  const q = calculateQuote([{ id: "b6", quantity: 3 }], [product], coupon);
  assert.equal(q.subtotal, 3213); assert.equal(q.discount, 321.3); assert.equal(q.totalKurus, 289170);
  assert.equal(Math.round((q.subtotal + q.shipping - q.discount) * 100), q.totalKurus);
});
test("existing shipping threshold and decimal currency rounding are preserved", () => {
  const q = calculateQuote([{ id: "b6", quantity: 1 }], [{ ...product, price: 100.01 }]);
  assert.equal(q.shipping, 29.9); assert.equal(q.totalKurus, 12991);
});
test("deleted, inactive, out-of-stock and insufficient stock are blocked", () => {
  for (const products of [[], [{ ...product, active: false }], [{ ...product, stock: 0 }], [{ ...product, stock: 1 }]])
    assert.throws(() => calculateQuote([{ id: "b6", quantity: 2 }], products));
});
test("invalid quantities, prices and empty carts cannot generate an order", () => {
  for (const quantity of [-1, 0, 0.5, NaN, Infinity, "1", 1001])
    assert.throws(() => selections([{ id: "b6", quantity }]));
  assert.throws(() => selections([]));
  for (const price of [0, -1, NaN, Infinity])
    assert.throws(() => calculateQuote([{ id: "b6", quantity: 1 }], [{ ...product, price }]));
});
test("checkout authorization binds order, items and server total; JSONB key order is irrelevant", () => {
  process.env.NEXTAUTH_SECRET = "local-test-only-secret";
  const proof = createCheckoutProof("DMtest", 1190, [{ productId: "b6", quantity: 1, price: 1190 }]);
  assert.equal(verifyCheckoutProof(proof, "DMtest", 1190, [{ price: 1190, quantity: 1, productId: "b6" }]), true);
  assert.equal(verifyCheckoutProof(proof, "DMtest", 980, [{ productId: "b6", quantity: 1, price: 980 }]), false);
  assert.equal(verifyCheckoutProof(proof, "DManother", 1190, [{ productId: "b6", quantity: 1, price: 1190 }]), false);
  assert.equal(verifyCheckoutProof("1." + "0".repeat(64), "DMtest", 1190, []), false);
});
