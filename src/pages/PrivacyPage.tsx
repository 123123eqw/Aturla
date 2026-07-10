import { useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { Header, Footer } from "@/shared/components";
import { Shield, Lock, Eye, Database, Cookie, UserCheck, Mail, Globe } from "lucide-react";

const privacySchema = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  '@id': 'https://zuxop.com/privacy#webpage',
  name: 'Kebijakan Privasi Zuxop',
  description: 'Kebijakan privasi Zuxop Store. Pelajari bagaimana kami melindungi data pribadi Anda sesuai UU PDP Indonesia.',
  url: 'https://zuxop.com/privacy',
  publisher: { '@type': 'Organization', '@id': 'https://zuxop.com/#organization', name: 'Zuxop' },
  inLanguage: 'id',
  about: { '@type': 'Thing', name: 'Kebijakan Privasi', description: 'Data Protection Policy' },
};

export default function PrivacyPage() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const lastUpdated = "27 Maret 2025";

  return (
    <>
      <Helmet>
        <title>Kebijakan Privasi — Perlindungan Data Pengguna | Zuxop</title>
        <meta name="description" content="Kebijakan privasi Zuxop Store. Pelajari bagaimana kami melindungi data pribadi Anda sesuai UU PDP Indonesia. Keamanan data adalah prioritas kami." />
        <meta name="keywords" content="kebijakan privasi zuxop, privacy policy, perlindungan data zuxop, keamanan data pengguna" />
        <link rel="canonical" href="https://zuxop.com/privacy" />
        <link rel="alternate" hrefLang="id" href="https://zuxop.com/id/privacy" />
        <link rel="alternate" hrefLang="en" href="https://zuxop.com/en/privacy" />
        <link rel="alternate" hrefLang="x-default" href="https://zuxop.com/privacy" />
        <meta property="og:title" content="Kebijakan Privasi | Zuxop" />
        <meta property="og:description" content="Pelajari bagaimana Zuxop melindungi data dan privasi pengguna." />
        <meta property="og:url" content="https://zuxop.com/privacy" />
        <meta property="og:image" content="https://zuxop.com/og-image.webp" />
        <meta property="og:type" content="website" />
        <meta name="robots" content="index, follow" />
        <script type="application/ld+json">{JSON.stringify(privacySchema)}</script>
      </Helmet>

      <Header />

      <main className="min-h-screen bg-background">
        {/* Hero Section */}
        <div className="bg-gradient-to-br from-primary/10 via-purple-500/5 to-primary/10 py-12 md:py-16">
          <div className="container mx-auto px-4">
            <div className="max-w-3xl mx-auto text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 mb-6">
                <Shield className="w-8 h-8 text-primary" />
              </div>
              <h1 className="font-display text-3xl md:text-4xl lg:text-5xl font-black text-foreground mb-4">
                Kebijakan <span className="text-primary">Privasi</span>
              </h1>
              <p className="text-lg text-muted-foreground">
                Perlindungan data dan privasi Anda adalah prioritas kami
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
                <p className="text-muted-foreground leading-relaxed text-lg">
                  Zuxop Store berkomitmen untuk melindungi privasi pengguna kami. Kebijakan Privasi ini menjelaskan bagaimana kami mengumpulkan, menggunakan, menyimpan, dan melindungi informasi pribadi Anda saat menggunakan layanan kami.
                </p>
              </section>

              {/* Section 1 */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Database className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    1. Informasi yang Kami Kumpulkan
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Kami mengumpulkan informasi berikut untuk menyediakan dan meningkatkan layanan kami:
                  </p>
                  <h3 className="text-foreground font-semibold mt-4 mb-2">Informasi Pribadi:</h3>
                  <ul className="list-disc list-inside space-y-2 text-muted-foreground">
                    <li>Nama lengkap</li>
                    <li>Alamat email</li>
                    <li>Nomor telepon/WhatsApp</li>
                    <li>Informasi pembayaran (disimpan secara aman melalui payment gateway)</li>
                    <li>Alamat IP dan data perangkat</li>
                  </ul>
                  <h3 className="text-foreground font-semibold mt-4 mb-2">Informasi Transaksi:</h3>
                  <ul className="list-disc list-inside space-y-2 text-muted-foreground">
                    <li>Riwayat pembelian dan pesanan</li>
                    <li>Detail produk yang dibeli</li>
                    <li>Waktu dan tanggal transaksi</li>
                  </ul>
                </div>
              </section>

              {/* Section 2 */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Eye className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    2. Penggunaan Informasi
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Kami menggunakan informasi Anda untuk:
                  </p>
                  <ul className="list-disc list-inside mt-4 space-y-2 text-muted-foreground">
                    <li>Memproses dan mengirimkan pesanan Anda</li>
                    <li>Mengelola akun pengguna</li>
                    <li>Memberikan dukungan pelanggan</li>
                    <li>Mengirimkan notifikasi terkait pesanan dan transaksi</li>
                    <li>Meningkatkan kualitas layanan dan pengalaman pengguna</li>
                    <li>Mencegah aktivitas penipuan dan penyalahgunaan</li>
                    <li>Memenuhi kewajiban hukum yang berlaku</li>
                  </ul>
                </div>
              </section>

              {/* Section 3 */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Lock className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    3. Keamanan Data
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Kami mengambil langkah-langkah keamanan yang ketat untuk melindungi informasi Anda:
                  </p>
                  <ul className="list-disc list-inside mt-4 space-y-2 text-muted-foreground">
                    <li>Enkripsi SSL/TLS untuk semua transmisi data</li>
                    <li>Penyimpanan data di server yang aman dengan firewall</li>
                    <li>Akses terbatas hanya untuk staf yang berwenang</li>
                    <li>Pemantauan dan audit keamanan secara berkala</li>
                    <li>Backup data terenkripsi</li>
                  </ul>
                  <p className="text-muted-foreground leading-relaxed mt-4">
                    Meskipun kami berusaha sebaik mungkin melindungi data Anda, tidak ada sistem yang sepenuhnya aman. Kami tidak dapat menjamin keamanan absolut, namun kami berkomitmen untuk segera memberitahu Anda jika terjadi pelanggaran keamanan yang memengaruhi data pribadi Anda.
                  </p>
                </div>
              </section>

              {/* Section 4 */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Cookie className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    4. Cookie dan Teknologi Pelacakan
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Kami menggunakan cookie dan teknologi serupa untuk:
                  </p>
                  <ul className="list-disc list-inside mt-4 space-y-2 text-muted-foreground">
                    <li>Mengingat preferensi pengguna</li>
                    <li>Menjaga sesi login Anda</li>
                    <li>Menganalisis penggunaan website untuk perbaikan</li>
                    <li>Menyediakan pengalaman yang dipersonalisasi</li>
                  </ul>
                  <p className="text-muted-foreground leading-relaxed mt-4">
                    Anda dapat mengatur browser Anda untuk menolak cookie, namun ini dapat memengaruhi fungsionalitas website kami.
                  </p>
                </div>
              </section>

              {/* Section 5 */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Globe className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    5. Pembagian Informasi dengan Pihak Ketiga
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Kami tidak menjual, menyewakan, atau menukar informasi pribadi Anda. Kami hanya membagikan informasi dalam keadaan berikut:
                  </p>
                  <ul className="list-disc list-inside mt-4 space-y-2 text-muted-foreground">
                    <li><strong>Penyedia Layanan:</strong> Payment gateway, layanan hosting, dan penyedia layanan terkait yang membantu operasional kami</li>
                    <li><strong>Penyedia Produk:</strong> Untuk tujuan pengiriman produk digital yang Anda beli</li>
                    <li><strong>Kewajiban Hukum:</strong> Jika diwajibkan oleh hukum atau untuk melindungi hak kami</li>
                    <li><strong>Dengan Izin Anda:</strong> Untuk tujuan yang Anda setujui secara eksplisit</li>
                  </ul>
                </div>
              </section>

              {/* Section 6 */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <UserCheck className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    6. Hak Pengguna
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Anda memiliki hak berikut terkait data pribadi Anda:
                  </p>
                  <ul className="list-disc list-inside mt-4 space-y-2 text-muted-foreground">
                    <li><strong>Akses:</strong> Meminta salinan data pribadi Anda yang kami simpan</li>
                    <li><strong>Koreksi:</strong> Memperbarui atau memperbaiki informasi yang tidak akurat</li>
                    <li><strong>Penghapusan:</strong> Meminta penghapusan data Anda (dengan batasan tertentu)</li>
                    <li><strong>Portabilitas:</strong> Meminta transfer data Anda ke layanan lain</li>
                    <li><strong>Keberatan:</strong> Menolak penggunaan data untuk tujuan tertentu</li>
                  </ul>
                  <p className="text-muted-foreground leading-relaxed mt-4">
                    Untuk menggunakan hak-hak ini, silakan hubungi kami melalui email atau WhatsApp yang tercantum di bagian kontak.
                  </p>
                </div>
              </section>

              {/* Section 7 */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Database className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    7. Penyimpanan Data
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Kami menyimpan data pribadi Anda selama diperlukan untuk tujuan yang dijelaskan dalam kebijakan ini:
                  </p>
                  <ul className="list-disc list-inside mt-4 space-y-2 text-muted-foreground">
                    <li>Data akun: Selama akun Anda aktif</li>
                    <li>Data transaksi: Minimum 5 tahun sesuai ketentuan perpajakan</li>
                    <li>Data komunikasi: 2 tahun setelah interaksi terakhir</li>
                  </ul>
                  <p className="text-muted-foreground leading-relaxed mt-4">
                    Setelah periode penyimpanan berakhir, data akan dihapus atau dianonimkan secara aman.
                  </p>
                </div>
              </section>

              {/* Section 8 */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Mail className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    8. Perubahan Kebijakan
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Kami dapat memperbarui kebijakan privasi ini dari waktu ke waktu. Perubahan akan efektif segera setelah diposting di website. Kami mendorong Anda untuk secara berkala meninjau kebijakan ini untuk tetap mengetahui bagaimana kami melindungi informasi Anda.
                  </p>
                  <p className="text-muted-foreground leading-relaxed mt-4">
                    Untuk perubahan material, kami akan memberitahu Anda melalui email atau notifikasi di website sebelum perubahan tersebut berlaku.
                  </p>
                </div>
              </section>

              {/* Section 9 */}
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Mail className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-foreground m-0">
                    9. Kontak
                  </h2>
                </div>
                <div className="pl-13">
                  <p className="text-muted-foreground leading-relaxed">
                    Jika Anda memiliki pertanyaan, kekhawatiran, atau permintaan terkait kebijakan privasi ini, silakan hubungi kami:
                  </p>
                  <ul className="list-none mt-4 space-y-2 text-muted-foreground">
                    <li><strong>Email:</strong> support@zuxop.com</li>
                    <li><strong>WhatsApp:</strong> +62 858-3027-7488</li>
                    <li><strong>Website:</strong> www.zuxop.com</li>
                  </ul>
                  <p className="text-muted-foreground leading-relaxed mt-4">
                    Kami berkomitmen untuk menanggapi semua pertanyaan dan keluhan terkait privasi dalam waktu maksimal 30 hari kerja.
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
