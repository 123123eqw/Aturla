import { useState, useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '@/features/auth';
import { NotificationBell } from '@/components/ui/NotificationBell';
import {
  LayoutDashboard, Package, ShoppingCart, Users, Menu, X, LogOut,
  Settings, Store, Ticket, Wallet, CreditCard, Coins, BarChart3,
  Award, Sliders, Phone, ShieldCheck, MessageSquare, Mail,
  Zap, ChevronDown, FolderOpen, Bell, DollarSign, Columns,
  UserPlus, ChevronRight, ExternalLink,
} from 'lucide-react';

// ── Types ─────────────────────────────────────────────────────────────────────
interface MenuItem {
  path: string;
  icon: React.ElementType;
  label: string;
  exact?: boolean;
  badge?: number;
}

interface AdminLayoutProps {
  children: React.ReactNode;
}

// ── Menu data ─────────────────────────────────────────────────────────────────
const mainItems: MenuItem[] = [
  { path: '/admin', icon: LayoutDashboard, label: 'Dashboard', exact: true },
  { path: '/admin/analytics', icon: BarChart3, label: 'Analytics' },
];

const GROUPS: { key: string; label: string; icon: React.ElementType; items: MenuItem[] }[] = [
  {
    key: 'catalog', label: 'Catalog', icon: FolderOpen,
    items: [
      { path: '/admin/products', icon: Package, label: 'Products' },
      { path: '/admin/flash-sale', icon: Zap, label: 'Flash Sale' },
    ],
  },
  {
    key: 'orders', label: 'Orders', icon: ShoppingCart,
    items: [
      { path: '/admin/orders', icon: ShoppingCart, label: 'Orders' },
    ],
  },
  {
    key: 'users', label: 'Users', icon: Users,
    items: [
      { path: '/admin/crm', icon: Users, label: 'CRM' },
      { path: '/admin/reviews', icon: MessageSquare, label: 'Reviews' },
      { path: '/admin/tickets', icon: Ticket, label: 'Tickets' },
      { path: '/admin/fraud', icon: ShieldCheck, label: 'Fraud Detection' },
    ],
  },
  {
    key: 'finance', label: 'Finance', icon: Wallet,
    items: [
      { path: '/admin/vouchers', icon: Ticket, label: 'Vouchers' },
      { path: '/admin/coins', icon: Coins, label: 'ZUX Coin' },
      { path: '/admin/topups', icon: CreditCard, label: 'Top Ups' },
      { path: '/admin/withdrawals', icon: Wallet, label: 'Withdrawals' },
      { path: '/admin/finance', icon: DollarSign, label: 'Keuangan' },
    ],
  },
  {
    key: 'marketing', label: 'Marketing', icon: Award,
    items: [
      { path: '/admin/affiliate', icon: Award, label: 'Affiliate' },
      { path: '/admin/newsletter', icon: Mail, label: 'Newsletter' },
    ],
  },
  {
    key: 'content', label: 'Content & SEO', icon: MessageSquare,
    items: [
      { path: '/admin/knowledge-base', icon: FolderOpen, label: 'Knowledge Base' },
      { path: '/admin/search-analytics', icon: BarChart3, label: 'Search Analytics' },
    ],
  },
  {
    key: 'workspace', label: 'Workspace', icon: Columns,
    items: [
      { path: '/admin/kanban', icon: Columns, label: 'Kanban & Notes' },
      { path: '/admin/team', icon: UserPlus, label: 'Tim & Akses' },
    ],
  },
];

const systemItems: MenuItem[] = [
  { path: '/admin/notifications', icon: Bell, label: 'Notifikasi' },
  { path: '/admin/settings', icon: Sliders, label: 'Settings', exact: true },
];

// Flat list for topbar title lookup
const allItems = [
  ...mainItems,
  ...GROUPS.flatMap(g => g.items),
  ...systemItems,
];

// ── NavItem ───────────────────────────────────────────────────────────────────
function NavItem({
  item, active, onClick, indent = false,
}: {
  item: MenuItem & { path: string };
  active: boolean;
  onClick?: () => void;
  indent?: boolean;
}) {
  const Icon = item.icon;
  return (
    <Link
      to={item.path}
      onClick={onClick}
      className={[
        'group flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150',
        indent ? 'ml-2' : '',
        active
          ? 'bg-primary text-white shadow-sm shadow-primary/20'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
      ].join(' ')}
    >
      <Icon className={`w-4 h-4 flex-shrink-0 transition-colors ${active ? 'text-white' : 'text-slate-400 group-hover:text-slate-600'
        }`} />
      <span className="flex-1 truncate">{item.label}</span>
      {item.badge ? (
        <span className="text-[10px] font-bold bg-red-500 text-white px-1.5 py-0.5 rounded-full leading-none">
          {item.badge}
        </span>
      ) : active ? (
        <ChevronRight className="w-3.5 h-3.5 text-white/70 flex-shrink-0" />
      ) : null}
    </Link>
  );
}

// ── NavGroup ──────────────────────────────────────────────────────────────────
function NavGroup({
  label, icon: GroupIcon, items, groupActive, isCollapsed, onToggle, onNavClick,
  buildPath, checkActive,
}: {
  label: string;
  icon: React.ElementType;
  items: MenuItem[];
  groupActive: boolean;
  isCollapsed: boolean;
  onToggle: () => void;
  onNavClick: () => void;
  buildPath: (p: string) => string;
  checkActive: (path: string, exact?: boolean) => boolean;
}) {
  return (
    <div>
      <button
        onClick={onToggle}
        className={[
          'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all duration-150',
          groupActive
            ? 'text-primary bg-primary/5'
            : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100',
        ].join(' ')}
      >
        <GroupIcon className={`w-4 h-4 flex-shrink-0 ${groupActive ? 'text-primary' : 'text-slate-400'}`} />
        <span className="flex-1 text-left text-[11px] font-semibold uppercase tracking-widest truncate">
          {label}
        </span>
        <ChevronDown className={`w-3.5 h-3.5 flex-shrink-0 text-slate-400 transition-transform duration-200 ${isCollapsed ? '-rotate-90' : ''
          }`} />
      </button>

      {!isCollapsed && (
        <div className="mt-0.5 space-y-0.5">
          {items.map(item => (
            <NavItem
              key={item.path}
              item={{ ...item, path: buildPath(item.path) }}
              active={checkActive(item.path, item.exact)}
              onClick={onNavClick}
              indent
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main layout ───────────────────────────────────────────────────────────────
export default function AdminLayout({ children }: AdminLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const location = useLocation();
  const { locale } = useParams<{ locale: string }>();
  const { user, profile, signOut } = useAuth();

  const lp = locale ? `/${locale}` : '';
  const buildPath = (p: string) => `${lp}${p}`;

  // ── Force light mode for admin panel ──────────────────────────────────────
  // Admin panel always uses light mode regardless of user's theme preference.
  // We save the previous theme and restore it when admin is unmounted.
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

  const checkActive = (path: string, exact?: boolean): boolean => {
    const full = buildPath(path);
    return exact
      ? location.pathname === full || location.pathname === `${full}/`
      : location.pathname.startsWith(full);
  };

  const toggleGroup = (key: string) =>
    setCollapsed(prev => {
      const s = new Set(prev);
      if (s.has(key)) { s.delete(key); } else { s.add(key); }
      return s;
    });

  const close = () => setSidebarOpen(false);
  const handleSignOut = async () => { await signOut(); window.location.href = '/'; };

  const initial = (profile?.name?.charAt(0) || user?.email?.charAt(0) || 'A').toUpperCase();
  const currentLabel = allItems.find(i => checkActive(i.path, i.exact))?.label ?? 'Admin';

  // ── Sidebar inner ─────────────────────────────────────────────────────────
  const sidebar = (
    <div className="flex flex-col h-full bg-white overflow-hidden">

      {/* Logo */}
      <div className="h-14 flex items-center justify-between px-4 flex-shrink-0 border-b border-white/8">
        <Link to={buildPath('/admin')} className="flex items-center gap-3 min-w-0" onClick={close}>
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-violet-700 flex items-center justify-center shadow-md shadow-primary/30 flex-shrink-0">
            <Store className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-white leading-none tracking-tight">Zuxop</p>
            <p className="text-[10px] text-slate-400 leading-none mt-0.5">Admin Panel</p>
          </div>
        </Link>
        <button
          onClick={close}
          className="lg:hidden p-1.5 rounded-lg hover:bg-white/10 transition-colors flex-shrink-0"
        >
          <X className="w-4 h-4 text-slate-400" />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5 min-h-0 scrollbar-thin">

        {/* Top-level: Dashboard + Analytics */}
        {mainItems.map(item => (
          <NavItem
            key={item.path}
            item={{ ...item, path: buildPath(item.path) }}
            active={checkActive(item.path, item.exact)}
            onClick={close}
          />
        ))}

        {/* Divider */}
        <div className="py-2">
          <div className="h-px bg-white/8" />
        </div>

        {/* Grouped sections */}
        {GROUPS.map(g => (
          <NavGroup
            key={g.key}
            label={g.label}
            icon={g.icon}
            items={g.items}
            groupActive={g.items.some(i => checkActive(i.path, i.exact))}
            isCollapsed={collapsed.has(g.key)}
            onToggle={() => toggleGroup(g.key)}
            onNavClick={close}
            buildPath={buildPath}
            checkActive={checkActive}
          />
        ))}

        {/* Divider */}
        <div className="py-2">
          <div className="h-px bg-white/8" />
        </div>

        {/* System: Notifications, Settings */}
        {systemItems.map(item => (
          <NavItem
            key={item.path}
            item={{ ...item, path: buildPath(item.path) }}
            active={checkActive(item.path, item.exact)}
            onClick={close}
          />
        ))}
      </nav>

      {/* User card */}
      <div className="flex-shrink-0 border-t border-white/8 p-3 space-y-1">
        <div className="flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-white/8 transition-colors">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-violet-700 flex items-center justify-center text-white text-sm font-bold flex-shrink-0 shadow-sm">
            {initial}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-white truncate leading-tight">
              {profile?.name || 'Admin'}
            </p>
            <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
          </div>
        </div>
        <button
          onClick={handleSignOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-red-400 text-sm font-medium hover:bg-red-500/10 hover:text-red-300 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <Helmet>
        <title>Admin · Zuxop</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={close}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 z-50 h-screen w-64
          bg-white border-r border-slate-200
          transform transition-transform duration-300 ease-in-out
          lg:translate-x-0
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        {sidebar}
      </aside>

      {/* Content */}
      <div className="lg:pl-64 flex flex-col min-h-screen">

        {/* Topbar */}
        <header className="sticky top-0 z-30 h-14 flex items-center gap-3 px-4 lg:px-5 bg-white border-b border-slate-200 shadow-sm">

          {/* Hamburger (mobile) */}
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden flex items-center justify-center w-9 h-9 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex-shrink-0"
            aria-label="Open sidebar"
          >
            <Menu className="w-5 h-5 text-slate-600 dark:text-slate-400" />
          </button>

          {/* Page breadcrumb */}
          <div className="flex items-center gap-1.5 flex-1 min-w-0">
            <span className="text-xs text-slate-400 dark:text-slate-500 hidden sm:inline font-medium">Admin</span>
            <span className="text-xs text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
            <h1 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {currentLabel}
            </h1>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-1 flex-shrink-0">
            <Link
              to={buildPath('/')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-primary rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="View Store"
            >
              <Store className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="hidden sm:inline">View Store</span>
            </Link>

            <NotificationBell userId={user?.id} />

            <Link
              to={buildPath('/admin/settings')}
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Settings"
            >
              <Settings className="w-[18px] h-[18px] text-slate-500 dark:text-slate-400" />
            </Link>

            {/* Admin avatar */}
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-violet-700 flex items-center justify-center text-white text-xs font-bold shadow-sm ml-1 flex-shrink-0">
              {initial}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
