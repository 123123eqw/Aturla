import { cn } from "@/lib/utils";

interface HeroSectionProps {
  className?: string;
}

export default function HeroSection({ className }: HeroSectionProps) {
  return (
    <section id="home" className={cn("relative pt-2 pb-2 overflow-hidden", className)} style={{ minHeight: '0px' }}>
    </section>
  );
}
