import { useState, useEffect, useRef, useMemo, lazy, Suspense } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search, ShoppingCart, X, Menu, LogOut, LayoutDashboard, User, Moon, Sun, Heart } from "lucide-react";
import { useAuth } from "@/features/auth";
import { useStore } from "@/store/useStore";
import { supabase } from "@/lib/supabase";
import { cn } from "@/shared/utils";
import { MobileMenu } from "./navbar";
import { useDebounce } from "@/hooks";
import { useLocale } from "@/context/LocaleContext";

const NotificationBell = lazy(() =>
  import("@/components/ui/NotificationBell").then((m) => ({ default: m.NotificationBell }))
);

type SearchProduct = { id: string; name: string; slug: string; category: string; logo: string | null };

async function fetchHeaderSearchProducts(): Promise<SearchProduct[]> {
  const { data, error } = await supabase
    .from("products")
    .select("id, name, slug, category, logo")
    .eq("is_active", true)
    .order("name", { ascending: true });
  if (error) throw error;
  return (data || []) as SearchProduct[];
}

function useTheme() {
  const [theme, setTheme] = useState(() => {
    if (typeof window !== "undefined") return localStorage.getItem("aturla-theme") || "light";
    return "light";
  });
  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(theme);
    localStorage.setItem("aturla-theme", theme);
  }, [theme]);
  const toggleTheme = () => setTheme((p) => (p === "light" ? "dark" : "light"));
  return { theme, toggleTheme };
}

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { user, profile, signOut, isAdmin } = useAuth();
  const { locale } = useLocale();
  const base = `/${locale}`;

  const NAV_LINKS = [
    { href: `${base}`, label: "Beranda" },
    { href: `${base}/products`, label: "Shop" },
    { href: `${base}/custom-bouquet`, label: "Custom Bouquet" },
    { href: `${base}/pre-order`, label: "Pre Order" },
    { href: `${base}/gallery`, label: "Galeri" },
    { href: `${base}/about`, label: "Tentang Kami" },
    { href: `${base}/contact`, label: "Kontak" },
  ];

  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [search, setSearch] = useState("");

  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const cart = useStore((s) => s.cart);

  const displayName = profile?.name || user?.user_metadata?.name || user?.user_metadata?.full_name || user?.email?.split("@")[0] || "User";
  const displayEmail = profile?.email || user?.email || "";
  const avatarUrl = profile?.avatar_url || user?.user_metadata?.avatar_url;
  const userInitial = (displayName || "U").charAt(0).toUpperCase();

  const { data: searchProducts = [] } = useQuery<SearchProduct[]>({
    queryKey: ["header", "search-products"],
    queryFn: fetchHeaderSearchProducts,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });

  const debouncedSearch = useDebounce(search, 120);
  const searchResults = useMemo(
    () => debouncedSearch.trim()
      ? searchProducts.filter((p) =>
        p.name.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
        p.category.toLowerCase().includes(debouncedSearch.toLowerCase())
      ).slice(0, 6)
      : [],
    [debouncedSearch, searchProducts]
  );

  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) setUserMenuOpen(false);
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchOpen(false); setSearch("");
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (searchOpen) setTimeout(() => searchInputRef.current?.focus(), 80);
  }, [searchOpen]);

  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (e.key === "Escape" && searchOpen) { setSearchOpen(false); setSearch(""); }
    };
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, [searchOpen]);

  const handleLogout = async () => {
    await signOut();
    setUserMenuOpen(false);
    window.location.href = "/";
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (search.trim()) {
      navigate(`${base}/products?search=${encodeURIComponent(search.trim())}`);
      setSearchOpen(false); setSearch("");
    }
  };

  const isNavActive = (href: string) => {
    const isHome = href === base || href === `${base}/`;
    if (isHome) return location.pathname === base || location.pathname === `${base}/`;
    return location.pathname.startsWith(href);
  };

  return (
    <>
      <header
        className={cn(
          "fixed top-0 left-0 right-0 z-[1000] transition-all duration-300",
          scrolled
            ? "bg-white/97 dark:bg-stone-900/97 backdrop-blur-xl shadow-sm border-b border-rose-100/60 dark:border-stone-800/80"
            : "bg-white/95 dark:bg-stone-900/95 backdrop-blur-md"
        )}
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="container flex items-center justify-between h-16 gap-4">

          {/* ── Logo ── */}
          <Link to={base} className="flex-shrink-0 group" aria-label="Aturla">
            <span className="font-display text-[1.25rem] font-bold tracking-[0.18em] text-stone-800 dark:text-stone-100 group-hover:text-[#C8796A] transition-colors">
              ATURLA
            </span>
          </Link>

          {/* ── Desktop / Tablet Nav — visible from xl (1280px) up ── */}
          <nav className="hidden xl:flex items-center gap-0 flex-1 justify-center">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                to={item.href}
                className={cn(
                  "px-2.5 py-2 text-[13px] font-medium rounded-lg transition-colors whitespace-nowrap",
                  isNavActive(item.href)
                    ? "text-[#C8796A]"
                    : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100"
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* ── Right Actions ── */}
          <div className="flex items-center gap-0.5 flex-shrink-0">

            {/* Search */}
            <div ref={searchContainerRef} className="relative">
              {searchOpen ? (
                <form onSubmit={handleSearch} className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari buket..."
                    autoComplete="off"
                    className="pl-9 pr-8 py-2 text-sm rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#C8796A]/30 w-44 sm:w-52 transition-all"
                  />
                  <button type="button" onClick={() => { setSearchOpen(false); setSearch(""); }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600">
                    <X className="h-3.5 w-3.5" />
                  </button>
                  {/* Dropdown results */}
                  {debouncedSearch.trim() && (
                    <div className="absolute top-full mt-1.5 left-0 w-72 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden z-50">
                      {searchResults.length > 0 ? searchResults.map((p) => (
                        <Link key={p.id} to={`${base}/product/${p.slug}`}
                          onClick={() => { setSearchOpen(false); setSearch(""); }}
                          className="flex items-center gap-3 px-4 py-2.5 hover:bg-rose-50 dark:hover:bg-stone-800 transition-colors border-b border-stone-100 dark:border-stone-800/50 last:border-0">
                          <img src={p.logo || `/images/products/${p.slug}.webp`} alt={p.name} width={32} height={32}
                            className="w-8 h-8 rounded-lg object-cover flex-shrink-0 bg-rose-50"
                            onError={(e) => { (e.target as HTMLImageElement).src = "/images/bouquets/placeholder.webp"; }} />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-stone-900 dark:text-stone-100 truncate">{p.name}</p>
                            <p className="text-xs text-stone-500 truncate">{p.category}</p>
                          </div>
                        </Link>
                      )) : (
                        <div className="px-4 py-5 text-center">
                          <p className="text-sm text-stone-500">Tidak ada hasil untuk "{debouncedSearch}"</p>
                          <Link to={`${base}/products?search=${encodeURIComponent(debouncedSearch.trim())}`}
                            onClick={() => { setSearchOpen(false); setSearch(""); }}
                            className="text-xs text-[#C8796A] hover:underline mt-1 block">
                            Cari semua produk →
                          </Link>
                        </div>
                      )}
                    </div>
                  )}
                </form>
              ) : (
                <button onClick={() => setSearchOpen(true)}
                  className="p-2 text-stone-600 dark:text-stone-400 hover:text-[#C8796A] hover:bg-rose-50 dark:hover:bg-stone-800 rounded-xl transition-all"
                  aria-label="Cari produk">
                  <Search className="h-[18px] w-[18px]" />
                </button>
              )}
            </div>

            {/* Wishlist */}
            <Link to={`${base}/wishlist`}
              className="p-2 text-stone-600 dark:text-stone-400 hover:text-[#C8796A] hover:bg-rose-50 dark:hover:bg-stone-800 rounded-xl transition-all"
              aria-label="Wishlist">
              <Heart className="h-[18px] w-[18px]" />
            </Link>

            {/* Cart */}
            <Link to={`${base}/cart`}
              className="relative p-2 text-stone-600 dark:text-stone-400 hover:text-[#C8796A] hover:bg-rose-50 dark:hover:bg-stone-800 rounded-xl transition-all"
              aria-label={`Keranjang (${cart.length})`}>
              <ShoppingCart className="h-[18px] w-[18px]" />
              {cart.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-0.5 rounded-full bg-[#C8796A] text-[9px] font-bold flex items-center justify-center text-white leading-none">
                  {cart.length}
                </span>
              )}
            </Link>

            {/* Notification bell */}
            {user && (
              <Suspense fallback={null}>
                <NotificationBell userId={user.id} />
              </Suspense>
            )}

            {/* Theme toggle — only xl+ */}
            <button onClick={toggleTheme}
              className="hidden xl:flex p-2 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors ml-0.5"
              title={theme === "dark" ? "Mode Terang" : "Mode Gelap"}>
              {theme === "dark"
                ? <Moon className="h-4 w-4 text-stone-400" />
                : <Sun className="h-4 w-4 text-amber-500" />}
            </button>

            {/* Auth — Desktop xl+ */}
            {!user ? (
              <div className="hidden xl:flex items-center gap-1.5 ml-1">
                <Link to={`${base}/login`}
                  className="px-3 py-2 text-sm font-medium text-stone-700 dark:text-stone-300 hover:text-[#C8796A] transition-colors">
                  Masuk
                </Link>
                <Link to={`${base}/register`}
                  className="px-4 py-2 text-sm font-semibold rounded-xl bg-[#C8796A] text-white hover:bg-[#b86a5b] shadow-sm hover:shadow-md transition-all">
                  Daftar
                </Link>
              </div>
            ) : (
              <div ref={userMenuRef} className="relative hidden xl:block ml-1">
                <button onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 hover:border-[#C8796A]/40 transition-all">
                  <div className="w-6 h-6 rounded-full bg-[#C8796A] flex items-center justify-center text-white font-semibold text-xs overflow-hidden flex-shrink-0">
                    {avatarUrl
                      ? <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" loading="lazy" />
                      : userInitial}
                  </div>
                  <span className="text-sm font-medium text-stone-800 dark:text-stone-100 max-w-[80px] truncate">{displayName}</span>
                </button>
                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-52 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden z-50 animate-fade-in">
                    <div className="px-4 py-3 bg-rose-50/50 dark:bg-stone-800 border-b border-stone-100 dark:border-stone-800">
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">{displayName}</p>
                      <p className="text-xs text-stone-500 truncate">{displayEmail}</p>
                    </div>
                    <div className="py-1">
                      {isAdmin && (
                        <Link to={`${base}/admin`} onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 dark:text-stone-300 hover:bg-rose-50 dark:hover:bg-stone-800 transition-colors">
                          <LayoutDashboard className="h-4 w-4 text-[#C8796A]" /> Admin Panel
                        </Link>
                      )}
                      <Link to={`${base}/dashboard`} onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 dark:text-stone-300 hover:bg-rose-50 dark:hover:bg-stone-800 transition-colors">
                        <User className="h-4 w-4 text-[#C8796A]" /> Pesanan Saya
                      </Link>
                    </div>
                    <div className="border-t border-stone-100 dark:border-stone-800">
                      <button onClick={handleLogout}
                        className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
                        <LogOut className="h-4 w-4" /> Keluar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Hamburger — below xl */}
            <button onClick={() => setMenuOpen(true)}
              className="xl:hidden p-2 text-stone-700 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 hover:bg-rose-100 dark:hover:bg-stone-700 rounded-xl transition-all ml-0.5"
              aria-label="Buka menu">
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Drawer */}
      <MobileMenu
        isOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
        user={user}
        profile={profile}
        isAdmin={isAdmin}
        walletBalance={0}
        coinBalance={0}
        onLogout={handleLogout}
      />
    </>
  );
}
