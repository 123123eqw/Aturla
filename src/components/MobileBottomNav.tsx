import { Link, useLocation } from "react-router-dom";
import { Home, ShoppingBag, Heart, ClipboardList, User } from "lucide-react";
import { useStore } from "@/store/useStore";
import { cn } from "@/shared/utils";
import { useLocale } from "@/context/LocaleContext";

export default function MobileBottomNav() {
  const location = useLocation();
  const cart = useStore((s) => s.cart);
  const { locale } = useLocale();
  const base = `/${locale}`;

  const NAV_ITEMS = [
    { href: `${base}`, label: "Beranda", icon: Home, exact: true },
    { href: `${base}/products`, label: "Shop", icon: ShoppingBag, exact: false },
    { href: `${base}/wishlist`, label: "Wishlist", icon: Heart, exact: false },
    { href: `${base}/dashboard/orders`, label: "Orders", icon: ClipboardList, exact: false },
    { href: `${base}/dashboard`, label: "Account", icon: User, exact: false },
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-[999] lg:hidden bg-white dark:bg-stone-900 border-t border-stone-200 dark:border-stone-800"
      style={{ boxShadow: "0 -2px 16px rgba(0,0,0,0.07)", paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="flex items-center justify-around h-[56px]">
        {NAV_ITEMS.map(({ href, label, icon: Icon, exact }) => {
          const isActive = exact
            ? location.pathname === href || location.pathname === `${href}/`
            : location.pathname.startsWith(href + "/") || location.pathname === href;

          const showBadge = label === "Shop" && cart.length > 0;

          return (
            <Link
              key={href}
              to={href}
              className="relative flex flex-col items-center justify-center gap-0.5 flex-1 h-full"
            >
              <div className={cn(
                "relative flex items-center justify-center w-9 h-7 rounded-lg transition-all duration-150",
                isActive ? "bg-rose-50 dark:bg-[#C8796A]/10" : ""
              )}>
                <Icon
                  className={cn(
                    "h-[18px] w-[18px] transition-colors",
                    isActive ? "text-[#C8796A]" : "text-stone-400 dark:text-stone-500"
                  )}
                  strokeWidth={isActive ? 2.5 : 1.8}
                />
                {showBadge && (
                  <span className="absolute -top-1 -right-1 h-3.5 min-w-3.5 px-0.5 rounded-full bg-[#C8796A] text-[8px] font-bold flex items-center justify-center text-white leading-none">
                    {cart.length}
                  </span>
                )}
              </div>
              <span className={cn(
                "text-[9px] font-medium leading-none",
                isActive ? "text-[#C8796A]" : "text-stone-400 dark:text-stone-500"
              )}>
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
