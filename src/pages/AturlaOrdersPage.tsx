import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/features/auth";
import { useLocale } from "@/context/LocaleContext";
import { Header, Footer } from "@/shared/components";
import MobileBottomNav from "@/components/MobileBottomNav";
import { Loader2, Package, ChevronRight, Search } from "lucide-react";
import { cn } from "@/shared/utils";

// ── Types ─────────────────────────────────────────────────────────────────────
interface Order {
  id: string;
  invoice_code: string;
  total_amount: number;
  final_amount: number;
  status: string;
  payment_status: string;
  created_at: string;
  items: Array<{ product_name: string; product_image: string; variant_name: string; quantity: number; price: number }>;
}

// ── Status config ─────────────────────────────────────────────────────────────
const STATUS_TABS = [
  { id: "all",        label: "Semua" },
  { id: "pending",    label: "To Pay" },
  { id: "confirmed",  label: "Diproses" },
  { id: "shipping",   label: "Dikirim" },
  { id: "delivered",  label: "Selesai" },
];

const STATUS_COLOR: Record<string, string> = {
  pending:    "bg-amber-100 text-amber-700",
  confirmed:  "bg-blue-100 text-blue-700",
  processing: "bg-blue-100 text-blue-700",
  shipping:   "bg-purple-100 text-purple-700",
  delivered:  "bg-emerald-100 text-emerald-700",
  completed:  "bg-emerald-100 text-emerald-700",
  cancelled:  "bg-red-100 text-red-700",
  expired:    "bg-stone-100 text-stone-500",
};

const STATUS_LABEL: Record<string, string> = {
  pending:    "Menunggu Pembayaran",
  confirmed:  "Dikonfirmasi",
  processing: "In Production",
  shipping:   "Dikirim",
  delivered:  "Terkirim",
  completed:  "Selesai",
  cancelled:  "Dibatalkan",
  expired:    "Kedaluwarsa",
};

// ── Progress steps ─────────────────────────────────────────────────────────────
const STEPS = ["payment", "confirmed", "processing", "ready", "delivered"];

function getStepIndex(status: string): number {
  const map: Record<string, number> = {
    pending: 0, confirmed: 1, processing: 2, ready: 3, delivered: 4, completed: 4,
  };
  return map[status] ?? 0;
}

function OrderProgressBar({ status }: { status: string }) {
  const active = getStepIndex(status);
  const labels = ["Payment", "Confirmed", "In Production", "Ready", "Delivered"];
  return (
    <div className="flex items-center gap-0 w-full mt-3">
      {labels.map((label, i) => (
        <div key={i} className="flex-1 flex flex-col items-center relative">
          {/* connector left */}
          {i > 0 && (
            <div className={cn(
              "absolute top-[9px] right-1/2 w-full h-[2px] -translate-y-0",
              i <= active ? "bg-[#C8796A]" : "bg-stone-200 dark:bg-stone-700"
            )} style={{ width: "100%", left: "-50%", right: "auto" }} />
          )}
          {/* dot */}
          <div className={cn(
            "relative z-10 w-[18px] h-[18px] rounded-full border-2 flex items-center justify-center",
            i < active
              ? "bg-[#C8796A] border-[#C8796A]"
              : i === active
              ? "bg-white dark:bg-stone-900 border-[#C8796A]"
              : "bg-white dark:bg-stone-900 border-stone-300 dark:border-stone-600"
          )}>
            {i < active && <div className="w-2 h-2 rounded-full bg-white" />}
            {i === active && <div className="w-2 h-2 rounded-full bg-[#C8796A]" />}
          </div>
          <p className={cn(
            "text-[8px] mt-1 text-center leading-tight hidden xs:block",
            i <= active ? "text-[#C8796A] font-medium" : "text-stone-400"
          )}>{label}</p>
        </div>
      ))}
    </div>
  );
}

// ── Fetch ──────────────────────────────────────────────────────────────────────
async function fetchOrders(userId: string, userEmail?: string): Promise<Order[]> {
  let q = supabase
    .from("orders")
    .select("id,invoice_code,total_amount,final_amount,status,payment_status,created_at,items")
    .order("created_at", { ascending: false })
    .limit(100);
  if (userEmail && userId) {
    q = q.or(`customer_email.eq.${userEmail},user_id.eq.${userId}`);
  } else if (userEmail) {
    q = q.eq("customer_email", userEmail);
  } else {
    q = q.eq("user_id", userId);
  }
  const { data, error } = await q;
  if (error) throw error;
  return (data || []) as Order[];
}

function fmtPrice(n: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(n);
}
function fmtDate(d: string) {
  return new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function AturlaOrdersPage() {
  const { user, profile } = useAuth();
  const { locale } = useLocale();
  const base = `/${locale}`;
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["aturla-orders", user?.id],
    queryFn: () => fetchOrders(user!.id, profile?.email || user?.email),
    enabled: !!user?.id,
    staleTime: 30_000,
  });

  const filtered = orders.filter((o) => {
    const matchTab = activeTab === "all" || o.status === activeTab ||
      (activeTab === "confirmed" && (o.status === "confirmed" || o.status === "processing")) ||
      (activeTab === "delivered" && (o.status === "delivered" || o.status === "completed"));
    const matchSearch = !search || o.invoice_code.toLowerCase().includes(search.toLowerCase()) ||
      (o.items || []).some((i) => i.product_name?.toLowerCase().includes(search.toLowerCase()));
    return matchTab && matchSearch;
  });

  if (!user) {
    return (
      <>
        <Header />
        <div className="min-h-screen flex flex-col items-center justify-center pt-16 pb-16 bg-[#fdf8f5] dark:bg-stone-950 px-4">
          <Package className="w-14 h-14 text-stone-300 mb-4" />
          <p className="text-stone-600 dark:text-stone-400 font-medium mb-4">Login untuk melihat pesanan</p>
          <Link to={`${base}/login`} className="px-6 py-3 bg-[#C8796A] text-white rounded-xl font-semibold text-sm hover:bg-[#b86a5b] transition-colors">
            Masuk
          </Link>
        </div>
        <MobileBottomNav />
      </>
    );
  }

  return (
    <>
      <Header />
      <main className="pt-16 pb-20 lg:pb-6 min-h-screen bg-[#fdf8f5] dark:bg-stone-950">
        <div className="container max-w-2xl py-4">

          {/* Page title */}
          <div className="flex items-center gap-2 mb-4">
            <button onClick={() => navigate(`${base}/dashboard`)} className="text-stone-400 hover:text-[#C8796A] transition-colors text-sm">←</button>
            <h1 className="font-display text-lg font-bold text-stone-800 dark:text-stone-100">Pesanan Saya</h1>
          </div>

          {/* Search */}
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input
              type="text" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari pesanan..."
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-sm text-stone-800 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#C8796A]/30"
            />
          </div>

          {/* Tabs */}
          <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1 mb-4">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap flex-shrink-0 transition-all",
                  activeTab === tab.id
                    ? "bg-[#C8796A] text-white shadow-sm"
                    : "bg-white dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Orders list */}
          {isLoading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-7 h-7 animate-spin text-[#C8796A]" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center">
              <Package className="w-12 h-12 text-stone-300 mx-auto mb-3" />
              <p className="text-stone-500 text-sm">Belum ada pesanan</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((order) => {
                const firstItem = (order.items || [])[0];
                return (
                  <div
                    key={order.id}
                    onClick={() => navigate(`${base}/dashboard/orders/${order.invoice_code}`)}
                    className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-100 dark:border-stone-800 shadow-sm p-4 cursor-pointer hover:border-rose-200 dark:hover:border-stone-600 transition-all active:scale-[0.99]"
                  >
                    {/* Header row */}
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div>
                        <p className="text-xs font-bold text-stone-500 dark:text-stone-400">{order.invoice_code}</p>
                        <p className="text-[11px] text-stone-400">{fmtDate(order.created_at)}</p>
                      </div>
                      <span className={cn("px-2.5 py-1 rounded-full text-[10px] font-bold flex-shrink-0", STATUS_COLOR[order.status] || "bg-stone-100 text-stone-500")}>
                        {STATUS_LABEL[order.status] || order.status}
                      </span>
                    </div>

                    {/* Item preview */}
                    {firstItem && (
                      <div className="flex items-center gap-3 mb-3">
                        <img
                          src={firstItem.product_image || "/images/bouquets/placeholder.webp"}
                          alt={firstItem.product_name}
                          className="w-12 h-12 rounded-xl object-cover bg-rose-50 flex-shrink-0"
                          onError={(e) => { (e.target as HTMLImageElement).src = "/images/bouquets/placeholder.webp"; }}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-stone-800 dark:text-stone-100 truncate">{firstItem.product_name}</p>
                          <p className="text-xs text-stone-500 truncate">{firstItem.variant_name} · Qty: {firstItem.quantity}</p>
                        </div>
                        <p className="text-sm font-bold text-stone-800 dark:text-stone-100 flex-shrink-0">{fmtPrice(order.final_amount)}</p>
                      </div>
                    )}

                    {/* Progress bar */}
                    <OrderProgressBar status={order.status} />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
      <Footer />
      <MobileBottomNav />
    </>
  );
}
