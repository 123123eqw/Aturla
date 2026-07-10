import { Link, useLocation } from "react-router-dom";
import { cn } from "@/shared/utils";
import { Badge } from "@/shared/components/ui/badge";

interface NavItemProps {
  href: string;
  label: string;
  subtitle?: string;
  isNew?: boolean;
  isHot?: boolean;
  highlight?: boolean;
  onClick?: () => void;
}

export function NavItem({
  href,
  label,
  subtitle,
  isNew,
  isHot,
  highlight,
  onClick,
}: NavItemProps) {
  const location = useLocation();

  const isActive =
    location.pathname === href ||
    (href !== "/" && location.pathname.startsWith(href));

  return (
    <Link
      to={href}
      onClick={onClick}
      title={subtitle}
      className={cn(
        "relative px-3 py-2 rounded-xl transition-all duration-200 whitespace-nowrap",
        "hover:-translate-y-0.5",
        isActive
          ? "text-[#685AFF] bg-[#685AFF]/10"
          : highlight
            ? "text-[#685AFF] hover:bg-[#685AFF]/10"
            : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800"
      )}
    >
      <span className="flex items-center gap-1.5">
        <span className="text-sm font-medium leading-none">{label}</span>
        {isHot && (
          <Badge
            variant="destructive"
            className="text-[9px] px-1 py-0 h-3.5 font-bold bg-red-600 text-white hover:bg-red-600 border-transparent"
          >
            Hot
          </Badge>
        )}
        {isNew && !isHot && (
          <Badge
            variant="secondary"
            className="text-[9px] px-1 py-0 h-3.5 font-bold bg-emerald-600 text-white hover:bg-emerald-600 border-transparent"
          >
            Baru
          </Badge>
        )}
      </span>
      {isActive && (
        <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#685AFF]" />
      )}
    </Link>
  );
}
