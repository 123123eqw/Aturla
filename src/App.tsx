import { lazy, Suspense, ComponentType, useEffect } from "react";
import { initNokosSearchIndex } from '@/hooks/useNokosSearch';
import { logger } from "@/lib/logger";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { BrowserRouter, Route, Routes, Navigate, useParams, Outlet, useLocation } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import { Toaster as Sonner } from "@/shared/components/ui/sonner";
import { Toaster } from "@/shared/components/ui/toaster";
import { TooltipProvider } from "@/shared/components/ui/tooltip";
import { AuthProvider } from "@/features/auth";
import ErrorBoundary from "@/shared/components/ErrorBoundary";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { NokosErrorBoundary } from "@/features/nokos/components/NokosErrorBoundary";
import NokosSlugResolver from "@/features/nokos/components/NokosSlugResolver";
import { useResourceHints } from "@/hooks/useResourceHints";
import { useLocale } from "@/context/LocaleContext";
import { useCurrency } from "@/context/CurrencyContext";
import { SkipNav } from "@/components/SkipNav";
// posthog is dynamically imported below to keep the dynamic import in main.tsx effective
// useProductRealtimeSync removed — products table realtime disabled (see useRealtimeProducts.ts)

// Eager load only the homepage (most critical route)
import Index from "@/pages/Index";
import OfflinePage from "@/pages/OfflinePage";

// Lazy load Nokos pages (heavy, not needed on initial load)
const NokosHomePage = lazyWithRetry(() => import("@/features/nokos/pages/NokosHomePage").then(m => ({ default: m.NokosHomePage })));
const NokosHistory = lazyWithRetry(() => import("@/features/nokos/pages/NokosHistory").then(m => ({ default: m.NokosHistory })));
const NokosCountryPage = lazyWithRetry(() => import("@/features/nokos/pages/NokosCountryPage").then(m => ({ default: m.NokosCountryPage })));
const NokosServicePage = lazyWithRetry(() => import("@/features/nokos/pages/NokosServicePage").then(m => ({ default: m.NokosServicePage })));
const NokosAppPage = lazyWithRetry(() => import("@/features/nokos/pages/NokosAppPage"));
const NokosAppsPage = lazyWithRetry(() => import("@/features/nokos/pages/NokosAppsPage").then(m => ({ default: m.NokosAppsPage })));
const NokosNegaraPage = lazyWithRetry(() => import("@/features/nokos/pages/NokosNegaraPage").then(m => ({ default: m.NokosNegaraPage })));

// Helper function for lazy loading with retry logic
// Handles chunk loading errors that occur after redeployment (stale cached chunks)
function lazyWithRetry<T extends ComponentType<any>>(
  importFn: () => Promise<{ default: T }>,
  retries = 3,
  delay = 1000
): React.LazyExoticComponent<T> {
  return lazy(() => {
    const tryImport = async (attempt: number): Promise<{ default: T }> => {
      try {
        logger.log(`[LazyLoad] Loading chunk (attempt ${attempt + 1})...`);
        const result = await importFn();
        logger.log('[LazyLoad] Chunk loaded successfully');
        return result;
      } catch (error: any) {
        const isChunkError =
          error?.message?.includes('Loading chunk') ||
          error?.message?.includes('Failed to fetch dynamically imported module') ||
          error?.message?.includes('Importing a module script failed') ||
          error?.message?.includes('error loading dynamically imported module') ||
          error?.name === 'ChunkLoadError';

        if (attempt < retries) {
          logger.warn(`[LazyLoad] Import failed (attempt ${attempt + 1}/${retries}), retrying...`, error?.message);
          await new Promise(resolve => setTimeout(resolve, delay * (attempt + 1)));
          return tryImport(attempt + 1);
        }

        // All retries exhausted - if it's a chunk error, force reload
        if (isChunkError) {
          const RELOAD_KEY = 'zuxop_lazy_reload';
          const lastReload = sessionStorage.getItem(RELOAD_KEY);
          const now = Date.now();

          if (!lastReload || now - parseInt(lastReload, 10) > 10000) {
            sessionStorage.setItem(RELOAD_KEY, now.toString());
            logger.warn('[LazyLoad] Chunk load failed after retries, force reloading...');
            window.location.reload();
          }
        }

        throw error;
      }
    };
    return tryImport(0);
  });
}


// Lazy load secondary pages with retry
const ProductPage = lazyWithRetry(() => import("@/pages/ProductPage"));
const CartPage = lazyWithRetry(() => import("@/pages/CartPage"));
const ProductsPage = lazyWithRetry(() => import("@/pages/ProductsPage"));
// ── ATURLA new pages ──────────────────────────────────────────────────────────
const AturlaOrdersPage = lazyWithRetry(() => import("@/pages/AturlaOrdersPage"));
const AturlaOrderDetailPage = lazyWithRetry(() => import("@/pages/AturlaOrderDetailPage"));
const AturlaAccountPage = lazyWithRetry(() => import("@/pages/AturlaAccountPage"));
const AturlaCategoriesPage = lazyWithRetry(() => import("@/pages/AturlaCategoriesPage"));
const BuketPage = lazyWithRetry(() => import("@/pages/BuketPage"));
const GiftPage = lazyWithRetry(() => import("@/pages/GiftPage"));
const HampersPage = lazyWithRetry(() => import("@/pages/HampersPage"));
const PaperbagPage = lazyWithRetry(() => import("@/pages/PaperbagPage"));
const AkrilikPage = lazyWithRetry(() => import("@/pages/AkrilikPage"));
const CustomBouquetPage = lazyWithRetry(() => import("@/pages/CustomBouquetPage"));
const PreOrderPage = lazyWithRetry(() => import("@/pages/PreOrderPage"));

const LoginPage = lazyWithRetry(() => import("@/pages/LoginPage"));
const RegisterPage = lazyWithRetry(() => import("@/pages/RegisterPage"));
const AuthCallbackPage = lazyWithRetry(() => import("@/pages/AuthCallbackPage"));
const ForgotPasswordPage = lazyWithRetry(() => import("@/pages/ForgotPasswordPage"));
const ResetPasswordPage = lazyWithRetry(() => import("@/pages/ResetPasswordPage"));
const CategoryPage = lazyWithRetry(() => import("@/pages/CategoryPage"));
const CategoriesPage = lazyWithRetry(() => import("@/pages/CategoriesPage"));
const ArticlePage = lazyWithRetry(() => import("@/pages/ArticlePage"));
const ArticlesPage = lazyWithRetry(() => import("@/pages/ArticlesPage"));
const InfoPage = lazyWithRetry(() => import("@/pages/InfoPage"));
const InvoicePage = lazyWithRetry(() => import("@/pages/InvoicePage"));
const InvoiceSearchPage = lazyWithRetry(() => import("@/pages/InvoiceSearchPage"));
const GuestProductAccess = lazyWithRetry(() => import("@/pages/GuestProductAccess"));
const NotFound = lazyWithRetry(() => import("@/pages/NotFound"));
const ComingSoon = lazyWithRetry(() => import("@/pages/ComingSoon"));
const VoucherPage = lazyWithRetry(() => import("@/pages/VoucherPage"));
const MockPaymentPage = lazyWithRetry(() => import("@/pages/MockPaymentPage"));
const JasaPage = lazyWithRetry(() => import("@/pages/JasaPage"));

// New feature pages
const BestSellersPage = lazyWithRetry(() => import("@/pages/BestSellersPage"));
const GiftCardPage = lazyWithRetry(() => import("@/pages/GiftCardPage"));
const DailyCheckinPage = lazyWithRetry(() => import("@/pages/DailyCheckinPage"));

// Policy pages
const TermsPage = lazyWithRetry(() => import("@/pages/TermsPage"));
const PrivacyPage = lazyWithRetry(() => import("@/pages/PrivacyPage"));
const RefundPage = lazyWithRetry(() => import("@/pages/RefundPage"));
const FAQPage = lazyWithRetry(() => import("@/pages/FAQPage"));

// Admin pages
const AdminPage = lazyWithRetry(() => import("@/pages/admin/AdminPage"));
const AdminDashboard = lazyWithRetry(() => import("@/pages/admin/AdminDashboard"));
const AdminAnalytics = lazyWithRetry(() => import("@/pages/admin/AdminAnalytics"));
const AdminProducts = lazyWithRetry(() => import("@/pages/admin/AdminProducts"));
const AdminOrders = lazyWithRetry(() => import("@/pages/admin/AdminOrders"));
const AdminVouchers = lazyWithRetry(() => import("@/pages/admin/AdminVouchers"));
const AdminWithdrawals = lazyWithRetry(() => import("@/pages/admin/AdminWithdrawals"));
const AdminTopups = lazyWithRetry(() => import("@/pages/admin/AdminTopups"));
const AdminCoins = lazyWithRetry(() => import("@/pages/admin/AdminCoins"));
const AdminAffiliate = lazyWithRetry(() => import("@/pages/admin/AdminAffiliate"));
const AdminSystemSettings = lazyWithRetry(() => import("@/pages/admin/AdminSystemSettings"));
const AdminNokosOrders = lazyWithRetry(() => import("@/pages/admin/AdminNokosOrders"));
const AdminReviews = lazyWithRetry(() => import('@/pages/admin/AdminReviews'));
const AdminFlashSale = lazyWithRetry(() => import('@/pages/admin/AdminFlashSale'));
const AdminNewsletter = lazyWithRetry(() => import('@/pages/admin/AdminNewsletter'));
const AdminNotifications = lazyWithRetry(() => import('@/pages/admin/AdminNotifications'));

// Affiliate pages
const AffiliateDashboard = lazyWithRetry(() => import("@/pages/AffiliateDashboard"));
const AffiliateLeaderboard = lazyWithRetry(() => import("@/pages/AffiliateLeaderboard"));
const FlashSalePage = lazyWithRetry(() => import("@/pages/FlashSalePage"));

// Coin Cashback page
const CoinCashbackPage = lazyWithRetry(() => import("@/pages/CoinCashbackPage"));

// New feature pages (v2)
const NewArrivalsPage = lazyWithRetry(() => import("@/pages/NewArrivalsPage"));
const DashboardTickets = lazyWithRetry(() => import("@/pages/dashboard/DashboardTickets"));
const AdminCRM = lazyWithRetry(() => import("@/pages/admin/AdminCRM"));
const AdminFraudDetection = lazyWithRetry(() => import("@/pages/admin/AdminFraudDetection"));
const AdminTickets = lazyWithRetry(() => import("@/pages/admin/AdminTickets"));
const AdminFinance = lazyWithRetry(() => import("@/pages/admin/AdminFinance"));
const AdminKanban = lazyWithRetry(() => import("@/pages/admin/AdminKanban"));
const AdminKnowledgeBase = lazyWithRetry(() => import("@/pages/admin/AdminKnowledgeBase"));
const AdminSearchAnalytics = lazyWithRetry(() => import("@/pages/admin/AdminSearchAnalytics"));
const AdminTeam = lazyWithRetry(() => import("@/pages/admin/AdminTeam"));
const InviteAcceptPage = lazyWithRetry(() => import("@/pages/InviteAcceptPage"));

// How to Order page
const HowToOrderPage = lazyWithRetry(() => import("@/pages/HowToOrderPage"));
// City / location landing pages (GEO SEO)
const CityPage = lazyWithRetry(() => import("@/pages/CityPage"));

const AdvertisePage = lazyWithRetry(() => import("@/pages/AdvertisePage"));

// User Dashboard pages
const DashboardLayout = lazyWithRetry(() => import("@/pages/dashboard/DashboardLayout"));
const DashboardOverview = lazyWithRetry(() => import("@/pages/dashboard/DashboardOverview"));
const DashboardWallet = lazyWithRetry(() => import("@/pages/dashboard/DashboardWallet"));
const TopUpInvoice = lazyWithRetry(() => import("@/pages/dashboard/TopUpInvoice"));
const DashboardOrders = lazyWithRetry(() => import("@/pages/dashboard/DashboardOrders"));
const DashboardAccounts = lazyWithRetry(() => import("@/pages/dashboard/DashboardAccounts"));
const DashboardAffiliate = lazyWithRetry(() => import("@/pages/dashboard/DashboardAffiliate"));
const DashboardWithdraw = lazyWithRetry(() => import("@/pages/dashboard/DashboardWithdraw"));
const DashboardProfile = lazyWithRetry(() => import("@/pages/dashboard/DashboardProfile"));
const DashboardCoins = lazyWithRetry(() => import("@/pages/dashboard/DashboardCoins"));
const DashboardNotifications = lazyWithRetry(() => import("@/pages/dashboard/DashboardNotifications"));
const DashboardCheckin = lazyWithRetry(() => import("@/pages/dashboard/DashboardCheckin"));

// Non-critical UI components (lazy-loaded to reduce initial bundle)
const OfflineBanner = lazyWithRetry(() => import("@/components/pwa/OfflineBanner"));
const UpdatePrompt = lazyWithRetry(() => import("@/components/pwa/UpdatePrompt"));


// QueryClient di-import dari @/lib/queryClient — satu sumber kebenaran.
// Semua hooks (usePrefetch, useProducts, dll) share instance yang sama.

/**
 * Main Application Component
 * Providers are composed here for clean separation of concerns
 */
// Component to initialize resource hints inside Router context
const ResourceHintsInit = () => {
  useResourceHints();
  // NOTE: useProductRealtimeSync removed — products table was removed from Supabase
  // Realtime publication because it caused 82% database load (1M+ queries/day).
  // Product data freshness is handled by React Query staleTime + explicit invalidation.

  // PERF: Defer nokos search index (300KB catalog_full) until after first paint.
  // On homepage, this fetch is only needed when user starts typing in search.
  // Deferring to idle callback ensures it never competes with LCP resources.
  useEffect(() => {
    // Only pre-warm on pages where nokos search is relevant.
    // Homepage: defer 5s to idle — search index not needed until user types.
    // Nokos pages: load immediately.
    const isNokosPage = window.location.pathname.includes('/nokos');
    if (isNokosPage) {
      initNokosSearchIndex();
      return;
    }
    // Homepage & other pages: defer via idle callback so it doesn't block LCP
    let handle: ReturnType<typeof setTimeout> | null = null;
    if ('requestIdleCallback' in window) {
      const id = (window as any).requestIdleCallback(
        () => { initNokosSearchIndex(); },
        { timeout: 5000 }
      );
      return () => (window as any).cancelIdleCallback(id);
    } else {
      handle = setTimeout(() => { initNokosSearchIndex(); }, 5000);
      return () => { if (handle) clearTimeout(handle); };
    }
  }, []);

  const location = useLocation();
  useEffect(() => {
    import("@/lib/posthog").then(({ posthog }) => {
      posthog.capture('$pageview');
    });
  }, [location.pathname]);

  return null;
};

// Locale wrapper to sync URL locale with app state
const LOCALE_CURRENCY_MAP: Record<string, string> = { id: 'IDR', en: 'USD', ms: 'MYR' };

const LocaleWrapper = () => {
  const { locale: urlLocale } = useParams<{ locale: string }>();
  const { locale, setLocale } = useLocale();
  const { setCurrency } = useCurrency();

  useEffect(() => {
    if (urlLocale && ['id', 'en', 'ms'].includes(urlLocale) && urlLocale !== locale) {
      setLocale(urlLocale);
      const savedCurrency = localStorage.getItem('zuxop_currency');
      if (!savedCurrency) {
        setCurrency(LOCALE_CURRENCY_MAP[urlLocale] || 'IDR');
      }
    }
  }, [urlLocale, locale, setLocale, setCurrency]);

  return <Outlet />;
};

// Component to redirect non-locale paths to locale-prefixed paths.
// Root "/" serves the Index page directly (SEO: Googlebot crawls non-prefixed
// canonical URLs from sitemap and needs immediate HTML content, not redirects).
// For all other non-locale paths we do a client-side redirect to /id/ prefix.
//
// FIX (blank-page bug): previous implementation used a `useRef` flag that
// persisted across re-mounts in React 18 StrictMode and could leave the
// component returning `null` (blank) on subsequent navigations from the
// homepage. It also accessed `window.location.hash` directly during render
// (unsafe under SSR/hydration) and shadowed `path`/`search`/`hash` locals
// from `location` — easy to break and impossible to reason about.
//
// This rewrite:
//   * Uses the React Router `location` object for ALL pathname/search/hash
//     reads (no `window.location` during render).
//   * Renders a `<Navigate>` declaratively. React Router handles dedup so
//     there's no infinite-loop risk: if we're already on the locale-prefixed
//     URL the redirect is a no-op.
//   * Special-cases the OAuth hash (`access_token`) — never redirect while
//     Supabase is extracting the tokens from the URL fragment.
//   * SEO: root `/` still renders `<Index />` directly so Googlebot gets HTML.
const LocaleRedirect = () => {
  const { locale } = useLocale();
  const location = useLocation();

  // Root path "/" → render Index directly (no JS redirect for SEO).
  if (location.pathname === '/' || location.pathname === '') {
    return <Index />;
  }

  // Already on a locale-prefixed path — nothing to do. This route shouldn't
  // even match (the catch-all locale route does), but defend in depth.
  const firstSegment = location.pathname.split('/')[1];
  if (firstSegment === 'id' || firstSegment === 'en' || firstSegment === 'ms') {
    return null;
  }

  // OAuth callback: URL hash contains access_token — Supabase needs to read
  // it. Don't redirect, otherwise the hash is lost.
  if (location.hash && location.hash.includes('access_token')) {
    return null;
  }

  // Build the locale-prefixed target. `useNavigate` + `replace` would also
  // work but `<Navigate>` is the idiomatic React Router pattern and handles
  // the redirect synchronously during render — no flash of blank content.
  const safeLocale = (locale === 'en' || locale === 'ms') ? locale : 'id';
  const targetPath = `/${safeLocale}${location.pathname}${location.search}${location.hash}`;

  return <Navigate to={targetPath} replace />;
};

const App = () => {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <SkipNav />
              <ResourceHintsInit />
              {import.meta.env.PROD && <Analytics />}
              <ErrorBoundary>
                <Suspense fallback={null}>
                  <Routes>
                    {/* Root redirect to detected locale */}
                    <Route path="/" element={<LocaleRedirect />} />

                    {/* Non-locale routes - redirect to locale-prefixed */}
                    <Route path="/products" element={<LocaleRedirect />} />
                    <Route path="/product/:slug" element={<LocaleRedirect />} />
                    <Route path="/cart" element={<LocaleRedirect />} />

                    {/* ATURLA category short-paths */}
                    <Route path="/buket" element={<LocaleRedirect />} />
                    <Route path="/buket/:slug" element={<LocaleRedirect />} />
                    <Route path="/gift" element={<LocaleRedirect />} />
                    <Route path="/hampers" element={<LocaleRedirect />} />
                    <Route path="/paperbag" element={<LocaleRedirect />} />
                    <Route path="/akrilik" element={<LocaleRedirect />} />
                    <Route path="/custom-bouquet" element={<LocaleRedirect />} />
                    <Route path="/pre-order" element={<LocaleRedirect />} />
                    <Route path="/account" element={<LocaleRedirect />} />
                    <Route path="/orders" element={<LocaleRedirect />} />
                    <Route path="/invoice" element={<LocaleRedirect />} />
                    <Route path="/invoice/:code" element={<LocaleRedirect />} />
                    <Route path="/access/:token" element={<LocaleRedirect />} />
                    <Route path="/login" element={<LocaleRedirect />} />
                    <Route path="/register" element={<LocaleRedirect />} />
                    <Route path="/auth/callback" element={<AuthCallbackPage />} />
                    <Route path="/forgot-password" element={<LocaleRedirect />} />
                    <Route path="/reset-password" element={<LocaleRedirect />} />
                    <Route path="/category/:slug" element={<LocaleRedirect />} />
                    <Route path="/categories" element={<LocaleRedirect />} />
                    <Route path="/articles" element={<LocaleRedirect />} />
                    <Route path="/article/:slug" element={<LocaleRedirect />} />
                    <Route path="/voucher" element={<LocaleRedirect />} />
                    <Route path="/jasa" element={<LocaleRedirect />} />
                    <Route path="/mock-payment" element={<LocaleRedirect />} />
                    <Route path="/terms" element={<LocaleRedirect />} />
                    <Route path="/privacy" element={<LocaleRedirect />} />
                    <Route path="/refund" element={<LocaleRedirect />} />
                    <Route path="/faq" element={<LocaleRedirect />} />
                    <Route path="/coin-cashback" element={<LocaleRedirect />} />
                    <Route path="/sale" element={<LocaleRedirect />} />
                    <Route path="/cara-order" element={<LocaleRedirect />} />
                    <Route path="/lokasi/:citySlug" element={<LocaleRedirect />} />
                    <Route path="/nokos" element={<LocaleRedirect />} />
                    <Route path="/nokos/*" element={<LocaleRedirect />} />
                    <Route path="/best-sellers" element={<LocaleRedirect />} />
                    <Route path="/new-arrivals" element={<LocaleRedirect />} />
                    <Route path="/gift-card" element={<LocaleRedirect />} />
                    <Route path="/daily-checkin" element={<LocaleRedirect />} />
                    <Route path="/affiliate" element={<LocaleRedirect />} />
                    <Route path="/affiliate/*" element={<LocaleRedirect />} />
                    <Route path="/advertise" element={<LocaleRedirect />} />
                    <Route path="/invite/:token" element={<LocaleRedirect />} />
                    <Route path="/dashboard" element={<LocaleRedirect />} />
                    <Route path="/dashboard/*" element={<LocaleRedirect />} />
                    <Route path="/admin" element={<LocaleRedirect />} />
                    <Route path="/admin/*" element={<LocaleRedirect />} />

                    {/* Locale-prefixed routes */}
                    <Route path="/:locale/*" element={<LocaleWrapper />}>
                      {/* Public Routes */}
                      <Route index element={<Index />} />
                      <Route path="products" element={<ProductsPage />} />
                      <Route path="product/:slug" element={<ProductPage />} />
                      <Route path="cart" element={<CartPage />} />
                      <Route path="invoice" element={<InvoiceSearchPage />} />
                      <Route path="invoice/:code" element={<InvoicePage />} />
                      <Route path="access/:token" element={<GuestProductAccess />} />
                      <Route path="login" element={<LoginPage />} />
                      <Route path="register" element={<RegisterPage />} />
                      <Route path="auth/callback" element={<AuthCallbackPage />} />
                      <Route path="forgot-password" element={<ForgotPasswordPage />} />
                      <Route path="reset-password" element={<ResetPasswordPage />} />
                      <Route path="category/:slug" element={<CategoryPage />} />
                      <Route path="categories" element={<CategoriesPage />} />
                      <Route path="articles" element={<ArticlesPage />} />
                      <Route path="article/:slug" element={<ArticlePage />} />
                      <Route path="voucher" element={<VoucherPage />} />
                      <Route path="jasa" element={<JasaPage />} />
                      <Route path="mock-payment" element={<MockPaymentPage />} />

                      {/* Policy pages */}
                      <Route path="terms" element={<TermsPage />} />
                      <Route path="privacy" element={<PrivacyPage />} />
                      <Route path="refund" element={<RefundPage />} />
                      <Route path="faq" element={<FAQPage />} />

                      {/* Coin Routes */}
                      <Route path="coin-cashback" element={<CoinCashbackPage />} />

                      {/* Flash Sale Route */}
                      <Route path="sale" element={<FlashSalePage />} />

                      {/* How to Order Route */}
                      <Route path="cara-order" element={<HowToOrderPage />} />
                      <Route path="lokasi/:citySlug" element={<CityPage />} />
                      <Route path="advertise" element={<AdvertisePage />} />
                      <Route path="invite/:token" element={<InviteAcceptPage />} />

                      {/* New Feature Routes */}
                      <Route path="best-sellers" element={<BestSellersPage />} />
                      <Route path="new-arrivals" element={<NewArrivalsPage />} />
                      <Route path="gift-card" element={<GiftCardPage />} />
                      <Route path="daily-checkin" element={<DailyCheckinPage />} />

                      {/* ── ATURLA Product Category Routes ─────────────── */}
                      <Route path="buket" element={<BuketPage />} />
                      <Route path="buket/:slug" element={<BuketPage />} />
                      <Route path="gift" element={<GiftPage />} />
                      <Route path="gift/:slug" element={<GiftPage />} />
                      <Route path="hampers" element={<HampersPage />} />
                      <Route path="hampers/:slug" element={<HampersPage />} />
                      <Route path="paperbag" element={<PaperbagPage />} />
                      <Route path="paperbag/:slug" element={<PaperbagPage />} />
                      <Route path="akrilik" element={<AkrilikPage />} />
                      <Route path="akrilik/:slug" element={<AkrilikPage />} />
                      <Route path="custom-bouquet" element={<CustomBouquetPage />} />
                      <Route path="pre-order" element={<PreOrderPage />} />
                      <Route path="categories" element={<AturlaCategoriesPage />} />

                      {/* ── ATURLA Account Routes ──────────────────────── */}
                      <Route path="account" element={<AturlaAccountPage />} />
                      <Route path="orders" element={<AturlaOrdersPage />} />
                      <Route path="orders/:code" element={<AturlaOrderDetailPage />} />

                      {/* Nokos (Virtual Number) Routes - Fresh Implementation */}
                      <Route path="nokos" element={<NokosErrorBoundary><NokosHomePage /></NokosErrorBoundary>} />
                      <Route path="nokos/apps" element={<NokosErrorBoundary><NokosAppsPage /></NokosErrorBoundary>} />
                      <Route path="nokos/negara" element={<NokosErrorBoundary><NokosNegaraPage /></NokosErrorBoundary>} />
                      {/* Country detail page — canonical URL is `/nokos/negara/:countrySlug`.
                         This is hit by the country grid cards. The bare `/nokos/:slug`
                         still resolves via `NokosSlugResolver` (for app/country disambiguation
                         from search results). */}
                      <Route path="nokos/negara/:countrySlug" element={<NokosErrorBoundary><NokosCountryPage /></NokosErrorBoundary>} />
                      <Route path="nokos/layanan/:serviceSlug" element={<NokosErrorBoundary><NokosServicePage /></NokosErrorBoundary>} />
                      <Route path="nokos/riwayat" element={<ProtectedRoute><NokosErrorBoundary><NokosHistory /></NokosErrorBoundary></ProtectedRoute>} />
                      <Route path="nokos/:countrySlug/:serviceSlug" element={<NokosErrorBoundary><NokosServicePage /></NokosErrorBoundary>} />
                      <Route path="nokos/:countrySlug" element={<NokosErrorBoundary><NokosSlugResolver /></NokosErrorBoundary>} />

                      {/* Affiliate Routes - Single menu /affiliate */}
                      <Route path="affiliate" element={<AffiliateDashboard />} />
                      <Route path="affiliate/leaderboard" element={<AffiliateLeaderboard />} />

                      {/* User Dashboard Routes */}
                      <Route path="dashboard" element={<DashboardLayout />}>
                        <Route index element={<AturlaAccountPage />} />
                        <Route path="wallet" element={<DashboardWallet />} />
                        <Route path="topup-invoice/:id" element={<TopUpInvoice />} />
                        <Route path="orders" element={<AturlaOrdersPage />} />
                        <Route path="orders/:code" element={<AturlaOrderDetailPage />} />
                        <Route path="accounts" element={<DashboardAccounts />} />
                        <Route path="affiliate" element={<DashboardAffiliate />} />
                        <Route path="leaderboard" element={<AffiliateLeaderboard />} />
                        <Route path="withdraw" element={<DashboardWithdraw />} />
                        <Route path="profile" element={<DashboardProfile />} />
                        <Route path="coins" element={<DashboardCoins />} />
                        <Route path="checkin" element={<DashboardCheckin />} />
                        <Route path="tickets" element={<DashboardTickets />} />
                        <Route path="notifications" element={<DashboardNotifications />} />
                      </Route>

                      {/* Admin Routes — wrapped in ErrorBoundary for route-level isolation */}
                      <Route path="admin" element={<ErrorBoundary><AdminPage /></ErrorBoundary>}>
                        <Route index element={<ErrorBoundary><AdminDashboard /></ErrorBoundary>} />
                        <Route path="analytics" element={<ErrorBoundary><AdminAnalytics /></ErrorBoundary>} />
                        <Route path="products" element={<ErrorBoundary><AdminProducts /></ErrorBoundary>} />
                        <Route path="orders" element={<ErrorBoundary><AdminOrders /></ErrorBoundary>} />
                        <Route path="vouchers" element={<ErrorBoundary><AdminVouchers /></ErrorBoundary>} />
                        <Route path="withdrawals" element={<ErrorBoundary><AdminWithdrawals /></ErrorBoundary>} />
                        <Route path="topups" element={<ErrorBoundary><AdminTopups /></ErrorBoundary>} />
                        <Route path="coins" element={<ErrorBoundary><AdminCoins /></ErrorBoundary>} />
                        <Route path="affiliate" element={<ErrorBoundary><AdminAffiliate /></ErrorBoundary>} />
                        <Route path="nokos" element={<ErrorBoundary><AdminNokosOrders /></ErrorBoundary>} />
                        <Route path="reviews" element={<ErrorBoundary><AdminReviews /></ErrorBoundary>} />
                        <Route path="settings" element={<ErrorBoundary><AdminSystemSettings /></ErrorBoundary>} />
                        <Route path="flash-sale" element={<ErrorBoundary><AdminFlashSale /></ErrorBoundary>} />
                        <Route path="newsletter" element={<ErrorBoundary><AdminNewsletter /></ErrorBoundary>} />
                        <Route path="notifications" element={<ErrorBoundary><AdminNotifications /></ErrorBoundary>} />
                        <Route path="crm" element={<ErrorBoundary><AdminCRM /></ErrorBoundary>} />
                        <Route path="fraud" element={<ErrorBoundary><AdminFraudDetection /></ErrorBoundary>} />
                        <Route path="tickets" element={<ErrorBoundary><AdminTickets /></ErrorBoundary>} />
                        <Route path="finance" element={<ErrorBoundary><AdminFinance /></ErrorBoundary>} />
                        <Route path="kanban" element={<ErrorBoundary><AdminKanban /></ErrorBoundary>} />
                        <Route path="knowledge-base" element={<ErrorBoundary><AdminKnowledgeBase /></ErrorBoundary>} />
                        <Route path="search-analytics" element={<ErrorBoundary><AdminSearchAnalytics /></ErrorBoundary>} />
                        <Route path="team" element={<ErrorBoundary><AdminTeam /></ErrorBoundary>} />
                      </Route>

                      {/* Catch-all 404 within locale */}
                      <Route path="*" element={<NotFound />} />
                    </Route>

                    {/* Non-locale routes (utility pages) */}
                    <Route path="/offline" element={<OfflinePage />} />

                    {/* Catch-all 404 for non-matching paths */}
                    <Route path="*" element={<Navigate to="/id" replace />} />
                  </Routes>
                </Suspense>
              </ErrorBoundary>
              {/* Non-critical UI loaded lazily */}
              <Suspense fallback={null}>
                <OfflineBanner />
                <UpdatePrompt />
              </Suspense>
            </BrowserRouter>
          </TooltipProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
};

export default App;
