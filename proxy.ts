import { NextRequest, NextResponse } from "next/server";

const ADMIN_SECRET = process.env.ADMIN_SECRET || "";
const STORE_MANAGER_PATHS = [
  "/admin",
  "/admin/urunler",
  "/admin/siparisler",
  "/admin/musteriler",
  "/admin/kuponlar",
  "/admin/pazaryeri",
  "/admin/raporlar",
];

const LEGACY_PRODUCT_SLUGS: Record<string, string> = {
  "sitikolin-plus-omega-3-200-ml": "sitikolin-plus",
  "citikoline-plus-200-ml": "sitikolin-plus",
  "sitikolin-plus-omega-3-kapsul-30": "omega-3-balik-yagi",
  "sitikolin-plus-omega-3-kapsul-60": "omega-3-balik-yagi",
  "resveratrol-advance-complex": "resveratrol-advance-complex",
  "neuro-drop-b6-100-ml": "neurodrops",
  "neuro-drop-b6": "neurodrops",
  "lipoazamal-fosfolipid-complex": "phospholipid-complex",
  "lipozamal-fosfolipid-complex": "phospholipid-complex",
  "karagen-kids": "karagen-kids",
};

const LEGACY_PAGE_REDIRECTS: Record<string, string> = {
  "/index.php": "/",
  "/anasayfa.php": "/",
  "/tum_urunler.php": "/urunler",
  "/arama.php": "/urunler",
  "/sepet.php": "/sepet",
  "/odeme.php": "/odeme",
  "/hakkimizda.php": "/hakkimizda",
  "/kalite.php": "/hakkimizda",
  "/iletisim.php": "/iletisim",
  "/sss.php": "/sss",
  "/sikca-sorulan-sorular.php": "/sss",
  "/gizlilik-politikasi.php": "/gizlilik",
  "/kvkk.php": "/kvkk",
  "/kvkk-aydinlatma-metni.php": "/kvkk",
  "/mesafeli-satis-sozlesmesi.php": "/iade",
  "/cerez-politikasi.php": "/gizlilik",
};

function redirectTo(req: NextRequest, pathname: string, permanent = true) {
  const target = req.nextUrl.clone();
  target.protocol = "https:";
  target.hostname = "drmaxx.com.tr";
  target.pathname = pathname;
  target.search = "";
  return NextResponse.redirect(target, permanent ? 301 : 302);
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/paytr_bildirim.php") return NextResponse.next();

  if (pathname === "/kontrol.php") {
    return redirectTo(req, "/orijinallik-sorgulama");
  }

  const legacyPage = LEGACY_PAGE_REDIRECTS[pathname];
  if (legacyPage) {
    return redirectTo(req, legacyPage);
  }

  const legacyProduct = pathname.match(/^\/urun_detay\/([^/]+)\/\d+\.html$/);
  if (legacyProduct) {
    const slug = LEGACY_PRODUCT_SLUGS[legacyProduct[1]] ?? legacyProduct[1];
    return redirectTo(req, `/urunler/${slug}`);
  }

  if (pathname.match(/^\/kategori\/[^/]+\/\d+\.html$/)) {
    return redirectTo(req, "/urunler");
  }

  if (pathname.match(/^\/blog_detay\/[^/]+\/\d+\.html$/)) {
    return redirectTo(req, "/blog");
  }

  if (pathname.endsWith(".php") || pathname.endsWith(".html")) {
    return redirectTo(req, "/");
  }

  if (pathname === "/admin/login") {
    const token = req.cookies.get("admin_token")?.value;
    if (ADMIN_SECRET && token === ADMIN_SECRET) {
      return NextResponse.redirect(new URL("/admin", req.url));
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/admin")) {
    const token = req.cookies.get("admin_token")?.value;
    if (!ADMIN_SECRET || !token || token !== ADMIN_SECRET) {
      const loginUrl = new URL("/admin/login", req.url);
      loginUrl.searchParams.set("from", pathname);
      return NextResponse.redirect(loginUrl);
    }
    const role = req.cookies.get("admin_role")?.value;
    if (
      role === "store_manager" &&
      !STORE_MANAGER_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))
    ) {
      return NextResponse.redirect(new URL("/admin/siparisler", req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/:path*"],
};
