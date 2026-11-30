import type { Metadata } from "next";
import "./globals.css";
import { CartProvider } from "@/contexts/CartContext";
import { CartDrawer } from "@/components/ui/CartDrawer";
import { AuthProvider } from "@/components/providers/AuthProvider";

export const metadata: Metadata = {
  metadataBase: new URL("https://drmaxx.com.tr"),
  title: {
    default: "Takviye Edici Gıda ve Vitamin Ürünleri | DR.MAXX",
    template: "%s | DR.MAXX",
  },
  description:
    "DR.MAXX takviye edici gıda, vitamin, mineral, omega-3, sitikolin ve resveratrol içerikli ürünleri Türkiye genelinde içerik ve kullanım bilgileriyle sunar.",
  keywords: [
    "takviye edici gıda",
    "vitamin",
    "mineral",
    "omega 3",
    "sitikolin",
    "resveratrol",
    "fosfolipid",
    "karagen",
    "sıvı takviye edici gıda",
    "kapsül takviye edici gıda",
    "DR.MAXX",
    "Türkiye",
  ],
  openGraph: {
    title: "Takviye Edici Gıda ve Vitamin Ürünleri | DR.MAXX",
    description:
      "Takviye edici gıda ürünlerini içerik, kullanım talimatı ve kalite bilgileriyle inceleyin.",
    url: "https://drmaxx.com.tr",
    siteName: "DR.MAXX",
    locale: "tr_TR",
    type: "website",
  },
  robots: {
    index: true,
    follow: true,
  },
  verification: {
    google: "t1G3nTwlW83Eq4AM4hKNCMhaewajPeSpvXy_eQMO4tg",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <body>
        <AuthProvider>
          <CartProvider>
            {children}
            <CartDrawer />
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
