import { useState, useEffect } from 'react';
import { Link, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '@/features/auth';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard, ShoppingBag, Key, ArrowDownToLine, User, Menu, X,
  LogOut, ChevronRight, Store, ExternalLink, Loader2, Trophy, CreditCard,
  Coins, Bell, MessageCircle, Users, CalendarCheck, Wallet,
  Package,
} from 'lucide-react';

// ── Menu groups dengan kategori ───────────────────────────────────────────────
interface NavItem { path: string; icon: React.ElementType; labelKey: string; exact?: boolean }

const GROUPS: { key: string; label: string; items: NavItem[] }[] = [
  {
    key: 'home',
    label: 'Beranda',
    items: [
      { path: '/dashboard', icon: LayoutDashboard, labelKey: 'dashboard.overview', exact: true },
      { path: '/dashboard/notifications', icon: Bell, labelKey: 'dashboard.notifications' },
      { path: '/dashboard/checkin', icon: CalendarCheck, labelKey: 'dashboard.checkin' },
    ],
  },
  {
    key: 'finance',
    label: 'Keuangan',
    items: [
      { path: '/dashboard/wallet', icon: CreditCard, labelKey: 'dashboard.wallet' },
      { path: '/dashboard/coins', icon: Coins, labelKey: 'dashboard.coins' },
      { path: '/dashboard/withdraw', icon: ArrowDownToLine, labelKey: 'dashboard.withdraw' },
    ],
  },
  {
    key: 'orders',
    label: 'Pesanan',
    items: [
      { path: '/dashboard/orders', icon: ShoppingBag, labelKey: 'dashboard.orders' },
      { path: '/dashboard/accounts', icon: Key, labelKey: 'dashboard.accounts' },
      { path: '/dashboard/tickets', icon: MessageCircle, labelKey: 'dashboard.tickets' },
    ],
  },
  {
    key: 'community',
    label: 'Komunitas',
    items: [
      { path: '/dashboard/affiliate', icon: Users, labelKey: 'dashboard.affiliate' },
      { path: '/dashboard/leaderboard', icon: Trophy, labelKey: 'dashboard.leaderboard' },
    ],
  },
];

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { locale } = useParams<{ locale: string }>();
  const { user, profile, loading, signOut } = useAuth();
  const { t } = useTranslation();

  // Locale prefix untuk link
  const lp = locale ? `/${locale}` : '';
  const lk = (path: string) => `${lp}${path}`;

  // Force light mode on user dashboard too
  useEffect(() => {
    const root = document.documentElement;
    const prev = localStorage.getItem('theme') ?? 'light';
    root.classList.remove('dark');
    root.classList.add('light');
    return () => {
      root.classList.remove('light', 'dark');
      root.classList.add(prev);
    };
  }, []);

  useEffect(() => {
    if (!loading && !user) navigate(`${lp}/login?redirect=/dashboard`);
  }, [user, loading, navigate, lp]);

  const isActive = (path: string, exact?: boolean) => {
    const full = lk(path);
    if (exact) return location.pathname === full || location.pathname === `${full}/`;
    return location.pathname.startsWith(full);
  };

  const isGroupActive = (items: NavItem[]) => items.some(i => isActive(i.path, i.exact));

  const handleSignOut = async () => { await signOut(); navigate('/'); };
  const close = () => setSidebarOpen(false);

  const initial = (profile?.name?.charAt(0) || user?.email?.charAt(0) || 'U').toUpperCase();

  // Active page title for topbar
  const activeLabel = GROUPS.flatMap(g => g.items)
    .find(i => isActive(i.path, i.exact));

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-primary to-violet-700 flex items-center justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-white" />
          </div>
          <p className="text-sm text-slate-500">Loading...</p>
        </div>
      </div>
    );
  }
  if (!user) return null;

  // ── Sidebar content ───────────────────────────────────────────────────────
  const sidebar = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 overflow-hidden">

      {/* Logo */}
      <div className="h-14 flex items-center justify-between px-4 border-b border-slate-100 flex-shrink-0">
        <Link to={lk('/')} className="flex items-center gap-2.5" onClick={close}>
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-violet-700 flex items-center justify-center shadow-md shadow-primary/20">
            <Store className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 leading-none">Zuxop</p>
            <p className="text-[10px] text-slate-400 leading-none mt-0.5">My Account</p>
          </div>
        </Link>
        <button onClick={close} className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100 transition-colors">
          <X className="w-4 h-4 text-slate-400" />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 px-3 min-h-0">
        {GROUPS.map((group, gi) => (
          <div key={group.key} className={gi > 0 ? 'mt-4' : ''}>
            {/* Category label */}
            <p className="px-3 mb-1 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map(item => {
                const Icon = item.icon;
                const active = isActive(item.path, item.exact);
                return (
                  <Link
                    key={item.path}
                    to={lk(item.path)}
                    onClick={close}
                    className={`group flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${active
                      ? 'bg-primary text-white shadow-sm shadow-primary/20'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                  >
                    <Icon className={`w-4 h-4 flex-shrink-0 ${active ? 'text-white' : 'text-slate-400 group-hover:text-slate-600'}`} />
                    <span className="flex-1 truncate">{t(item.labelKey)}</span>
                    {active && <ChevronRight className="w-3.5 h-3.5 text-white/70 flex-shrink-0" />}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}

        {/* Divider */}
        <div className="my-4 border-t border-slate-100" />

        {/* Akun & Profile */}
        <div>
          <p className="px-3 mb-1 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Akun</p>
          <div className="space-y-0.5">
            <Link
              to={lk('/dashboard/profile')}
              onClick={close}
              className={`group flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${isActive('/dashboard/profile')
                ? 'bg-primary text-white shadow-sm shadow-primary/20'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
            >
              <User className={`w-4 h-4 flex-shrink-0 ${isActive('/dashboard/profile') ? 'text-white' : 'text-slate-400 group-hover:text-slate-600'}`} />
              <span className="flex-1 truncate">{t('dashboard.profile')}</span>
              {isActive('/dashboard/profile') && <ChevronRight className="w-3.5 h-3.5 text-white/70" />}
            </Link>
            <Link
              to={lk('/products')}
              onClick={close}
              className="group flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-all"
            >
              <ShoppingBag className="w-4 h-4 flex-shrink-0 text-slate-400 group-hover:text-slate-600" />
              <span className="flex-1 truncate">{t('dashboard.orderProducts')}</span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
            </Link>
          </div>
        </div>
      </nav>

      {/* User card */}
      <div className="flex-shrink-0 border-t border-slate-100 p-3 space-y-1">
        <div className="flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-slate-50 transition-colors">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-violet-700 flex items-center justify-center text-white text-sm font-bold flex-shrink-0 shadow-sm">
            {initial}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate leading-tight">{profile?.name || 'User'}</p>
            <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
          </div>
        </div>
        <button
          onClick={handleSignOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-red-500 text-sm font-medium hover:bg-red-50 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          {t('header.signOut')}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <Helmet>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={close} />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 z-50 h-screen w-64
          bg-white border-r border-slate-200
          transform transition-transform duration-300 ease-in-out
          lg:translate-x-0 shadow-sm
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        {sidebar}
      </aside>

      {/* Content */}
      <div className="lg:pl-64 flex flex-col min-h-screen">

        {/* Topbar */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 flex items-center gap-3 px-4 lg:px-5 shadow-sm">

          {/* Mobile hamburger */}
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden flex items-center justify-center w-9 h-9 rounded-xl hover:bg-slate-100 transition-colors flex-shrink-0"
          >
            <Menu className="w-5 h-5 text-slate-600" />
          </button>

          {/* Page title */}
          <div className="flex items-center gap-1.5 flex-1 min-w-0">
            <span className="text-xs text-slate-400 hidden sm:inline font-medium">Dashboard</span>
            <span className="text-xs text-slate-300 hidden sm:inline">/</span>
            <h1 className="text-sm font-semibold text-slate-900 truncate">
              {activeLabel ? t(activeLabel.labelKey) : 'Dashboard'}
            </h1>
          </div>

          {/* Right */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <Link
              to={lk('/')}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-green-600 hover:bg-green-700 rounded-lg transition-colors"
            >
              <Store className="w-3.5 h-3.5" />
              <span>View Store</span>
            </Link>
            {/* Avatar */}
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-violet-700 flex items-center justify-center text-white text-xs font-bold shadow-sm flex-shrink-0 cursor-pointer"
              onClick={() => navigate(lk('/dashboard/profile'))}
              title={profile?.name || user.email}
            >
              {initial}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 p-4 lg:p-5">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
