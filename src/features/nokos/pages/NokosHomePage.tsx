import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Smartphone,
  Zap,
  Shield,
  Globe,
  Clock,
  CheckCircle,
  Star,
  History,
  Sparkles,
  Lock,
  RefreshCw,
  MessageCircle,
  Package,
  Play,
  ShieldCheck,
  BadgeCheck,
  LockKeyhole,
  Globe2,
  Wallet as WalletIcon,
  Send,
  Gift,
  Tag,
  Bell,
  ArrowRight,
  Search,
  Award,
  Headphones,
  Quote,
  ChevronDown,
  Phone,
  Rocket,
  Target,
  Layers,
  CreditCard,
} from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { Card, CardContent } from '@/shared/components/ui/card'
import { Badge } from '@/shared/components/ui/badge'
import { Input } from '@/shared/components/ui/input'
import { Header, Footer } from '@/shared/components'
import { NokosOrderWidget } from '../components/NokosOrderWidget'
import { NokosCountryGrid } from '../components/NokosCountryGrid'
import SEO from '@/shared/components/SEO'
import { PWAInstallBanner } from '@/components/pwa/PWAInstallBanner'
import { useToast } from '@/shared/hooks'
import { newsletterService } from '@/services/newsletterService'

// ─── Trust Signals ──────────────────────────────────────────
const TRUST_SIGNALS = [
  { number: '50K+', labelKey: 'nokosPage.trustSignals.totalOrders', icon: Package, sublabelKey: 'nokosPage.trustSignals.totalOrdersSub' },
  { number: '4.9/5', labelKey: 'nokosPage.trustSignals.customerRating', icon: Star, sublabelKey: 'nokosPage.trustSignals.customerRatingSub' },
  { number: '180+', labelKey: 'nokosPage.trustSignals.countriesAvailable', icon: Globe, sublabelKey: 'nokosPage.trustSignals.countriesAvailableSub' },
  { number: '99.9%', labelKey: 'nokosPage.trustSignals.serverUptime', icon: Clock, sublabelKey: 'nokosPage.trustSignals.serverUptimeSub' },
]

// ─── How it works ───────────────────────────────────────────
const HOW_IT_WORKS = [
  {
    step: 1,
    titleKey: 'nokosPage.howItWorks.step1Title',
    descKey: 'nokosPage.howItWorks.step1Desc',
    icon: Globe2,
    color: 'from-violet-500 to-purple-500',
  },
  {
    step: 2,
    titleKey: 'nokosPage.howItWorks.step2Title',
    descKey: 'nokosPage.howItWorks.step2Desc',
    icon: Smartphone,
    color: 'from-indigo-500 to-blue-500',
  },
  {
    step: 3,
    titleKey: 'nokosPage.howItWorks.step3Title',
    descKey: 'nokosPage.howItWorks.step3Desc',
    icon: WalletIcon,
    color: 'from-emerald-500 to-green-500',
  },
  {
    step: 4,
    titleKey: 'nokosPage.howItWorks.step4Title',
    descKey: 'nokosPage.howItWorks.step4Desc',
    icon: Phone,
    color: 'from-amber-500 to-orange-500',
  },
]

// ─── Features ───────────────────────────────────────────────
const FEATURES = [
  {
    icon: Zap,
    titleKey: 'nokosPage.features.instantTitle',
    descKey: 'nokosPage.features.instantDesc',
    color: 'from-yellow-500 to-orange-500',
  },
  {
    icon: ShieldCheck,
    titleKey: 'nokosPage.features.guaranteeTitle',
    descKey: 'nokosPage.features.guaranteeDesc',
    color: 'from-emerald-500 to-green-500',
  },
  {
    icon: Globe,
    titleKey: 'nokosPage.features.countriesTitle',
    descKey: 'nokosPage.features.countriesDesc',
    color: 'from-blue-500 to-cyan-500',
  },
  {
    icon: LockKeyhole,
    titleKey: 'nokosPage.features.secureTitle',
    descKey: 'nokosPage.features.secureDesc',
    color: 'from-violet-500 to-purple-500',
  },
  {
    icon: Headphones,
    titleKey: 'nokosPage.features.supportTitle',
    descKey: 'nokosPage.features.supportDesc',
    color: 'from-pink-500 to-rose-500',
  },
  {
    icon: BadgeCheck,
    titleKey: 'nokosPage.features.trustedTitle',
    descKey: 'nokosPage.features.trustedDesc',
    color: 'from-amber-500 to-yellow-500',
  },
]

// ─── Use Cases ──────────────────────────────────────────────
const USE_CASES = [
  {
    icon: Rocket,
    titleKey: 'nokosPage.useCases.businessTitle',
    descKey: 'nokosPage.useCases.businessDesc',
  },
  {
    icon: Target,
    titleKey: 'nokosPage.useCases.cryptoTitle',
    descKey: 'nokosPage.useCases.cryptoDesc',
  },
  {
    icon: Layers,
    titleKey: 'nokosPage.useCases.multiAccountTitle',
    descKey: 'nokosPage.useCases.multiAccountDesc',
  },
  {
    icon: Shield,
    titleKey: 'nokosPage.useCases.privacyTitle',
    descKey: 'nokosPage.useCases.privacyDesc',
  },
]

// ─── Payment methods ────────────────────────────────────────
const PAYMENT_METHODS = [
  { name: 'QRIS', icon: '📱' },
  { name: 'Bank Transfer', icon: '🏦' },
  { name: 'OVO', icon: '💜' },
  { name: 'DANA', icon: '💙' },
  { name: 'GoPay', icon: '💚' },
  { name: 'Kripto', icon: '₿' },
  { name: 'Wallet Zuxop', icon: '💰' },
]

// ─── FAQ ────────────────────────────────────────────────────
const FAQ_KEYS = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8'] as const

// ─── Testimonials ───────────────────────────────────────────
const TESTIMONIAL_KEYS = ['t1', 't2', 't3', 't4', 't5', 't6'] as const

// ─── Stats Counter Component ────────────────────────────────
function StatsCounter() {
  const { t } = useTranslation()
  return (
    <section className="bg-white border-b border-gray-200 py-8">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-8">
          {TRUST_SIGNALS.map((s) => (
            <div
              key={s.labelKey}
              className="flex items-center gap-3 justify-center md:justify-start"
            >
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-100 to-indigo-100 flex items-center justify-center flex-shrink-0">
                <s.icon className="w-6 h-6 text-violet-600" />
              </div>
              <div className="min-w-0">
                <div className="text-lg md:text-2xl font-bold text-gray-900">
                  {s.number}
                </div>
                <div className="text-xs text-gray-500">
                  {t(s.labelKey)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ─── Newsletter Section Component ───────────────────────────
function NewsletterSection() {
  const { t } = useTranslation()
  const { toast } = useToast()
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !email.includes('@')) {
      toast({
        title: t('nokosPage.newsletter.toastInvalidEmail'),
        description: t('nokosPage.newsletter.toastInvalidEmailDesc'),
        variant: 'destructive',
      })
      return
    }
    setIsLoading(true)
    try {
      await newsletterService.subscribe({
        email: email.trim(),
        name: name.trim() || undefined,
        source: 'nokos_page',
      })
      setIsSuccess(true)
      toast({
        title: t('nokosPage.newsletter.toastSuccess'),
        description: t('nokosPage.newsletter.toastSuccessDesc'),
      })
    } catch (error: any) {
      toast({
        title: t('nokosPage.newsletter.toastError'),
        description: error?.message || t('nokosPage.newsletter.toastErrorDesc'),
        variant: 'destructive',
      })
    } finally {
      setIsLoading(false)
    }
  }

  if (isSuccess) {
    return (
      <section className="py-12 bg-gradient-to-r from-violet-50 to-indigo-50">
        <div className="container mx-auto px-4 max-w-2xl text-center">
          <div className="bg-white rounded-2xl shadow-lg p-8 border border-violet-100">
            <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-emerald-600" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">
              {t('nokosPage.newsletter.successTitle')}
            </h3>
            <p className="text-gray-600">
              {t('nokosPage.newsletter.successDesc')}
            </p>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="py-14 bg-gradient-to-r from-violet-50 via-purple-50 to-indigo-50">
      <div className="container mx-auto px-4">
        <Card className="max-w-4xl mx-auto border-0 shadow-2xl overflow-hidden">
          <div className="grid md:grid-cols-2">
            {/* Left side - Visual */}
            <div className="bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-600 p-8 md:p-10 text-white flex flex-col justify-center relative overflow-hidden">
              <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
              <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/10 rounded-full translate-y-1/2 -translate-x-1/2" />

              <div className="relative z-10">
                <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center mb-4 backdrop-blur-sm">
                  <Bell className="w-7 h-7 text-white" />
                </div>
                <h3 className="text-2xl md:text-3xl font-bold mb-3">
                  {t('nokosPage.newsletter.promoTitle')}
                </h3>
                <p className="text-white/90 text-sm md:text-base mb-6">
                  {t('nokosPage.newsletter.promoDesc')}
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-3 py-1.5 bg-white/20 rounded-full text-xs font-medium backdrop-blur-sm">
                    {t('nokosPage.newsletter.discount')}
                  </span>
                  <span className="px-3 py-1.5 bg-white/20 rounded-full text-xs font-medium backdrop-blur-sm">
                    {t('nokosPage.newsletter.flashSale')}
                  </span>
                  <span className="px-3 py-1.5 bg-white/20 rounded-full text-xs font-medium backdrop-blur-sm">
                    {t('nokosPage.newsletter.bonusCoin')}
                  </span>
                </div>
              </div>
            </div>

            {/* Right side - Form */}
            <div className="p-8 md:p-10 bg-white">
              <h4 className="font-bold text-lg text-gray-900 mb-1">
                {t('nokosPage.newsletter.formTitle')}
              </h4>
              <p className="text-sm text-gray-500 mb-5">
                {t('nokosPage.newsletter.formSubtitle')}
              </p>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="text-sm text-gray-600 mb-1.5 block font-medium">
                    {t('nokosPage.newsletter.nameLabel')}
                  </label>
                  <Input
                    type="text"
                    placeholder="John Doe"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={isLoading}
                    className="h-12"
                  />
                </div>
                <div>
                  <label className="text-sm text-gray-600 mb-1.5 block font-medium">
                    {t('nokosPage.newsletter.emailLabel')} <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="email"
                    placeholder="email@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={isLoading}
                    className="h-12"
                  />
                </div>
                <Button
                  type="submit"
                  size="lg"
                  className="w-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 font-semibold"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4 mr-2" />
                  )}
                  {t('nokosPage.newsletter.submitButton')}
                </Button>
              </form>

              <div className="mt-5 pt-5 border-t grid grid-cols-3 gap-3 text-center">
                <div>
                  <Gift className="w-5 h-5 text-violet-600 mx-auto mb-1" />
                  <span className="text-xs text-gray-600">{t('nokosPage.newsletter.benefitDiscount')}</span>
                </div>
                <div>
                  <Tag className="w-5 h-5 text-violet-600 mx-auto mb-1" />
                  <span className="text-xs text-gray-600">{t('nokosPage.newsletter.benefitPromo')}</span>
                </div>
                <div>
                  <Sparkles className="w-5 h-5 text-violet-600 mx-auto mb-1" />
                  <span className="text-xs text-gray-600">{t('nokosPage.newsletter.benefitUpdate')}</span>
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </section>
  )
}

// ─── Main Page ──────────────────────────────────────────────
export function NokosHomePage() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  // ─── SEO Schema ───────────────────────────────────────────
  const pageUrl = 'https://zuxop.com/nokos'

  const structuredData = useMemo(
    () => [
      // Breadcrumb
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Beranda', item: 'https://zuxop.com' },
          { '@type': 'ListItem', position: 2, name: 'Nokos', item: pageUrl },
        ],
      },
      // Service
      {
        '@context': 'https://schema.org',
        '@type': 'Service',
        serviceType: 'Virtual Number / OTP Verification',
        name: 'Nokos Zuxop - Layanan Nomor Virtual OTP',
        provider: {
          '@type': 'Organization',
          name: 'Zuxop',
          url: 'https://zuxop.com',
          logo: 'https://zuxop.com/icons/icon-512x512.png',
        },
        areaServed: 'Worldwide',
        description:
          'Layanan nomor virtual (nokos) untuk verifikasi OTP WhatsApp, Telegram, Google, dan 500+ aplikasi populer. Tersedia di 180+ negara dengan harga mulai Rp 2.000.',
        offers: {
          '@type': 'AggregateOffer',
          priceCurrency: 'IDR',
          lowPrice: '2000',
          highPrice: '50000',
          offerCount: '500',
          availability: 'https://schema.org/InStock',
        },
        aggregateRating: {
          '@type': 'AggregateRating',
          ratingValue: '4.9',
          ratingCount: '5184',
          bestRating: '5',
          worstRating: '1',
        },
      },
      // Product (for Google Shopping & rich snippets)
      {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: 'Nomor Virtual OTP (Nokos)',
        description:
          'Beli nomor virtual murah untuk verifikasi OTP berbagai platform. Aktif instan, bergaransi, 180+ negara tersedia.',
        image: 'https://zuxop.com/og-nokos.jpg',
        url: pageUrl,
        brand: { '@type': 'Brand', name: 'Zuxop Store' },
        category: 'Telecommunications/Virtual Number',
        offers: {
          '@type': 'AggregateOffer',
          priceCurrency: 'IDR',
          lowPrice: '2000',
          availability: 'https://schema.org/InStock',
          seller: { '@type': 'Organization', name: 'Zuxop Store' },
        },
        aggregateRating: {
          '@type': 'AggregateRating',
          ratingValue: '4.9',
          reviewCount: '5184',
        },
        review: TESTIMONIAL_KEYS.slice(0, 3).map((key) => ({
          '@type': 'Review',
          reviewRating: { '@type': 'Rating', ratingValue: 5, bestRating: 5 },
          author: { '@type': 'Person', name: t(`nokosPage.testimonials.${key}Name`) },
          reviewBody: t(`nokosPage.testimonials.${key}Text`),
        })),
      },
      // FAQ
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: FAQ_KEYS.map((key) => ({
          '@type': 'Question',
          name: t(`nokosPage.faq.${key}`),
          acceptedAnswer: { '@type': 'Answer', text: t(`nokosPage.faq.${key.replace('q', 'a')}`) },
        })),
      },
      // HowTo
      {
        '@context': 'https://schema.org',
        '@type': 'HowTo',
        name: 'Cara Beli Nokos di Zuxop',
        description:
          'Panduan lengkap cara membeli nomor virtual untuk verifikasi OTP di Zuxop dalam 4 langkah mudah.',
        totalTime: 'PT2M',
        step: HOW_IT_WORKS.map((s, i) => ({
          '@type': 'HowToStep',
          position: i + 1,
          name: t(s.titleKey),
          text: t(s.descKey),
        })),
      },
      // WebSite SearchAction
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Zuxop Nokos',
        url: pageUrl,
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: 'https://zuxop.com/nokos/apps?q={search_term_string}',
          },
          'query-input': 'required name=search_term_string',
        },
      },
    ],
    [t],
  )

  return (
    <>
      <SEO
        title="Beli Nokos Murah dan Cepat Serta Bergaransi"
        description="Beli nomor virtual (nokos) murah untuk verifikasi OTP WhatsApp, Telegram, Google, dan 500+ aplikasi populer. Mulai Rp 2.000, aktif instan, garansi 100% uang kembali. 180+ negara tersedia, support 24/7."
        canonical={pageUrl}
        canonicalPath="/nokos"
        ogImage="https://zuxop.com/og-nokos.jpg"
        ogType="product"
        productPrice="2000"
        productCurrency="IDR"
        productAvailability="InStock"
        keywords="nokos, nomor virtual, beli nomor otp, nokos murah, nomor kosong, verifikasi whatsapp, nomor indonesia, 5sim, nokos wa, nokos telegram, virtual number indonesia, sms otp online, beli nomor sementara, nokos bergaransi, nokos aktif instan, nomor virtual murah 2026"
        jsonLd={structuredData as Record<string, unknown>[]}
      />

      <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white flex flex-col">
        <Header />

        {/* PWA Install Banner */}
        <PWAInstallBanner />

        <main className="flex-1">
          {/* ─── Hero Section ─────────────────────────────────── */}
          <section className="relative bg-gradient-to-br from-violet-600 via-violet-700 to-indigo-800 text-white overflow-hidden">
            {/* Background patterns */}
            <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_30%_50%,white_1px,transparent_1px)] bg-[length:24px_24px]" />
            <div className="absolute top-20 -left-20 w-96 h-96 bg-violet-400/30 rounded-full blur-3xl" />
            <div className="absolute bottom-20 -right-20 w-[32rem] h-[32rem] bg-indigo-400/30 rounded-full blur-3xl" />

            <div className="container mx-auto px-4 py-16 md:py-24 relative z-10">
              <div className="grid lg:grid-cols-2 gap-12 items-center">
                {/* Left content */}
                <div>
                  {/* Trust badge */}
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 mb-6">
                    <BadgeCheck className="w-4 h-4 text-emerald-300" />
                    <span className="text-sm font-medium">
                      {t('nokosPage.hero.trustBadge')}
                    </span>
                  </div>

                  <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold mb-6 leading-[1.1]">
                    {t('nokosPage.hero.title')}
                    <br />
                    <span className="bg-gradient-to-r from-yellow-300 via-amber-300 to-orange-300 bg-clip-text text-transparent">
                      {t('nokosPage.hero.titleHighlight')}
                    </span>
                  </h1>

                  <p className="text-lg md:text-xl text-white/90 mb-8 max-w-xl leading-relaxed">
                    Verifikasi OTP{' '}
                    <strong className="text-yellow-300">WhatsApp</strong>,{' '}
                    <strong className="text-yellow-300">Telegram</strong>,{' '}
                    <strong className="text-yellow-300">Google</strong>, dan{' '}
                    <strong className="text-yellow-300">500+ aplikasi</strong> dengan
                    nomor virtual dari 180+ negara. Mulai Rp 2.000, aktif instan.
                  </p>

                  {/* CTA Buttons */}
                  <div className="flex flex-col sm:flex-row gap-3 mb-8">
                    <Button
                      size="lg"
                      onClick={() =>
                        document
                          .getElementById('nokos-order')
                          ?.scrollIntoView({ behavior: 'smooth' })
                      }
                      className="bg-yellow-400 text-gray-900 hover:bg-yellow-300 font-bold text-base px-8 shadow-xl shadow-yellow-500/30"
                    >
                      <Zap className="w-5 h-5 mr-2" />
                      {t('nokosPage.hero.ctaOrder')}
                    </Button>
                    <Button
                      size="lg"
                      variant="outline"
                      onClick={() => navigate('/nokos/apps')}
                      className="border-white/40 text-white bg-white/10 hover:bg-white hover:text-violet-700 font-semibold backdrop-blur-sm"
                    >
                      <Search className="w-5 h-5 mr-2" />
                      {t('nokosPage.hero.ctaApps')}
                    </Button>
                  </div>

                  {/* Security badges */}
                  <div className="flex flex-wrap gap-3">
                    <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-full backdrop-blur-sm border border-white/10">
                      <LockKeyhole className="w-3.5 h-3.5 text-emerald-300" />
                      <span className="text-xs font-medium">{t('nokosPage.hero.badgeSsl')}</span>
                    </div>
                    <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-full backdrop-blur-sm border border-white/10">
                      <RefreshCw className="w-3.5 h-3.5 text-blue-300" />
                      <span className="text-xs font-medium">{t('nokosPage.hero.badgeRefund')}</span>
                    </div>
                    <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-full backdrop-blur-sm border border-white/10">
                      <Clock className="w-3.5 h-3.5 text-yellow-300" />
                      <span className="text-xs font-medium">{t('nokosPage.hero.badgeSupport')}</span>
                    </div>
                    <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-full backdrop-blur-sm border border-white/10">
                      <Star className="w-3.5 h-3.5 text-amber-300 fill-current" />
                      <span className="text-xs font-medium">{t('nokosPage.hero.badgeRating')}</span>
                    </div>
                  </div>
                </div>

                {/* Right side - Floating phone visual */}
                <div className="hidden lg:block relative">
                  <div className="relative max-w-md mx-auto">
                    {/* Main card */}
                    <div className="relative rounded-3xl bg-white/10 backdrop-blur-xl border border-white/20 p-6 shadow-2xl">
                      <div className="flex items-center gap-3 mb-4 pb-4 border-b border-white/10">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 to-green-500 flex items-center justify-center">
                          <MessageCircle className="w-6 h-6 text-white" />
                        </div>
                        <div>
                          <p className="font-bold text-white">{t('nokosPage.hero.cardApp')}</p>
                          <p className="text-xs text-white/70">{t('nokosPage.hero.cardVerification')}</p>
                        </div>
                        <Badge className="ml-auto bg-emerald-500 text-white border-0 text-[10px]">
                          {t('nokosPage.hero.cardActive')}
                        </Badge>
                      </div>

                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-white/60">{t('nokosPage.hero.cardNumberLabel')}</span>
                          <span className="font-mono text-sm text-white">
                            +62 856-****-1234
                          </span>
                        </div>
                        <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                          <p className="text-xs text-white/60 mb-1">{t('nokosPage.hero.cardOtpLabel')}</p>
                          <p className="text-3xl font-bold tracking-wider text-yellow-300 font-mono">
                            7-2-1-3-9-8
                          </p>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-white/70">
                          <Clock className="w-3 h-3" />
                          <span>{t('nokosPage.hero.cardTimer')}</span>
                        </div>
                      </div>
                    </div>

                    {/* Floating decoration cards */}
                    <div className="absolute -top-6 -left-6 bg-yellow-400 text-gray-900 rounded-2xl p-3 shadow-xl rotate-[-8deg] hidden xl:block">
                      <Zap className="w-5 h-5 mb-1" />
                      <p className="text-xs font-bold">{t('nokosPage.hero.floatingInstant')}</p>
                    </div>
                    <div className="absolute -bottom-6 -right-6 bg-emerald-500 text-white rounded-2xl p-3 shadow-xl rotate-[8deg] hidden xl:block">
                      <ShieldCheck className="w-5 h-5 mb-1" />
                      <p className="text-xs font-bold">{t('nokosPage.hero.floatingGuarantee')}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom wave */}
            <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-gray-50 to-transparent" />
          </section>

          {/* ─── Trust Stats Bar ─────────────────────────────── */}
          <StatsCounter />

          {/* ─── Order Widget Section ────────────────────────── */}
          <section id="nokos-order" className="py-14 scroll-mt-20">
            <div className="container mx-auto px-4 max-w-6xl">
              <div className="text-center mb-8">
                <Badge className="mb-3 bg-violet-100 text-violet-700 hover:bg-violet-100 border-0">
                  <Sparkles className="w-3 h-3 mr-1" />
                  {t('nokosPage.orderSection.badge')}
                </Badge>
                <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3">
                  {t('nokosPage.orderSection.title')}
                </h2>
                <p className="text-gray-600 max-w-2xl mx-auto">
                  {t('nokosPage.orderSection.description')}
                </p>
              </div>

              <div className="relative rounded-3xl bg-white shadow-2xl border border-gray-100 overflow-hidden">
                <div className="bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-6 py-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-yellow-300" />
                    <h3 className="text-white font-semibold text-lg">
                      {t('nokosPage.orderSection.widgetTitle')}
                    </h3>
                  </div>
                </div>
                <div className="p-6 sm:p-8">
                  <NokosOrderWidget />
                </div>
              </div>
            </div>
          </section>

          {/* ─── Country Grid ────────────────────────────────── */}
          <NokosCountryGrid />

          {/* ─── How It Works ────────────────────────────────── */}
          <section className="py-16 bg-gradient-to-b from-gray-50 to-white">
            <div className="container mx-auto px-4">
              <div className="text-center mb-12 max-w-2xl mx-auto">
                <Badge className="mb-3 bg-violet-100 text-violet-700 hover:bg-violet-100 border-0">
                  <Play className="w-3 h-3 mr-1" />
                  {t('nokosPage.howItWorks.badge')}
                </Badge>
                <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-3">
                  {t('nokosPage.howItWorks.title')}
                </h2>
                <p className="text-gray-600">
                  {t('nokosPage.howItWorks.description')}
                </p>
              </div>

              <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5 max-w-6xl mx-auto">
                {HOW_IT_WORKS.map((step, idx) => (
                  <Card
                    key={step.step}
                    className="relative border-0 shadow-md hover:shadow-2xl transition-all hover:-translate-y-1 group overflow-hidden"
                  >
                    <div className={`h-1 bg-gradient-to-r ${step.color}`} />
                    {/* Connecting line */}
                    {idx < HOW_IT_WORKS.length - 1 && (
                      <div className="hidden lg:block absolute top-1/2 -right-2.5 w-5 h-0.5 bg-gradient-to-r from-gray-300 to-gray-200 z-10">
                        <ArrowRight className="absolute -right-2 -top-1.5 w-3.5 h-3.5 text-gray-400" />
                      </div>
                    )}
                    <CardContent className="p-6">
                      <div className="flex items-start gap-3 mb-4">
                        <div
                          className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${step.color} flex items-center justify-center group-hover:scale-110 transition-transform shadow-lg`}
                        >
                          <step.icon className="w-6 h-6 text-white" />
                        </div>
                        <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-sm font-bold text-gray-600">
                          {step.step}
                        </div>
                      </div>
                      <h3 className="font-bold text-lg text-gray-900 mb-2">
                        {t(step.titleKey)}
                      </h3>
                      <p className="text-sm text-gray-600 leading-relaxed">
                        {t(step.descKey)}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </section>

          {/* ─── Why Choose Us ───────────────────────────────── */}
          <section className="py-16 bg-gradient-to-b from-white to-gray-50">
            <div className="container mx-auto px-4">
              <div className="text-center mb-12 max-w-2xl mx-auto">
                <Badge className="mb-3 bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-0">
                  <Award className="w-3 h-3 mr-1" />
                  {t('nokosPage.features.badge')}
                </Badge>
                <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-3">
                  {t('nokosPage.features.title')}
                </h2>
                <p className="text-gray-600">
                  {t('nokosPage.features.description')}
                </p>
              </div>

              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5 max-w-6xl mx-auto">
                {FEATURES.map((feature) => (
                  <Card
                    key={feature.titleKey}
                    className="border-0 shadow-md hover:shadow-2xl transition-all hover:-translate-y-1 overflow-hidden group"
                  >
                    <div className={`h-1 bg-gradient-to-r ${feature.color}`} />
                    <CardContent className="p-6">
                      <div
                        className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${feature.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-lg`}
                      >
                        <feature.icon className="w-7 h-7 text-white" />
                      </div>
                      <h3 className="font-bold text-lg text-gray-900 mb-2">
                        {t(feature.titleKey)}
                      </h3>
                      <p className="text-sm text-gray-600 leading-relaxed">
                        {t(feature.descKey)}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </section>

          {/* ─── Use Cases ───────────────────────────────────── */}
          <section className="py-16 bg-white">
            <div className="container mx-auto px-4">
              <div className="text-center mb-12 max-w-2xl mx-auto">
                <Badge className="mb-3 bg-blue-100 text-blue-700 hover:bg-blue-100 border-0">
                  <Target className="w-3 h-3 mr-1" />
                  {t('nokosPage.useCases.badge')}
                </Badge>
                <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-3">
                  {t('nokosPage.useCases.title')}
                </h2>
                <p className="text-gray-600">
                  {t('nokosPage.useCases.description')}
                </p>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 max-w-6xl mx-auto">
                {USE_CASES.map((u) => (
                  <Card
                    key={u.titleKey}
                    className="border border-gray-100 shadow-sm hover:shadow-lg transition-all hover:-translate-y-1 group"
                  >
                    <CardContent className="p-6">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-100 to-indigo-100 flex items-center justify-center mb-4 group-hover:from-violet-600 group-hover:to-indigo-600 transition-all">
                        <u.icon className="w-6 h-6 text-violet-600 group-hover:text-white transition-colors" />
                      </div>
                      <h3 className="font-bold text-base text-gray-900 mb-2">
                        {t(u.titleKey)}
                      </h3>
                      <p className="text-sm text-gray-600 leading-relaxed">{t(u.descKey)}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </section>

          {/* ─── Testimonials ────────────────────────────────── */}
          <section className="py-16 bg-gradient-to-b from-gray-50 to-white">
            <div className="container mx-auto px-4">
              <div className="text-center mb-12 max-w-2xl mx-auto">
                <Badge className="mb-3 bg-amber-100 text-amber-700 hover:bg-amber-100 border-0">
                  <Star className="w-3 h-3 mr-1 fill-current" />
                  {t('nokosPage.testimonials.badge')}
                </Badge>
                <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-3">
                  {t('nokosPage.testimonials.title')}
                </h2>
                <div className="flex items-center justify-center gap-2 text-amber-500 mb-2">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-5 h-5 fill-current" />
                  ))}
                  <span className="ml-2 text-gray-700 font-semibold">
                    {t('nokosPage.testimonials.ratingText')}
                  </span>
                </div>
                <p className="text-gray-600">
                  {t('nokosPage.testimonials.reviewCount')}
                </p>
              </div>

              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5 max-w-6xl mx-auto">
                {TESTIMONIAL_KEYS.map((key, i) => (
                  <Card
                    key={i}
                    className="border-0 shadow-md hover:shadow-xl transition-all hover:-translate-y-1 relative overflow-hidden"
                  >
                    <CardContent className="p-6">
                      <Quote className="absolute top-4 right-4 w-10 h-10 text-violet-100" />
                      <div className="flex items-center gap-1 mb-3">
                        {[...Array(5)].map((_, idx) => (
                          <Star
                            key={idx}
                            className="w-4 h-4 fill-amber-400 text-amber-400"
                          />
                        ))}
                      </div>
                      <p className="text-sm text-gray-700 mb-5 leading-relaxed relative z-10">
                        &ldquo;{t(`nokosPage.testimonials.${key}Text`)}&rdquo;
                      </p>
                      <div className="flex items-center gap-3 pt-4 border-t border-gray-100">
                        <div className="w-11 h-11 rounded-full bg-gradient-to-br from-violet-400 to-indigo-500 flex items-center justify-center text-white font-bold">
                          {t(`nokosPage.testimonials.${key}Name`).charAt(0)}
                        </div>
                        <div>
                          <p className="font-semibold text-sm text-gray-900">
                            {t(`nokosPage.testimonials.${key}Name`)}
                          </p>
                          <p className="text-xs text-gray-500">
                            {t(`nokosPage.testimonials.${key}Role`)} · {t(`nokosPage.testimonials.${key}Location`)}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </section>

          {/* ─── Payment Methods ─────────────────────────────── */}
          <section className="py-12 bg-white border-y border-gray-100">
            <div className="container mx-auto px-4 text-center">
              <Badge className="mb-3 bg-cyan-100 text-cyan-700 hover:bg-cyan-100 border-0">
                <CreditCard className="w-3 h-3 mr-1" />
                {t('nokosPage.payment.badge')}
              </Badge>
              <h3 className="text-xl md:text-2xl font-bold text-gray-900 mb-2">
                {t('nokosPage.payment.title')}
              </h3>
              <p className="text-sm text-gray-600 mb-6 max-w-xl mx-auto">
                {t('nokosPage.payment.description')}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 max-w-3xl mx-auto">
                {PAYMENT_METHODS.map((method) => (
                  <div
                    key={method.name}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors border border-gray-200"
                  >
                    <span className="text-xl">{method.icon}</span>
                    <span className="text-sm font-medium text-gray-700">
                      {method.name}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex items-center justify-center gap-2 text-xs text-gray-500">
                <Lock className="w-3.5 h-3.5" />
                <span>{t('nokosPage.payment.securityNote')}</span>
              </div>
            </div>
          </section>

          {/* ─── FAQ ─────────────────────────────────────────── */}
          <section className="py-16 bg-gradient-to-b from-gray-50 to-white">
            <div className="container mx-auto px-4 max-w-3xl">
              <div className="text-center mb-10">
                <Badge className="mb-3 bg-blue-100 text-blue-700 hover:bg-blue-100 border-0">
                  <MessageCircle className="w-3 h-3 mr-1" />
                  {t('nokosPage.faq.badge')}
                </Badge>
                <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-3">
                  {t('nokosPage.faq.title')}
                </h2>
                <p className="text-gray-600">
                  {t('nokosPage.faq.description')}
                </p>
              </div>

              <div className="space-y-3">
                {FAQ_KEYS.map((key, i) => (
                  <Card
                    key={i}
                    className="border-0 shadow-sm hover:shadow-md transition-shadow overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(openFaq === i ? null : i)}
                      className="w-full text-left flex items-center justify-between p-5 hover:bg-violet-50/30 transition-colors"
                      aria-expanded={openFaq === i}
                    >
                      <span className="font-semibold text-gray-900 pr-4 flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-violet-100 text-violet-600 flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">
                          {i + 1}
                        </span>
                        {t(`nokosPage.faq.${key}`)}
                      </span>
                      <ChevronDown
                        className={`w-5 h-5 text-violet-600 flex-shrink-0 transition-transform ${
                          openFaq === i ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {openFaq === i && (
                      <div className="px-5 pb-5">
                        <p className="text-sm text-gray-600 leading-relaxed border-l-2 border-violet-200 pl-4 ml-9">
                          {t(`nokosPage.faq.${key.replace('q', 'a')}`)}
                        </p>
                      </div>
                    )}
                  </Card>
                ))}
              </div>

              <div className="text-center mt-8">
                <p className="text-sm text-gray-600 mb-3">
                  {t('nokosPage.faq.stillHaveQuestions')}
                </p>
                <Button
                  variant="outline"
                  onClick={() => window.open('https://wa.me/6285830277488', '_blank')}
                >
                  <MessageCircle className="w-4 h-4 mr-2" />
                  {t('nokosPage.faq.chatSupport')}
                </Button>
              </div>
            </div>
          </section>

          {/* ─── SEO Long-form Content ───────────────────────── */}
          <section className="py-14 bg-white border-t border-gray-100">
            <div className="container mx-auto px-4 max-w-4xl">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-4">
                Beli Nokos Murah, Cepat & Bergaransi di Zuxop
              </h2>
              <div className="prose prose-sm md:prose-base max-w-none text-gray-600 leading-relaxed space-y-4">
                <p>
                  <strong className="text-gray-900">Zuxop</strong> adalah platform nokos
                  (nomor virtual) terpercaya di Indonesia yang menyediakan layanan
                  pembelian nomor sementara untuk berbagai kebutuhan verifikasi OTP.
                  Dengan dukungan{' '}
                  <Link
                    to="/nokos/apps"
                    className="text-violet-600 hover:text-violet-700 font-semibold"
                  >
                    500+ aplikasi populer
                  </Link>{' '}
                  dan{' '}
                  <strong className="text-gray-900">180+ negara</strong>, kami menjadi
                  pilihan utama bagi digital marketer, e-commerce seller, crypto trader,
                  social media manager, dan profesional digital lainnya.
                </p>

                <h3 className="text-lg md:text-xl font-bold text-gray-900 pt-2">
                  Apa Itu Nokos?
                </h3>
                <p>
                  <strong className="text-gray-900">Nokos</strong> (singkatan dari
                  "nomor kosong") adalah nomor telepon virtual sementara yang dapat
                  digunakan untuk menerima SMS OTP saat melakukan registrasi atau
                  verifikasi akun. Berbeda dengan nomor SIM card biasa, nokos:
                </p>
                <ul className="list-disc pl-6 space-y-1">
                  <li>Tidak terhubung dengan identitas pribadi Anda</li>
                  <li>Aktif hanya untuk waktu tertentu (20 menit)</li>
                  <li>Hanya bisa digunakan untuk satu kali verifikasi</li>
                  <li>Tersedia dari berbagai negara untuk fleksibilitas regional</li>
                </ul>

                <h3 className="text-lg md:text-xl font-bold text-gray-900 pt-2">
                  Kenapa Pilih Zuxop untuk Beli Nokos?
                </h3>
                <p>
                  Sebagai platform yang sudah dipercaya{' '}
                  <strong className="text-gray-900">50.000+ pelanggan</strong>, Zuxop
                  menawarkan keunggulan yang tidak akan Anda temukan di kompetitor:
                </p>
                <ul className="list-disc pl-6 space-y-1">
                  <li>
                    <strong className="text-gray-900">Harga termurah</strong> mulai dari
                    Rp 2.000 per nomor
                  </li>
                  <li>
                    <strong className="text-gray-900">Aktivasi instan</strong> kurang
                    dari 5 detik setelah pembayaran
                  </li>
                  <li>
                    <strong className="text-gray-900">Garansi 100%</strong> uang kembali
                    otomatis jika OTP gagal masuk
                  </li>
                  <li>
                    <strong className="text-gray-900">Stok melimpah</strong> 24/7 dari
                    operator-operator stabil
                  </li>
                  <li>
                    <strong className="text-gray-900">Support 24 jam</strong> via chat,
                    email, dan WhatsApp
                  </li>
                  <li>
                    <strong className="text-gray-900">Dashboard profesional</strong>{' '}
                    dengan riwayat order lengkap
                  </li>
                </ul>

                <h3 className="text-lg md:text-xl font-bold text-gray-900 pt-2">
                  Aplikasi Apa Saja yang Didukung?
                </h3>
                <p>
                  Kami mendukung verifikasi OTP untuk hampir semua aplikasi populer di
                  dunia, termasuk:
                </p>
                <ul className="list-disc pl-6 space-y-1">
                  <li>
                    <strong>Messaging:</strong> WhatsApp, Telegram, Viber, Line, WeChat,
                    Discord
                  </li>
                  <li>
                    <strong>Social Media:</strong> Facebook, Instagram, Twitter/X,
                    TikTok, Snapchat, LinkedIn
                  </li>
                  <li>
                    <strong>E-Commerce:</strong> Shopee, Tokopedia, Lazada, Amazon,
                    eBay, AliExpress
                  </li>
                  <li>
                    <strong>Streaming:</strong> Netflix, Spotify, YouTube, Disney+,
                    Apple TV
                  </li>
                  <li>
                    <strong>Crypto:</strong> Binance, Bybit, Coinbase, OKX, KuCoin,
                    Kraken
                  </li>
                  <li>
                    <strong>Gaming:</strong> Steam, Epic Games, Twitch, Roblox, Mobile
                    Legends
                  </li>
                  <li>
                    <strong>Productivity:</strong> Google, Microsoft, Apple, Yahoo,
                    Zoom, Slack
                  </li>
                </ul>

                <p className="pt-2">
                  Lihat{' '}
                  <Link
                    to="/nokos/apps"
                    className="text-violet-600 hover:text-violet-700 font-semibold"
                  >
                    daftar lengkap aplikasi yang didukung di sini
                  </Link>
                  .
                </p>

                <h3 className="text-lg md:text-xl font-bold text-gray-900 pt-2">
                  Negara-Negara Tersedia
                </h3>
                <p>
                  Dengan coverage global, Anda dapat memilih nomor dari berbagai negara
                  sesuai kebutuhan: Indonesia, Amerika Serikat, Inggris, Singapura,
                  Malaysia, Filipina, Thailand, Vietnam, India, Australia, Kanada,
                  Jerman, Prancis, Jepang, Korea Selatan, dan{' '}
                  <strong className="text-gray-900">170+ negara lainnya</strong>. Setiap
                  negara memiliki harga yang berbeda tergantung biaya operator dan
                  ketersediaan stok.
                </p>

                <h3 className="text-lg md:text-xl font-bold text-gray-900 pt-2">
                  Cara Beli Nokos di Zuxop
                </h3>
                <p>
                  Hanya 4 langkah mudah untuk mendapatkan nomor virtual Anda:
                </p>
                <ol className="list-decimal pl-6 space-y-1">
                  <li>Pilih negara yang sesuai dengan kebutuhan verifikasi</li>
                  <li>Pilih aplikasi atau layanan target (WhatsApp, Telegram, dll)</li>
                  <li>
                    Pilih operator yang tersedia (atau pilih "any" untuk harga termurah)
                  </li>
                  <li>
                    Lakukan pembayaran via QRIS, transfer bank, atau e-wallet — nomor
                    langsung aktif!
                  </li>
                </ol>

                <p className="pt-4 text-center font-semibold text-gray-900">
                  Sudah siap mencoba? Klik tombol{' '}
                  <button
                    type="button"
                    onClick={() =>
                      document
                        .getElementById('nokos-order')
                        ?.scrollIntoView({ behavior: 'smooth' })
                    }
                    className="text-violet-600 hover:text-violet-700 underline"
                  >
                    "Pesan Sekarang"
                  </button>{' '}
                  di atas dan dapatkan nomor virtual Anda dalam hitungan detik.
                </p>
              </div>
            </div>
          </section>

          {/* ─── Final CTA ───────────────────────────────────── */}
          <section className="py-20 bg-gradient-to-br from-violet-600 via-violet-700 to-indigo-800 text-white relative overflow-hidden">
            <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_70%_50%,white_1px,transparent_1px)] bg-[length:24px_24px]" />
            <div className="absolute top-10 left-10 w-72 h-72 bg-violet-400/30 rounded-full blur-3xl" />
            <div className="absolute bottom-10 right-10 w-96 h-96 bg-indigo-400/30 rounded-full blur-3xl" />

            <div className="container mx-auto px-4 text-center relative z-10">
              <Badge className="mb-4 bg-white/20 text-white border-white/30 backdrop-blur-sm hover:bg-white/30">
                <Sparkles className="w-3 h-3 mr-1 text-yellow-300" />
                {t('nokosPage.cta.badge')}
              </Badge>
              <h2 className="text-3xl md:text-5xl font-bold mb-5 leading-tight">
                {t('nokosPage.cta.title')}
              </h2>
              <p className="text-lg md:text-xl text-white/90 mb-8 max-w-2xl mx-auto">
                {t('nokosPage.cta.description')}
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center mb-8">
                <Button
                  size="lg"
                  onClick={() =>
                    document
                      .getElementById('nokos-order')
                      ?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="bg-yellow-400 text-gray-900 hover:bg-yellow-300 gap-2 font-bold text-lg px-10 shadow-2xl shadow-yellow-500/40"
                >
                  <Zap className="w-5 h-5" />
                  {t('nokosPage.cta.orderButton')}
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => navigate('/nokos/riwayat')}
                  className="border-white/40 text-white bg-white/10 hover:bg-white hover:text-violet-700 gap-2 font-semibold text-lg backdrop-blur-sm"
                >
                  <History className="w-5 h-5" />
                  {t('nokosPage.cta.historyButton')}
                </Button>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-white/80">
                <span className="flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-emerald-300" />
                  {t('nokosPage.cta.noHiddenFees')}
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-emerald-300" />
                  {t('nokosPage.cta.autoRefund')}
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-emerald-300" />
                  {t('nokosPage.cta.support247')}
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-emerald-300" />
                  {t('nokosPage.cta.instantActive')}
                </span>
              </div>
            </div>
          </section>
        </main>

        <Footer />
      </div>
    </>
  )
}

export default NokosHomePage
