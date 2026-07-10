import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import SEO from "@/shared/components/SEO";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, Zap, Shield, Clock, Headphones, CreditCard, CheckCircle, Search, Mail, ChevronDown } from "lucide-react";
import { Header, Footer } from "@/shared/components";
import { useStore } from "@/store/useStore";
import { useTranslation } from "react-i18next";

const pages: Record<string, { title: string; description: string; content: React.FC }> = {
  features: {
    title: "Features",
    description: "Discover what makes Zuxop Store the best digital subscription marketplace.",
    content: FeaturesContent,
  },
  "how-to-order": {
    title: "How to Order",
    description: "Step-by-step guide to ordering digital subscriptions at Zuxop Store.",
    content: HowToOrderContent,
  },
  "why-choose-zuxop": {
    title: "Why Choose Zuxop",
    description: "Learn why thousands trust Zuxop Store for digital subscriptions.",
    content: WhyChooseContent,
  },
  "contact-admin": {
    title: "Contact Admin",
    description: "Get in touch with Zuxop Store admin via WhatsApp.",
    content: ContactAdminContent,
  },
  "purchase-guide": {
    title: "Purchase Guide",
    description: "Complete guide for purchasing digital subscriptions at Zuxop Store.",
    content: PurchaseGuideContent,
  },
  "tips-and-tricks": {
    title: "Tips & Tricks",
    description: "Helpful tips for using your digital subscriptions effectively.",
    content: TipsContent,
  },
  faq: {
    title: "FAQ",
    description: "Frequently asked questions about Zuxop Store digital subscriptions.",
    content: FAQContent,
  },
};

export default function InfoPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const page = pages[slug || ""];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  if (!page) {
    return (
      <>
        <Header />
        <div className="min-h-screen flex items-center justify-center text-foreground">Page not found.</div>
      </>
    );
  }
  const lang = i18n.language || 'id';

  const Content = page.content;

  // Bilingual titles for info pages
  const getBilingualTitle = (baseTitle: string) => {
    if (lang === 'en') {
      if (slug === 'faq') return 'FAQ - Frequently Asked Questions';
      if (slug === 'terms') return 'Terms & Conditions';
      if (slug === 'privacy') return 'Privacy Policy';
      if (slug === 'refund') return 'Refund Policy';
      if (slug === 'about') return 'About Us';
      if (slug === 'features') return 'Features';
    }
    return baseTitle;
  };

  const bilingualTitle = getBilingualTitle(page.title);

  return (
    <>
      <SEO
        title={bilingualTitle}
        description={page.description}
        canonical={`https://zuxop.store/${slug}`}
      />
      <Header />
      <main className="pt-24 pb-20">
        <div className="container max-w-3xl">
          <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-8">
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          <h1 className="font-display text-3xl font-bold text-foreground mb-8">
            <span className="text-gradient">{page.title}</span>
          </h1>
          <Content />
        </div>
      </main>
      <Footer />
    </>
  );
}

function Card({ icon: Icon, title, desc }: { icon: typeof Zap; title: string; desc: string }) {
  return (
    <div className="rounded-2xl bg-card border border-card-border p-6" style={{ boxShadow: "var(--shadow-card)" }}>
      <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center mb-3">
        <Icon className="h-5 w-5 text-primary" />
      </div>
      <h3 className="font-display font-semibold text-foreground mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground">{desc}</p>
    </div>
  );
}

function FeaturesContent() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Card icon={Zap} title="Instant Delivery" desc="Get your subscription activated within 1-24 hours after payment." />
      <Card icon={CreditCard} title="Affordable Pricing" desc="Premium subscriptions at the most competitive prices in the market." />
      <Card icon={Shield} title="Secure Payments" desc="All transactions are processed securely through WhatsApp." />
      <Card icon={Headphones} title="24/7 Support" desc="Our support team is always ready to help you with any issues." />
    </div>
  );
}

function HowToOrderContent() {
  const steps = [
    { icon: Search, title: "Pilih Produk", desc: "Jelajahi katalog kami dan pilih berlangganan yang Anda butuhkan." },
    { icon: CheckCircle, title: "Pilih Paket", desc: "Pilih dari paket 1 bulan, 3 bulan, 6 bulan, atau 1 tahun." },
    { icon: CreditCard, title: "Tambah ke Keranjang", desc: "Tambahkan produk ke keranjang dan lanjut ke checkout." },
    { icon: Mail, title: "Checkout via WhatsApp", desc: "Selesaikan pesanan Anda melalui WhatsApp dan lakukan pembayaran." },
    { icon: Zap, title: "Terima Aktivasi", desc: "Dapatkan detail berlangganan Anda melalui email dalam 1-24 jam." },
  ];

  return (
    <div className="space-y-4">
      {steps.map((step, i) => (
        <div key={i} className="flex items-start gap-4 rounded-2xl bg-card border border-card-border p-5" style={{ boxShadow: "var(--shadow-card)" }}>
          <div className="w-10 h-10 shrink-0 rounded-xl bg-primary/20 flex items-center justify-center">
            <span className="font-display font-bold text-primary text-sm">{i + 1}</span>
          </div>
          <div>
            <h3 className="font-display font-semibold text-foreground mb-1">{step.title}</h3>
            <p className="text-sm text-muted-foreground">{step.desc}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function WhyChooseContent() {
  return (
    <div className="space-y-6">
      <p className="text-muted-foreground leading-relaxed">
        Zuxop Store is the trusted marketplace for premium digital subscriptions. We offer legitimate products at affordable prices with fast activation and reliable customer support.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card icon={Shield} title="Trusted & Reliable" desc="Thousands of satisfied customers trust us for their digital subscriptions." />
        <Card icon={Zap} title="Fast Activation" desc="Most subscriptions are activated within hours, not days." />
        <Card icon={CreditCard} title="Best Prices" desc="We offer the most competitive prices in the market." />
        <Card icon={Headphones} title="Always Available" desc="Our support team is available 24/7 to assist you." />
      </div>
    </div>
  );
}

function ContactAdminContent() {
  const settings = useStore((s) => s.settings) || {
    whatsappNumber: '6285830277488',
    storeName: 'Zuxop Store',
    footerText: '',
    storeEmail: 'support@zuxop.store',
    storeAddress: 'Indonesia',
    socialLinks: {
      instagram: '',
      twitter: '',
      youtube: '',
      telegram: '',
    },
  };
  const waNumber = settings?.whatsappNumber?.replace(/^0/, "62") || '6285830277488';

  return (
    <div className="text-center py-8">
      <p className="text-muted-foreground mb-6">Need help? Contact our admin directly via WhatsApp for fast support.</p>
      <a
        href={`https://wa.me/${waNumber}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 px-8 py-3 rounded-xl font-display font-semibold text-primary-foreground bg-primary hover:bg-primary/90 transition-colors glow-primary"
      >
        <Mail className="h-5 w-5" /> Contact via WhatsApp
      </a>
    </div>
  );
}

function PurchaseGuideContent() {
  return (
    <div className="space-y-4 text-muted-foreground">
      <div className="rounded-2xl bg-card border border-card-border p-6" style={{ boxShadow: "var(--shadow-card)" }}>
        <h3 className="font-display font-semibold text-foreground mb-2">Payment Methods</h3>
        <p className="text-sm">Payment is processed through WhatsApp. Accepted methods include bank transfer, e-wallet, and other digital payment options as discussed with the admin.</p>
      </div>
      <div className="rounded-2xl bg-card border border-card-border p-6" style={{ boxShadow: "var(--shadow-card)" }}>
        <h3 className="font-display font-semibold text-foreground mb-2">After Payment</h3>
        <p className="text-sm">Once payment is confirmed, your subscription details will be sent to your email within 1-24 hours. Follow the activation instructions provided.</p>
      </div>
      <div className="rounded-2xl bg-card border border-card-border p-6" style={{ boxShadow: "var(--shadow-card)" }}>
        <h3 className="font-display font-semibold text-foreground mb-2">Warranty</h3>
        <p className="text-sm">All subscriptions come with a warranty matching the package duration. If your account has issues, contact our support immediately.</p>
      </div>
    </div>
  );
}

function TipsContent() {
  const tips = [
    "Always double-check your email address before placing an order to ensure proper delivery.",
    "Choose longer subscription packages for better value and bigger savings.",
    "Keep your login credentials secure and don't share them with others.",
    "Contact support immediately if you experience any issues with your subscription.",
    "Enable two-factor authentication on your accounts for added security.",
  ];

  return (
    <div className="space-y-3">
      {tips.map((tip, i) => (
        <div key={i} className="flex items-start gap-3 rounded-2xl bg-card border border-card-border p-5" style={{ boxShadow: "var(--shadow-card)" }}>
          <span className="text-primary font-display font-bold text-sm mt-0.5">{i + 1}.</span>
          <p className="text-sm text-muted-foreground">{tip}</p>
        </div>
      ))}
    </div>
  );
}

function FAQContent() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const faqs = [
    { q: "How fast is delivery?", a: "Most subscriptions are delivered within 1-24 hours after payment confirmation." },
    { q: "Is the subscription legal?", a: "Yes, all subscriptions sold at Zuxop Store are legitimate digital products." },
    { q: "How do I contact support?", a: "You can reach our support team 24/7 via WhatsApp." },
    { q: "What payment methods are accepted?", a: "We accept bank transfer, e-wallet, and other digital payment methods through WhatsApp checkout." },
    { q: "Can I get a refund?", a: "Refunds are not available after the product has been delivered. Please check all details before ordering." },
    { q: "What if my account doesn't work?", a: "Contact our support team immediately. Warranty covers login issues during the subscription period." },
  ];

  const toggleFAQ = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <>
      <Helmet>
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
      </Helmet>
      <div className="space-y-3">
        {faqs.map((faq, i) => (
          <div
            key={i}
            className="rounded-2xl bg-card border border-card-border overflow-hidden transition-all duration-300 hover:border-primary/30"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <button
              onClick={() => toggleFAQ(i)}
              className="w-full flex items-center justify-between p-5 text-left transition-colors hover:bg-primary/5"
            >
              <h3 className="font-display font-semibold text-foreground text-sm pr-4">{faq.q}</h3>
              <ChevronDown
                className={`w-5 h-5 text-primary shrink-0 transition-transform duration-300 ${
                  openIndex === i ? "rotate-180" : ""
                }`}
              />
            </button>
            <div
              className={`overflow-hidden transition-all duration-300 ease-in-out ${
                openIndex === i ? "max-h-96 opacity-100" : "max-h-0 opacity-0"
              }`}
            >
              <div className="px-5 pb-5">
                <p className="text-sm text-muted-foreground leading-relaxed">{faq.a}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
