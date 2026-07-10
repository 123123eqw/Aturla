import { useState } from "react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Card, CardContent } from "@/shared/components/ui/card";
import { newsletterService } from "@/services/newsletterService";
import { useToast } from "@/shared/hooks";
import { Mail, Send, CheckCircle, Gift, Tag, Sparkles } from "lucide-react";

interface NewsletterSubscribeProps {
  variant?: "default" | "inline" | "compact";
  className?: string;
}

export default function NewsletterSubscribe({
  variant = "default",
  className,
}: NewsletterSubscribeProps) {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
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
        source: "website_footer",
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

  // Compact variant for inline use
  if (variant === "compact") {
    return (
      <form onSubmit={handleSubmit} className="flex gap-2">
        <Input
          id="newsletter-email-compact"
          name="newsletter-email"
          type="email"
          placeholder="Email Anda"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          className="flex-1"
          disabled={isLoading || isSuccess}
        />
        <Button
          type="submit"
          disabled={isLoading || isSuccess}
          className="bg-[#685AFF] hover:bg-[#574AE2]"
        >
          {isLoading ? (
            <span className="animate-spin">⏳</span>
          ) : isSuccess ? (
            <CheckCircle className="h-4 w-4" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </Button>
      </form>
    );
  }

  // Inline variant
  if (variant === "inline") {
    return (
      <div className={className}>
        <div className="flex items-center gap-2 mb-3">
          <Mail className="h-5 w-5 text-[#685AFF]" />
          <h3 className="font-semibold">Newsletter</h3>
        </div>
        <form onSubmit={handleSubmit} className="flex gap-2">
          <Input
            id="newsletter-email-inline"
            name="newsletter-email"
            type="email"
            placeholder="Masukkan email Anda"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            className="flex-1"
            disabled={isLoading || isSuccess}
          />
          <Button
            type="submit"
            disabled={isLoading || isSuccess}
            className="bg-[#685AFF] hover:bg-[#574AE2]"
          >
            {isLoading ? "..." : isSuccess ? "✓" : "Subscribe"}
          </Button>
        </form>
      </div>
    );
  }

  // Default full card variant
  return (
    <Card className={className}>
      <CardContent className="p-4 sm:p-6">
        <div className="flex items-start gap-3 sm:gap-4">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-gradient-to-br from-[#685AFF] to-purple-500 flex items-center justify-center flex-shrink-0">
            <Mail className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-base sm:text-lg mb-1">Berlangganan Newsletter</h3>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mb-3 sm:mb-4">
              Dapatkan update promo, diskon eksklusif, dan info produk terbaru langsung ke email Anda.
            </p>

            {isSuccess ? (
              <div className="bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800 rounded-lg p-3 sm:p-4 flex items-center gap-3">
                <CheckCircle className="h-5 w-5 text-emerald-500 flex-shrink-0" />
                <div>
                  <p className="font-medium text-sm text-emerald-700 dark:text-emerald-300">
                    Berhasil berlangganan!
                  </p>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400">
                    Terima kasih telah bergabung dengan newsletter kami.
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-2 sm:space-y-3">
                <div className="flex flex-col gap-2 sm:gap-3">
                  <Input
                    id="newsletter-name"
                    name="newsletter-name"
                    type="text"
                    placeholder="Nama Anda (opsional)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    disabled={isLoading}
                    className="h-11 text-sm"
                  />
                  <Input
                    id="newsletter-email"
                    name="newsletter-email"
                    type="email"
                    placeholder="Alamat Email *"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                    disabled={isLoading}
                    className="h-11 text-sm"
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full bg-[#685AFF] hover:bg-[#574AE2] h-10 sm:h-11 text-sm"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <span className="animate-spin mr-2">⏳</span>
                      Memproses...
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4 mr-2" />
                      Berlangganan Sekarang
                    </>
                  )}
                </Button>
              </form>
            )}

            {/* Benefits */}
            <div className="flex justify-between items-center mt-3 sm:mt-4 pt-3 sm:pt-4 border-t">
              <div className="flex items-center gap-1 text-xs text-gray-600 dark:text-gray-400">
                <Gift className="h-3.5 w-3.5 text-[#685AFF]" />
                <span>Diskon Eksklusif</span>
              </div>
              <div className="flex items-center gap-1 text-xs text-gray-600 dark:text-gray-400">
                <Tag className="h-3.5 w-3.5 text-[#685AFF]" />
                <span>Promo Terbaru</span>
              </div>
              <div className="flex items-center gap-1 text-xs text-gray-600 dark:text-gray-400">
                <Sparkles className="h-3.5 w-3.5 text-[#685AFF]" />
                <span>Update Produk</span>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
