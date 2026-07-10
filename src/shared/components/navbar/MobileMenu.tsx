import { useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/shared/utils";
import { LogOut, LayoutDashboard, User, X, Instagram, MessageCircle, ShoppingBag, Heart, ClipboardList } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";

interface MobileMenuProps {
  isOpen: boolean;
  onClose: () => void;
  user: { id: string; email?: string } | null;
  profile: { name?: string; email?: string; avatar_url?: string } | null;
  isAdmin: boolean;
  walletBalance: number;
  coinBalance: number;
  onLogout: () => void;
}

export function MobileMenu({ isOpen, onClose, user, profile, isAdmin, onLogout }: MobileMenuProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { locale } = useLocale();
  const base = `/${locale}`;

  const NAV_LINKS = [
    { href: base, label: "Beranda", exact: true },
    { href: `${base}/products`, label: "Shop", exact: false },
    { href: `${base}/custom-bouquet`, label: "Custom Bouquet", exact: false },
    { href: `${base}/pre-order`, label: "Pre Order", exact: false },
    { href: `${base}/gallery`, label: "Galeri", exact: false },
    { href: `${base}/about`, label: "Tentang Kami", exact: false },
    { href: `${base}/contact`, label: "Kontak", exact: false },
    { href: `${base}/faq`, label: "FAQ", exact: false },
  ];

  const displayName = profile?.name || user?.email?.split("@")[0] || "User";
  const displayEmail = profile?.email || user?.email || "";
  const avatarUrl = profile?.avatar_url;
  const userInitial = (displayName || "U").charAt(0).toUpperCase();

  // Lock body scroll
  useEffect(() => {
    if (isOpen) { document.body.style.overflow = "hidden"; }
    else { document.body.style.overflow = ""; }
    return () => { document.body.style.overflow = ""; };
  }, [isOpen]);

  const go = (href: string) => { onClose(); navigate(href); };

  const isActive = (href: string, exact: boolean) =>
    exact
      ? location.pathname === href || location.pathname === `${href}/`
      : location.pathname.startsWith(href);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[1001] xl:hidden">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      {/* Drawer */}
      <div className="absolute right-0 top-0 bottom-0 w-[82%] max-w-[320px] bg-white dark:bg-stone-900 flex flex-col shadow-2xl animate-slide-in-right overflow-y-auto">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 dark:border-stone-800 flex-shrink-0">
          <span className="font-display text-lg font-bold tracking-[0.18em] text-stone-800 dark:text-stone-100">ATURLA</span>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors" aria-label="Tutup">
            <X className="h-5 w-5 text-stone-500" />
          </button>
        </div>

        {/* Tagline */}
        <div className="px-5 py-1.5 bg-rose-50/70 dark:bg-stone-800/50 border-b border-stone-100 dark:border-stone-800 flex-shrink-0">
          <p className="text-[11px] text-[#C8796A] italic">Every Bouquet Tells a Story</p>
        </div>

        {/* Nav Links */}
        <nav className="px-3 pt-2 pb-3 flex-1">
          {NAV_LINKS.map((item) => (
            <button key={item.href} onClick={() => go(item.href)}
              className={cn(
                "w-full flex items-center px-3 py-2 rounded-lg text-sm font-medium text-left transition-colors",
                isActive(item.href, item.exact)
                  ? "bg-rose-50 dark:bg-[#C8796A]/10 text-[#C8796A]"
                  : "text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800"
              )}>
              {item.label}
            </button>
          ))}

          {/* Divider */}
          <div className="my-2 h-px bg-stone-100 dark:bg-stone-800" />

          {/* Quick actions grid */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { href: `${base}/cart`, icon: ShoppingBag, label: "Keranjang" },
              { href: `${base}/wishlist`, icon: Heart, label: "Wishlist" },
              { href: `${base}/dashboard/orders`, icon: ClipboardList, label: "Pesanan" },
            ].map(({ href, icon: Icon, label }) => (
              <button key={href} onClick={() => go(href)}
                className="flex flex-col items-center gap-1 py-2.5 rounded-xl bg-stone-50 dark:bg-stone-800 hover:bg-rose-50 dark:hover:bg-stone-700 transition-colors">
                <Icon className="h-4 w-4 text-[#C8796A]" />
                <span className="text-[10px] text-stone-600 dark:text-stone-400">{label}</span>
              </button>
            ))}
          </div>
        </nav>

        {/* User section */}
        <div className="p-3 border-t border-stone-100 dark:border-stone-800 flex-shrink-0 space-y-2">
          {user ? (
            <>
              <div className="flex items-center gap-3 px-3 py-2">
                <div className="w-9 h-9 rounded-full bg-[#C8796A] flex items-center justify-center text-white font-semibold text-sm overflow-hidden flex-shrink-0">
                  {avatarUrl
                    ? <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
                    : userInitial}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">{displayName}</p>
                  <p className="text-xs text-stone-500 truncate">{displayEmail}</p>
                </div>
              </div>
              {isAdmin && (
                <button onClick={() => go(`${base}/admin`)}
                  className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors">
                  <LayoutDashboard className="h-4 w-4 text-[#C8796A]" /> Admin Panel
                </button>
              )}
              <button onClick={() => go(`${base}/dashboard`)}
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors">
                <User className="h-4 w-4 text-[#C8796A]" /> Pesanan Saya
              </button>
              <button onClick={onLogout}
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
                <LogOut className="h-4 w-4" /> Keluar
              </button>
            </>
          ) : (
            <div className="space-y-2">
              <Link to={`${base}/login`} onClick={onClose}
                className="w-full flex items-center justify-center px-4 py-3 rounded-xl text-sm font-semibold text-stone-700 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 transition-colors">
                Masuk
              </Link>
              <Link to={`${base}/register`} onClick={onClose}
                className="w-full flex items-center justify-center px-4 py-3 rounded-xl text-sm font-semibold text-white bg-[#C8796A] hover:bg-[#b86a5b] transition-colors shadow-sm">
                Daftar Sekarang
              </Link>
            </div>
          )}

          {/* Social */}
          <div className="flex items-center justify-center gap-5 pt-2 pb-1">
            <a href="https://instagram.com/aturla.store" target="_blank" rel="noopener noreferrer"
              className="text-stone-400 hover:text-[#C8796A] transition-colors" aria-label="Instagram">
              <Instagram className="h-4 w-4" />
            </a>
            <a href="https://wa.me/6285830277488" target="_blank" rel="noopener noreferrer"
              className="text-stone-400 hover:text-emerald-500 transition-colors" aria-label="WhatsApp">
              <MessageCircle className="h-4 w-4" />
            </a>
          </div>
          <p className="text-center text-[9px] text-stone-400 pb-1">© 2026 Aturla. All rights reserved.</p>
        </div>
      </div>
    </div>
  );
}
