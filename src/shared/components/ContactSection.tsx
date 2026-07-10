import { useState } from "react";
import { Mail, MessageCircle, Headphones, Clock, Send, CheckCircle, Gift, Tag, Sparkles } from "lucide-react";
import { useStore } from "@/store/useStore";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { newsletterService } from "@/services/newsletterService";
import { useToast } from "@/shared/hooks";

export default function ContactSection() {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const settings = useStore((s) => s.settings) || {
    whatsappNumber: '6285830277488',
    storeName: 'Zuxop Store',
    footerText: 'Zuxop menyediakan berlangganan digital terjangkau.',
    storeEmail: 'support@zuxop.store',
    storeAddress: 'Indonesia',
    socialLinks: {
      instagram: 'https://instagram.com/zuxop.store',
      twitter: 'https://twitter.com/zuxopstore',
      youtube: 'https://youtube.com/@zuxopstore',
      telegram: 'https://t.me/zuxopstore',
    },
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes("@")) {
      toast({
        title: "Email tidak valid",
        description: "Silakan masukkan alamat email yang valid",
        variant: "destructive",
      });
      return;
    }
    setIsLoading(true);
    try {
      await newsletterService.subscribe({
        email: email.trim(),
        name: name.trim() || undefined,
        source: "website_contact_section",
      });
      setIsSuccess(true);
      toast({
        title: "Berhasil berlangganan!",
        description: "Terima kasih telah berlangganan newsletter Zuxop Store.",
      });
    } catch (error: any) {
      toast({
        title: "Gagal berlangganan",
        description: error.message || "Terjadi kesalahan. Silakan coba lagi.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section id="contact" className="py-6">
      <div className="container">
        <div className="relative rounded-3xl overflow-hidden">
          {/* Background */}
          <div className="absolute inset-0 bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-700" />
          <div className="absolute inset-0 opacity-[0.05]" style={{
            backgroundImage: 'linear-gradient(rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.2) 1px, transparent 1px)',
            backgroundSize: '40px 40px'
          }} />
          <div className="absolute top-0 right-0 w-80 h-80 rounded-full bg-white/10 blur-[100px] -translate-y-1/2 translate-x-1/4" />
          <div className="absolute bottom-0 left-0 w-64 h-64 rounded-full bg-blue-400/15 blur-[80px] translate-y-1/3 -translate-x-1/4" />

          {/* Content — single row: Customer Support | Newsletter */}
          <div className="relative px-6 sm:px-10 lg:px-16 py-10 sm:py-14">
            <div className="flex flex-col lg:flex-row items-center lg:items-stretch gap-8 lg:gap-12">

              {/* ── Left: Customer Support ─────────────────────────── */}
              <div className="flex-1 text-center lg:text-left flex flex-col justify-center">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/15 border border-white/10 mb-4">
                  <Headphones className="h-3.5 w-3.5 text-white" />
                  <span className="text-xs font-semibold text-white/90">Customer Support</span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl lg:text-3xl font-bold text-white mb-2 leading-tight">
                  Ada Pertanyaan?{" "}
                  <span className="text-white/80">Kami Siap Membantu</span>
                </h2>
                <p className="text-white/60 text-xs sm:text-sm max-w-md mx-auto lg:mx-0 mb-4">
                  Tim support kami tersedia 24/7. Hubungi kami untuk bantuan pemesanan, aktivasi, atau pertanyaan lainnya.
                </p>

                <div className="flex items-center justify-center lg:justify-start gap-4 mb-4">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-emerald-300" />
                    <span className="text-xs font-medium text-white/70">Respon {"<"} 5 menit</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-xs font-medium text-white/70">Online sekarang</span>
                  </div>
                </div>

                {/* Contact buttons */}
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <a
                    href={`https://wa.me/${settings?.whatsappNumber?.replace(/^0/, '62') || '6285830277488'}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-display font-bold text-emerald-900 bg-white hover:bg-white/90 transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5 text-xs sm:text-sm"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Chat WhatsApp
                  </a>
                  <a
                    href={`mailto:${settings?.storeEmail || 'support@zuxop.store'}`}
                    className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-display font-bold text-white bg-white/15 hover:bg-white/20 border border-white/20 hover:border-white/30 transition-all hover:-translate-y-0.5 text-xs sm:text-sm backdrop-blur-sm"
                  >
                    <Mail className="h-4 w-4" />
                    Kirim Email
                  </a>
                </div>
              </div>

              {/* ── Divider (desktop only) ─────────────────────────── */}
              <div className="hidden lg:block w-px bg-white/15 self-stretch mx-2" />

              {/* ── Right: Newsletter Subscribe ────────────────────── */}
              <div className="flex-1 flex flex-col justify-center max-w-md w-full">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center flex-shrink-0">
                    <Mail className="h-4 w-4 text-white" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-sm sm:text-base leading-tight">Berlangganan Newsletter</h3>
                    <p className="text-white/50 text-xs">Dapatkan update promo & diskon eksklusif</p>
                  </div>
                </div>

                {isSuccess ? (
                  <div className="bg-white/15 border border-white/20 rounded-xl p-3 sm:p-4 flex items-center gap-3">
                    <CheckCircle className="h-5 w-5 text-emerald-300 flex-shrink-0" />
                    <div>
                      <p className="font-medium text-sm text-white">Berhasil berlangganan!</p>
                      <p className="text-xs text-white/60">Terima kasih telah bergabung dengan newsletter kami.</p>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleNewsletterSubmit} className="space-y-2.5">
                    <Input
                      id="newsletter-name-contact"
                      name="newsletter-name"
                      type="text"
                      placeholder="Nama Anda (opsional)"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="name"
                      disabled={isLoading}
                      className="h-10 text-sm bg-white/10 border-white/20 text-white placeholder:text-white/40 focus:border-white/50"
                    />
                    <div className="flex gap-2">
                      <Input
                        id="newsletter-email-contact"
                        name="newsletter-email"
                        type="email"
                        placeholder="Alamat Email *"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="email"
                        required
                        disabled={isLoading}
                        className="h-10 text-sm flex-1 bg-white/10 border-white/20 text-white placeholder:text-white/40 focus:border-white/50"
                      />
                      <Button
                        type="submit"
                        disabled={isLoading}
                        className="h-10 px-4 bg-white hover:bg-white/90 text-violet-700 font-semibold text-sm flex-shrink-0"
                      >
                        {isLoading ? (
                          <span className="animate-spin">⏳</span>
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </form>
                )}

                {/* Benefits */}
                <div className="flex justify-between items-center mt-3 pt-3 border-t border-white/10">
                  <div className="flex items-center gap-1 text-xs text-white/50">
                    <Gift className="h-3 w-3 text-white/60" />
                    <span>Diskon Eksklusif</span>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-white/50">
                    <Tag className="h-3 w-3 text-white/60" />
                    <span>Promo Terbaru</span>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-white/50">
                    <Sparkles className="h-3 w-3 text-white/60" />
                    <span>Update Produk</span>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
