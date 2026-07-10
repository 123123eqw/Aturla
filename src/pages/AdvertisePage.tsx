import { useState } from 'react';
import SEO from '@/shared/components/SEO';
import { Header, Footer } from '@/shared/components';
import { Badge } from '@/shared/components/ui/badge';
import {
  Check,
  Megaphone,
  Users,
  Eye,
  Target,
  TrendingUp,
  Monitor,
  Smartphone,
  ArrowRight,
  Star,
  Zap,
  MessageCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// ============================================
// TYPES & DATA
// ============================================

type BillingPeriod = '1' | '3' | '6' | '12';

interface AdPackage {
  id: string;
  name: string;
  position: string;
  device: string;
  basePrice: number;
  features: string[];
  popular?: boolean;
  icon: typeof Monitor;
}

const WA_NUMBER = '6285830277488';

const DISCOUNTS: Record<BillingPeriod, { label: string; discount: number; badge?: string }> = {
  '1': { label: '1 Bulan', discount: 0 },
  '3': { label: '3 Bulan', discount: 0.10, badge: 'Hemat 10%' },
  '6': { label: '6 Bulan', discount: 0.15, badge: 'Hemat 15%' },
  '12': { label: '12 Bulan', discount: 0.25, badge: 'Hemat 25%' },
};

const AD_PACKAGES: AdPackage[] = [
  {
    id: 'sidebar',
    name: 'Sidebar',
    position: 'Kiri atau Kanan Calculator',
    device: 'Desktop only',
    basePrice: 99000,
    features: [
      'Posisi sidebar kiri/kanan',
      'Sticky saat scroll (selalu terlihat)',
      'Ukuran 160×600px',
      'Tampil di desktop',
      '~75.000 impresi/bulan',
    ],
    icon: Monitor,
  },
  {
    id: 'banner',
    name: 'Banner',
    position: 'Di atas Riwayat Perhitungan',
    device: 'Mobile + Desktop',
    basePrice: 149000,
    features: [
      'Posisi di atas riwayat',
      'Tampil di semua device',
      'Ukuran 728×90 / 320×100',
      'High visibility area',
      '~150.000 impresi/bulan',
    ],
    popular: true,
    icon: Smartphone,
  },
  {
    id: 'premium',
    name: 'Premium',
    position: 'Di atas Bulk Calculator',
    device: 'Mobile + Desktop',
    basePrice: 199000,
    features: [
      'Posisi premium (atas tools Pro)',
      'Tampil di semua device',
      'Ukuran 728×90 / 320×100',
      'Audience: power seller',
      '~150.000 impresi/bulan',
    ],
    icon: Zap,
  },
  {
    id: 'bundle',
    name: 'Full Bundle',
    position: 'Semua Slot',
    device: 'Semua Device',
    basePrice: 399000,
    features: [
      '2× Sidebar (kiri + kanan)',
      '2× Banner (Shopee + TikTok)',
      '1× Premium (atas Bulk)',
      'Dominasi halaman penuh',
      '~450.000 impresi/bulan',
    ],
    icon: Star,
  },
];

const STATS = [
  { label: 'Pengunjung/hari', value: '5.000+', icon: Users },
  { label: 'Impresi/bulan', value: '150K+', icon: Eye },
  { label: 'Target Audience', value: 'Seller Aktif', icon: Target },
  { label: 'Avg. Time on Page', value: '4+ menit', icon: TrendingUp },
];

function formatRupiah(amount: number): string {
  return 'Rp ' + amount.toLocaleString('id-ID');
}

function getPrice(basePrice: number, period: BillingPeriod): number {
  const discount = DISCOUNTS[period].discount;
  return Math.round(basePrice * (1 - discount));
}

function getTotalPrice(basePrice: number, period: BillingPeriod): number {
  return getPrice(basePrice, period) * parseInt(period);
}

function buildWhatsAppLink(pkg: AdPackage, period: BillingPeriod): string {
  const monthly = getPrice(pkg.basePrice, period);
  const total = getTotalPrice(pkg.basePrice, period);
  const periodLabel = DISCOUNTS[period].label;
  const text = `Halo Admin Zuxop, saya tertarik pasang iklan paket *${pkg.name}* di halaman Fee Calculator.\n\nDetail:\n• Posisi: ${pkg.position}\n• Device: ${pkg.device}\n• Durasi: ${periodLabel}\n• Harga: ${formatRupiah(monthly)}/bulan (Total: ${formatRupiah(total)})\n\nMohon info proses pemasangan selanjutnya. Terima kasih.`;
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`;
}

// ============================================
// PAGE COMPONENT
// ============================================

export default function AdvertisePage() {
  const [period, setPeriod] = useState<BillingPeriod>('1');
  const [selectedPkg, setSelectedPkg] = useState<string | null>(null);

  const BASE_URL = 'https://zuxop.com';

  const advertiseSchema = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: 'Iklan di Zuxop — Jangkau Seller & Pengguna Aktif',
    description: 'Promosikan brand Anda ke ribuan seller marketplace dan pengguna digital aktif di Zuxop. Slot iklan premium di halaman Fee Calculator, tool-tool gratis, dan halaman produk.',
    url: `${BASE_URL}/advertise`,
    provider: {
      '@type': 'Organization',
      '@id': `${BASE_URL}/#organization`,
      name: 'Zuxop',
    },
    areaServed: { '@type': 'Country', name: 'Indonesia' },
    offers: {
      '@type': 'AggregateOffer',
      lowPrice: 99000,
      highPrice: 1500000,
      priceCurrency: 'IDR',
      offerCount: 4,
    },
    audience: {
      '@type': 'Audience',
      audienceType: 'Seller Marketplace, Pengguna Digital Indonesia',
    },
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Beranda', item: BASE_URL },
      { '@type': 'ListItem', position: 2, name: 'Pasang Iklan', item: `${BASE_URL}/advertise` },
    ],
  };

  return (
    <>
      <SEO
        title="Pasang Iklan di Fee Calculator — Jangkau 5.000+ Seller Aktif"
        description="Promosikan brand Anda ke ribuan seller marketplace aktif. Slot iklan premium di halaman Fee Calculator Zuxop dengan harga terjangkau mulai Rp 99.000/bulan."
        keywords="pasang iklan zuxop, iklan seller marketplace, promosi tool seller, iklan fee calculator, jangkau seller shopee tiktok"
        canonicalPath="/advertise"
        jsonLd={[advertiseSchema, breadcrumbSchema]}
      />
      <Header />

      <main className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 pt-20 pb-16">
        {/* Hero */}
        <section className="px-4 pt-8 pb-12 text-center">
          <div className="mx-auto max-w-3xl">
            <Badge variant="secondary" className="mb-4 gap-1.5 text-xs">
              <Megaphone className="h-3 w-3" />
              Advertising
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
              Jangkau{' '}
              <span className="bg-gradient-to-r from-[#685AFF] to-purple-500 bg-clip-text text-transparent">
                5.000+ Seller
              </span>{' '}
              Aktif Setiap Hari
            </h1>
            <p className="mt-4 text-base text-muted-foreground sm:text-lg max-w-2xl mx-auto">
              Pasang iklan di halaman Fee Calculator Zuxop — tools yang digunakan seller Shopee, TikTok Shop & Tokopedia setiap hari untuk menghitung profit.
            </p>
          </div>
        </section>

        {/* Stats */}
        <section className="px-4 pb-12">
          <div className="mx-auto max-w-4xl grid grid-cols-2 sm:grid-cols-4 gap-3">
            {STATS.map((stat) => (
              <div key={stat.label} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 text-center shadow-sm">
                <stat.icon className="w-5 h-5 mx-auto mb-2 text-[#685AFF]" />
                <p className="text-xl font-bold text-foreground">{stat.value}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{stat.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Billing Toggle */}
        <section className="px-4 pb-8">
          <div className="mx-auto max-w-xl">
            <div className="text-center mb-4">
              <h2 className="text-2xl font-bold">Pilih Paket Iklan</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Pilih durasi kontrak — semakin lama, semakin hemat.
              </p>
            </div>

            {/* Period Toggle */}
            <div className="flex items-center justify-center">
              <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-1 gap-0.5">
                {(Object.entries(DISCOUNTS) as [BillingPeriod, typeof DISCOUNTS['1']][]).map(([key, val]) => (
                  <button
                    key={key}
                    onClick={() => setPeriod(key)}
                    className={cn(
                      'relative px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all',
                      period === key
                        ? 'bg-white dark:bg-slate-700 text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {val.label}
                    {val.badge && (
                      <span className="absolute -top-2 -right-1 px-1.5 py-0.5 rounded-full bg-green-500 text-white text-[8px] font-bold whitespace-nowrap">
                        {val.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Packages */}
        <section className="px-4 pb-12">
          <div className="mx-auto max-w-5xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {AD_PACKAGES.map((pkg) => {
                const monthly = getPrice(pkg.basePrice, period);
                const total = getTotalPrice(pkg.basePrice, period);
                const hasDiscount = DISCOUNTS[period].discount > 0;

                return (
                  <div
                    key={pkg.id}
                    className={cn(
                      'relative rounded-xl border p-5 transition-all cursor-pointer',
                      'bg-white dark:bg-slate-900 shadow-sm hover:shadow-lg',
                      selectedPkg === pkg.id
                        ? 'border-[#685AFF] ring-2 ring-[#685AFF]/20'
                        : pkg.popular
                          ? 'border-[#685AFF]/50'
                          : 'border-slate-200 dark:border-slate-700 hover:border-[#685AFF]/30'
                    )}
                    onClick={() => setSelectedPkg(pkg.id)}
                  >
                    {pkg.popular && (
                      <Badge className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-[#685AFF] text-white text-[10px] px-2">
                        Populer
                      </Badge>
                    )}

                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-8 h-8 rounded-lg bg-[#685AFF]/10 flex items-center justify-center">
                        <pkg.icon className="w-4 h-4 text-[#685AFF]" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-sm">{pkg.name}</h3>
                        <p className="text-[10px] text-muted-foreground">{pkg.device}</p>
                      </div>
                    </div>

                    {/* Price */}
                    <div className="mb-1">
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-bold text-[#685AFF]">{formatRupiah(monthly)}</span>
                        <span className="text-xs text-muted-foreground">/bln</span>
                      </div>
                      {hasDiscount && (
                        <p className="text-[10px] text-muted-foreground line-through">
                          {formatRupiah(pkg.basePrice)}/bln
                        </p>
                      )}
                    </div>

                    {/* Total */}
                    {parseInt(period) > 1 && (
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mb-3">
                        Total: <span className="font-semibold">{formatRupiah(total)}</span> untuk {DISCOUNTS[period].label}
                      </p>
                    )}

                    <p className="text-[11px] text-muted-foreground mb-3">{pkg.position}</p>

                    <ul className="space-y-1.5 mb-4">
                      {pkg.features.map((f) => (
                        <li key={f} className="flex items-start gap-1.5 text-xs text-muted-foreground">
                          <Check className="w-3.5 h-3.5 text-[#685AFF] mt-0.5 shrink-0" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>

                    <a
                      href={buildWhatsAppLink(pkg, period)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        'flex items-center justify-center gap-1.5 w-full py-2.5 rounded-lg text-xs font-semibold transition-all',
                        selectedPkg === pkg.id || pkg.popular
                          ? 'bg-[#685AFF] text-white hover:bg-[#574AE2] shadow-sm shadow-[#685AFF]/20'
                          : 'bg-[#685AFF]/10 text-[#685AFF] hover:bg-[#685AFF]/20'
                      )}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Pilih & Hubungi via WA
                    </a>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="px-4 pb-12">
          <div className="mx-auto max-w-3xl">
            <h2 className="text-xl font-bold text-center mb-6">Cara Pasang Iklan</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { step: '1', title: 'Pilih Paket', desc: 'Pilih slot iklan dan durasi yang sesuai budget Anda' },
                { step: '2', title: 'Kirim Materi', desc: 'Transfer pembayaran & kirim gambar iklan + link tujuan' },
                { step: '3', title: 'Tayang!', desc: 'Iklan tayang dalam 1×24 jam setelah pembayaran dikonfirmasi' },
              ].map((item) => (
                <div key={item.step} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 text-center shadow-sm">
                  <div className="w-8 h-8 rounded-full bg-[#685AFF] text-white text-sm font-bold flex items-center justify-center mx-auto mb-2">
                    {item.step}
                  </div>
                  <h4 className="font-semibold text-sm mb-1">{item.title}</h4>
                  <p className="text-xs text-muted-foreground">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Format & Terms */}
        <section className="px-4 pb-12">
          <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-sm">
            <h3 className="font-semibold text-base mb-4">Format & Ketentuan</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-muted-foreground">
              <div>
                <p className="font-medium text-foreground text-sm mb-2">Format Diterima:</p>
                <ul className="space-y-1">
                  <li>• Gambar: PNG, JPG, WebP (maks 500KB)</li>
                  <li>• Sidebar: 160×600px</li>
                  <li>• Banner: 728×90px (desktop) / 320×100px (mobile)</li>
                  <li>• Link tujuan: URL website / WhatsApp / Landing page</li>
                </ul>
              </div>
              <div>
                <p className="font-medium text-foreground text-sm mb-2">Ketentuan:</p>
                <ul className="space-y-1">
                  <li>• Pembayaran di muka (transfer/QRIS)</li>
                  <li>• Konten harus relevan (tools, jasa, produk digital)</li>
                  <li>• Tidak menerima: judi, dewasa, scam, MLM</li>
                  <li>• Revisi materi: 1× gratis per periode</li>
                  <li>• Laporan impresi & klik dikirim tiap minggu</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="px-4 pb-8">
          <div className="mx-auto max-w-xl text-center">
            <p className="text-sm text-muted-foreground mb-4">
              Ada pertanyaan? Langsung chat kami di WhatsApp.
            </p>
            <a
              href={`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent('Halo Admin Zuxop, saya ingin bertanya tentang pemasangan iklan di Fee Calculator. Bisa info lebih lanjut?')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#685AFF] text-white font-semibold text-sm hover:bg-[#574AE2] shadow-lg shadow-[#685AFF]/20 transition-all"
            >
              <MessageCircle className="w-4 h-4" />
              Chat Admin Sekarang
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
