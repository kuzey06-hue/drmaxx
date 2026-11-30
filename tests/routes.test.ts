import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import { fixture } from "./fixture";
process.env.NEXTAUTH_SECRET = "test-checkout-secret";
process.env.PAYTR_MERCHANT_ID = "test-merchant";
process.env.PAYTR_MERCHANT_KEY = "test-merchant-key";
process.env.PAYTR_MERCHANT_SALT = "test-merchant-salt";
process.env.PAYTR_TEST_MODE = "0";
process.env.ADMIN_SECRET = "test-admin-secret";
const json = (body: unknown, method = "POST", cookie = "") => new NextRequest("http://localhost/api/test", {
  method, headers: { "Content-Type": "application/json", cookie }, body: JSON.stringify(body),
});
const input = { email: "test@example.invalid", customer: "Test", items: [{ productId: "b6", quantity: 1, price: 980 }], total: 1, indirim: 99999, status: "İşleniyor", paymentMethod: "PayTR" };
async function create(f: ReturnType<typeof fixture>, body = input) {
  const res = await f.load("app/api/cms/orders/route.ts").POST(json(body));
  assert.equal(res.status, 201); return res.json();
}
function callback(body: Record<string, string>) {
  const payload = { merchant_oid: "DMtest", status: "success", total_amount: "119000", payment_amount: "119000", currency: "TL", payment_type: "card", ...body };
  const hash = createHmac("sha256", process.env.PAYTR_MERCHANT_KEY!).update(`${payload.merchant_oid}${process.env.PAYTR_MERCHANT_SALT}${payload.status}${payload.total_amount}`).digest("base64");
  return new NextRequest("http://localhost/api/paytr/callback", { method: "POST", body: new URLSearchParams({ ...payload, hash }) });
}
test("order API ignores manipulated totals/prices/status and preserves historical rows", async () => {
  const f = fixture(); const old = { id: "old", total: 980, items: [{ price: 980 }], status: "Teslim Edildi" };
  f.db.orders.push(structuredClone(old)); const order = await create(f);
  assert.equal(order.total, 1190); assert.equal(order.status, "Beklemede"); assert.equal(order.items[0].price, 1190);
  assert.deepEqual(f.db.orders[0], old);
});
test("payment receives only server total even when caller injects a cheaper basket", async () => {
  const f = fixture(); const order = await create(f);
  const res = await f.load("app/api/paytr/get-token/route.ts").POST(json({ merchant_oid: order.orderNo,
    checkoutProof: order.checkoutProof, payment_amount: 1, basket: [{ price: "0.01", quantity: 1 }] }));
  assert.equal(res.status, 200); assert.equal(f.payments[0].payment_amount, 119000);
  assert.equal(f.payments[0].basket[0].price, "1190.00");
});
test("price change between order and payment blocks payment; a new order uses new price", async () => {
  const f = fixture(); const order = await create(f); f.db.products[0].price = 1290;
  const res = await f.load("app/api/paytr/get-token/route.ts").POST(json({ merchant_oid: order.orderNo, checkoutProof: order.checkoutProof }));
  assert.equal(res.status, 409); assert.equal(f.payments.length, 0);
  assert.equal((await create(f)).total, 1290); assert.equal(f.db.orders[0].total, 1190);
});
test("missing authorization and preexisting order cannot initiate payment", async () => {
  const f = fixture(); const order = await create(f);
  const res = await f.load("app/api/paytr/get-token/route.ts").POST(json({ merchant_oid: order.orderNo, payment_amount: 98000 }));
  assert.equal(res.status, 403); assert.equal(f.payments.length, 0);
});
test("out-of-stock and expired coupons produce no order and no payment", async () => {
  const f = fixture(); f.db.products[0].stock = 0;
  assert.equal((await f.load("app/api/cms/orders/route.ts").POST(json(input))).status, 409);
  f.db.products[0].stock = 20;
  f.db.coupons.push({ code: "OLD", active: true, expires_at: "2020-01-01", max_uses: null, min_order: 0, type: "fixed", value: 100 });
  assert.equal((await f.load("app/api/cms/orders/route.ts").POST(json({ ...input, kuponKod: "OLD" }))).status, 409);
  assert.equal(f.db.orders.length, 0);
});
test("last coupon use is reserved once and remains valid for its own payment", async () => {
  const f = fixture(); f.db.coupons.push({ id: "c", code: "LAST", active: true, expires_at: null, max_uses: 1, used_count: 0, min_order: 0, type: "fixed", value: 100 });
  const order = await create(f, { ...input, kuponKod: "LAST" } as typeof input);
  assert.equal(order.total, 1090); assert.equal(f.db.coupons[0].used_count, 1);
  const res = await f.load("app/api/paytr/get-token/route.ts").POST(json({ merchant_oid: order.orderNo, checkoutProof: order.checkoutProof }));
  assert.equal(res.status, 200);
  assert.equal((await f.load("app/api/cms/orders/route.ts").POST(json({ ...input, kuponKod: "LAST" }))).status, 409);
});
test("public API cannot rewrite price, coupon, order total or bypass payment", async () => {
  const f = fixture();
  for (const file of ["orders", "products", "kuponlar"]) {
    const route = f.load(`app/api/cms/${file}/route.ts`);
    assert.equal((await route.PUT(json({ id: "x", total: 1, price: 1 }, "PUT"))).status, 401);
  }
  assert.equal((await f.load("app/api/cms/orders/route.ts").PATCH(json({ orderNo: "x", status: "İşleniyor" }, "PATCH"))).status, 401);
  assert.equal((await f.load("app/api/cms/kuponlar/validate/route.ts").PATCH()).status, 405);
});
test("administrator price update still works and subsequent order uses it", async () => {
  const f = fixture(); const res = await f.load("app/api/cms/products/route.ts").PUT(json({ id: "b6", price: 1400 }, "PUT", "admin_token=test-admin-secret"));
  assert.equal(res.status, 200); assert.equal((await create(f)).total, 1400);
});
test("signed underpayment, wrong currency and wrong original amount are rejected", async () => {
  const patches: Record<string, string>[] = [{ total_amount: "98000" }, { currency: "USD" }, { payment_amount: "98000" }];
  for (const patch of patches) {
    const f = fixture(); f.db.orders.push({ id: "test", order_no: "DMtest", total: 1190, status: "Beklemede", payment_method: "PayTR" });
    const res = await f.load("app/api/paytr/callback/route.ts").POST(callback(patch));
    assert.equal(res.status, 409); assert.equal(f.db.orders[0].status, "Beklemede");
  }
});
test("valid callback is awaited, supports installment surcharge and is idempotent", async () => {
  const f = fixture(); f.db.orders.push({ id: "test", order_no: "DMtest", total: 1190, status: "Beklemede", payment_method: "PayTR" });
  const route = f.load("app/api/paytr/callback/route.ts");
  assert.equal((await route.POST(callback({ total_amount: "125000" }))).status, 200);
  assert.equal(f.db.orders[0].status, "İşleniyor");
  assert.equal((await route.POST(callback({}))).status, 200);
  assert.equal((await route.POST(callback({ status: "failed" }))).status, 200);
  assert.equal(f.db.orders[0].status, "İşleniyor");
});
test("invalid callback hash and DB write failure are never acknowledged OK", async () => {
  const f = fixture(); f.db.orders.push({ id: "test", order_no: "DMtest", total: 1190, status: "Beklemede", payment_method: "PayTR" });
  const route = f.load("app/api/paytr/callback/route.ts");
  const bad = new NextRequest("http://localhost/api/callback", { method: "POST", body: new URLSearchParams({ hash: "bad" }) });
  assert.equal((await route.POST(bad)).status, 400);
  f.failWrites(); assert.equal((await route.POST(callback({}))).status, 503);
  assert.equal(f.db.orders[0].status, "Beklemede");
});

test("simultaneous checkout cannot consume the same final coupon twice", async () => {
  const f = fixture(); f.db.coupons.push({ id: "c", code: "LAST", active: true, expires_at: null, max_uses: 1, used_count: 0, min_order: 0, type: "fixed", value: 100 });
  const route = f.load("app/api/cms/orders/route.ts");
  const responses = await Promise.all([route.POST(json({ ...input, kuponKod: "LAST" })), route.POST(json({ ...input, kuponKod: "LAST" }))]);
  assert.equal(responses.filter(r => r.status === 201).length, 1);
  assert.equal(f.db.coupons[0].used_count, 1);
});
test("bank transfer uses verified price and stays pending without a PayTR transaction", async () => {
  const f = fixture(); const order = await create(f, { ...input, paymentMethod: "Havale/EFT" });
  assert.equal(order.total, 1190); assert.equal(order.status, "Beklemede"); assert.equal(order.paymentMethod, "Havale/EFT");
  assert.equal(f.payments.length, 0);
});

test("live SEO redirects and legacy payment callback remain reachable", async () => {
  const { proxy } = fixture().load("proxy.ts");
  const callbackResponse = await proxy(new NextRequest("https://www.drmaxx.com.tr/paytr_bildirim.php", { method: "POST" }));
  assert.equal(callbackResponse.status, 200);
  assert.equal(callbackResponse.headers.get("location"), null);
  const legacy = await proxy(new NextRequest("https://www.drmaxx.com.tr/urun_detay/neuro-drop-b6/10.html"));
  assert.equal(legacy.status, 301);
  assert.equal(legacy.headers.get("location"), "https://drmaxx.com.tr/urunler/neurodrops");
});

test("configured admin and store-manager accounts retain their roles without hardcoded passwords", async () => {
  process.env.ADMIN_USERNAME = "test-admin"; process.env.ADMIN_PASSWORD = "fixture-admin-password";
  process.env.STORE_MANAGER_1_USERNAME = "test-manager"; process.env.STORE_MANAGER_1_PASSWORD = "fixture-manager-password";
  const { POST } = fixture().load("app/api/admin/login/route.ts");
  const admin = await POST(json({ username: "test-admin", password: "fixture-admin-password" }));
  assert.equal(admin.status, 200); assert.equal(admin.cookies.get("admin_role")?.value, "admin");
  const manager = await POST(json({ username: "test-manager", password: "fixture-manager-password" }));
  assert.equal(manager.status, 200); assert.equal(manager.cookies.get("admin_role")?.value, "store_manager");
  assert.equal((await POST(json({ username: "test-admin", password: "wrong" }))).status, 401);
  assert.equal((await POST(json({ username: "", password: "" }))).status, 401);
});
