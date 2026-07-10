import { useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { Header, Footer } from "@/shared/components";
import { RefreshCw, Clock, CheckCircle, XCircle, AlertTriangle, Shield, MessageCircle } from "lucide-react";

export default function RefundPage() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const lastUpdated = "27 Maret 2025";

  return (
    <>
      <Helmet>
        <title>Kebijakan Refund & Pengembalian Dana Zuxop | Refund Policy</title>
        <meta name="description" content="Kebijakan pengembalian dana dan refund Zuxop Store. Nokos: refund otomatis 100%. Apps Premium: garansi 7 hari. Proses refund cepat dan transparan." />
        <meta name="keywords" content="kebijakan refund zuxop, pengembalian dana zuxop, refund policy, garansi zuxop, nokos refund otomatis" />
        <link rel="canonical" href="https://zuxop.com/refund" />
        <link rel="alternate" hrefLang="id" href="https://zuxop.com/id/refund" />
        <link rel="alternate" hrefLang="en" href="https://zuxop.com/en/refund" />
        <link rel="alternate" hrefLang="x-default" href="https://zuxop.com/refund" />
        <meta property="og:title" content="Kebijakan Refund | Zuxop" />
        <meta property="og:description" content="Kebijakan pengembalian dana Zuxop. Nokos refund otomatis 100%. Apps Premium garansi 7 hari." />
        <meta property="og:url" content="https://zuxop.com/refund" />
        <meta property="og:type" content="website" />
        <meta property="og:image" content="https://zuxop.com/og-image.webp" />
        <meta name="robots" content="index, follow" />
        <script type="application/ld+json">{JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: 'Kebijakan Pengembalian Dana Zuxop',
          url: 'https://zuxop.com/refund',
          description: 'Kebijakan refund Zuxop: Nokos refund otomatis 100%, Apps Premium garansi 7 hari.',
          publisher: { '@type': 'Organization', '@id': 'https://zuxop.com/#organization', name: 'Zuxop' },
        })}</script>
      </Helmet>

      <Header />

      <main className="min-h-screen bg-background">
        {/* Hero Section */}
        <div className="bg-gradient-to-br from-primary/10 via-purple-500/5 to-primary/10 py-12 md:py-16">
          <div className="container mx-auto px-4">
            <div className="max-w-3xl mx-auto text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 mb-6">
                <RefreshCw className="w-8 h-8 text-primary" />
              </div>
              <h1 className="font-display text-3xl md:text-4xl lg:text-5xl font-black text-foreground mb-4">
                Kebijakan <span className="text-primary">Pengembalian Dana</span>
              </h1>
              <p className="text-lg text-muted-foreground">
                Transparan dan adil untuk kepuasan pelanggan
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                Terakhir diperbarui: {lastUpdated}
              </p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="container mx-auto px-4 py-12 md:py-16">
          <div className="max-w-4xl mx-auto">
            <div className="prose prose-lg max-w-none">

              {/* Introduction */}
              <section className="mb-10">
                <div className="bg-primary/5 border border-primary/20 rounded-2xl p-6 md:p-8">
                  <p className="text-muted-foreground leading-relaxed text-lg m-0">
                    Di Zuxop Store, kepuasan pelanggan adalah prioritas utama. Kami memahami bahwa terkadang keadaan berubah atau produk tidak sesuai harapan. Kebijakan pengembalian dana ini dirancang untuk memberikan perlindungan kepada Anda sambil tetap menjaga keberlanjutan layanan kami.
                  </p>
                </div>
              </section>

              {/* Section 1: Overview */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Shield className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    1. Garansi Kepuasan
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Kami memberikan garansi kepuasan dengan syarat dan ketentuan berikut:
                  </p>
                  <ul className="list-disc list-inside mt-4 space-y-2 text-muted-foreground">
                    <li><strong>Produk Digital:</strong> Garansi 7 hari untuk masalah teknis yang tidak dapat diatasi</li>
                    <li><strong>Top Up:</strong> Garansi instan - jika nominal tidak masuk, refund 100%</li>
                    <li><strong>Voucher:</strong> Garansi 24 jam untuk voucher yang tidak dapat digunakan</li>
                  </ul>
                </div>
              </section>

              {/* Section 2: Eligible Refunds */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-green-100 dark:bg-green-500/20 flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    2. Kondisi yang Berhak Refund
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Anda berhak mengajukan pengembalian dana jika:
                  </p>
                  <div className="mt-4 space-y-4">
                    <div className="bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/20 rounded-xl p-4">
                      <h4 className="font-semibold text-green-800 dark:text-green-400 mb-2">✅ Produk Digital</h4>
                      <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                        <li>Produk tidak dapat diakses atau digunakan setelah pengiriman</li>
                        <li>Terjadi kesalahan pengiriman (produk salah)</li>
                        <li>Produk tidak sesuai dengan deskripsi</li>
                        <li>Akun bermasalah dalam 7 hari pertama</li>
                      </ul>
                    </div>
                    <div className="bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/20 rounded-xl p-4">
                      <h4 className="font-semibold text-green-800 dark:text-green-400 mb-2">✅ Top Up Game</h4>
                      <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                        <li>Game currency tidak masuk setelah 2x24 jam</li>
                        <li>Nomor tujuan salah karena kesalahan sistem (bukan kesalahan input pengguna)</li>
                      </ul>
                    </div>
                    <div className="bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/20 rounded-xl p-4">
                      <h4 className="font-semibold text-green-800 dark:text-green-400 mb-2">✅ Voucher</h4>
                      <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                        <li>Voucher code tidak valid saat pertama kali digunakan</li>
                        <li>Voucher sudah kedaluwarsa sebelum pengiriman</li>
                        <li>Kesalahan nominal voucher</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </section>

              {/* Section 3: Non-Eligible Refunds */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-500/20 flex items-center justify-center">
                    <XCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    3. Kondisi yang Tidak Berhak Refund
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Pengembalian dana TIDAK dapat dilakukan untuk:
                  </p>
                  <div className="mt-4 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-xl p-4">
                    <ul className="list-disc list-inside space-y-2 text-muted-foreground">
                      <li>Kesalahan input nomor/username/email oleh pengguna saat pemesanan</li>
                      <li>Perubahan pikiran setelah produk berhasil dikirim dan digunakan</li>
                      <li>Produk sudah terkirim lebih dari 7 hari (kecuali ada masalah teknis yang dilaporkan)</li>
                      <li>Voucher sudah terlihat/reveal oleh pengguna</li>
                      <li>Akun berhasil di-login dan digunakan oleh pembeli</li>
                      <li>Pembatalan setelah top up diproses</li>
                      <li>Pelanggaran syarat dan ketentuan penggunaan produk</li>
                      <li>Blokir atau suspend akun karena kesalahan pengguna (contoh: sharing password, aktivitas mencurigakan)</li>
                    </ul>
                  </div>
                </div>
              </section>

              {/* Section 4: Time Limits */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    4. Batas Waktu Pengajuan
                  </h2>
                </div>
                <div className="pl-13">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="bg-card border border-card-border rounded-xl p-4">
                      <h4 className="font-semibold text-foreground mb-2">Produk Digital</h4>
                      <p className="text-muted-foreground">Maksimal 7 hari sejak tanggal pembelian</p>
                    </div>
                    <div className="bg-card border border-card-border rounded-xl p-4">
                      <h4 className="font-semibold text-foreground mb-2">Top Up</h4>
                      <p className="text-muted-foreground">Maksimal 2x24 jam sejak pembayaran</p>
                    </div>
                    <div className="bg-card border border-card-border rounded-xl p-4">
                      <h4 className="font-semibold text-foreground mb-2">Voucher</h4>
                      <p className="text-muted-foreground">Maksimal 24 jam sejak pengiriman</p>
                    </div>
                  </div>
                </div>
              </section>

              {/* Section 5: Process */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <RefreshCw className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    5. Cara Mengajukan Refund
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Ikuti langkah-langkah berikut untuk mengajukan pengembalian dana:
                  </p>
                  <div className="mt-4 space-y-4">
                    <div className="flex gap-4">
                      <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold shrink-0">1</div>
                      <div>
                        <h4 className="font-semibold text-foreground">Hubungi Support</h4>
                        <p className="text-muted-foreground">Kirim pesan melalui WhatsApp atau email ke support@zuxop.com dengan subjek "Refund Request"</p>
                      </div>
                    </div>
                    <div className="flex gap-4">
                      <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold shrink-0">2</div>
                      <div>
                        <h4 className="font-semibold text-foreground">Berikan Detail</h4>
                        <p className="text-muted-foreground">Sertakan nomor invoice, tanggal pembelian, alasan refund, dan bukti pendukung (screenshot/error message)</p>
                      </div>
                    </div>
                    <div className="flex gap-4">
                      <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold shrink-0">3</div>
                      <div>
                        <h4 className="font-semibold text-foreground">Verifikasi</h4>
                        <p className="text-muted-foreground">Tim kami akan memverifikasi pengajuan Anda dalam 1-2 hari kerja</p>
                      </div>
                    </div>
                    <div className="flex gap-4">
                      <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold shrink-0">4</div>
                      <div>
                        <h4 className="font-semibold text-foreground">Proses Refund</h4>
                        <p className="text-muted-foreground">Jika disetujui, refund akan diproses ke rekening/payment method yang sama dalam 3-5 hari kerja</p>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Section 6: Refund Methods */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <RefreshCw className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    6. Metode Pengembalian Dana
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Pengembalian dana akan diproses melalui:
                  </p>
                  <ul className="list-disc list-inside mt-4 space-y-2 text-muted-foreground">
                    <li><strong>Transfer Bank:</strong> Ke rekening bank yang Anda gunakan untuk pembayaran</li>
                    <li><strong>E-Wallet:</strong> Kembali ke e-wallet yang sama (OVO, GoPay, DANA, dll)</li>
                    <li><strong>Store Credit:</strong> Dapat dikonversi menjadi kredit di akun Zuxop Store untuk pembelian berikutnya</li>
                  </ul>
                  <div className="bg-yellow-50 dark:bg-yellow-500/10 border border-yellow-200 dark:border-yellow-500/20 rounded-xl p-4 mt-4">
                    <div className="flex gap-2">
                      <AlertTriangle className="w-5 h-5 text-yellow-600 dark:text-yellow-400 shrink-0 mt-0.5" />
                      <p className="text-muted-foreground m-0">
                        <strong>Catatan:</strong> Biaya admin bank atau payment gateway yang sudah terpotong tidak dapat dikembalikan. Biaya ini akan dipotong dari total refund.
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              {/* Section 7: Exceptions */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    7. Penanganan Kasus Khusus
                  </h2>
                </div>
                <div className="pl-13">
                  <div className="space-y-4">
                    <div className="bg-card border border-card-border rounded-xl p-4">
                      <h4 className="font-semibold text-foreground mb-2">Force Major</h4>
                      <p className="text-muted-foreground">Untuk kasus force major (gempa, banjir, dll) yang menyebabkan keterlambatan atau kegagalan pengiriman, refund akan diproses penuh tanpa potongan.</p>
                    </div>
                    <div className="bg-card border border-card-border rounded-xl p-4">
                      <h4 className="font-semibold text-foreground mb-2">Kesalahan Sistem</h4>
                      <p className="text-muted-foreground">Jika terjadi kesalahan teknis dari pihak kami, refund 100% akan diberikan plus kompensasi berupa voucher diskon untuk pembelian berikutnya.</p>
                    </div>
                    <div className="bg-card border border-card-border rounded-xl p-4">
                      <h4 className="font-semibold text-foreground mb-2">Pelanggan Setia</h4>
                      <p className="text-muted-foreground">Untuk pelanggan dengan riwayat pembelian baik ({'>'}10 transaksi), kami memberikan fleksibilitas lebih dalam kebijakan refund.</p>
                    </div>
                  </div>
                </div>
              </section>

              {/* Section 8: Contact */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <MessageCircle className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    8. Kontak untuk Bantuan
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Untuk pertanyaan atau pengajuan refund, silakan hubungi kami:
                  </p>
                  <ul className="list-none mt-4 space-y-2 text-muted-foreground">
                    <li><strong>WhatsApp:</strong> +62 858-3027-7488 (Fast Response)</li>
                    <li><strong>Email:</strong> support@zuxop.com</li>
                    <li><strong>Jam Operasional:</strong> Senin-Minggu, 08.00-22.00 WIB</li>
                  </ul>
                  <p className="text-muted-foreground leading-relaxed mt-4">
                    Kami berkomitmen untuk menyelesaikan setiap kasus refund dengan adil dan transparan. Kepercayaan Anda adalah aset berharga bagi kami.
                  </p>
                </div>
              </section>

            </div>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
