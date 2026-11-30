"use client";

import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Users,
  BarChart2,
  Settings,
  LogOut,
  ChevronRight,
  ChevronDown,
  Home,
  Mail,
  BookOpen,
  Layers,
  Menu as MenuIcon,
  UserCog,
  Globe,
  Ticket,
  Store,
  ShieldCheck,
  Megaphone,
  Bell,
} from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  children?: { label: string; href: string }[];
}

type AdminNotification = {
  id: string;
  title: string;
  message: string;
  href?: string;
  read: boolean;
  createdAt: string;
};

const navGroups: { title?: string; items: NavItem[] }[] = [
  {
    items: [{ label: "Dashboard", href: "/admin", icon: LayoutDashboard }],
  },
  {
    title: "Mağaza",
    items: [
      { label: "Ürünler", href: "/admin/urunler", icon: Package },
      { label: "Siparişler", href: "/admin/siparisler", icon: ShoppingBag },
      { label: "Müşteriler", href: "/admin/musteriler", icon: Users },
      { label: "Kuponlar", href: "/admin/kuponlar", icon: Ticket },
      { label: "Pazaryeri", href: "/admin/pazaryeri", icon: Store },
      { label: "Raporlar", href: "/admin/raporlar", icon: BarChart2 },
    ],
  },
  {
    title: "İçerik",
    items: [
      { label: "Anasayfa", href: "/admin/icerik/anasayfa", icon: Home },
      {
        label: "Blog",
        href: "/admin/icerik/blog",
        icon: BookOpen,
        children: [
          { label: "Tüm Yazılar", href: "/admin/icerik/blog" },
          { label: "Yeni Yazı", href: "/admin/icerik/blog/ekle" },
          { label: "Kategoriler", href: "/admin/icerik/blog/kategoriler" },
        ],
      },
      { label: "Sayfalar", href: "/admin/icerik/sayfalar", icon: Layers },
      { label: "Menü", href: "/admin/icerik/menu", icon: MenuIcon },
      { label: "İletişim", href: "/admin/icerik/iletisim", icon: Mail },
    ],
  },
  {
    title: "Sistem",
    items: [
      { label: "Kullanıcılar", href: "/admin/kullanicilar", icon: UserCog },
      { label: "Orijinallik QR", href: "/admin/orijinallik", icon: ShieldCheck },
      { label: "Affiliate", href: "/admin/affiliate", icon: Megaphone },
      { label: "Ayarlar", href: "/admin/ayarlar", icon: Settings },
    ],
  },
];

const pageTitles: Record<string, string> = {
  "/admin": "Dashboard",
  "/admin/urunler": "Ürün Yönetimi",
  "/admin/siparisler": "Sipariş Yönetimi",
  "/admin/musteriler": "Müşteriler",
  "/admin/kuponlar": "Kupon Yönetimi",
  "/admin/pazaryeri": "Pazaryeri Entegrasyonu",
  "/admin/raporlar": "Raporlar",
  "/admin/ayarlar": "Ayarlar",
  "/admin/kullanicilar": "Kullanıcılar",
  "/admin/orijinallik": "Orijinallik QR Yönetimi",
  "/admin/affiliate": "Affiliate Yönetimi",
  "/admin/icerik/anasayfa": "Anasayfa Editörü",
  "/admin/icerik/blog": "Blog Yazıları",
  "/admin/icerik/blog/ekle": "Yeni Blog Yazısı",
  "/admin/icerik/blog/kategoriler": "Blog Kategorileri",
  "/admin/icerik/sayfalar": "Sayfalar",
  "/admin/icerik/menu": "Menü Yönetimi",
  "/admin/icerik/iletisim": "İletişim Sayfası",
};

const SITE_URL = "https://drmaxx.com.tr";
const STORE_MANAGER_HREFS = new Set([
  "/admin",
  "/admin/urunler",
  "/admin/siparisler",
  "/admin/musteriler",
  "/admin/kuponlar",
  "/admin/pazaryeri",
  "/admin/raporlar",
]);

function NavItemComponent({ item, pathname }: { item: NavItem; pathname: string }) {
  const Icon = item.icon;
  const isActive =
    pathname === item.href ||
    item.children?.some((c) => pathname === c.href) ||
    (item.children && pathname.startsWith(item.href + "/"));
  const hasChildren = item.children && item.children.length > 0;
  const [open, setOpen] = useState(!!isActive);

  if (hasChildren) {
    return (
      <div>
        <button
          onClick={() => setOpen(!open)}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 group ${
            isActive
              ? "text-white bg-white/10"
              : "text-white/50 hover:text-white hover:bg-white/8"
          }`}
        >
          <Icon
            size={17}
            className={
              isActive ? "text-orange-400" : "text-white/40 group-hover:text-white/80"
            }
          />
          <span className="flex-1 text-left">{item.label}</span>
          <ChevronDown
            size={13}
            className={`transition-transform duration-200 opacity-50 ${open ? "rotate-180" : ""}`}
          />
        </button>
        {open && (
          <div className="ml-8 mt-0.5 space-y-0.5">
            {item.children!.map((child) => (
              <Link
                key={child.href}
                href={child.href}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  pathname === child.href
                    ? "text-orange-400 bg-orange-500/10"
                    : "text-white/40 hover:text-white/80 hover:bg-white/5"
                }`}
              >
                <span
                  className={`w-1 h-1 rounded-full ${
                    pathname === child.href ? "bg-orange-400" : "bg-white/20"
                  }`}
                />
                {child.label}
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <Link
      href={item.href}
      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 group ${
        isActive
          ? "bg-[#F97316] text-white shadow-lg shadow-orange-500/20"
          : "text-white/50 hover:text-white hover:bg-white/8"
      }`}
    >
      <Icon
        size={17}
        className={isActive ? "text-white" : "text-white/40 group-hover:text-white/80"}
      />
      <span>{item.label}</span>
      {isActive && <ChevronRight size={14} className="ml-auto opacity-70" />}
    </Link>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [role, setRole] = useState<"admin" | "store_manager">("admin");
  const pageTitle =
    pageTitles[pathname] ??
    (pathname.startsWith("/admin/icerik/blog/duzenle")
      ? "Blog Yazısını Düzenle"
      : "Admin Panel");

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  };

  const fetchNotifications = async () => {
    const res = await fetch("/api/cms/notifications", { cache: "no-store" }).catch(() => null);
    const data = await res?.json().catch(() => []);
    setNotifications(Array.isArray(data) ? data : []);
  };

  useEffect(() => {
    fetch("/api/admin/session", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => setRole(data.role === "store_manager" ? "store_manager" : "admin"))
      .catch(() => {});
    void fetchNotifications();
    const timer = window.setInterval(() => void fetchNotifications(), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const markAllRead = async () => {
    await fetch("/api/cms/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    }).catch(() => {});
    await fetchNotifications();
  };

  const unreadCount = notifications.filter((item) => !item.read).length;
  const visibleNavGroups = navGroups
    .map((group) => ({
      ...group,
      items:
        role === "store_manager"
          ? group.items.filter((item) => STORE_MANAGER_HREFS.has(item.href))
          : group.items,
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <aside className="w-64 flex-shrink-0 bg-[#0F1729] flex flex-col">
        <div className="px-6 py-5 border-b border-white/10">
          <Link href={SITE_URL} target="_blank" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#F97316] flex items-center justify-center">
              <span className="text-white font-black text-xs">DM</span>
            </div>
            <div>
              <p className="text-white font-bold text-sm leading-none">DR.MAXX</p>
              <p className="text-white/40 text-[10px] uppercase tracking-widest mt-0.5">
                Admin Panel
              </p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 px-3 py-3 overflow-y-auto space-y-4">
          {visibleNavGroups.map((group, gi) => (
            <div key={gi}>
              {group.title && (
                <p className="px-3 mb-1.5 text-[10px] font-bold text-white/25 uppercase tracking-widest">
                  {group.title}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <NavItemComponent key={item.href} item={item} pathname={pathname} />
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="px-3 py-4 border-t border-white/10 space-y-1">
          <Link
            href={SITE_URL}
            target="_blank"
            className="flex items-center gap-3 px-3 py-2 rounded-xl text-white/40 hover:text-white/70 hover:bg-white/5 transition-all text-xs"
          >
            <Globe size={15} />
            Siteyi Görüntüle
          </Link>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-red-500/10 transition-colors cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center flex-shrink-0">
              <span className="text-white text-xs font-bold">A</span>
            </div>
            <div className="flex-1 min-w-0 text-left">
              <p className="text-white text-xs font-semibold truncate">Admin</p>
              <p className="text-white/40 text-[10px] truncate">admin@drmaxx.com</p>
            </div>
            <LogOut
              size={14}
              className="text-white/30 group-hover:text-red-400 flex-shrink-0 transition-colors"
            />
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-14 bg-white border-b border-gray-100 flex items-center px-6 gap-4 flex-shrink-0">
          <h1 className="text-sm font-bold text-gray-900 flex-1">{pageTitle}</h1>
          <div className="flex items-center gap-3">
            <div className="relative">
              <button
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative w-9 h-9 rounded-xl border border-gray-100 hover:bg-gray-50 flex items-center justify-center text-gray-500"
              >
                <Bell size={16} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-orange-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-11 w-80 bg-white border border-gray-100 shadow-xl rounded-2xl z-50 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                    <p className="text-sm font-bold text-gray-900">Bildirimler</p>
                    <button onClick={markAllRead} className="text-[11px] font-semibold text-orange-500">
                      Okundu yap
                    </button>
                  </div>
                  <div className="max-h-96 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-sm text-gray-400">Bildirim yok.</p>
                    ) : (
                      notifications.slice(0, 10).map((item) => (
                        <Link
                          key={item.id}
                          href={item.href ?? "/admin"}
                          onClick={() => setNotifOpen(false)}
                          className={`block px-4 py-3 border-b border-gray-50 hover:bg-gray-50 ${
                            item.read ? "opacity-70" : ""
                          }`}
                        >
                          <div className="flex gap-2">
                            {!item.read && <span className="mt-1.5 w-2 h-2 rounded-full bg-orange-500 flex-shrink-0" />}
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-gray-900">{item.title}</p>
                              <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{item.message}</p>
                              <p className="text-[10px] text-gray-400 mt-1">
                                {new Date(item.createdAt).toLocaleString("tr-TR")}
                              </p>
                            </div>
                          </div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            <div className="text-xs text-gray-400">
              {new Date().toLocaleDateString("tr-TR", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </div>
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center">
              <span className="text-white text-xs font-bold">A</span>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
