# Server-verified pricing release — 2026-11-30

Repository: https://github.com/kuzey06-hue/drmaxx
Branch: fix/server-verified-pricing
Rollback source: 08d73b4c82aa403ec999e0a3945d54761477dc0c (tag pricing-rollback-20261130)
Existing Vercel project: prj_evnJnjtNkSc7p4w7ZXINuYdbn5Sa, kuzey06-hues-projects/drmaxx
Production observed before change: 25L7nkQvaVLEQ4FyWUEjYqZPKCQX (Ready, deployed November 6)
Public URL: https://www.drmaxx.com.tr

## Cause and fix
The browser persisted product prices in drmaxx_cart. Order POST trusted client item prices, total and discount. PayTR token creation trusted payment_amount/basket independently of the saved order. Callback processing did not compare amounts and acknowledged failed/unawaited writes. Public product/coupon/order mutation endpoints and the demo payment bypass also allowed bypassing server pricing.

The new quote endpoint reads products and coupons directly from Supabase without fallback/cache. Integer-kurus calculations preserve the current quantity tiers (2=5%, 3+=10%) and checkout shipping rule (300 TL threshold, 29.90 TL below it). The owner confirmed prices include VAT; no additional VAT or invented rate is applied. Existing static shipping marketing copy differs from checkout policy and is unchanged.

Cart hydrate/open/focus/quantity changes and a 60-second refresh revalidate prices. Reorder copies only product IDs/quantities and drops the previous coupon. Current main had no reorder button or variant table; a validated reorder button is added. Each separately catalogued size uses its own ID/price; unknown variant/variation IDs are rejected, never priced as a parent product. A future separate variation model requires an explicit database mapping before enabling it.

Orders use generated IDs, pending status, current server totals and a 30-minute HMAC checkout proof. Payment initialization rereads products, stock and coupons, verifies the proof and refuses drift from the immutable saved order. Only verified server data reaches PayTR. Basket uses TL decimal prices; payment_amount uses kurus. Callback checks signature, original payment_amount, signed total_amount (including permitted installment surcharge), currency and test mode, awaits writes and is idempotent. Existing order/invoice/payment rows are not repriced.

Coupon claims use a conditional compare-and-swap to prevent exceeding max uses. As in the existing system, a saved checkout attempt consumes a use, including pending/abandoned orders. A claim failure cancels only its newly-created attempt and returns no payment proof.

## Release gates and source reconciliation
- Existing ADMIN_PASSWORD and ADMIN_SECRET are now present in Production/Preview. Existing values were not changed. The two live store-manager accounts were moved from source literals to sensitive environment variables on the same project; usernames/passwords are preserved. Insecure fallback admin login was removed.
- Supabase project mnjzexhuohqxaevetyvl inspected read-only: products/orders/coupons all have RLS enabled and no policies. anon/authenticated cannot access rows despite broad table grants. No database mutation or migration was needed/performed.
- Actual production was a CLI deployment newer than GitHub main. Its 98 differing/new files were downloaded and SHA-1 verified; current design, assets, CMS data, SEO metadata, robots/sitemap, legacy redirects, marketplace mappings, email handling and manager roles were reconciled with this fix. The existing /paytr_bildirim.php callback now reaches the secure callback handler rather than the generic PHP redirect.
- Tests, typecheck, lint and production build pass on the reconciled source. Stage on the existing Vercel project without domains, test, then promote that exact build. No real order/payment testing.

## Validation completed locally
- TypeScript and production build pass.
- 26 isolated pricing/API tests; no network, email, real orders or real payments. Tests cover stale 980→1190 pricing, multiple products/sizes, unknown variants, persisted cart, quantity tiers/rounding, expired/exhausted coupons, concurrent last coupon use, unavailable stock, direct API manipulation, admin price changes, bank-transfer pending state, payment totals, callback signature/underpayment/retries/DB errors.
- ESLint: 0 errors, 20 warnings (legacy effect hydration and image/hook recommendations). next lint was unavailable in Next 16, so executable ESLint tooling/config is included. Compiler effect-performance warnings remain visible; unrelated components were not refactored. A few pre-existing Link/entity errors received mechanical fixes.
- Desktop and 390×844 browser checks against a read-only local mock catalog: old cart updates to 1190 and shows the Turkish notification; quantity 2 totals 2261; checkout summary matches; delivery/payment selection works; failed order insertion never starts payment. Temporary fixture route was removed. A real provider sandbox iframe was not tested.

## Access and deployment status
Vercel CLI authenticated. Supabase read-only inspection completed after explicit user authorization and sign-in. Production release and final smoke are pending at this commit.
PayTR callback amount behavior follows https://dev.paytr.com/iframe-api/iframe-api-2-adim (original amount must match; collected amount may include installment surcharge).

## Rollback
Prefer the observed previous Vercel production deployment for code rollback if needed. Keep database write restrictions in place: the old application already uses service_role when configured. Do not restore public write permissions merely to undo a code release. Do not replay the seed SQL or overwrite historical data. Verify admin login and API permissions after any rollback; old code contains known unsafe defaults.
