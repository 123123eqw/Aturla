import { Search, CreditCard, Mail, CheckCircle } from "lucide-react";

const steps = [
  { icon: Search, title: "Jelajahi Produk", desc: "Temukan berlangganan yang Anda butuhkan dari katalog kami.", color: "violet" },
  { icon: CreditCard, title: "Pilih Paket", desc: "Pilih durasi dan harga yang sesuai untuk Anda.", color: "blue" },
  { icon: Mail, title: "Masukkan Email", desc: "Berikan email atau username untuk pengiriman.", color: "indigo" },
  { icon: CheckCircle, title: "Pesanan Selesai", desc: "Bayar via QRIS/transfer dan terima langganan Anda.", color: "emerald" },
];

const colorMap: Record<string, { iconBg: string; iconBorder: string; iconText: string; numBg: string; numText: string }> = {
  violet: { iconBg: "bg-violet-50 dark:bg-violet-500/10", iconBorder: "border-violet-200 dark:border-violet-500/25", iconText: "text-violet-600 dark:text-violet-400", numBg: "bg-violet-600", numText: "text-white" },
  blue: { iconBg: "bg-blue-50 dark:bg-blue-500/10", iconBorder: "border-blue-200 dark:border-blue-500/25", iconText: "text-blue-600 dark:text-blue-400", numBg: "bg-blue-600", numText: "text-white" },
  indigo: { iconBg: "bg-indigo-50 dark:bg-indigo-500/10", iconBorder: "border-indigo-200 dark:border-indigo-500/25", iconText: "text-indigo-600 dark:text-indigo-400", numBg: "bg-indigo-600", numText: "text-white" },
  emerald: { iconBg: "bg-emerald-50 dark:bg-emerald-500/10", iconBorder: "border-emerald-200 dark:border-emerald-500/25", iconText: "text-emerald-600 dark:text-emerald-400", numBg: "bg-emerald-600", numText: "text-white" },
};

export default function HowToOrder() {
  return (
    <section id="how-to-order" className="py-6">
      <div className="container">
        <div className="text-center mb-4">
          <h2 className="font-display text-lg md:text-xl font-bold text-foreground mb-1">
            Cara <span className="text-[#685AFF]">Pesan</span>
          </h2>
          <p className="text-muted-foreground text-sm max-w-sm mx-auto">
            Proses pemesanan mudah dan cepat
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 max-w-3xl mx-auto">

          {steps.map((step, i) => {
            const c = colorMap[step.color];
            return (
              <div key={i} className="flex flex-col items-center text-center">
                {/* Step icon */}
                <div className={`w-10 h-10 rounded-lg ${c.iconBg} border ${c.iconBorder} flex items-center justify-center mb-2`}>
                  <step.icon className={`h-4 w-4 ${c.iconText}`} />
                </div>
                {/* Step info */}
                <h3 className="font-medium text-foreground text-xs mb-0.5">{step.title}</h3>
                <p className="text-[10px] text-muted-foreground max-w-[140px]">{step.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
