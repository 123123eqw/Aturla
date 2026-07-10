import { Star, BadgeCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";

const testimonials = [
  { name: "Andi Pratama", review: "Baru 2 menit setelah bayar, akun Spotify langsung aktif. Gak nyangka secepat itu, padahal jam 11 malam. Mantap banget!", product: "Spotify Premium", duration: "1 Bulan", slug: "spotify-premium", stars: 5 },
  { name: "Kevin Wijaya", review: "Udah 3 bulan langganan aplikasi premium di sini, gak pernah ada masalah. Harganya jauh lebih murah dibanding bayar langsung. Recommended!", product: "Apps Premium", duration: "3 Bulan", slug: "apps-premium", stars: 5 },
  { name: "Rina Salsabila", review: "Canva Pro-nya legit, semua fitur premium bisa dipake. Background remover, brand kit, semuanya works. Sangat membantu buat kerjaan desain.", product: "Canva", duration: "1 Tahun", slug: "canva-pro", stars: 5 },
  { name: "Dimas Arya", review: "Awalnya ragu, tapi setelah coba beli Microsoft 365 ternyata beneran aktif dan bisa instal di 5 device. Admin fast respon juga.", product: "Microsoft 365", duration: "6 Bulan", slug: "microsoft-365", stars: 5 },
  { name: "Sari Dewi", review: "Beli Alight Motion buat edit video di HP, prosesnya gampang banget. Tinggal bayar QRIS langsung dapet. Harga paling murah sih.", product: "Alight Motion", duration: "1 Bulan", slug: "alight-motion", stars: 4 },
  { name: "Budi Santoso", review: "Udah repeat order 4x di Zuxop buat Apple Music. Selalu lancar, gak pernah kecewa. Kalau ada kendala, admin bales cepat.", product: "Apple Music", duration: "3 Bulan", slug: "apple-music", stars: 5 },
  { name: "Maya Putri", review: "CapCut Pro unlock semua efek dan template premium. Worth it banget buat content creator. Pengiriman instan, gak perlu nunggu.", product: "CapCut", duration: "1 Tahun", slug: "capcut-pro", stars: 5 },
  { name: "Rizky Ramadhan", review: "Discord Nitro dari sini harganya jauh lebih murah. Emoji custom, upload file gede, streaming HD, semua bisa. Legit 100%!", product: "Discord Nitro", duration: "6 Bulan", slug: "discord-nitro", stars: 5 },
  { name: "Putri Amelia", review: "Butuh aplikasi premium buat riset skripsi, langsung order di Zuxop. Aktivasi cepat, harga mahasiswa friendly. Terima kasih!", product: "Apps Premium", duration: "1 Bulan", slug: "apps-premium", stars: 4 },
  { name: "Fajar Nugroho", review: "Zoom Premium buat meeting kantor, beli di sini harganya cuma sepertiga dari harga resmi. Fitur lengkap, recording cloud jalan semua.", product: "Zoom", duration: "3 Bulan", slug: "zoom-premium", stars: 5 },
];

// Duplicate testimonials for seamless scroll
const row1 = [...testimonials, ...testimonials];

function CardWithNavigate({ name, review, product, duration, slug, stars = 5 }: { name: string; review: string; product: string; duration: string; slug: string; stars?: number }) {
  const navigate = useNavigate();

  const handleProductClick = () => {
    navigate(`/product/${slug}`);
    window.scrollTo(0, 0);
  };

  return (
    <div className="flex-shrink-0 w-[260px] bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700 mx-2">
      <div className="flex items-center gap-2 mb-2">
        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-xs">
          {name[0]}
        </div>
        <span className="text-sm font-medium text-foreground truncate">{name}</span>
        <BadgeCheck className="h-4 w-4 text-primary flex-shrink-0" />
      </div>
      <div className="flex gap-0.5 mb-2">
        {[...Array(5)].map((_, i) => (
          <Star key={i} className={`h-3.5 w-3.5 ${i < stars ? 'fill-amber-400 text-amber-400' : 'fill-muted text-muted'}`} />
        ))}
      </div>
      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3 mb-2">"{review}"</p>
      <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-700">
        <button
          onClick={handleProductClick}
          className="text-xs font-medium text-primary hover:text-primary/80 transition-colors"
          title={`Lihat ${product}`}
        >
          {product}
        </button>
        <span className="text-[10px] text-muted-foreground bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded-full">{duration}</span>
      </div>
    </div>
  );
}


export default function TestimonialSection() {
  return (
    <section className="py-4 bg-gray-50/50 dark:bg-gray-900/50 overflow-hidden">
      <div className="container text-center mb-6">
        <h2 className="font-display text-xl md:text-2xl font-bold text-foreground mb-1">
          Dipercaya oleh <span className="text-[#685AFF]">Ribuan Pelanggan</span>
        </h2>
        <p className="text-muted-foreground max-w-md mx-auto text-sm">
          Testimoni dari pelanggan yang telah berlangganan produk digital premium.
        </p>
      </div>

      {/* Testimonials Horizontal Scroll */}
      <div className="relative">
        {/* Gradient masks */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-8 z-10 bg-gradient-to-r from-gray-50/50 dark:from-gray-900/50 to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-8 z-10 bg-gradient-to-l from-gray-50/50 dark:from-gray-900/50 to-transparent" />
        
        {/* Scrollable container */}
        <div className="flex overflow-x-auto scrollbar-hide pb-2 px-4 gap-0 snap-x snap-mandatory">
          {row1.map((t, i) => (
            <div key={i} className="snap-start">
              <CardWithNavigate {...t} />
            </div>
          ))}
        </div>
      </div>

      <style>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </section>
  );
}
