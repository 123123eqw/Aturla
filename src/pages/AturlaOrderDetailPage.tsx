import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useLocale } from "@/context/LocaleContext";
import { Header } from "@/shared/components";
import MobileBottomNav from "@/components/MobileBottomNav";
import { ArrowLeft, Loader2, CheckCircle2, Circle, MessageCircle } from "lucide-react";
import { cn } from "@/shared/utils";

// ── Types ─────────────────────────────────────────────────────────────────────
interface Order {
  id: string;
  invoice_code: string;
  customer_name: string;
  customer_whatsapp: string;
  total_amount: number;
  final_amount: number;
  discount_amount: number;
  status: string;
  payment_status: string;
  created_at: string;
  confirmed_at?: string;
  items: Array<{ product_name: string; product_image: string; variant_name: string; quantity: number; price: number }>;
  notes?: string;
}

// ── Progress steps config ─────────────────────────────────────────────────────
const STEPS = [
  { id: "payment",    label: "Payment Successful" },
  { id: "confirmed",  label: "Order Confirmed" },
  { id: "processing", label: "In Production" },
  { id: "ready",      label: "Ready" },
  { id: "delivered",  label: "Delivered" },
];

function getStepStatus(orderStatus: string, stepId: string): "done" | "active" | "pending" {
  const ORDER: Record<string, number> = {
    pending: 0, confirmed: 1, processing: 2, ready: 3, delivered: 4, completed: 4,
  };
  const stepOrder: Record<string, number> = {
    payment: 0, confirmed: 1, processing: 2, ready: 3, delivered: 4,
  };
  const current = ORDER[orderStatus] ?? 0;
  const step = stepOrder[stepId] ?? 0;
  if (step < current) return "done";
  if (step === current) return "active";
  return "pending";
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmt(n: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(n);
}
function fmtDate(d?: string) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

async function fetchOrderByCode(code: string): Promise<Order | null> {
  const { data, error } = await supabase
    .from("orders")
    .select("*")
    .eq("invoice_code", code)
    .single();
  if (error) return null;
  return data as Order;
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function AturlaOrderDetailPage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { locale } = useLocale();
  const base = `/${locale}`;

  const { data: order, isLoading } = useQuery({
    queryKey: ["order-detail", code],
    queryFn: () => fetchOrderByCode(code!),
    enabled: !!code,
    staleTime: 30_000,
  });

  const waNumber = "6285830277488";

  if (isLoading) {
    return (
      <>
        <Header />
        <div className="min-h-screen flex items-center justify-center pt-16 bg-[#fdf8f5]">
          <Loader2 className="w-7 h-7 animate-spin text-[#C8796A]" />
        </div>
      </>
    );
  }

  if (!order) {
    return (
      <>
        <Header />
        <div className="min-h-screen flex flex-col items-center justify-center pt-16 gap-3 bg-[#fdf8f5]">
          <p className="text-stone-500 text-sm">Pesanan tidak ditemukan</p>
          <Link to={`${base}/dashboard/orders`} className="text-sm text-[#C8796A] hover:underline">← Kembali ke pesanan</Link>
        </div>
        <MobileBottomNav />
      </>
    );
  }

  const firstItem = (order.items || [])[0];

  return (
    <>
      <Header />
      <main className="pt-16 pb-20 lg:pb-6 min-h-screen bg-[#fdf8f5] dark:bg-stone-950">
        <div className="container max-w-xl py-4">

          {/* Back */}
          <button
            onClick={() => navigate(`${base}/dashboard/orders`)}
            className="flex items-center gap-1.5 text-stone-500 hover:text-[#C8796A] text-sm mb-4 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Kembali
          </button>

          {/* Order header card */}
          <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-100 dark:border-stone-800 shadow-sm p-4 mb-4">
            <div className="flex items-start justify-between gap-2 mb-4">
              <div>
                <p className="font-bold text-stone-800 dark:text-stone-100">{order.invoice_code}</p>
                <p className="text-xs text-stone-400">{fmtDate(order.created_at)}</p>
              </div>
              <span className={cn(
                "px-3 py-1 rounded-full text-xs font-bold",
                order.status === "delivered" || order.status === "completed"
                  ? "bg-emerald-100 text-emerald-700"
                  : order.status === "processing"
                  ? "bg-blue-100 text-blue-700"
                  : order.status === "confirmed"
                  ? "bg-blue-100 text-blue-700"
                  : "bg-amber-100 text-amber-700"
              )}>
                {order.status === "processing" ? "In Production"
                  : order.status === "confirmed" ? "Dikonfirmasi"
                  : order.status === "delivered" || order.status === "completed" ? "Terkirim"
                  : "Menunggu Pembayaran"}
              </span>
            </div>

            {/* Item */}
            {firstItem && (
              <div className="flex items-center gap-3 py-3 border-t border-b border-stone-100 dark:border-stone-800 mb-3">
                <img
                  src={firstItem.product_image || "/images/bouquets/placeholder.webp"}
                  alt={firstItem.product_name}
                  className="w-14 h-14 rounded-xl object-cover bg-rose-50 flex-shrink-0"
                  onError={(e) => { (e.target as HTMLImageElement).src = "/images/bouquets/placeholder.webp"; }}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-stone-800 dark:text-stone-100 line-clamp-2">{firstItem.product_name}</p>
                  <p className="text-xs text-stone-500">{firstItem.variant_name}</p>
                  <p className="text-xs font-bold text-[#C8796A] mt-0.5">{fmt(firstItem.price)} · Qty {firstItem.quantity}</p>
                </div>
              </div>
            )}

            {/* Price summary */}
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-stone-500">
                <span>Subtotal</span>
                <span>{fmt(order.total_amount)}</span>
              </div>
              {order.discount_amount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Diskon</span>
                  <span>-{fmt(order.discount_amount)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-stone-800 dark:text-stone-100 pt-1 border-t border-stone-100 dark:border-stone-800">
                <span>Total</span>
                <span className="text-[#C8796A]">{fmt(order.final_amount)}</span>
              </div>
            </div>
          </div>

          {/* Order Progress */}
          <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-100 dark:border-stone-800 shadow-sm p-5 mb-4">
            <h2 className="font-display text-sm font-bold text-stone-800 dark:text-stone-100 mb-4">Order Progress</h2>
            <div className="space-y-0">
              {STEPS.map((step, i) => {
                const status = getStepStatus(order.status, step.id);
                return (
                  <div key={step.id} className="flex gap-3">
                    {/* Timeline */}
                    <div className="flex flex-col items-center">
                      <div className={cn(
                        "w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5",
                        status === "done"   ? "bg-[#C8796A]"
                          : status === "active" ? "border-2 border-[#C8796A] bg-white dark:bg-stone-900"
                          : "border-2 border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900"
                      )}>
                        {status === "done" && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                        {status === "active" && <div className="w-2 h-2 rounded-full bg-[#C8796A]" />}
                        {status === "pending" && <Circle className="w-3 h-3 text-stone-300" />}
                      </div>
                      {i < STEPS.length - 1 && (
                        <div className={cn("w-0.5 flex-1 my-1 min-h-[20px]", status === "done" ? "bg-[#C8796A]" : "bg-stone-200 dark:bg-stone-700")} />
                      )}
                    </div>

                    {/* Content */}
                    <div className="pb-4 flex-1 min-w-0">
                      <p className={cn(
                        "text-sm font-semibold",
                        status !== "pending" ? "text-stone-800 dark:text-stone-100" : "text-stone-400"
                      )}>
                        {step.label}
                      </p>
                      {step.id === "payment" && status !== "pending" && (
                        <p className="text-xs text-stone-400 mt-0.5">{fmtDate(order.created_at)}</p>
                      )}
                      {step.id === "confirmed" && order.confirmed_at && (
                        <p className="text-xs text-stone-400 mt-0.5">{fmtDate(order.confirmed_at)}</p>
                      )}
                      {step.id === "processing" && status === "active" && (
                        <p className="text-xs text-stone-400 mt-0.5">Sedang dalam proses oleh florist kami</p>
                      )}
                      {step.id === "ready" && status === "pending" && (
                        <p className="text-xs text-stone-400 mt-0.5">Menunggu konfirmasi selesai</p>
                      )}
                      {step.id === "delivered" && status === "pending" && (
                        <p className="text-xs text-stone-400 mt-0.5">Menunggu pengiriman</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Contact CS */}
          <a
            href={`https://wa.me/${waNumber}?text=Halo%20Aturla%2C%20saya%20ingin%20bertanya%20tentang%20pesanan%20${order.invoice_code}`}
            target="_blank" rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full py-3.5 rounded-2xl border-2 border-[#C8796A] text-[#C8796A] font-semibold text-sm hover:bg-rose-50 transition-all"
          >
            <MessageCircle className="w-4 h-4" /> Hubungi Customer Service
          </a>
        </div>
      </main>
      <MobileBottomNav />
    </>
  );
}
