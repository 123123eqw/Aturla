import { useEffect, useState } from "react";
import { Header, Footer, SEO, seoConfigs } from "@/shared/components";
import { HelpCircle, ChevronDown, MessageCircle, Clock, Shield, Zap, CreditCard, Package, RefreshCw } from "lucide-react";

interface FAQItem {
  question: string;
  answer: string;
  icon?: React.ReactNode;
}

const faqCategories: { title: string; icon: React.ReactNode; items: FAQItem[] }[] = [
  {
    title: "Pembelian & Pembayaran",
    icon: <CreditCard className="w-5 h-5" />,
    items: [
      {
        question: "Metode pembayaran apa saja yang tersedia?",
        answer: "Kami menerima berbagai metode pembayaran termasuk Transfer Bank (BCA, Mandiri, BNI, BRI), E-Wallet (OVO, GoPay, DANA, LinkAja, ShopeePay), QRIS, Virtual Account, Pulsa (Telkomsel, XL, Indosat), dan Saldo Dompet Zuxop (ZUX Wallet). Semua transaksi diproses aman melalui payment gateway terpercaya.",
      },
      {
        question: "Berapa lama proses pengiriman produk?",
        answer: "Proses otomatis 1-3 menit setelah pembayaran dikonfirmasi untuk semua produk digital. Anda akan menerima notifikasi melalui email dan dashboard akun.",
      },
      {
        question: "Apakah transaksi di Zuxop aman?",
        answer: "Sangat aman. Kami menggunakan enkripsi SSL/TLS untuk melindungi data Anda. Payment gateway kami tersertifikasi PCI DSS. Kami tidak menyimpan informasi kartu kredit atau detail pembayaran sensitif. Sistem kami dilengkapi anti-fraud detection dan rate limiting.",
      },
      {
        question: "Apakah bisa bayar dengan saldo wallet Zuxop?",
        answer: "Ya! Anda bisa top up saldo ke ZUX Wallet lalu gunakan untuk checkout. Pembayaran via wallet lebih cepat (instan) dan tidak perlu konfirmasi manual.",
      },
    ],
  },
  {
    title: "Apps Premium & Produk Digital",
    icon: <Package className="w-5 h-5" />,
    items: [
      {
        question: "Apakah produk yang dijual legal dan resmi?",
        answer: "Ya, semua produk yang kami jual adalah legal. Untuk aplikasi premium, kami menyediakan akun dengan garansi resmi. Untuk top up game, kami bekerja sama dengan distributor resmi. Kami tidak menjual produk bajakan atau ilegal.",
      },
      {
        question: "Apps premium apa saja yang tersedia di Zuxop?",
        answer: "Zuxop menjual 50+ aplikasi premium termasuk: AI Tools (ChatGPT Plus, Claude AI Pro, Gemini Advanced, Perplexity Pro, Grok AI), Streaming (Netflix, Spotify, YouTube Premium, Disney+, HBO Max), Creative (Canva Pro, CapCut Pro, Adobe CC), Productivity (Microsoft 365, Google Workspace, Zoom Pro), VPN (NordVPN, ExpressVPN, Surfshark), dan masih banyak lagi.",
      },
      {
        question: "Berapa harga ChatGPT Plus di Zuxop?",
        answer: "ChatGPT Plus tersedia mulai dari Rp 13.000 per bulan di Zuxop, jauh lebih murah dari harga resmi USD 20/bulan. Tersedia berbagai durasi (1, 3, 6, 12 bulan). Garansi resmi dan proses otomatis 1-3 menit.",
      },
      {
        question: "Apakah ada garansi untuk produk digital?",
        answer: "Ya, kami memberikan garansi 7 hari untuk akun premium. Jika terjadi masalah teknis dalam periode ini, kami akan membantu perbaikan atau penggantian. Untuk top up dan voucher, garansi berlaku jika nominal tidak masuk atau produk tidak valid.",
      },
      {
        question: "Bagaimana cara menggunakan akun premium yang dibeli?",
        answer: "Setelah pembelian, detail akun dikirim otomatis ke email dan dashboard akun Anda dalam 1-3 menit. Ikuti instruksi yang kami kirimkan untuk login. Ada panduan penggunaan tersedia untuk setiap produk.",
      },
    ],
  },
  {
    title: "Nomor Virtual (Nokos)",
    icon: <Zap className="w-5 h-5" />,
    items: [
      {
        question: "Apa itu Nokos dan apa kegunaannya?",
        answer: "Nokos (Nomor Kosong) adalah nomor telepon virtual sementara untuk menerima SMS verifikasi OTP tanpa SIM card fisik. Berguna untuk membuat atau memverifikasi akun baru di WhatsApp, Telegram, Google, Instagram, TikTok, dan 100+ platform lainnya.",
      },
      {
        question: "Berapa harga nomor virtual (Nokos) di Zuxop?",
        answer: "Harga Nokos mulai dari Rp 2.000 per nomor, tergantung negara dan platform. Indonesia lebih murah, sementara negara seperti AS atau UK sedikit lebih mahal. Semua dengan garansi refund 100% jika OTP tidak masuk.",
      },
      {
        question: "Berapa negara yang tersedia untuk Nokos?",
        answer: "Tersedia 180+ negara termasuk Indonesia, Amerika Serikat, Inggris, India, Malaysia, Singapura, Thailand, Vietnam, Filipina, Jepang, Korea Selatan, Australia, Kanada, Jerman, Prancis, Rusia, Arab Saudi, dan masih banyak lagi. Lihat daftar lengkap di zuxop.com/nokos/negara",
      },
      {
        question: "Apa yang terjadi jika OTP tidak masuk ke nomor virtual?",
        answer: "Jika OTP tidak masuk dalam 20 menit, saldo Anda akan dikembalikan otomatis 100% (refund otomatis). Tidak perlu hubungi customer service, sistem kami memproses refund secara otomatis.",
      },
      {
        question: "Berapa lama nomor virtual (Nokos) aktif?",
        answer: "Nomor virtual aktif selama 5-20 menit, cukup untuk menerima satu SMS verifikasi OTP. Setelah OTP diterima, nomor tidak bisa digunakan lagi oleh Anda maupun orang lain.",
      },
    ],
  },
  {
    title: "Top Up Game",
    icon: <Zap className="w-5 h-5" />,
    items: [
      {
        question: "Game apa saja yang bisa di-top-up di Zuxop?",
        answer: "Zuxop mendukung top up untuk 100+ game populer termasuk: Mobile Legends (Diamond ML), Free Fire (Diamond FF), PUBG Mobile (UC), Genshin Impact (Genesis Crystal), Valorant (VP), Honkai Star Rail, Roblox (Robux), Clash of Clans, Call of Duty Mobile, League of Legends, Minecraft, Fortnite, dan lainnya.",
      },
      {
        question: "Bagaimana cara top up game di Zuxop?",
        answer: "Pilih game → masukkan User ID/Game ID → pilih nominal → bayar via QRIS/Bank/E-Wallet → item masuk otomatis 1-3 menit. Tidak perlu login akun game Anda, cukup User ID.",
      },
      {
        question: "Produk apa saja yang tersedia di Zuxop?",
        answer: "Zuxop menyediakan berbagai produk digital: Apps Premium (Netflix, Spotify, ChatGPT Plus, Canva Pro, Microsoft 365), Nomor Virtual (Nokos) dari 180+ negara, Top Up Game (Mobile Legends, Free Fire, PUBG), dan berbagai voucher digital.",
      },
    ],
  },
  {
    title: "Refund & Pengembalian Dana",
    icon: <RefreshCw className="w-5 h-5" />,
    items: [
      {
        question: "Kapan saya bisa mengajukan refund?",
        answer: "Anda berhak refund jika: produk tidak dapat diakses setelah delivery, terjadi kesalahan pengiriman, produk tidak sesuai deskripsi, atau akun bermasalah dalam 7 hari pertama. Untuk Nokos, refund otomatis jika OTP tidak masuk dalam 20 menit.",
      },
      {
        question: "Berapa lama proses refund?",
        answer: "Untuk Nokos: refund otomatis dalam hitungan menit. Untuk produk lain: setelah pengajuan disetujui, dana kembali dalam 1-3 hari kerja ke metode pembayaran asal.",
      },
      {
        question: "Bagaimana cara mengajukan refund?",
        answer: "Hubungi customer service via WhatsApp +62-858-3027-7488 dengan menyertakan nomor invoice dan bukti masalah. Tim kami akan memproses dalam 24 jam.",
      },
    ],
  },
  {
    title: "ZUX Coin & Affiliate",
    icon: <Shield className="w-5 h-5" />,
    items: [
      {
        question: "Apa itu ZUX Coin dan bagaimana cara mendapatkannya?",
        answer: "ZUX Coin adalah program cashback Zuxop. 1 Coin = Rp 1. Dapat dari: setiap pembelian (otomatis), daily check-in, referral bonus, dan event spesial. Coin bisa digunakan sebagai diskon di transaksi berikutnya.",
      },
      {
        question: "Bagaimana program affiliate Zuxop?",
        answer: "Program affiliate Zuxop memberikan komisi 10% dari setiap penjualan yang Anda referensikan. Daftar gratis, dapatkan link unik, bagikan ke teman/followers, dan terima komisi otomatis. Withdraw kapan saja ke rekening bank.",
      },
      {
        question: "Apakah ada minimum pembelian untuk menggunakan ZUX Coin?",
        answer: "Tidak ada minimum pembelian. ZUX Coin bisa digunakan sebagai diskon di checkout tanpa batasan minimum, selama saldo coin mencukupi.",
      },
    ],
  },
  {
    title: "Keamanan & Support",
    icon: <Clock className="w-5 h-5" />,
    items: [
      {
        question: "Apakah data pribadi saya aman di Zuxop?",
        answer: "Sangat aman. Zuxop menggunakan enkripsi SSL/TLS, Row Level Security (RLS) di database, firewall, rate limiting, dan anti-fraud detection. Data Anda tidak akan dijual atau dibagikan ke pihak ketiga tanpa izin.",
      },
      {
        question: "Bagaimana cara menghubungi customer service Zuxop?",
        answer: "WhatsApp: +62-858-3027-7488 (aktif 24 jam, 7 hari seminggu), Email: support@zuxop.com, Live Chat di website. Respons WhatsApp biasanya dalam 15-30 menit.",
      },
      {
        question: "Apakah Zuxop bisa diakses dari luar Indonesia?",
        answer: "Ya! Zuxop tersedia dalam 3 bahasa (Indonesia, English, Malay) dan menerima pembayaran dari Malaysia (MYR) dan internasional (USD). Layanan Nokos tersedia untuk pengguna di seluruh dunia.",
      },
    ],
  },
];

function FAQAccordion({ question, answer, isOpen, onClick }: { 
  question: string; 
  answer: string; 
  isOpen: boolean; 
  onClick: () => void;
}) {
  return (
    <div className="border-b border-border last:border-0">
      <button
        onClick={onClick}
        className="w-full flex items-center justify-between py-4 px-4 text-left transition-colors hover:bg-primary/5"
      >
        <span className="font-semibold text-foreground pr-4">{question}</span>
        <ChevronDown 
          className={`w-5 h-5 text-primary shrink-0 transition-transform duration-300 ${
            isOpen ? "rotate-180" : ""
          }`} 
        />
      </button>
      <div 
        className={`overflow-hidden transition-all duration-300 ease-in-out ${
          isOpen ? "max-h-96 opacity-100" : "max-h-0 opacity-0"
        }`}
      >
        <div className="px-4 pb-4">
          <p className="text-muted-foreground leading-relaxed">{answer}</p>
        </div>
      </div>
    </div>
  );
}

export default function FAQPage() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const [openItems, setOpenItems] = useState<Record<string, number | null>>({});

  const toggleFAQ = (categoryIndex: number, itemIndex: number) => {
    setOpenItems(prev => ({
      ...prev,
      [categoryIndex]: prev[categoryIndex] === itemIndex ? null : itemIndex
    }));
  };

  // Generate schema for SEO
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqCategories.flatMap(category => 
      category.items.map(item => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer
        }
      }))
    )
  };

  return (
    <>
      <SEO
        {...seoConfigs.faq}
        jsonLd={faqSchema}
      />

      <Header />

      <main className="min-h-screen bg-background">
        {/* Hero Section */}
        <div className="bg-gradient-to-br from-primary/10 via-purple-500/5 to-primary/10 py-12 md:py-16">
          <div className="container mx-auto px-4">
            <div className="max-w-3xl mx-auto text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 mb-6">
                <HelpCircle className="w-8 h-8 text-primary" />
              </div>
              <h1 className="font-display text-3xl md:text-4xl lg:text-5xl font-black text-foreground mb-4">
                Pertanyaan <span className="text-primary">Umum</span>
              </h1>
              <p className="text-lg text-muted-foreground">
                Temukan jawaban untuk pertanyaan Anda tentang layanan Zuxop Store
              </p>
            </div>
          </div>
        </div>

        {/* Contact Banner */}
        <div className="bg-card border-y border-border">
          <div className="container mx-auto px-4 py-6">
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 text-center sm:text-left">
              <MessageCircle className="w-8 h-8 text-primary" />
              <div>
                <p className="font-semibold text-foreground">Tidak menemukan jawaban?</p>
                <p className="text-sm text-muted-foreground">
                  Hubungi kami langsung via WhatsApp{" "}
                  <a href="https://wa.me/6285830277488" className="text-primary hover:underline font-medium">
                    +62 858-3027-7488
                  </a>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* FAQ Content */}
        <div className="container mx-auto px-4 py-12 md:py-16">
          <div className="max-w-4xl mx-auto">
            <div className="grid gap-6">
              {faqCategories.map((category, categoryIndex) => (
                <div 
                  key={category.title}
                  className="bg-card border border-card-border rounded-2xl overflow-hidden"
                  style={{ boxShadow: "var(--shadow-card)" }}
                >
                  {/* Category Header */}
                  <div className="flex items-center gap-3 px-6 py-4 bg-primary/5 border-b border-border">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                      <span className="text-primary">{category.icon}</span>
                    </div>
                    <h2 className="font-display text-lg md:text-xl font-bold text-foreground">
                      {category.title}
                    </h2>
                  </div>

                  {/* FAQ Items */}
                  <div className="divide-y divide-border">
                    {category.items.map((item, itemIndex) => (
                      <FAQAccordion
                        key={itemIndex}
                        question={item.question}
                        answer={item.answer}
                        isOpen={openItems[categoryIndex] === itemIndex}
                        onClick={() => toggleFAQ(categoryIndex, itemIndex)}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Still Need Help */}
            <div className="mt-12 text-center">
              <p className="text-muted-foreground mb-4">
                Masih butuh bantuan? Tim support kami siap membantu Anda.
              </p>
              <a 
                href="https://wa.me/6285830277488"
                className="inline-flex items-center gap-2 px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-semibold transition-colors"
              >
                <MessageCircle className="w-5 h-5" />
                Chat WhatsApp
              </a>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
