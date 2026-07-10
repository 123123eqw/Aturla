import { TrendingUp, Star, Clock, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface StatItem {
  icon: React.ElementType;
  value: string;
  label: string;
  color: string;
}

const STATS: StatItem[] = [
  {
    icon: TrendingUp,
    value: "50.000+",
    label: "Transaksi Selesai",
    color: "text-emerald-500 bg-emerald-50 dark:bg-emerald-900/20",
  },
  {
    icon: Star,
    value: "4.9/5",
    label: "Rating Kepuasan",
    color: "text-amber-500 bg-amber-50 dark:bg-amber-900/20",
  },
  {
    icon: Clock,
    value: "1-3 Menit",
    label: "Proses Otomatis",
    color: "text-blue-500 bg-blue-50 dark:bg-blue-900/20",
  },
  {
    icon: Users,
    value: "25.000+",
    label: "Pengguna Aktif",
    color: "text-purple-500 bg-purple-50 dark:bg-purple-900/20",
  },
];

function AnimatedCounter({ value }: { value: string }) {
  const [display, setDisplay] = useState("0");
  const ref = useRef<HTMLDivElement>(null);
  const [hasAnimated, setHasAnimated] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasAnimated) {
          setHasAnimated(true);
          // Simple reveal animation
          setDisplay(value);
        }
      },
      { threshold: 0.3 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [hasAnimated, value]);

  return (
    <div ref={ref} className="font-heading text-2xl md:text-3xl font-black text-foreground">
      {display}
    </div>
  );
}

export default function StatsBar() {
  return (
    <div
      aria-label="Statistik Zuxop"
      className="border-y border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/30 rounded-2xl"
    >
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 md:p-6">
        {STATS.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="flex flex-col items-center text-center gap-2 md:gap-3 py-3 rounded-xl hover:bg-white/60 dark:hover:bg-white/5 transition-colors"
            >
              <div className={`w-10 h-10 md:w-12 md:h-12 rounded-xl flex items-center justify-center ${stat.color}`}>
                <Icon className="w-5 h-5 md:w-6 md:h-6" />
              </div>
              <AnimatedCounter value={stat.value} />
              <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                {stat.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
