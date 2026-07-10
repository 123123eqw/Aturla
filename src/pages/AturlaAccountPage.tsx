import { Link } from "react-router-dom";
import { useAuth } from "@/features/auth";
import { useLocale } from "@/context/LocaleContext";
import { Header, Footer } from "@/shared/components";
import MobileBottomNav from "@/components/MobileBottomNav";
import {
  ShoppingBag, ClipboardList, Heart, MapPin, CreditCard,
  Star, Bell, Settings, HelpCircle, LogOut, ChevronRight,
} from "lucide-react";

// ─── Menu items ───────────────────────────────────────────────────────────────
const MENU_ITEMS = [
  { icon: ShoppingBag, label: "My Orders", href: "/dashboard/orders" },
  { icon: ClipboardList, label: "Pre Order", href: "/pre-order" },
  { icon: Heart, label: "Wishlist", href: "/wishlist" },
  { icon: MapPin, label: "Addresses", href: "/dashboard/profile" },
  { icon: CreditCard, label: "Payment Methods", href: "/dashboard/wallet" },
  { icon: Star, label: "My Reviews", href: "/dashboard/profile" },
  { icon: Bell, label: "Notifications", href: "/dashboard/notifications" },
  { icon: Settings, label: "Settings", href: "/dashboard/profile" },
  { icon: HelpCircle, label: "Help Center", href: "/faq" },
];

// ─── Component ────────────────────────────────────────────────────────────────
export default function AturlaAccountPage() {
  const { user, profile, signOut } = useAuth();
  const { locale } = useLocale();
  const base = `/${locale}`;

  const displayName = profile?.name || user?.user_metadata?.full_name || user?.email?.split("@")[0] || "User";
  const displayEmail = profile?.email || user?.email || "";
  const avatarUrl = profile?.avatar_url || user?.user_metadata?.avatar_url;
  const userInitial = (displayName || "U").charAt(0).toUpperCase();
  const points = (profile as any)?.coins || 0;

  const handleLogout = async () => {
    await signOut();
    window.location.href = "/";
  };

  // ── Not logged in ───────────────────────────────────────────────────────────
  if (!user) {
    return (
      <>
        <Header />
        <div className="min-h-screen flex flex-col items-center justify-center pt-16 pb-20 bg-[#fdf8f5] dark:bg-stone-950 gap-4 px-4 text-center">
          <div className="w-20 h-20 rounded-full bg-rose-100 dark:bg-rose-900/20 flex items-center justify-center text-3xl">
            🌸
          </div>
          <p className="text-stone-600 dark:text-stone-400 font-medium">
            Masuk untuk melihat akun kamu
          </p>
          <Link
            to={`${base}/login`}
            className="px-6 py-3 bg-[#C8796A] text-white rounded-xl font-semibold text-sm hover:bg-[#b86a5b] transition-colors"
          >
            Masuk
          </Link>
          <Link
            to={`${base}/register`}
            className="text-sm text-[#C8796A] hover:underline"
          >
            Belum punya akun? Daftar →
          </Link>
        </div>
        <MobileBottomNav />
      </>
    );
  }

  // ── Logged in ───────────────────────────────────────────────────────────────
  return (
    <>
      <Header />
      <main className="pt-16 pb-20 lg:pb-6 min-h-screen bg-[#fdf8f5] dark:bg-stone-950">
        <div className="container max-w-lg py-4">

          {/* ── Profile card ── */}
          <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-100 dark:border-stone-800 shadow-sm p-5 mb-4">
            <div className="flex items-center gap-4">
              {/* Avatar */}
              <div className="w-16 h-16 rounded-full bg-[#C8796A] flex items-center justify-center text-white text-xl font-bold overflow-hidden flex-shrink-0 shadow-md ring-2 ring-white dark:ring-stone-800 ring-offset-1">
                {avatarUrl
                  ? <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" loading="lazy" />
                  : userInitial}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className="font-display text-base font-bold text-stone-800 dark:text-stone-100 truncate">
                  Hello, {displayName} 👋
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400 truncate">{displayEmail}</p>

                {/* Points badge */}
                {points > 0 && (
                  <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 text-[10px] font-bold">
                    ⭐ {points.toLocaleString("id-ID")} Poin
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ── Menu Akun label ── */}
          <p className="text-[10px] font-bold text-stone-400 uppercase tracking-[0.18em] mb-2 px-1">
            Menu Akun
          </p>

          {/* ── Menu list ── */}
          <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-100 dark:border-stone-800 shadow-sm overflow-hidden mb-4 divide-y divide-stone-100 dark:divide-stone-800">
            {MENU_ITEMS.map(({ icon: Icon, label, href }) => (
              <Link
                key={href}
                to={`${base}${href}`}
                className="flex items-center gap-3 px-4 py-3.5 hover:bg-rose-50/50 dark:hover:bg-stone-800/60 transition-colors"
              >
                <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-900/20 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-4 h-4 text-[#C8796A]" />
                </div>
                <span className="flex-1 text-sm font-medium text-stone-700 dark:text-stone-200">
                  {label}
                </span>
                <ChevronRight className="w-4 h-4 text-stone-300 dark:text-stone-600" />
              </Link>
            ))}
          </div>

          {/* ── Logout ── */}
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl border border-red-200 dark:border-red-800/50 text-red-500 font-semibold text-sm hover:bg-red-50 dark:hover:bg-red-900/10 active:scale-[0.98] transition-all"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>

        </div>
      </main>
      <Footer />
      <MobileBottomNav />
    </>
  );
}
