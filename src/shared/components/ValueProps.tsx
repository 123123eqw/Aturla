import { Shield, Zap, Headphones } from "lucide-react";

export default function ValueProps() {
  return (
    <section className="py-6">
      <div className="container">
        <div className="flex items-center justify-center gap-4 sm:gap-12 w-full max-w-4xl mx-auto">
          {[
            { icon: Shield, label: "Secure Orders" },
            { icon: Zap, label: "Instant Delivery" },
            { icon: Headphones, label: "24/7 Support" },
          ].map(({ icon: Icon, label }) => (
            <div key={label} className="flex flex-col items-center gap-2 sm:gap-3 text-center group flex-1">
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center group-hover:bg-primary/20 group-hover:border-primary/30 transition-all">
                <Icon className="h-6 w-6 sm:h-8 sm:w-8 text-primary" />
              </div>
              <span className="text-xs sm:text-sm font-medium text-foreground">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
