import { Link } from "react-router-dom";
import { MessageCircle, Instagram, Phone, MapPin, Mail } from "lucide-react";
import { useStore } from "@/store/useStore";

const shopLinks = [
  { label: "Semua Produk", path: "/products" },
  { label: "Buket Bunga", path: "/products?category=buket-bunga" },
  { label: "Money Bouquet", path: "/products?category=money-bouquet" },
  { label: "Snack Bouquet", path: "/products?category=snack-bouquet" },
  { label: "Doll Bouquet", path: "/products?category=doll-bouquet" },
  { label: "Hampers & Gift Box", path: "/products?category=hampers" },
];

const infoLinks = [
  { label: "Tentang Kami", path: "/about" },
  { label: "Galeri", path: "/gallery" },
  { label: "Cara Order", path: "/cara-order" },
  { label: "FAQ", path: "/faq" },
  { label: "Blog", path: "/articles" },
  { label: "Kontak Kami", path: "/contact" },
];

const legalLinks = [
  { label: "Syarat & Ketentuan", path: "/terms" },
  { label: "Kebijakan Privasi", path: "/privacy" },
  { label: "Kebijakan Pengembalian", path: "/refund" },
];

const paymentMethods = ["BCA", "Mandiri", "BRI", "BNI", "GoPay", "OVO", "DANA", "ShopeePay", "VISA"];

export default function Footer() {
  const settings = useStore((s) => s.settings) || {
    whatsappNumber: "6285830277488",
    storeName: "Aturla",
    storeEmail: "hello@aturla.com",
    storeAddress: "Indonesia",
    socialLinks: {
      instagram: "https://instagram.com/aturla.store",
    },
  };

  const waNumber = (settings as any)?.whatsappNumber?.replace(/^0/, "62") || "6285830277488";
  const instagramUrl = (settings as any)?.socialLinks?.instagram || "https://instagram.com/aturla.store";
  const tiktokUrl = (settings as any)?.socialLinks?.tiktok || "https://tiktok.com/@aturla.store";

  return (
    <footer className="relative bg-stone-50 dark:bg-stone-950">
      {/* Warm divider */}
      <div className="h-px bg-gradient-to-r from-transparent via-[#C8796A]/40 to-transparent" />

      {/* CTA Banner */}
      <div className="bg-[#C8796A] text-white">
        <div className="container py-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <h3 className="font-display text-xl font-bold mb-1">Ready to Make Someone Smile?</h3>
            <p className="text-white/80 text-sm">Surprise your loved ones with our premium handcrafted bouquets.</p>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            <Link
              to="/products"
              className="px-6 py-3 rounded-xl bg-white text-[#C8796A] font-semibold text-sm hover:bg-rose-50 transition-colors shadow-sm"
            >
              Shop Collection
            </Link>
            <Link
              to="/custom-bouquet"
              className="px-6 py-3 rounded-xl border-2 border-white/60 text-white font-semibold text-sm hover:bg-white/10 transition-colors"
            >
              Custom Bouquet
            </Link>
          </div>
        </div>
      </div>

      {/* Main Footer */}
      <div className="container pt-12 pb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 mb-10">
          {/* Brand */}
          <div className="sm:col-span-2 lg:col-span-1">
            <Link to="/" className="inline-block mb-4">
              <span className="font-display text-2xl font-bold tracking-widest text-stone-800 dark:text-stone-100">
                ATURLA
              </span>
            </Link>
            <p className="text-sm text-stone-500 dark:text-stone-400 leading-relaxed mb-5 italic">
              Every Bouquet Tells a Story
            </p>
            <p className="text-sm text-stone-500 dark:text-stone-400 leading-relaxed mb-5">
              Buket bunga handmade premium untuk setiap momen spesial dalam hidup Anda. Dibuat dengan cinta oleh florist profesional kami.
            </p>

            {/* Contact details */}
            <ul className="space-y-2 mb-5">
              <li>
                <a href={`https://wa.me/${waNumber}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-stone-500 dark:text-stone-400 hover:text-[#C8796A] transition-colors">
                  <MessageCircle className="h-4 w-4 flex-shrink-0" />
                  <span>+62 858-3027-7488</span>
                </a>
              </li>
              <li>
                <a href="mailto:hello@aturla.com" className="flex items-center gap-2 text-sm text-stone-500 dark:text-stone-400 hover:text-[#C8796A] transition-colors">
                  <Mail className="h-4 w-4 flex-shrink-0" />
                  <span>hello@aturla.com</span>
                </a>
              </li>
              <li className="flex items-center gap-2 text-sm text-stone-500 dark:text-stone-400">
                <MapPin className="h-4 w-4 flex-shrink-0" />
                <span>Indonesia</span>
              </li>
            </ul>

            {/* Social */}
            <div className="flex items-center gap-3">
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-xl bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 flex items-center justify-center text-stone-500 hover:text-[#C8796A] hover:border-[#C8796A]/40 transition-all"
                aria-label="Instagram"
              >
                <Instagram className="h-4 w-4" />
              </a>
              <a
                href={tiktokUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-xl bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 flex items-center justify-center text-stone-500 hover:text-[#C8796A] hover:border-[#C8796A]/40 transition-all"
                aria-label="TikTok"
              >
                {/* TikTok icon */}
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05A6.34 6.34 0 003.15 15.3a6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V9.05a8.2 8.2 0 004.79 1.52V7.12a4.85 4.85 0 01-1.02-.43z" />
                </svg>
              </a>
              <a
                href={`https://wa.me/${waNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-xl bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 flex items-center justify-center text-stone-500 hover:text-emerald-500 hover:border-emerald-300 transition-all"
                aria-label="WhatsApp"
              >
                <MessageCircle className="h-4 w-4" />
              </a>
              <a
                href="https://facebook.com/aturla.store"
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-xl bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 flex items-center justify-center text-stone-500 hover:text-blue-500 hover:border-blue-300 transition-all"
                aria-label="Facebook"
              >
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
              </a>
            </div>
          </div>

          {/* Shop Links */}
          <div>
            <h3 className="font-display font-semibold text-stone-800 dark:text-stone-100 text-sm mb-4 uppercase tracking-wider">
              Shop
            </h3>
            <ul className="space-y-2.5">
              {shopLinks.map((link) => (
                <li key={link.path}>
                  <Link
                    to={link.path}
                    className="text-sm text-stone-500 dark:text-stone-400 hover:text-[#C8796A] dark:hover:text-[#C8796A] transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Info Links */}
          <div>
            <h3 className="font-display font-semibold text-stone-800 dark:text-stone-100 text-sm mb-4 uppercase tracking-wider">
              Informasi
            </h3>
            <ul className="space-y-2.5">
              {infoLinks.map((link) => (
                <li key={link.path}>
                  <Link
                    to={link.path}
                    className="text-sm text-stone-500 dark:text-stone-400 hover:text-[#C8796A] dark:hover:text-[#C8796A] transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Payment & We Accept */}
          <div>
            <h3 className="font-display font-semibold text-stone-800 dark:text-stone-100 text-sm mb-4 uppercase tracking-wider">
              Metode Pembayaran
            </h3>
            <div className="flex flex-wrap gap-1.5 mb-6">
              {paymentMethods.map((method) => (
                <span
                  key={method}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-[10px] font-semibold text-stone-600 dark:text-stone-300"
                >
                  {method}
                </span>
              ))}
            </div>

            {/* Same Day Delivery badge */}
            <div className="bg-rose-50 dark:bg-stone-800 rounded-xl p-3 border border-rose-100 dark:border-stone-700">
              <div className="flex items-center gap-2 mb-1">
                <Phone className="h-4 w-4 text-[#C8796A]" />
                <span className="text-xs font-semibold text-stone-700 dark:text-stone-200">Same Day Delivery</span>
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
                Tersedia untuk wilayah tertentu. Hubungi kami untuk konfirmasi ketersediaan pengiriman hari ini.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="border-t border-stone-200 dark:border-stone-800 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-stone-400 dark:text-stone-500">
            © 2026 Aturla. All Rights Reserved.
          </p>
          <div className="flex items-center gap-4">
            {legalLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className="text-xs text-stone-400 dark:text-stone-500 hover:text-[#C8796A] transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
