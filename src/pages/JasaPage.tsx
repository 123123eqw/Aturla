import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import SEO, { getSeoConfigs } from "@/shared/components/SEO";
import { Header, Footer } from "@/shared/components";
import {
  ShieldCheck,
  Wallet,
  Globe,
  Smartphone,
  Video,
  BookOpen,
  FileText,
  ArrowRight,
  CheckCircle,
  Clock,
  Shield,
  TrendingUp,
  Sparkles,
  ArrowUpRight,
  MessageCircle,
  Zap,
} from "lucide-react";

// Services data
const SERVICES = [
  {
    id: "midman-rekber",
    icon: ShieldCheck,
    title: "Jasa Midman / Rekber",
    shortTitle: "Midman/Rekber",
    description: "Jasa transaksi aman untuk jual beli akun, item game, atau aset digital. Uang aman sampai deal selesai.",
    price: "Mulai Rp 10.000",
    benefits: ["Transaksi 100% aman", "Uang dipegang escrow", "Deal cepat", "Anti tipu-tipu"],
    color: "from-emerald-500 to-teal-500",
    bgColor: "bg-emerald-50 dark:bg-emerald-900/20",
    borderColor: "border-emerald-200 dark:border-emerald-800",
    textColor: "text-emerald-700 dark:text-emerald-400",
  },
  {
    id: "convert-paypal",
    icon: Wallet,
    title: "Jasa Convert Saldo PayPal",
    shortTitle: "Convert PayPal",
    description: "Convert saldo PayPal ke Rupiah dengan rate kompetitif. Proses cepat dalam 1x24 jam.",
    price: "Rate: Rp 12.200/$",
    benefits: ["Rate terbaik", "Proses 1x24 jam", "Minimal $10", "Trusted seller"],
    color: "from-blue-500 to-indigo-500",
    bgColor: "bg-blue-50 dark:bg-blue-900/20",
    borderColor: "border-blue-200 dark:border-blue-800",
    textColor: "text-blue-700 dark:text-blue-400",
  },
  {
    id: "website",
    icon: Globe,
    title: "Jasa Pembuatan Website",
    shortTitle: "Website",
    description: "Buat website profesional untuk bisnis, portfolio, atau toko online. Design modern & responsive.",
    price: "Mulai Rp 500.000",
    benefits: ["Design custom", "Responsive", "SEO ready", "Free domain 1 tahun"],
    color: "from-purple-500 to-violet-500",
    bgColor: "bg-purple-50 dark:bg-purple-900/20",
    borderColor: "border-purple-200 dark:border-purple-800",
    textColor: "text-purple-700 dark:text-purple-400",
  },
  {
    id: "nokos",
    icon: Smartphone,
    title: "Jasa Nokos (Nomor Kosong)",
    shortTitle: "Nokos",
    description: "Sewa nomor kosong untuk verifikasi WhatsApp, Telegram, dan aplikasi lain. Bergaransi full.",
    price: "Mulai Rp 1.500",
    benefits: ["Semua Negara","Nomor aktif", "All Aplikasi ready", "Ganti nomor garansi", "Support 24/7"],
    color: "from-orange-500 to-amber-500",
    bgColor: "bg-orange-50 dark:bg-orange-900/20",
    borderColor: "border-orange-200 dark:border-orange-800",
    textColor: "text-orange-700 dark:text-orange-400",
  },
  {
    id: "editing-video",
    icon: Video,
    title: "Jasa Editing Video",
    shortTitle: "Editing Video",
    description: "Edit video profesional untuk YouTube, TikTok, Instagram Reels, dan kebutuhan bisnis.",
    price: "Mulai Rp 50.000",
    benefits: ["Editor berpengalaman", "Revisi 3x", "Revisi cepat", "Subtitle included"],
    color: "from-rose-500 to-pink-500",
    bgColor: "bg-rose-50 dark:bg-rose-900/20",
    borderColor: "border-rose-200 dark:border-rose-800",
    textColor: "text-rose-700 dark:text-rose-400",
  },
  {
    id: "nulis-skripsi",
    icon: BookOpen,
    title: "Jasa Nulis Skripsi",
    shortTitle: "Nulis Skripsi",
    description: "Bantuan penulisan skripsi dari bab 1-5. Tim dosen berpengalaman, plagiasi <10%, full bimbingan.",
    price: "Mulai Rp 1.500.000",
    benefits: ["Dosen berpengalaman", "Plagiasi <10%", "Full bimbingan", "Revisi sampai ACC"],
    color: "from-cyan-500 to-sky-500",
    bgColor: "bg-cyan-50 dark:bg-cyan-900/20",
    borderColor: "border-cyan-200 dark:border-cyan-800",
    textColor: "text-cyan-700 dark:text-cyan-400",
  },
  {
    id: "revisi-tugas",
    icon: FileText,
    title: "Jasa Revisi Tugas / Thesis / Skripsi",
    shortTitle: "Revisi Tugas",
    description: "Revisi tugas, makalah, proposal, thesis, atau skripsi dengan cepat dan akurat.",
    price: "Mulai Rp 25.000/hal",
    benefits: ["Revisi cepat", "Semua jurusan", "Format sesuai", "Turnitin check"],
    color: "from-slate-500 to-gray-500",
    bgColor: "bg-slate-50 dark:bg-slate-800/50",
    borderColor: "border-slate-200 dark:border-slate-700",
    textColor: "text-slate-700 dark:text-slate-400",
  },
];

export default function JasaPage() {
  const { t, i18n } = useTranslation();
  const lang = (i18n.language || "id") as "id" | "en" | "ms";
  const seoConfig = getSeoConfigs(lang).jasa;
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Why choose us icons
  const WHY_ICONS = [Shield, Clock, TrendingUp, Sparkles];

  // Structured data
  const serviceSchema = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: t('jasaPage.schemaName'),
    description: seoConfig.description,
    provider: {
      "@type": "Organization",
      name: "Zuxop Store",
      url: "https://zuxop.com",
    },
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: t('jasaPage.schemaCatalog'),
      itemListElement: SERVICES.map((service) => ({
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          name: service.title,
          description: service.description,
        },
      })),
    },
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: t('header.home'),
        item: "https://zuxop.com/",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: t('jasaPage.breadcrumbServices'),
        item: "https://zuxop.com/jasa",
      },
    ],
  };

  const faqItems = [
    { q: t('jasaPage.faq.q1'), a: t('jasaPage.faq.a1') },
    { q: t('jasaPage.faq.q2'), a: t('jasaPage.faq.a2') },
    { q: t('jasaPage.faq.q3'), a: t('jasaPage.faq.a3') },
    { q: t('jasaPage.faq.q4'), a: t('jasaPage.faq.a4') },
    { q: t('jasaPage.faq.q5'), a: t('jasaPage.faq.a5') },
  ];

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };

  return (
    <>
      <SEO
        {...seoConfig}
        ogType="website"
        jsonLd={{ "@graph": [serviceSchema, breadcrumbSchema, faqSchema] } as Record<string, unknown>}
        keywords={t('jasaPage.keywords')}
      />

      <Header />

      <main className="min-h-screen bg-white dark:bg-gray-950">
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700 pt-24 pb-16 lg:pt-32 lg:pb-24">
          {/* Background Pattern */}
          <div className="absolute inset-0 opacity-10">
            <div className="absolute top-0 left-0 w-96 h-96 bg-white rounded-full -translate-x-1/2 -translate-y-1/2 blur-3xl" />
            <div className="absolute bottom-0 right-0 w-96 h-96 bg-white rounded-full translate-x-1/2 translate-y-1/2 blur-3xl" />
          </div>

          <div className="container relative z-10 mx-auto px-4">
            <div className="max-w-4xl mx-auto text-center">
              {/* Badge */}
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/20 backdrop-blur-sm text-white text-sm font-medium mb-6">
                <Sparkles className="w-4 h-4" />
                {t('jasaPage.badge')}
              </div>

              {/* Title */}
              <h1 className="text-3xl md:text-4xl lg:text-5xl xl:text-6xl font-bold text-white mb-6 leading-tight">
                {t('jasaPage.heroTitle').split(t('jasaPage.heroTitleHighlight'))[0]}
                <span className="text-blue-200">{t('jasaPage.heroTitleHighlight')}</span>
                {t('jasaPage.heroTitle').split(t('jasaPage.heroTitleHighlight'))[1]}
                <br />
                {t('jasaPage.heroTitle2')}
              </h1>

              {/* Description */}
              <p className="text-blue-100 text-lg md:text-xl max-w-2xl mx-auto mb-8">
                {t('jasaPage.heroDesc')}
              </p>

              {/* CTA Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <a
                  href="#layanan"
                  onClick={(e) => {
                    e.preventDefault();
                    document.querySelector("#layanan")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="inline-flex items-center gap-2 px-8 py-4 bg-white text-blue-700 rounded-xl font-semibold hover:bg-blue-50 transition-all shadow-lg hover:shadow-xl cursor-pointer"
                >
                  <Zap className="w-5 h-5" />
                  {t('jasaPage.ctaServices')}
                  <ArrowRight className="w-5 h-5" />
                </a>
                <a
                  href="https://wa.me/6285830277488"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-8 py-4 bg-blue-700/50 text-white border border-white/30 rounded-xl font-semibold hover:bg-blue-700/70 transition-all"
                >
                  <MessageCircle className="w-5 h-5" />
                  {t('jasaPage.ctaWhatsApp')}
                </a>
              </div>

              {/* Trust Badges */}
              <div className="flex flex-wrap items-center justify-center gap-6 mt-10 text-blue-100 text-sm">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  <span>{t('jasaPage.trustSafe')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  <span>{t('jasaPage.trustGuaranteed')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  <span>{t('jasaPage.trustSupport')}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Wave Divider */}
          <div className="absolute bottom-0 left-0 right-0">
            <svg viewBox="0 0 1440 120" fill="none" className="w-full h-auto" preserveAspectRatio="none">
              <path
                d="M0 120L60 110C120 100 240 80 360 70C480 60 600 60 720 65C840 70 960 80 1080 85C1200 90 1320 90 1380 90L1440 90V120H1380C1320 120 1200 120 1080 120C960 120 840 120 720 120C600 120 480 120 360 120C240 120 120 120 60 120H0Z"
                fill="white"
                className="dark:fill-gray-950"
              />
            </svg>
          </div>
        </section>

        {/* Services Grid */}
        <section id="layanan" className="py-16 lg:py-24">
          <div className="container mx-auto px-4">
            {/* Section Header */}
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold text-gray-900 dark:text-white mb-4">
                {t('jasaPage.servicesTitle').split(t('jasaPage.servicesTitleHighlight'))[0]}
                <span className="text-blue-600">{t('jasaPage.servicesTitleHighlight')}</span>
                {t('jasaPage.servicesTitle').split(t('jasaPage.servicesTitleHighlight'))[1]}
              </h2>
              <p className="text-gray-500 dark:text-gray-400">
                {t('jasaPage.servicesDesc')}
              </p>
            </div>

            {/* Services Grid */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 max-w-7xl mx-auto">
              {SERVICES.map((service) => (
                <a
                  key={service.id}
                  href="https://wa.me/6285830277488"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group relative overflow-hidden rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 hover:border-blue-300 dark:hover:border-blue-700 transition-all duration-300 hover:shadow-xl hover:-translate-y-1"
                >
                  {/* Gradient Background */}
                  <div
                    className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${service.color} opacity-5 dark:opacity-10 rounded-bl-full transition-opacity group-hover:opacity-10 dark:group-hover:opacity-20`}
                  />

                  <div className="p-6">
                    {/* Icon & Title */}
                    <div className="flex items-start gap-4 mb-4">
                      <div
                        className={`w-14 h-14 rounded-xl bg-gradient-to-br ${service.color} flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform flex-shrink-0`}
                      >
                        <service.icon className="w-7 h-7 text-white flex-shrink-0" />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                          {service.title}
                        </h3>
                        <p className={`text-sm font-semibold ${service.textColor} mt-1`}>
                          {service.price}
                        </p>
                      </div>
                    </div>

                    {/* Description */}
                    <p className="text-sm text-gray-600 dark:text-gray-300 mb-4 line-clamp-2 leading-relaxed">
                      {service.description}
                    </p>

                    {/* Benefits */}
                    <div className={`p-3 rounded-xl ${service.bgColor} ${service.borderColor} border`}>
                      <p className={`text-xs font-semibold ${service.textColor} mb-2`}>
                        {t('jasaPage.benefits')}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {service.benefits.map((benefit, idx) => (
                          <span
                            key={idx}
                            className="text-[10px] px-2 py-1 rounded-md bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 font-medium"
                          >
                            {benefit}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* CTA */}
                    <div className="mt-4 flex items-center justify-between">
                      <span className="text-blue-600 font-bold text-sm group-hover:gap-3 transition-all flex items-center gap-1">
                        {t('jasaPage.orderNow')}
                        <ArrowUpRight className="w-4 h-4" />
                      </span>
                      <MessageCircle className="w-5 h-5 text-blue-400" />
                    </div>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </section>

        {/* Why Choose Us */}
        <section className="py-16 lg:py-24 bg-gradient-to-br from-gray-900 to-slate-800">
          <div className="container mx-auto px-4">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold text-white mb-4">
                {t('jasaPage.whyTitle')}{" "}
                <span className="text-blue-400">{t('jasaPage.whyTitleHighlight')}</span>?
              </h2>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
              {([
                { icon: WHY_ICONS[0], title: t('jasaPage.why.safe'), desc: t('jasaPage.why.safeDesc') },
                { icon: WHY_ICONS[1], title: t('jasaPage.why.fast'), desc: t('jasaPage.why.fastDesc') },
                { icon: WHY_ICONS[2], title: t('jasaPage.why.cheap'), desc: t('jasaPage.why.cheapDesc') },
                { icon: WHY_ICONS[3], title: t('jasaPage.why.guarantee'), desc: t('jasaPage.why.guaranteeDesc') },
              ]).map((item, idx) => (
                <div
                  key={idx}
                  className="p-6 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors"
                >
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-500 flex items-center justify-center mb-4 flex-shrink-0">
                    <item.icon className="w-6 h-6 text-white flex-shrink-0" />
                  </div>
                  <h3 className="text-lg font-bold text-white mb-2">{item.title}</h3>
                  <p className="text-gray-400 text-sm">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How to Order */}
        <section className="py-16 lg:py-24">
          <div className="container mx-auto px-4">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold text-gray-900 dark:text-white mb-4">
                {t('jasaPage.howTitle').split(t('jasaPage.howTitleHighlight'))[0]}
                <span className="text-blue-600">{t('jasaPage.howTitleHighlight')}</span>
                {t('jasaPage.howTitle').split(t('jasaPage.howTitleHighlight'))[1]}
              </h2>
            </div>

            <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
              {([
                { step: "1", title: t('jasaPage.how.step1'), desc: t('jasaPage.how.step1Desc') },
                { step: "2", title: t('jasaPage.how.step2'), desc: t('jasaPage.how.step2Desc') },
                { step: "3", title: t('jasaPage.how.step3'), desc: t('jasaPage.how.step3Desc') },
              ]).map((item, idx) => (
                <div key={idx} className="relative text-center">
                  {idx < 2 && (
                    <div className="hidden md:block absolute top-8 left-[60%] w-[80%] h-0.5 bg-gradient-to-r from-blue-500 to-blue-200" />
                  )}

                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-500 to-indigo-500 flex items-center justify-center mx-auto mb-4 shadow-lg flex-shrink-0">
                    <span className="text-white text-xl font-bold">{item.step}</span>
                  </div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">{item.title}</h3>
                  <p className="text-gray-500 dark:text-gray-400 text-sm">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="py-16 lg:py-24 bg-gray-50 dark:bg-gray-900/50">
          <div className="container mx-auto px-4">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold text-gray-900 dark:text-white mb-4">
                {t('jasaPage.faqTitle')}{" "}
                <span className="text-blue-600">{t('jasaPage.faqTitleHighlight')}</span>
              </h2>
            </div>

            <div className="max-w-3xl mx-auto space-y-4">
              {faqItems.map((item, idx) => (
                <div
                  key={idx}
                  className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden"
                >
                  <button
                    onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                    className="w-full flex items-center justify-between p-6 text-left hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                  >
                    <span className="font-semibold text-gray-900 dark:text-white pr-4">{item.q}</span>
                    <ArrowRight
                      className={`w-5 h-5 text-blue-600 flex-shrink-0 transition-transform ${
                        openFaq === idx ? "rotate-90" : ""
                      }`}
                    />
                  </button>
                  <div
                    className={`overflow-hidden transition-all duration-300 ease-in-out ${
                      openFaq === idx ? "max-h-96 opacity-100" : "max-h-0 opacity-0"
                    }`}
                  >
                    <div className="px-6 pb-6">
                      <p className="text-gray-500 dark:text-gray-400 leading-relaxed">{item.a}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="py-16 lg:py-24">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto">
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700 p-8 md:p-12">
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl" />
                <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2 blur-2xl" />

                <div className="relative z-10 text-center">
                  <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold text-white mb-4">
                    {t('jasaPage.ctaTitle')}
                  </h2>
                  <p className="text-blue-100 max-w-xl mx-auto mb-8">
                    {t('jasaPage.ctaDesc')}
                  </p>

                  <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                    <a
                      href="https://wa.me/6285830277488"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-8 py-4 bg-white text-blue-700 rounded-xl font-semibold hover:bg-blue-50 transition-all shadow-lg"
                    >
                      <MessageCircle className="w-5 h-5" />
                      {t('jasaPage.ctaWhatsAppBtn')}
                    </a>
                    <Link
                      to="/products"
                      className="inline-flex items-center gap-2 px-8 py-4 bg-blue-700/50 text-white border border-white/30 rounded-xl font-semibold hover:bg-blue-700/70 transition-all"
                    >
                      {t('jasaPage.ctaProducts')}
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
