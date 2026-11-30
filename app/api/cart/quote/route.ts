import { NextRequest, NextResponse } from "next/server";
import { quoteCart } from "@/lib/serverPricing";
import { PricingError } from "@/lib/pricing";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    return NextResponse.json(await quoteCart(body.items, body.couponCode), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Sepet doğrulanamadı." },
      { status: error instanceof PricingError ? 409 : 503 });
  }
}
