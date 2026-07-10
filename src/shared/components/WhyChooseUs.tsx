import { 
  ShieldCheck, 
  Zap, 
  HeadphonesIcon, 
  RefreshCw, 
  Lock, 
  Award 
} from "lucide-react";

const reasons = [
  {
    icon: ShieldCheck,
    title: "Garansi 100%",
    description: "Uang kembali jika produk tidak sesuai atau tidak bisa digunakan dalam 24 jam pertama.",
    color: "from-emerald-500 to-teal-500",
    bgColor: "bg-emerald-50 dark:bg-emerald-900/20",
    borderColor: "border-emerald-200 dark:border-emerald-800",
  },
  {
    icon: Zap,
    title: "Proses 30 Detik",
    description: "Pengiriman otomatis instan untuk game top up dan voucher digital tanpa menunggu.",
    color: "from-cyan-500 to-blue-500",
    bgColor: "bg-cyan-50 dark:bg-cyan-900/20",
    borderColor: "border-cyan-200 dark:border-cyan-800",
  },
  {
    icon: HeadphonesIcon,
    title: "Support 24/7",
    description: "Tim customer service siap membantu kapan saja via WhatsApp dengan respon cepat.",
    color: "from-blue-500 to-indigo-500",
    bgColor: "bg-blue-50 dark:bg-blue-900/20",
    borderColor: "border-blue-200 dark:border-blue-800",
  },
  {
    icon: Lock,
    title: "Pembayaran Aman",
    description: "Dilengkapi sistem keamanan SSL dan verifikasi transaksi untuk melindungi data Anda.",
    color: "from-violet-500 to-purple-500",
    bgColor: "bg-violet-50 dark:bg-violet-900/20",
    borderColor: "border-violet-200 dark:border-violet-800",
  },
  {
    icon: RefreshCw,
    title: "Cashback Coin",
    description: "Dapatkan coin cashback hingga 5% untuk setiap transaksi. Coin bisa ditukar untuk diskon.",
    color: "from-amber-500 to-orange-500",
    bgColor: "bg-amber-50 dark:bg-amber-900/20",
    borderColor: "border-amber-200 dark:border-amber-800",
  },
  {
    icon: Award,
    title: "Program Affiliate",
    description: "Dapatkan komisi 10% dari setiap transaksi teman yang Anda ajak. Passive income tanpa modal!",
    color: "from-rose-500 to-pink-500",
    bgColor: "bg-rose-50 dark:bg-rose-900/20",
    borderColor: "border-rose-200 dark:border-rose-800",
  },
];

export default function WhyChooseUs() {
  return (
    <section id="why-us" className="py-6 relative">
      <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-blue-200/50 dark:via-blue-800/50 to-transparent" />

      <div className="container">
        {/* Header */}
        <div className="text-center mb-5">
          <h2 className="font-heading text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mb-1">
            Kenapa Pilih <span className="bg-gradient-to-r from-cyan-500 to-blue-500 bg-clip-text text-transparent">Zuxop?</span>
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-xs max-w-lg mx-auto">
            Ribuan pelanggan telah membuktikan kualitas layanan kami.
          </p>
        </div>

        {/* Reasons Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {reasons.map((reason) => (
            <div
              key={reason.title}
              className={`group relative p-3 rounded-xl bg-white dark:bg-slate-800 border ${reason.borderColor} hover:border-cyan-300 dark:hover:border-cyan-700 transition-all hover:shadow-md hover:-translate-y-0.5`}
            >
              {/* Gradient accent */}
              <div className={`absolute top-0 left-0 w-full h-0.5 bg-gradient-to-r ${reason.color} rounded-t-xl opacity-0 group-hover:opacity-100 transition-opacity`} />
              
              <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${reason.color} flex items-center justify-center mb-2 shadow-sm`}>
                <reason.icon className="h-4 w-4 text-white" />
              </div>
              
              <h3 className="font-semibold text-slate-900 dark:text-white text-xs mb-1">
                {reason.title}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {reason.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
