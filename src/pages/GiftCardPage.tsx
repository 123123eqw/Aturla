import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Header, Footer } from "@/shared/components";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import {
  Gift,
  Heart,
  ChevronRight,
  Sparkles,
  CheckCircle,
  CreditCard,
  Send,
  Mail,
  User,
  MessageSquare,
  Palette,
} from "lucide-react";
import { useToast } from "@/shared/hooks/use-toast";

const GIFT_CARD_AMOUNTS = [25000, 50000, 100000, 150000, 200000, 300000, 500000, 1000000];

const GIFT_THEMES = [
  { id: "birthday", name: "Ulang Tahun", emoji: "🎂", color: "from-pink-400 to-rose-500" },
  { id: "thankyou", name: "Terima Kasih", emoji: "🙏", color: "from-blue-400 to-cyan-500" },
  { id: "congrats", name: "Selamat!", emoji: "🎉", color: "from-amber-400 to-orange-500" },
  { id: "love", name: "Sayang", emoji: "❤️", color: "from-red-400 to-pink-500" },
  { id: "graduation", name: "Wisuda", emoji: "🎓", color: "from-purple-400 to-violet-500" },
  { id: "holiday", name: "Liburan", emoji: "🌴", color: "from-green-400 to-emerald-500" },
];

export default function GiftCardPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [selectedAmount, setSelectedAmount] = useState<number | null>(null);
  const [customAmount, setCustomAmount] = useState("");
  const [selectedTheme, setSelectedTheme] = useState("birthday");
  const [recipientName, setRecipientName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [senderName, setSenderName] = useState("");
  const [message, setMessage] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => { window.scrollTo(0, 0); }, []);

  const finalAmount = selectedAmount || (customAmount ? parseInt(customAmount) : 0);
  const currentTheme = GIFT_THEMES.find(t => t.id === selectedTheme);

  const handlePurchase = async () => {
    if (!finalAmount || finalAmount < 25000) {
      toast({ title: "Nominal tidak valid", description: "Minimal Rp 25.000", variant: "destructive" });
      return;
    }
    if (!recipientEmail) {
      toast({ title: "Email penerima wajib diisi", description: "Masukkan email penerima gift card", variant: "destructive" });
      return;
    }
    setIsProcessing(true);
    await new Promise(resolve => setTimeout(resolve, 500));
    navigate(`/checkout?type=giftcard&amount=${finalAmount}&theme=${selectedTheme}&to=${encodeURIComponent(recipientEmail)}`);
    setIsProcessing(false);
  };

  const structuredData = {
    "@context": "https://schema.org", "@type": "Product",
    name: "Gift Card Zuxop Store",
    description: "Beli gift card digital Zuxop Store sebagai hadiah. Bisa digunakan untuk beli semua produk di Zuxop.",
    brand: { "@type": "Brand", name: "Zuxop Store" },
    offers: { "@type": "AggregateOffer", priceCurrency: "IDR", lowPrice: "25000", highPrice: "1000000", availability: "https://schema.org/InStock" },
  };

  const breadcrumbData = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://zuxop.com/" },
      { "@type": "ListItem", position: 2, name: "Gift Card", item: "https://zuxop.com/gift-card" },
    ],
  };

  return (
    <>
      <Helmet>
        <title>Gift Card Digital | Hadiah Voucher Belanja | Zuxop Store</title>
        <meta name="description" content="Beli gift card digital Zuxop Store sebagai hadiah untuk teman, keluarga, atau pasangan. Nominal mulai Rp 25.000. Kirim via email instan!" />
        <meta name="keywords" content="gift card, voucher hadiah, gift card digital, hadiah online, voucher belanja, kado digital" />
        <link rel="canonical" href="https://zuxop.com/gift-card" />
        <meta property="og:title" content="Gift Card Digital | Zuxop Store" />
        <meta property="og:description" content="Beli gift card digital sebagai hadiah. Kirim via email instan!" />
        <meta property="og:type" content="product" />
        <meta property="og:url" content="https://zuxop.com/gift-card" />
        <meta property="og:image" content="https://zuxop.com/og-giftcard.jpg" />
        <meta property="og:site_name" content="Zuxop Store" />
        <meta name="twitter:card" content="summary_large_image" />
        <script type="application/ld+json">{JSON.stringify(structuredData)}</script>
        <script type="application/ld+json">{JSON.stringify(breadcrumbData)}</script>
      </Helmet>

      <Header />
      <main className="min-h-screen bg-gray-50/50 dark:bg-gray-950">
        <div className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
          <div className="container py-3">
            <nav className="flex items-center gap-2 text-sm text-muted-foreground">
              <Link to="/" className="hover:text-[#685AFF] transition-colors">Home</Link>
              <ChevronRight className="h-4 w-4" />
              <span className="text-foreground font-medium">Gift Card</span>
            </nav>
          </div>
        </div>

        {/* Hero */}
        <section className="bg-gradient-to-br from-pink-500 via-rose-500 to-red-500 py-12 lg:py-16">
          <div className="container text-center">
            <Gift className="h-12 w-12 text-pink-200 mx-auto mb-4" />
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-4">Gift Card Digital</h1>
            <p className="text-pink-100 text-lg max-w-2xl mx-auto">
              Berikan hadiah spesial untuk orang tersayang. Gift card bisa digunakan untuk semua produk di Zuxop Store!
            </p>
          </div>
        </section>

        <div className="container py-12">
          <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              {/* Theme Selection */}
              <Card className="border-2 border-[#685AFF]/20 shadow-lg">
                <CardContent className="p-6">
                  <h2 className="text-xl font-semibold mb-4 flex items-center gap-2"><Palette className="h-5 w-5 text-[#685AFF]" />Pilih Tema</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {GIFT_THEMES.map((theme) => (
                      <button key={theme.id} onClick={() => setSelectedTheme(theme.id)}
                        className={`p-4 rounded-xl border-2 text-center transition-all ${selectedTheme === theme.id ? "border-[#685AFF] ring-2 ring-[#685AFF]/20 bg-[#685AFF]/5" : "border-gray-200 dark:border-gray-700 hover:border-[#685AFF]/50"}`}>
                        <span className="text-3xl block mb-1">{theme.emoji}</span>
                        <p className="font-medium text-sm">{theme.name}</p>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Amount Selection */}
              <Card className="border-2 border-[#685AFF]/20 shadow-lg">
                <CardContent className="p-6">
                  <h2 className="text-xl font-semibold mb-4 flex items-center gap-2"><CreditCard className="h-5 w-5 text-[#685AFF]" />Pilih Nominal</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                    {GIFT_CARD_AMOUNTS.map((amount) => (
                      <button key={amount} onClick={() => { setSelectedAmount(amount); setCustomAmount(""); }}
                        className={`p-4 rounded-xl border-2 text-center transition-all ${selectedAmount === amount ? "border-[#685AFF] bg-[#685AFF]/5 ring-2 ring-[#685AFF]/20" : "border-gray-200 dark:border-gray-700 hover:border-[#685AFF]/50 bg-white dark:bg-gray-800"}`}>
                        <p className="font-bold">Rp {amount.toLocaleString()}</p>
                      </button>
                    ))}
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground mb-2 block">Atau masukkan nominal custom:</label>
                    <Input type="number" placeholder="Min. 25.000" value={customAmount}
                      onChange={(e) => { setCustomAmount(e.target.value); setSelectedAmount(null); }}
                      className="h-12" min={25000} max={5000000} />
                  </div>
                </CardContent>
              </Card>

              {/* Recipient Info */}
              <Card className="border-2 border-[#685AFF]/20 shadow-lg">
                <CardContent className="p-6">
                  <h2 className="text-xl font-semibold mb-4 flex items-center gap-2"><Send className="h-5 w-5 text-[#685AFF]" />Informasi Penerima</h2>
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium mb-1 block flex items-center gap-2"><User className="h-4 w-4" />Nama Penerima</label>
                      <Input placeholder="Nama orang yang akan menerima" value={recipientName} onChange={(e) => setRecipientName(e.target.value)} />
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1 block flex items-center gap-2"><Mail className="h-4 w-4" />Email Penerima *</label>
                      <Input type="email" placeholder="email@contoh.com" value={recipientEmail} onChange={(e) => setRecipientEmail(e.target.value)} />
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1 block flex items-center gap-2"><User className="h-4 w-4" />Nama Pengirim</label>
                      <Input placeholder="Nama Anda" value={senderName} onChange={(e) => setSenderName(e.target.value)} />
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1 block flex items-center gap-2"><MessageSquare className="h-4 w-4" />Pesan (opsional)</label>
                      <Textarea placeholder="Tulis pesan untuk penerima..." value={message} onChange={(e) => setMessage(e.target.value)} rows={3} />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Summary & Buy */}
              {finalAmount >= 25000 && (
                <Card className="bg-gradient-to-r from-[#685AFF]/10 to-transparent border-[#685AFF]/30">
                  <CardContent className="p-6">
                    <div className="space-y-3">
                      <div className="flex justify-between"><span className="text-muted-foreground">Tema</span><span>{currentTheme?.emoji} {currentTheme?.name}</span></div>
                      <div className="flex justify-between"><span className="text-muted-foreground">Nominal</span><span className="font-medium">Rp {finalAmount.toLocaleString()}</span></div>
                      <div className="flex justify-between"><span className="text-muted-foreground">Penerima</span><span className="font-medium">{recipientEmail || "-"}</span></div>
                      <div className="flex justify-between text-emerald-600"><span>Bonus ZUX Coin</span><span>+{Math.floor(finalAmount * 0.02)} Coin</span></div>
                      <div className="border-t pt-4 flex justify-between items-center">
                        <span className="font-semibold">Total Bayar</span>
                        <span className="text-2xl font-bold text-[#685AFF]">Rp {finalAmount.toLocaleString()}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              <Button size="lg" className="w-full h-14 text-lg bg-[#685AFF] hover:bg-[#574AE2]" onClick={handlePurchase} disabled={isProcessing || finalAmount < 25000 || !recipientEmail}>
                {isProcessing ? (<><span className="animate-spin mr-2">⏳</span>Memproses...</>) : (<><Gift className="h-5 w-5 mr-2" />Beli Gift Card</>)}
              </Button>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              <Card><CardContent className="p-6">
                <h3 className="font-semibold mb-4">Cara Kerja</h3>
                <ol className="space-y-4">
                  {["Pilih tema & nominal", "Isi data penerima", "Bayar gift card", "Penerima dapat email", "Redeem di Zuxop Store"].map((step, i) => (
                    <li key={i} className="flex gap-3"><span className="flex-shrink-0 w-6 h-6 rounded-full bg-[#685AFF] text-white text-sm flex items-center justify-center">{i + 1}</span><span className="text-sm">{step}</span></li>
                  ))}
                </ol>
              </CardContent></Card>
              <Card><CardContent className="p-6">
                <h3 className="font-semibold mb-4">Keunggulan</h3>
                <ul className="space-y-3">
                  {["Kirim instan via email", "Berlaku 1 tahun", "Bisa untuk semua produk", "Desain tema menarik", "Bonus ZUX Coin 2%", "Tidak ada biaya admin"].map((item, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm"><CheckCircle className="h-4 w-4 text-emerald-500" />{item}</li>
                  ))}
                </ul>
              </CardContent></Card>

              {/* Preview Card */}
              {currentTheme && finalAmount >= 25000 && (
                <Card className="overflow-hidden">
                  <div className={`bg-gradient-to-r ${currentTheme.color} p-6 text-white text-center`}>
                    <span className="text-4xl block mb-2">{currentTheme.emoji}</span>
                    <p className="text-sm opacity-80">Gift Card</p>
                    <p className="text-2xl font-bold">Rp {finalAmount.toLocaleString()}</p>
                  </div>
                  <CardContent className="p-4 text-center">
                    <p className="text-sm text-muted-foreground">Untuk: {recipientName || "..."}</p>
                    {message && <p className="text-xs text-muted-foreground mt-1 italic">"{message}"</p>}
                    <p className="text-xs text-muted-foreground mt-2">Dari: {senderName || "..."}</p>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
