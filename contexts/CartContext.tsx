"use client";

import {
  createContext, useContext, useState, useEffect, useCallback, useRef,
} from "react";

export interface CartItem {
  id: string;
  slug: string;
  name: string;
  price: number;
  image?: string;
  color: string;
  quantity: number;
}

import { getQtyDiscountPercent, lineTotal, type Quote } from "@/lib/pricing";
export { QTY_TIERS, getQtyDiscountPercent, getNextQtyTier } from "@/lib/pricing";

// ── Context tipi ───────────────────────────────────────────────────────────────
interface CartContextType {
  items: CartItem[];
  revalidate: () => Promise<Quote | null>;
  reorder: (items: { productId: string; quantity: number }[]) => Promise<void>;
  pricingError: string | null;
  validating: boolean;
  addItem: (item: Omit<CartItem, "quantity">, qty?: number) => void;
  removeItem: (id: string) => void;
  updateQty: (id: string, qty: number) => void;
  clearCart: () => void;
  itemCount: number;
  /** Adet indirimleri uygulanmış ara toplam */
  subtotal: number;
  /** Adet indirimlerinden toplam tasarruf */
  qtyDiscount: number;
  /** Bir ürünün adet indirimine göre birim fiyatını döndürür */
  getEffectivePrice: (item: CartItem) => number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
}

const CartContext = createContext<CartContextType | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const [pricingError, setPricingError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);
  const itemsRef = useRef(items);
  useEffect(() => { itemsRef.current = items; }, [items]);
  const requestId = useRef(0);
  const revalidate = useCallback(async () => {
    const selected = itemsRef.current;
    const sequence = ++requestId.current;
    if (!selected.length) { setPricingError(null); setValidating(false); return null; }
    setValidating(true);
    try {
      const res = await fetch("/api/cart/quote", { method: "POST", headers: { "Content-Type": "application/json" },
        cache: "no-store", body: JSON.stringify({ items: selected }) });
      const quote = await res.json();
      if (!res.ok) throw new Error(quote.error || "Sepet doğrulanamadı.");
      if (sequence !== requestId.current || itemsRef.current !== selected) return null;
      if (quote.items.some((i: CartItem) => selected.find(old => old.id === i.id)?.price !== i.price))
        setNotice("Sepetinizdeki ürünlerin fiyatları güncellenmiştir.");
      setPricingError(null);
      if (JSON.stringify(selected) !== JSON.stringify(quote.items)) setItems(current => current === selected ? quote.items : current);
      return quote as Quote;
    } catch (error) {
      if (sequence === requestId.current) setPricingError(error instanceof Error ? error.message : "Sepet doğrulanamadı.");
      return null;
    } finally { if (sequence === requestId.current) setValidating(false); }
  }, []);

  const reorder = useCallback(async (selected: { productId: string; quantity: number }[]) => {
    const res = await fetch("/api/cart/quote", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: selected.map(i => ({ productId: i.productId, quantity: i.quantity })) }) });
    const quote = await res.json();
    if (!res.ok) throw new Error(quote.error || "Sipariş yeniden eklenemedi.");
    localStorage.removeItem("drmaxx_coupon_code");
    setItems(quote.items);
    setNotice("Sepetinizdeki ürünlerin fiyatları güncellenmiştir.");
    setIsOpen(true);
  }, []);

  useEffect(() => { if (hydrated) void revalidate(); }, [items, hydrated, isOpen, revalidate]);
  useEffect(() => {
    const refresh = () => { void revalidate(); };
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 60000);
    return () => { window.removeEventListener("focus", refresh); window.clearInterval(timer); };
  }, [revalidate]);

  // localStorage'dan yükle
  useEffect(() => {
    try {
      const stored = localStorage.getItem("drmaxx_cart");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) setItems(parsed.filter(i => i && typeof i.id === "string" &&
          Number.isSafeInteger(i.quantity) && i.quantity > 0).map(i => ({ ...i,
          price: Number.isFinite(i.price) ? i.price : 0,
        })));
      }
    } catch { /* ignore */ }
    setHydrated(true);
  }, []);

  // localStorage'a kaydet
  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem("drmaxx_cart", JSON.stringify(items)); } catch { /* Storage may be unavailable. Server validation still applies. */ }
  }, [items, hydrated]);

  const addItem = useCallback((item: Omit<CartItem, "quantity">, qty = 1) => {
    setItems(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) {
        return prev.map(i =>
          i.id === item.id ? { ...i, quantity: i.quantity + qty } : i
        );
      }
      return [...prev, { ...item, quantity: qty }];
    });
    setIsOpen(true);
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems(prev => prev.filter(i => i.id !== id));
  }, []);

  const updateQty = useCallback((id: string, qty: number) => {
    if (qty <= 0) {
      setItems(prev => prev.filter(i => i.id !== id));
    } else {
      setItems(prev => prev.map(i => i.id === id ? { ...i, quantity: qty } : i));
    }
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const getEffectivePrice = useCallback((item: CartItem) => {
    const disc = getQtyDiscountPercent(item.quantity);
    return item.price * (1 - disc / 100);
  }, []);

  const itemCount   = items.reduce((s, i) => s + i.quantity, 0);

  // Adet indirimi uygulanmış fiyat toplamı
  const subtotal    = items.reduce((s, i) => {
    const disc = getQtyDiscountPercent(i.quantity);
    return s + lineTotal(i.price, i.quantity) / 100;
  }, 0);

  // Adet indirimlerinden toplam tasarruf
  const qtyDiscount = items.reduce((s, i) => {
    const disc = getQtyDiscountPercent(i.quantity);
    return s + (Math.round(i.price * 100) * i.quantity - lineTotal(i.price, i.quantity)) / 100;
  }, 0);

  return (
    <CartContext.Provider value={{
      items, addItem, removeItem, updateQty, clearCart, revalidate, reorder, pricingError, validating,
      itemCount, subtotal, qtyDiscount, getEffectivePrice,
      isOpen,
      openCart:  () => setIsOpen(true),
      closeCart: () => setIsOpen(false),
    }}>
      {(notice || pricingError) && <div role="status" className="fixed bottom-4 left-4 right-4 z-[100] rounded-xl border border-orange-200 bg-white p-4 shadow-lg text-sm text-gray-800">
        {pricingError || notice}
        <button className="ml-4 underline" onClick={() => { setNotice(null); if (pricingError) void revalidate(); }}>{pricingError ? "Yeniden Dene" : "Tamam"}</button>
      </div>}
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
