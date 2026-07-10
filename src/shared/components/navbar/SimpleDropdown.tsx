import { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronDown, Users, Coins, FileSearch, Tag } from "lucide-react";
import { cn } from "@/shared/utils";
import { useTranslation } from "react-i18next";

interface DropdownItem {
  id: string;
  icon: React.ComponentType<{ className?: string }>;
  labelKey: string;
  labelFallback: string;
  href: string;
}

const LAYANAN_ITEMS: DropdownItem[] = [
  {
    id: "promo",
    icon: Tag,
    labelKey: "header.promo",
    labelFallback: "Promo",
    href: "/voucher",
  },
  {
    id: "affiliate",
    icon: Users,
    labelKey: "header.affiliate",
    labelFallback: "Affiliate",
    href: "/affiliate",
  },
  {
    id: "coin",
    icon: Coins,
    labelKey: "header.coin",
    labelFallback: "ZUX Coin",
    href: "/coin-cashback",
  },
  {
    id: "invoice",
    icon: FileSearch,
    labelKey: "header.checkInvoice",
    labelFallback: "Cek Invoice",
    href: "/invoice",
  },
];

interface SimpleDropdownProps {
  className?: string;
}

export function SimpleDropdown({ className }: SimpleDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const location = useLocation();
  const { t } = useTranslation();

  const items = LAYANAN_ITEMS;
  const label = t("header.services", "Layanan");

  const isActive = items.some(
    (item) => location.pathname === item.href || location.pathname.startsWith(item.href)
  );

  const handleMouseEnter = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setIsHovered(true);
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    timeoutRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 150);
  };

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return (
    <div
      className={cn("relative", className)}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        className={cn(
          "flex items-center gap-1 px-3 py-2 text-sm font-medium rounded-xl transition-all duration-200",
          isActive
            ? "text-[#685AFF] bg-[#685AFF]/10"
            : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800"
        )}
      >
        {label}
        <ChevronDown
          className={cn(
            "h-4 w-4 transition-transform duration-200",
            isOpen && "rotate-180"
          )}
        />
      </button>

      {/* Dropdown Menu */}
      <div
        className={cn(
          "absolute top-full right-0 pt-2 w-48 z-50",
          "transition-all duration-200",
          isOpen
            ? "opacity-100 translate-y-0 pointer-events-auto"
            : "opacity-0 -translate-y-2 pointer-events-none"
        )}
      >
        <div className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
          {items.map((item) => (
            <Link
              key={item.id}
              to={item.href}
              onClick={() => setIsOpen(false)}
              className={cn(
                "flex items-center gap-2 px-3 py-2.5 text-sm transition-colors",
                "hover:bg-gray-50 dark:hover:bg-gray-800/50",
                location.pathname === item.href
                  ? "text-[#685AFF] bg-[#685AFF]/5 dark:bg-[#685AFF]/10"
                  : "text-gray-700 dark:text-gray-300"
              )}
            >
              <item.icon className="h-4 w-4 text-gray-500 dark:text-gray-400" />
              {t(item.labelKey, item.labelFallback)}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
