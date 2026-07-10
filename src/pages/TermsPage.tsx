import { useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { Header, Footer } from "@/shared/components";
import { FileText, CheckCircle, AlertCircle, Shield, Clock, Ban, UserX } from "lucide-react";

export default function TermsPage() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const lastUpdated = "27 Maret 2025";

  return (
    <>
      <Helmet>
        <title>Syarat & Ketentuan Layanan Zuxop | Terms of Service</title>
        <meta name="description" content="Syarat dan ketentuan penggunaan layanan Zuxop Store. Hak, kewajiban, dan kebijakan platform marketplace digital terpercaya Indonesia." />
        <meta name="keywords" content="syarat ketentuan zuxop, terms of service, ketentuan layanan zuxop, tos zuxop" />
        <link rel="canonical" href="https://zuxop.com/terms" />
        <link rel="alternate" hrefLang="id" href="https://zuxop.com/id/terms" />
        <link rel="alternate" hrefLang="en" href="https://zuxop.com/en/terms" />
        <link rel="alternate" hrefLang="x-default" href="https://zuxop.com/terms" />
        <meta property="og:title" content="Syarat & Ketentuan | Zuxop" />
        <meta property="og:description" content="Syarat dan ketentuan penggunaan layanan Zuxop Store." />
        <meta property="og:url" content="https://zuxop.com/terms" />
        <meta property="og:type" content="website" />
        <meta property="og:image" content="https://zuxop.com/og-image.webp" />
        <meta name="robots" content="index, follow" />
        <script type="application/ld+json">{JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: 'Syarat & Ketentuan Zuxop',
          url: 'https://zuxop.com/terms',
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
                <FileText className="w-8 h-8 text-primary" />
              </div>
              <h1 className="font-display text-3xl md:text-4xl lg:text-5xl font-black text-foreground mb-4">
                Syarat & <span className="text-primary">Ketentuan</span>
              </h1>
              <p className="text-lg text-muted-foreground">
                Ketentuan penggunaan layanan Zuxop Store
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

              {/* Section 1 */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    1. Penerimaan Syarat
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Dengan mengakses dan menggunakan layanan Zuxop Store, Anda menyetujui untuk terikat oleh syarat dan ketentuan ini. Jika Anda tidak setuju dengan bagian mana pun dari ketentuan ini, Anda tidak diperkenankan menggunakan layanan kami.
                  </p>
                  <p className="text-muted-foreground leading-relaxed mt-4">
                    Zuxop Store berhak untuk mengubah, memodifikasi, atau mengupdate syarat dan ketentuan ini kapan saja tanpa pemberitahuan sebelumnya. Perubahan akan efektif segera setelah diposting di website ini. Penggunaan berkelanjutan Anda atas layanan kami setelah perubahan tersebut merupakan persetujuan Anda terhadap syarat yang telah direvisi.
                  </p>
                </div>
              </section>

              {/* Section 2 */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <UserX className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    2. Kelayakan Pengguna
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Untuk menggunakan layanan Zuxop Store, Anda harus:
                  </p>
                  <ul className="list-disc list-inside mt-4 space-y-2 text-muted-foreground">
                    <li>Berusia minimal 18 tahun atau memiliki izin dari orang tua/wali</li>
                    <li>Memiliki kapasitas hukum untuk mengadakan perjanjian yang mengikat</li>
                    <li>Tidak dilarang menggunakan layanan kami berdasarkan hukum yang berlaku</li>
                    <li>Memberikan informasi yang akurat dan lengkap saat pendaftaran</li>
                  </ul>
                </div>
              </section>

              {/* Section 3 */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Shield className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    3. Produk dan Layanan
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Zuxop Store menyediakan berbagai produk dan layanan digital termasuk namun tidak terbatas pada:
                  </p>
                  <ul className="list-disc list-inside mt-4 space-y-2 text-muted-foreground">
                    <li>Akun premium aplikasi dan software</li>
                    <li>Top up game dan voucher digital</li>
                    <li>Top up game dan voucher</li>
                    <li>Layanan streaming dan entertainment</li>
                    <li>VPN dan security tools</li>
                    <li>AI tools dan produktivitas software</li>
                  </ul>
                  <p className="text-muted-foreground leading-relaxed mt-4">
                    Semua produk digital yang kami jual adalah lisensi resmi atau akun bersama sesuai dengan kebijakan masing-masing penyedia. Kami tidak menjual produk bajakan atau ilegal.
                  </p>
                </div>
              </section>

              {/* Section 4 */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    4. Proses Pemesanan dan Pengiriman
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Setelah pembayaran dikonfirmasi, pesanan Anda akan diproses sesuai dengan waktu pengiriman yang tertera pada deskripsi produk:
                  </p>
                  <ul className="list-disc list-inside mt-4 space-y-2 text-muted-foreground">
                    <li>Produk digital: Umumnya 1-24 jam setelah pembayaran</li>
                    <li>Top up game: Instan hingga 15 menit</li>
                    <li>Top up game: Instan hingga 30 menit</li>
                    <li>Voucher: Instan setelah pembayaran</li>
                  </ul>
                  <p className="text-muted-foreground leading-relaxed mt-4">
                    Kami akan mengirimkan detail produk melalui email atau WhatsApp sesuai dengan informasi kontak yang Anda berikan. Pastikan data kontak Anda akurat untuk menghindari keterlambatan pengiriman.
                  </p>
                </div>
              </section>

              {/* Section 5 */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <AlertCircle className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    5. Pembayaran
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Kami menerima berbagai metode pembayaran yang tersedia di website kami. Semua transaksi harus dilunasi sebelum produk dikirimkan.
                  </p>
                  <p className="text-muted-foreground leading-relaxed mt-4">
                    Harga yang tercantum di website dapat berubah sewaktu-waktu tanpa pemberitahuan. Harga yang berlaku adalah harga pada saat Anda melakukan checkout.
                  </p>
                </div>
              </section>

              {/* Section 6 */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Ban className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    6. Larangan Penggunaan
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Pengguna dilarang untuk:
                  </p>
                  <ul className="list-disc list-inside mt-4 space-y-2 text-muted-foreground">
                    <li>Menggunakan produk untuk aktivitas ilegal atau melanggar hukum</li>
                    <li>Membagikan, menjual kembali, atau mendistribusikan produk tanpa izin</li>
                    <li>Melakukan tindakan yang dapat merusak sistem atau keamanan website</li>
                    <li>Membuat akun palsu atau menggunakan informasi orang lain</li>
                    <li>Melakukan chargeback atau sengketa pembayaran tanpa alasan valid</li>
                  </ul>
                </div>
              </section>

              {/* Section 7 */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Shield className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    7. Batasan Tanggung Jawab
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Zuxop Store tidak bertanggung jawab atas kerugian yang disebabkan oleh:
                  </p>
                  <ul className="list-disc list-inside mt-4 space-y-2 text-muted-foreground">
                    <li>Kesalahan pengguna dalam menggunakan produk</li>
                    <li>Perubahan kebijakan dari pihak ketiga (penyedia layanan)</li>
                    <li>Gangguan teknis di luar kendali kami</li>
                    <li>Keterlambatan akibat data kontak yang tidak akurat</li>
                  </ul>
                  <p className="text-muted-foreground leading-relaxed mt-4">
                    Tanggung jawab kami terbatas pada nilai pembelian produk yang bersangkutan.
                  </p>
                </div>
              </section>

              {/* Section 8 */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    8. Hukum yang Berlaku
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Syarat dan ketentuan ini diatur dan ditafsirkan sesuai dengan hukum Republik Indonesia. Setiap sengketa yang timbul akan diselesaikan secara musyawarah terlebih dahulu. Jika tidak tercapai kesepakatan, sengketa akan diselesaikan melalui pengadilan yang berwenang di Indonesia.
                  </p>
                </div>
              </section>

              {/* Section 9 */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <FileText className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    9. Kontak
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Untuk pertanyaan atau klarifikasi mengenai syarat dan ketentuan ini, silakan hubungi kami:
                  </p>
                  <ul className="list-none mt-4 space-y-2 text-muted-foreground">
                    <li><strong>Email:</strong> support@zuxop.com</li>
                    <li><strong>WhatsApp:</strong> +62 858-3027-7488</li>
                    <li><strong>Website:</strong> www.zuxop.com</li>
                  </ul>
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
