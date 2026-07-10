import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Header, Footer } from "@/shared/components";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  Calendar,
  Gift,
  ChevronRight,
  Sparkles,
  CheckCircle,
  Flame,
  Trophy,
  Crown,
  Coins,
  Target,
  Zap,
  Loader2,
} from "lucide-react";
import { useToast } from "@/shared/hooks/use-toast";
import { useAuth } from "@/features/auth";
import { useCheckin, useCheckinHistory } from "@/hooks/useCheckin";
import { useCoinBalance, formatCoin } from "@/hooks/useCoin";

const DAILY_REWARDS = [
  { day: 1, coins: 50, bonus: "" },
  { day: 2, coins: 50, bonus: "" },
  { day: 3, coins: 50, bonus: "" },
  { day: 4, coins: 75, bonus: "" },
  { day: 5, coins: 75, bonus: "" },
  { day: 6, coins: 100, bonus: "" },
  { day: 7, coins: 700, bonus: "🏆 +500 Bonus" },
];

const LOYALTY_TIERS = [
  { id: "bronze", name: "Bronze", icon: "🥉", minCoins: 0, maxCoins: 999, benefits: ["Cashback 1%", "Akses flash sale"], color: "from-amber-600 to-amber-700" },
  { id: "silver", name: "Silver", icon: "🥈", minCoins: 1000, maxCoins: 4999, benefits: ["Cashback 2%", "Priority support", "Early access sale"], color: "from-gray-400 to-gray-500" },
  { id: "gold", name: "Gold", icon: "🥇", minCoins: 5000, maxCoins: 19999, benefits: ["Cashback 3%", "Free delivery", "Exclusive deals", "Birthday bonus"], color: "from-yellow-400 to-amber-500" },
  { id: "platinum", name: "Platinum", icon: "💎", minCoins: 20000, maxCoins: 999999, benefits: ["Cashback 5%", "VIP support 24/7", "All Gold benefits", "Monthly bonus coins", "Reseller pricing"], color: "from-purple-400 to-indigo-500" },
];

const ACHIEVEMENTS = [
  { id: "first-purchase", name: "Pembeli Pertama", description: "Lakukan pembelian pertama", icon: "🛒", reward: 50 },
  { id: "streak-7", name: "Streak 7 Hari", description: "Check-in 7 hari berturut-turut", icon: "🔥", reward: 100 },
  { id: "streak-30", name: "Streak 30 Hari", description: "Check-in 30 hari berturut-turut", icon: "⚡", reward: 500 },
  { id: "big-spender", name: "Big Spender", description: "Total belanja Rp 1.000.000", icon: "💰", reward: 200 },
  { id: "reviewer", name: "Reviewer", description: "Tulis 5 review produk", icon: "⭐", reward: 100 },
  { id: "referral-master", name: "Referral Master", description: "Ajak 10 teman bergabung", icon: "👥", reward: 300 },
  { id: "collector", name: "Kolektor", description: "Beli 20 produk berbeda", icon: "🏅", reward: 250 },
  { id: "loyal-member", name: "Member Setia", description: "Bergabung selama 6 bulan", icon: "💎", reward: 500 },
];

export default function DailyCheckinPage() {
  const { toast } = useToast();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { data: checkinData, loading, performing, performCheckin } = useCheckin(user?.id);
  const { history } = useCheckinHistory(user?.id, 7);
  const { totalBalance, refetch: refetchCoins } = useCoinBalance(user?.id);

  const currentStreak = checkinData?.currentStreak || 0;
  const totalCoinsEarned = checkinData?.totalCoinsEarned || 0;
  const checkedToday = checkinData?.checkedToday || false;
  const currentTier = checkinData?.loyaltyTier || "bronze";

  useEffect(() => { window.scrollTo(0, 0); }, []);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/login?redirect=/daily-checkin');
    }
  }, [user, authLoading, navigate]);

  const handleCheckin = async () => {
    if (checkedToday || performing) return;

    const result = await performCheckin();
    if (result?.success) {
      toast({
        title: `🎉 Check-in Hari ke-${result.streak}!`,
        description: `+${result.coins_earned} ZUX Coin diterima! ${result.bonus === 'streak_7' ? '🏆 Bonus Streak 7 Hari (+1000)!' : result.bonus === 'streak_30' ? '⚡ Bonus Streak 30 Hari (+5000)!' : ''}`,
      });
      // Refresh coin balance
      setTimeout(() => refetchCoins(), 1000);
    } else if (result && !result.success) {
      toast({
        title: "Check-in Gagal",
        description: result.message || "Sudah check-in hari ini",
        variant: "destructive",
      });
    }
  };

  const currentTierData = LOYALTY_TIERS.find(t => t.id === currentTier);
  const nextTier = LOYALTY_TIERS[LOYALTY_TIERS.findIndex(t => t.id === currentTier) + 1];
  const progressToNext = nextTier ? Math.min(100, ((totalCoinsEarned - (currentTierData?.minCoins || 0)) / ((nextTier?.minCoins || 1) - (currentTierData?.minCoins || 0))) * 100) : 100;

  // Determine which achievements are unlocked based on real data
  const unlockedAchievements = new Set<string>();
  if (currentStreak >= 7) unlockedAchievements.add("streak-7");
  if (currentStreak >= 30) unlockedAchievements.add("streak-30");

  const structuredData = {
    "@context": "https://schema.org", "@type": "WebPage",
    name: "Daily Check-in & Loyalty Program | Zuxop Store",
    description: "Check-in harian untuk mendapatkan ZUX Coin gratis. Naik tier untuk benefit eksklusif!",
  };

  if (authLoading || loading) {
    return (
      <>
        <Header />
        <main className="min-h-screen bg-gray-50/50 dark:bg-gray-950 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Helmet>
        <title>Daily Check-in & Loyalty Program | Dapatkan Coin Gratis | Zuxop</title>
        <meta name="description" content="Check-in harian untuk mendapatkan ZUX Coin gratis! Naik tier Bronze → Silver → Gold → Platinum untuk cashback hingga 5% dan benefit eksklusif." />
        <meta name="keywords" content="daily checkin, loyalty program, zux coin gratis, cashback, reward harian, tier member" />
        <link rel="canonical" href="https://zuxop.com/daily-checkin" />
        <meta property="og:title" content="Daily Check-in & Loyalty | Zuxop Store" />
        <meta property="og:description" content="Check-in harian untuk ZUX Coin gratis! Naik tier untuk benefit eksklusif." />
        <meta property="og:url" content="https://zuxop.com/daily-checkin" />
        <meta property="og:image" content="https://zuxop.com/og-checkin.jpg" />
        <meta name="twitter:card" content="summary_large_image" />
        <script type="application/ld+json">{JSON.stringify(structuredData)}</script>
      </Helmet>

      <Header />
      <main className="min-h-screen bg-gray-50/50 dark:bg-gray-950">
        <div className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
          <div className="container py-3">
            <nav className="flex items-center gap-2 text-sm text-muted-foreground">
              <Link to="/" className="hover:text-[#685AFF] transition-colors">Home</Link>
              <ChevronRight className="h-4 w-4" />
              <span className="text-foreground font-medium">Daily Check-in</span>
            </nav>
          </div>
        </div>

        {/* Hero Stats */}
        <section className="bg-gradient-to-br from-[#685AFF] via-purple-600 to-indigo-700 py-10">
          <div className="container">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center text-white">
              <div><Flame className="h-8 w-8 mx-auto mb-2 text-orange-300" /><p className="text-2xl font-bold">{currentStreak}</p><p className="text-sm text-purple-200">Hari Streak</p></div>
              <div><Coins className="h-8 w-8 mx-auto mb-2 text-yellow-300" /><p className="text-2xl font-bold">{formatCoin(totalBalance)}</p><p className="text-sm text-purple-200">Total Coin</p></div>
              <div><Crown className="h-8 w-8 mx-auto mb-2 text-amber-300" /><p className="text-2xl font-bold">{currentTierData?.icon} {currentTierData?.name}</p><p className="text-sm text-purple-200">Tier Saat Ini</p></div>
              <div><Trophy className="h-8 w-8 mx-auto mb-2 text-emerald-300" /><p className="text-2xl font-bold">{formatCoin(totalCoinsEarned)}</p><p className="text-sm text-purple-200">Total Earned</p></div>
            </div>
          </div>
        </section>

        <div className="container py-8">
          <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              {/* Daily Check-in */}
              <Card className="border-2 border-[#685AFF]/20 shadow-lg overflow-hidden">
                <div className="bg-gradient-to-r from-[#685AFF] to-purple-600 p-4 text-white">
                  <h2 className="text-xl font-bold flex items-center gap-2"><Calendar className="h-5 w-5" />Check-in Harian</h2>
                  <p className="text-sm text-purple-200">Check-in setiap hari untuk mendapatkan ZUX Coin gratis!</p>
                </div>
                <CardContent className="p-6">
                  <div className="grid grid-cols-7 gap-2 mb-6">
                    {DAILY_REWARDS.map((reward, idx) => {
                      const dayInWeek = currentStreak > 0 ? (currentStreak - 1) % 7 : 0;
                      const isCompleted = checkedToday ? idx <= dayInWeek : idx < dayInWeek;
                      const isToday = checkedToday ? false : idx === dayInWeek;
                      return (
                        <div key={idx} className={`text-center p-3 rounded-xl border-2 transition-all ${isCompleted ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700" : isToday ? "bg-[#685AFF]/10 border-[#685AFF] ring-2 ring-[#685AFF]/20" : "bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700"}`}>
                          <p className="text-xs text-muted-foreground mb-1">Hari {reward.day}</p>
                          {isCompleted ? <CheckCircle className="h-6 w-6 text-emerald-500 mx-auto" /> : <Coins className="h-6 w-6 text-yellow-500 mx-auto" />}
                          <p className="text-xs font-bold mt-1">+{reward.coins}</p>
                          {reward.bonus && <p className="text-xs">{reward.bonus}</p>}
                        </div>
                      );
                    })}
                  </div>
                  <Button
                    className={`w-full h-14 text-lg ${checkedToday ? 'bg-emerald-500 hover:bg-emerald-600' : 'bg-[#685AFF] hover:bg-[#574AE2]'}`}
                    onClick={handleCheckin}
                    disabled={checkedToday || performing}
                  >
                    {performing ? (
                      <><Loader2 className="h-5 w-5 mr-2 animate-spin" />Memproses...</>
                    ) : checkedToday ? (
                      <><CheckCircle className="h-5 w-5 mr-2" />Sudah Check-in Hari Ini! ✓</>
                    ) : (
                      <><Gift className="h-5 w-5 mr-2" />Check-in Sekarang (+{DAILY_REWARDS[currentStreak % 7].coins} Coin)</>
                    )}
                  </Button>
                </CardContent>
              </Card>

              {/* Loyalty Tiers */}
              <Card className="border-2 border-[#685AFF]/20 shadow-lg">
                <CardContent className="p-6">
                  <h2 className="text-xl font-semibold mb-4 flex items-center gap-2"><Crown className="h-5 w-5 text-[#685AFF]" />Loyalty Tier</h2>
                  
                  {/* Progress Bar */}
                  {nextTier && (
                    <div className="mb-6 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl">
                      <div className="flex justify-between text-sm mb-2">
                        <span>{currentTierData?.icon} {currentTierData?.name}</span>
                        <span>{nextTier.icon} {nextTier.name}</span>
                      </div>
                      <div className="w-full h-3 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-[#685AFF] to-purple-500 rounded-full transition-all" style={{ width: `${Math.max(0, progressToNext)}%` }} />
                      </div>
                      <p className="text-xs text-muted-foreground mt-2 text-center">
                        {formatCoin(totalCoinsEarned)} / {formatCoin(nextTier.minCoins)} coin ({Math.round(Math.max(0, progressToNext))}%)
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {LOYALTY_TIERS.map((tier) => (
                      <div key={tier.id} className={`p-4 rounded-xl border-2 ${currentTier === tier.id ? "border-[#685AFF] bg-[#685AFF]/5" : "border-gray-200 dark:border-gray-700"}`}>
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-2xl">{tier.icon}</span>
                          <div>
                            <p className="font-bold">{tier.name}</p>
                            <p className="text-xs text-muted-foreground">{tier.minCoins.toLocaleString()}+ coin</p>
                          </div>
                          {currentTier === tier.id && <Badge className="ml-auto bg-[#685AFF] text-white text-xs">Aktif</Badge>}
                        </div>
                        <ul className="space-y-1">
                          {tier.benefits.map((benefit, i) => (
                            <li key={i} className="flex items-center gap-2 text-xs"><CheckCircle className="h-3 w-3 text-emerald-500" />{benefit}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Achievements */}
              <Card className="border-2 border-[#685AFF]/20 shadow-lg">
                <CardContent className="p-6">
                  <h2 className="text-xl font-semibold mb-4 flex items-center gap-2"><Trophy className="h-5 w-5 text-[#685AFF]" />Achievements</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {ACHIEVEMENTS.map((achievement) => {
                      const unlocked = unlockedAchievements.has(achievement.id);
                      return (
                        <div key={achievement.id} className={`flex items-center gap-3 p-3 rounded-xl border ${unlocked ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800" : "bg-gray-50 dark:bg-gray-800/50 border-gray-200 dark:border-gray-700 opacity-60"}`}>
                          <span className="text-2xl">{achievement.icon}</span>
                          <div className="flex-1">
                            <p className="font-medium text-sm">{achievement.name}</p>
                            <p className="text-xs text-muted-foreground">{achievement.description}</p>
                          </div>
                          <Badge variant={unlocked ? "default" : "secondary"} className="text-xs">
                            +{achievement.reward}
                          </Badge>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              <Card><CardContent className="p-6">
                <h3 className="font-semibold mb-4 flex items-center gap-2"><Sparkles className="h-5 w-5 text-[#685AFF]" />Tips Dapat Coin</h3>
                <ul className="space-y-3">
                  {[
                    "Check-in setiap hari (+100 coin)",
                    "Beli produk (cashback 1-5%)",
                    "Tulis review (+20 coin)",
                    "Ajak teman (referral +50 coin)",
                    "Streak 7 hari (+1000 bonus)",
                    "Naik tier untuk cashback lebih",
                  ].map((tip, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm"><Zap className="h-4 w-4 text-yellow-500" />{tip}</li>
                  ))}
                </ul>
              </CardContent></Card>
              <Card><CardContent className="p-6">
                <h3 className="font-semibold mb-4">Gunakan Coin</h3>
                <ul className="space-y-3">
                  {["Potongan harga (max 20%)", "Tukar voucher diskon", "Upgrade tier lebih cepat", "Beli produk eksklusif"].map((item, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm"><Target className="h-4 w-4 text-[#685AFF]" />{item}</li>
                  ))}
                </ul>
              </CardContent></Card>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
