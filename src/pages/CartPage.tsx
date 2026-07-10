import { useEffect, useState, useRef, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import MobileBottomNav from "@/components/MobileBottomNav";
import {
  Trash2, ShoppingBag, Plus, Minus, MessageCircle, User,
  ShieldCheck, Clock, Truck, ArrowRight, X, Ticket, Loader2,
  CheckCircle2, Tag,
} from "lucide-react";
import { Header, Footer, SEO, seoConfigs } from "@/shared/components";
import { useStore } from "@/store/useStore";
import { formatPrice } from "@/data/products";
import { validateVoucher } from "@/hooks/useSupabase";
import { supabase } from "@/lib/supabase";
import { generateInvoiceCode } from "@/shared/hooks";
import { toast } from "sonner";
import { useAuth } from "@/features/auth";
import { validateVoucherWithFraudCheck, recordVoucherUsage, getClientIP } from "@/lib/antiFraud";
import { CheckoutService } from "@/services/checkout.service";
import { useTranslation } from "react-i18next";
import { useLocale } from "@/context/LocaleContext";

const PAYMENT_BADGES = ["BCA", "Mandiri", "BRI", "BNI", "GoPay", "OVO", "DANA", "ShopeePay", "VISA"];

export default function CartPage() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const base = `/${locale}`;
  const store = useStore();
  const { user, profile } = useAuth();
  const cart = useMemo(() => store?.cart || [], [store?.cart]);
  const removeFromCartByIndex = store?.removeFromCartByIndex;
  const updateQuantityByIndex = store?.updateQuantityByIndex;
  const clearCart = store?.clearCart;
  const navigate = useNavigate();
  const [clientIP, setClientIP] = useState<string>("");

  const [customerName, setCustomerName] = useState("");
  const [customerWhatsApp, setCustomerWhatsApp] = useState("");
  const [showContactAlert, setShowContactAlert] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [voucherCode, setVoucherCode] = useState("");
  const [voucherApplied, setVoucherApplied] = useState<{
    code: string; discount: number; type: "percent" | "fixed";
  } | null>(null);
  const [voucherError, setVoucherError] = useState("");
  const [voucherLoading, setVoucherLoading] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const contactSectionRef = useRef<HTMLDivElement>(null);
  const isProcessingRef = useRef(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    getClientIP().then(setClientIP);
  }, []);

  useEffect(() => {
    if (user && profile) {
      if (profile.name && !customerName) setCustomerName(profile.name);
      if ((profile as any).phone && !customerWhatsApp) setCustomerWhatsApp((profile as any).phone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, profile]);

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const discountAmount = voucherApplied
    ? voucherApplied.type === "percent"
      ? Math.round(subtotal * voucherApplied.discount / 100)
      : voucherApplied.discount
    : 0;
  const deliveryFee = subtotal >= 300000 ? 0 : 20000;
  const total = subtotal - discountAmount + deliveryFee;

  const handleApplyVoucher = async () => {
    if (!voucherCode.trim()) { setVoucherError("Masukkan kode voucher"); return; }
    setVoucherLoading(true); setVoucherError("");
    try {
      const userEmail = profile?.email || customerWhatsApp.trim() + "@customer.aturla.com";
      const fraudResult = await validateVoucherWithFraudCheck(voucherCode.trim(), userEmail, user?.id, clientIP);
      if (!fraudResult.valid) { setVoucherError(fraudResult.error || "Kode tidak valid"); setVoucherLoading(false); return; }
      const result = await validateVoucher(voucherCode.trim(), subtotal);
      if (!result.valid || !result.voucher) { setVoucherError(result.error || "Kode tidak valid"); setVoucherLoading(false); return; }
      setVoucherApplied({ code: result.voucher.code, discount: result.voucher.discount_value, type: result.voucher.discount_type });
      setVoucherCode("");
    } catch { setVoucherError("Gagal memvalidasi voucher"); }
    setVoucherLoading(false);
  };

  const handleCheckout = async () => {
    if (!customerName.trim() || !customerWhatsApp.trim()) {
      setShowContactAlert(true);
      contactSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => setShowContactAlert(false), 3000);
      return;
    }
    if (cart.length === 0) { toast.error("Keranjang kosong"); return; }
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;
    setCheckoutLoading(true);
    try {
      const validation = await CheckoutService.validateCartPrices(
        cart.map((i) => ({
          productId: i.productId, productName: i.productName, productImage: i.productImage,
          variantId: i.variantId, variantName: i.variantName, packageDuration: i.packageDuration,
          quantity: i.quantity, price: i.price
        }))
      );
      if (!validation.valid) {
        toast.error("Harga/stok telah berubah:\n" + validation.changes.map((c: any) => c.message).join("\n"), { duration: 6000 });
        window.location.reload(); setCheckoutLoading(false); isProcessingRef.current = false; return;
      }
      const invoiceCode = generateInvoiceCode();
      const customerEmail = user?.email || profile?.email || customerWhatsApp.trim() + "@customer.aturla.com";
      const orderItems = cart.map((item) => ({
        product_id: item.productId, product_name: item.productName, product_image: item.productImage,
        variant_id: item.variantId || null, variant_name: item.variantName || item.packageDuration,
        duration: item.packageDuration, quantity: item.quantity, price: item.price,
      }));
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
      const { data: order, error } = await supabase.from("orders").insert({
        invoice_code: invoiceCode, customer_name: customerName.trim(), customer_email: customerEmail,
        customer_whatsapp: customerWhatsApp.trim(), total_amount: subtotal, discount_amount: discountAmount,
        final_amount: Math.max(total, 0), status: "pending", payment_method: "bank_transfer",
        payment_gateway: "manual", payment_status: "pending", voucher_code: voucherApplied?.code || null,
        items: orderItems, expires_at: expiresAt, user_id: user?.id || null,
        notes: clientIP ? `IP: ${clientIP}` : null,
      }).select().single();
      if (error) { toast.error("Gagal membuat pesanan: " + error.message); setCheckoutLoading(false); isProcessingRef.current = false; return; }
      if (voucherApplied && order) {
        const { data: vd } = await supabase.from("vouchers").select("id").eq("code", voucherApplied.code).single();
        if (vd) {
          await recordVoucherUsage(vd.id, voucherApplied.code, order.id, customerEmail, user?.id, clientIP);
          await supabase.from("vouchers").update({ used_count: (vd as any).used_count + 1 }).eq("id", vd.id);
        }
      }
      clearCart?.();
      toast.success("Pesanan berhasil dibuat!");
      navigate(`${base}/invoice/${invoiceCode}`);
    } catch (err) {
      console.error("Checkout error:", err);
      toast.error("Terjadi kesalahan. Silakan coba lagi.");
    } finally { setCheckoutLoading(false); isProcessingRef.current = false; }
  };

  const handleClearCart = () => { clearCart?.(); setShowClearConfirm(false); };

  // ─── EMPTY CART ───────────────────────────────────────────────────────────
  if (cart.length === 0) {
    return (
      <>
        <SEO {...seoConfigs.cart} />
        <div className="min-h-screen flex flex-col bg-[#fdf8f5] dark:bg-stone-950">
          <Header />
          <main className="flex-1 container mx-auto px-4 pt-28 pb-12">
            <div className="max-w-md mx-auto text-center">
              <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-rose-100 dark:bg-rose-900/20 flex items-center justify-center">
                <ShoppingBag className="w-12 h-12 text-[#C8796A]" />
              </div>
              <h2 className="font-display text-xl font-bold text-stone-800 dark:text-stone-100 mb-2">Keranjang Kosong</h2>
              <p className="text-stone-500 dark:text-stone-400 text-sm mb-6">Belum ada buket di keranjang. Yuk pilih buket favoritmu!</p>
              <Link to={`${base}/products`} className="inline-flex items-center gap-2 bg-[#C8796A] text-white px-6 py-3 rounded-xl font-semibold hover:bg-[#b86a5b] transition-all text-sm">
                Mulai Belanja <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </main>
          <Footer />
          <MobileBottomNav />
        </div>
      </>
    );
  }

  // ─── MAIN CART PAGE ───────────────────────────────────────────────────────
  return (
    <>
      <SEO {...seoConfigs.cart} />

      {/* Clear Confirm Modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white dark:bg-stone-900 rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-stone-200 dark:border-stone-700">
            <div className="text-center">
              <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <Trash2 className="w-7 h-7 text-red-500" />
              </div>
              <h3 className="text-lg font-bold text-stone-800 dark:text-stone-100 mb-2">Hapus Semua?</h3>
              <p className="text-sm text-stone-500 dark:text-stone-400 mb-6">Semua buket di keranjang akan dihapus.</p>
              <div className="flex gap-3">
                <button onClick={() => setShowClearConfirm(false)} className="flex-1 px-4 py-3 rounded-xl border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 font-medium hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors">Batal</button>
                <button onClick={handleClearCart} className="flex-1 px-4 py-3 rounded-xl bg-red-500 text-white font-medium hover:bg-red-600 transition-colors">Hapus</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="min-h-screen flex flex-col bg-[#fdf8f5] dark:bg-stone-950">
        <Header />
        <main className="flex-1 container mx-auto px-4 pt-24 pb-16 lg:pb-6">
          {/* Page title */}
          <div className="flex items-center gap-2 mb-6">
            <Link to={`${base}/products`} className="text-stone-400 hover:text-[#C8796A] transition-colors text-sm">← Lanjut Belanja</Link>
          </div>

          <div className="grid lg:grid-cols-5 gap-6 max-w-5xl mx-auto items-start">
            {/* LEFT — Cart Items */}
            <div className="lg:col-span-3 space-y-4">
              {/* Header */}
              <div className="bg-white dark:bg-stone-900 rounded-2xl p-4 border border-stone-100 dark:border-stone-800 shadow-sm flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-900/20 flex items-center justify-center">
                    <ShoppingBag className="w-5 h-5 text-[#C8796A]" />
                  </div>
                  <div>
                    <h1 className="font-display text-base font-bold text-stone-800 dark:text-stone-100">Keranjang Belanja</h1>
                    <p className="text-xs text-stone-500">{cart.length} buket · {totalItems} item</p>
                  </div>
                </div>
                <button onClick={() => setShowClearConfirm(true)} className="flex items-center gap-1.5 text-red-500 hover:text-white text-xs font-medium transition-all px-3 py-2 rounded-lg hover:bg-red-500 border border-red-200 dark:border-red-800 hover:border-red-500">
                  <Trash2 className="w-3.5 h-3.5" /><span className="hidden sm:inline">Hapus Semua</span>
                </button>
              </div>

              {/* Items list */}
              <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-100 dark:border-stone-800 shadow-sm overflow-hidden divide-y divide-stone-100 dark:divide-stone-800">
                {cart.map((item, index) => (
                  <div key={index} className="p-4 hover:bg-rose-50/30 dark:hover:bg-stone-800/40 transition-colors">
                    <div className="flex items-start gap-3">
                      <Link to={`${base}/product/${item.productSlug}`} className="flex-shrink-0">
                        <img src={item.productImage} alt={item.productName}
                          className="w-14 h-14 rounded-xl object-cover border border-stone-100 dark:border-stone-700 hover:opacity-80 transition-opacity"
                          onError={(e) => { (e.target as HTMLImageElement).src = "/images/bouquets/placeholder.webp"; }} />
                      </Link>
                      <div className="flex-1 min-w-0">
                        <Link to={`${base}/product/${item.productSlug}`} className="text-sm font-semibold text-stone-800 dark:text-stone-100 hover:text-[#C8796A] transition-colors line-clamp-2 leading-snug block">
                          {item.productName}
                        </Link>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-900/20 text-[#C8796A] text-[10px] font-medium">
                          {item.variantName || item.packageDuration}
                        </span>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="font-bold text-stone-800 dark:text-stone-100 text-sm">{formatPrice(item.price * item.quantity)}</p>
                        {item.quantity > 1 && <p className="text-[10px] text-stone-400">{formatPrice(item.price)} × {item.quantity}</p>}
                      </div>
                    </div>
                    <div className="flex items-center justify-between mt-3 ml-[68px]">
                      <div className="flex items-center bg-stone-100 dark:bg-stone-800 rounded-lg p-0.5">
                        <button onClick={() => updateQuantityByIndex?.(index, item.quantity - 1)} className="w-7 h-7 flex items-center justify-center hover:bg-white dark:hover:bg-stone-700 rounded-md transition-colors">
                          <Minus className="w-3.5 h-3.5 text-stone-600 dark:text-stone-300" />
                        </button>
                        <span className="w-7 text-center text-sm font-semibold text-stone-800 dark:text-stone-100">{item.quantity}</span>
                        <button onClick={() => updateQuantityByIndex?.(index, item.quantity + 1)} className="w-7 h-7 flex items-center justify-center hover:bg-white dark:hover:bg-stone-700 rounded-md transition-colors">
                          <Plus className="w-3.5 h-3.5 text-stone-600 dark:text-stone-300" />
                        </button>
                      </div>
                      <button onClick={() => removeFromCartByIndex?.(index)} className="flex items-center gap-1 text-red-500 hover:text-red-600 text-xs font-medium px-2 py-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
                        <Trash2 className="w-3.5 h-3.5" /> Hapus
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add more */}
              <Link to={`${base}/products`} className="flex items-center justify-center gap-2 w-full py-3.5 border-2 border-dashed border-rose-200 dark:border-stone-700 text-[#C8796A] rounded-2xl font-medium hover:bg-rose-50/40 dark:hover:bg-stone-800/40 transition-all text-sm">
                <Plus className="w-4 h-4" /> Tambah Buket Lagi
              </Link>
            </div>

            {/* RIGHT — Order Summary */}
            <div className="lg:col-span-2 lg:sticky lg:top-24">
              <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-100 dark:border-stone-800 shadow-sm overflow-hidden">
                {/* Summary header */}
                <div className="p-4 border-b border-stone-100 dark:border-stone-800">
                  <h2 className="font-display font-bold text-stone-800 dark:text-stone-100">Ringkasan Pesanan</h2>
                </div>

                <div className="p-4 space-y-4">
                  {/* Price breakdown */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-stone-500">Subtotal ({totalItems} item)</span>
                      <span className="font-medium text-stone-800 dark:text-stone-100">{formatPrice(subtotal)}</span>
                    </div>
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-stone-500 flex items-center gap-1"><Tag className="w-3 h-3" /> Diskon</span>
                        <span className="font-medium text-emerald-600">-{formatPrice(discountAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm">
                      <span className="text-stone-500 flex items-center gap-1"><Truck className="w-3 h-3" /> Ongkos Kirim</span>
                      <span className="font-medium text-stone-800 dark:text-stone-100">
                        {deliveryFee === 0 ? <span className="text-emerald-600">Gratis</span> : formatPrice(deliveryFee)}
                      </span>
                    </div>
                    {subtotal < 300000 && (
                      <p className="text-[10px] text-stone-400">Gratis ongkir untuk pembelian ≥ Rp300.000</p>
                    )}
                  </div>

                  <div className="h-px bg-stone-100 dark:bg-stone-800" />

                  <div className="flex justify-between">
                    <span className="font-semibold text-stone-800 dark:text-stone-100">Total</span>
                    <span className="font-bold text-lg text-[#C8796A]">{formatPrice(Math.max(total, 0))}</span>
                  </div>

                  {/* Checkout button */}
                  <button onClick={handleCheckout} disabled={checkoutLoading}
                    className="w-full bg-[#C8796A] text-white py-3.5 rounded-xl font-semibold hover:bg-[#b86a5b] transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed shadow-md hover:shadow-lg hover:-translate-y-0.5">
                    {checkoutLoading ? (
                      <><Loader2 className="w-4 h-4 animate-spin" /> Memproses...</>
                    ) : (
                      <><CheckCircle2 className="w-4 h-4" /> Lanjut ke Pembayaran</>
                    )}
                  </button>

                  {/* Voucher */}
                  <div>
                    <div className="flex items-center gap-1.5 mb-2">
                      <Ticket className="w-3.5 h-3.5 text-[#C8796A]" />
                      <span className="text-xs font-medium text-stone-700 dark:text-stone-200">Kode Voucher</span>
                    </div>
                    {voucherApplied ? (
                      <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/50 rounded-xl flex items-center justify-between">
                        <div>
                          <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">{voucherApplied.code}</p>
                          <p className="text-[10px] text-emerald-600">
                            Hemat {voucherApplied.type === "percent" ? `${voucherApplied.discount}%` : formatPrice(voucherApplied.discount)}
                          </p>
                        </div>
                        <button onClick={() => { setVoucherApplied(null); setVoucherError(""); }} className="p-1 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <input type="text" value={voucherCode}
                          onChange={(e) => { setVoucherCode(e.target.value.toUpperCase()); setVoucherError(""); }}
                          onKeyDown={(e) => e.key === "Enter" && handleApplyVoucher()}
                          placeholder="Masukkan kode voucher"
                          className="flex-1 px-3 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs text-stone-900 dark:text-stone-100 uppercase placeholder-stone-400 focus:border-[#C8796A] focus:ring-1 focus:ring-[#C8796A]/30 outline-none" />
                        <button onClick={handleApplyVoucher} disabled={voucherLoading}
                          className="px-4 py-2.5 bg-[#C8796A] text-white rounded-xl text-xs font-medium hover:bg-[#b86a5b] disabled:opacity-50 transition-colors">
                          {voucherLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Pakai"}
                        </button>
                      </div>
                    )}
                    {voucherError && <p className="text-[10px] text-red-500 mt-1.5">{voucherError}</p>}
                  </div>

                  {/* Contact Info */}
                  <div ref={contactSectionRef}>
                    <div className="flex items-center gap-1.5 mb-2">
                      <MessageCircle className="w-3.5 h-3.5 text-[#C8796A]" />
                      <span className="text-xs font-medium text-stone-700 dark:text-stone-200">Info Penerima</span>
                    </div>
                    {showContactAlert && (
                      <div className="mb-2 p-2 bg-red-50 dark:bg-red-900/20 border border-red-200 rounded-lg text-red-600 text-[10px] flex items-center gap-1.5">
                        <X className="w-3 h-3" /> Nama & nomor WhatsApp wajib diisi
                      </div>
                    )}
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800">
                        <User className="w-3.5 h-3.5 text-stone-400 flex-shrink-0" />
                        <input type="text" value={customerName} onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Nama lengkap" className="flex-1 text-xs text-stone-900 dark:text-stone-100 placeholder-stone-400 outline-none bg-transparent" />
                      </div>
                      <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800">
                        <MessageCircle className="w-3.5 h-3.5 text-stone-400 flex-shrink-0" />
                        <input type="tel" inputMode="numeric" pattern="[0-9]*" value={customerWhatsApp}
                          onChange={(e) => setCustomerWhatsApp(e.target.value.replace(/\D/g, ""))}
                          placeholder="Nomor WhatsApp (628...)"
                          className="flex-1 text-xs text-stone-900 dark:text-stone-100 placeholder-stone-400 outline-none bg-transparent" />
                      </div>
                    </div>
                  </div>

                  {/* Trust + Payment */}
                  <div className="pt-2 border-t border-stone-100 dark:border-stone-800">
                    <div className="flex items-center justify-center gap-4 mb-3">
                      {[{ icon: ShieldCheck, label: "Aman", color: "text-emerald-500" }, { icon: Clock, label: "Cepat", color: "text-blue-500" }, { icon: Truck, label: "Terpercaya", color: "text-amber-500" }]
                        .map(({ icon: Icon, label, color }) => (
                          <div key={label} className="flex items-center gap-1 text-[10px] text-stone-500">
                            <Icon className={`w-3.5 h-3.5 ${color}`} /><span>{label}</span>
                          </div>
                        ))}
                    </div>
                    <p className="text-[10px] text-stone-400 text-center mb-2">Kami Menerima</p>
                    <div className="flex flex-wrap gap-1 justify-center">
                      {PAYMENT_BADGES.map((m) => (
                        <span key={m} className="px-2 py-0.5 rounded-lg bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-[9px] font-semibold text-stone-600 dark:text-stone-300">{m}</span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    </>
  );
}
