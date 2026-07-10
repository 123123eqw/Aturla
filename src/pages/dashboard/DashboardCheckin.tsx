import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import {
  Calendar,
  Gift,
  Sparkles,
  CheckCircle,
  Flame,
  Trophy,
  Crown,
  Coins,
  Zap,
  Target,
  Loader2,
} from 'lucide-react';
import { Card, CardContent } from '@/shared/components/ui/card';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { useAuth } from '@/features/auth';
import { useCheckin, useCheckinHistory } from '@/hooks/useCheckin';
import { useCoinBalance, formatCoin } from '@/hooks/useCoin';
import { useToast } from '@/shared/hooks/use-toast';
import { useTranslation } from 'react-i18next';

const DAILY_REWARDS = [
  { day: 1, coins: 50, bonus: '' },
  { day: 2, coins: 50, bonus: '' },
  { day: 3, coins: 50, bonus: '' },
  { day: 4, coins: 75, bonus: '' },
  { day: 5, coins: 75, bonus: '' },
  { day: 6, coins: 100, bonus: '' },
  { day: 7, coins: 700, bonus: '🏆 +500 Bonus' },
];

const LOYALTY_TIERS = [
  { id: 'bronze', name: 'Bronze', icon: '🥉', minCoins: 0, benefits: ['Cashback 1%', 'Akses flash sale'] },
  { id: 'silver', name: 'Silver', icon: '🥈', minCoins: 1000, benefits: ['Cashback 2%', 'Priority support', 'Early access sale'] },
  { id: 'gold', name: 'Gold', icon: '🥇', minCoins: 5000, benefits: ['Cashback 3%', 'Free delivery', 'Exclusive deals', 'Birthday bonus'] },
  { id: 'platinum', name: 'Platinum', icon: '💎', minCoins: 20000, benefits: ['Cashback 5%', 'VIP support 24/7', 'All Gold benefits', 'Monthly bonus coins'] },
];

export default function DashboardCheckin() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { toast } = useToast();
  const { data: checkinData, loading, performing, performCheckin, refetch } = useCheckin(user?.id);
  const { history, loading: historyLoading } = useCheckinHistory(user?.id, 14);
  const { totalBalance, refetch: refetchCoins } = useCoinBalance(user?.id);
  const [animateSuccess, setAnimateSuccess] = useState(false);

  const currentStreak = checkinData?.currentStreak || 0;
  const checkedToday = checkinData?.checkedToday || false;
  const totalCoinsEarned = checkinData?.totalCoinsEarned || 0;
  const loyaltyTier = checkinData?.loyaltyTier || 'bronze';

  const currentTierData = LOYALTY_TIERS.find(t => t.id === loyaltyTier) || LOYALTY_TIERS[0];
  const nextTier = LOYALTY_TIERS[LOYALTY_TIERS.findIndex(t => t.id === loyaltyTier) + 1];
  const progressToNext = nextTier
    ? Math.min(100, ((totalCoinsEarned - currentTierData.minCoins) / (nextTier.minCoins - currentTierData.minCoins)) * 100)
    : 100;

  const handleCheckin = async () => {
    if (checkedToday || performing) return;

    const result = await performCheckin();
    if (result?.success) {
      setAnimateSuccess(true);
      setTimeout(() => setAnimateSuccess(false), 2000);

      toast({
        title: `🎉 Check-in Hari ke-${result.streak}!`,
        description: `+${result.coins_earned} ZUX Coin diterima! ${result.bonus === 'streak_7' ? '🏆 Bonus Streak 7 Hari (+1000)!' : result.bonus === 'streak_30' ? '⚡ Bonus Streak 30 Hari (+5000)!' : ''}`,
      });

      // Refresh coin balance
      setTimeout(() => refetchCoins(), 1000);
    } else if (result && !result.success) {
      toast({
        title: 'Check-in Gagal',
        description: result.message || 'Sudah check-in hari ini',
        variant: 'destructive',
      });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>Daily Check-in - Dashboard</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="font-heading text-2xl font-bold text-foreground flex items-center gap-2">
            <Calendar className="h-6 w-6 text-[#685AFF]" />
            Daily Check-in
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Check-in setiap hari untuk mendapatkan ZUX Coin gratis!
          </p>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-gradient-to-br from-orange-50 to-amber-50 dark:from-orange-950/20 dark:to-amber-950/20 border border-orange-200 dark:border-orange-800/40 rounded-xl p-4 text-center">
            <Flame className="h-6 w-6 mx-auto mb-1 text-orange-500" />
            <p className="text-xl font-bold text-foreground">{currentStreak}</p>
            <p className="text-xs text-muted-foreground">Hari Streak</p>
          </div>
          <div className="bg-gradient-to-br from-yellow-50 to-amber-50 dark:from-yellow-950/20 dark:to-amber-950/20 border border-yellow-200 dark:border-yellow-800/40 rounded-xl p-4 text-center">
            <Coins className="h-6 w-6 mx-auto mb-1 text-yellow-500" />
            <p className="text-xl font-bold text-foreground">{formatCoin(totalBalance)}</p>
            <p className="text-xs text-muted-foreground">Total Coin</p>
          </div>
          <div className="bg-gradient-to-br from-purple-50 to-violet-50 dark:from-purple-950/20 dark:to-violet-950/20 border border-purple-200 dark:border-purple-800/40 rounded-xl p-4 text-center">
            <Crown className="h-6 w-6 mx-auto mb-1 text-purple-500" />
            <p className="text-lg font-bold text-foreground">{currentTierData.icon} {currentTierData.name}</p>
            <p className="text-xs text-muted-foreground">Tier</p>
          </div>
          <div className="bg-gradient-to-br from-emerald-50 to-green-50 dark:from-emerald-950/20 dark:to-green-950/20 border border-emerald-200 dark:border-emerald-800/40 rounded-xl p-4 text-center">
            <Trophy className="h-6 w-6 mx-auto mb-1 text-emerald-500" />
            <p className="text-xl font-bold text-foreground">{formatCoin(totalCoinsEarned)}</p>
            <p className="text-xs text-muted-foreground">Total Earned</p>
          </div>
        </div>

        {/* Check-in Card */}
        <Card className={`border-2 shadow-lg overflow-hidden transition-all ${animateSuccess ? 'border-emerald-400 ring-4 ring-emerald-100 dark:ring-emerald-900/30' : 'border-[#685AFF]/20'}`}>
          <div className="bg-gradient-to-r from-[#685AFF] to-purple-600 p-4 text-white">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Gift className="h-5 w-5" />
              Check-in Harian
            </h2>
            <p className="text-sm text-purple-200">
              Streak saat ini: {currentStreak} hari {currentStreak >= 7 ? '🔥' : ''}
            </p>
          </div>
          <CardContent className="p-4 md:p-6">
            {/* 7-day reward grid */}
            <div className="grid grid-cols-7 gap-1.5 md:gap-2 mb-6">
              {DAILY_REWARDS.map((reward, idx) => {
                const dayInWeek = currentStreak > 0 ? (currentStreak - 1) % 7 : 0;
                const isCompleted = checkedToday ? idx <= dayInWeek : idx < dayInWeek;
                const isToday = checkedToday ? false : idx === dayInWeek;

                return (
                  <div
                    key={idx}
                    className={`text-center p-2 md:p-3 rounded-xl border-2 transition-all ${
                      isCompleted
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700'
                        : isToday
                        ? 'bg-[#685AFF]/10 border-[#685AFF] ring-2 ring-[#685AFF]/20 scale-105'
                        : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700'
                    }`}
                  >
                    <p className="text-[10px] md:text-xs text-muted-foreground mb-1">Hari {reward.day}</p>
                    {isCompleted ? (
                      <CheckCircle className="h-5 w-5 md:h-6 md:w-6 text-emerald-500 mx-auto" />
                    ) : (
                      <Coins className="h-5 w-5 md:h-6 md:w-6 text-yellow-500 mx-auto" />
                    )}
                    <p className="text-[10px] md:text-xs font-bold mt-1">+{reward.coins}</p>
                    {reward.bonus && <p className="text-[9px] md:text-[10px] hidden sm:block">{reward.bonus}</p>}
                  </div>
                );
              })}
            </div>

            {/* Check-in Button */}
            <Button
              className={`w-full h-12 md:h-14 text-base md:text-lg transition-all ${
                checkedToday
                  ? 'bg-emerald-500 hover:bg-emerald-600'
                  : 'bg-[#685AFF] hover:bg-[#574AE2]'
              }`}
              onClick={handleCheckin}
              disabled={checkedToday || performing}
            >
              {performing ? (
                <>
                  <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                  Memproses...
                </>
              ) : checkedToday ? (
                <>
                  <CheckCircle className="h-5 w-5 mr-2" />
                  Sudah Check-in Hari Ini! ✓
                </>
              ) : (
                <>
                  <Gift className="h-5 w-5 mr-2" />
                  Check-in Sekarang (+{DAILY_REWARDS[currentStreak % 7].coins} Coin)
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Loyalty Tier Progress */}
        {nextTier && (
          <Card className="border border-border">
            <CardContent className="p-4 md:p-6">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <Crown className="h-5 w-5 text-[#685AFF]" />
                Progress Tier
              </h3>
              <div className="p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl">
                <div className="flex justify-between text-sm mb-2">
                  <span>{currentTierData.icon} {currentTierData.name}</span>
                  <span>{nextTier.icon} {nextTier.name}</span>
                </div>
                <div className="w-full h-3 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#685AFF] to-purple-500 rounded-full transition-all duration-500"
                    style={{ width: `${Math.max(0, progressToNext)}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-2 text-center">
                  {formatCoin(totalCoinsEarned)} / {formatCoin(nextTier.minCoins)} coin ({Math.round(Math.max(0, progressToNext))}%)
                </p>
              </div>

              {/* Current tier benefits */}
              <div className="mt-4">
                <p className="text-sm font-medium mb-2">Benefit {currentTierData.name}:</p>
                <div className="flex flex-wrap gap-2">
                  {currentTierData.benefits.map((benefit, i) => (
                    <Badge key={i} variant="secondary" className="text-xs">
                      <CheckCircle className="h-3 w-3 mr-1 text-emerald-500" />
                      {benefit}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Recent Check-in History */}
        <Card className="border border-border">
          <CardContent className="p-4 md:p-6">
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#685AFF]" />
              Riwayat Check-in
            </h3>

            {historyLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : history.length === 0 ? (
              <div className="text-center py-8">
                <Calendar className="w-10 h-10 mx-auto text-muted-foreground/30 mb-2" />
                <p className="text-sm text-muted-foreground">Belum ada riwayat check-in</p>
                <p className="text-xs text-muted-foreground mt-1">Mulai check-in untuk mendapatkan coin gratis!</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-[#685AFF]/10 flex items-center justify-center">
                        <Flame className="w-4 h-4 text-[#685AFF]" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">
                          Streak Hari ke-{item.streak_count}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(item.checkin_date).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-emerald-600">+{item.coins_earned}</p>
                      {item.bonus_type && (
                        <Badge variant="secondary" className="text-[10px]">
                          {item.bonus_type === 'streak_7' ? '🏆 7 Hari' : item.bonus_type === 'streak_30' ? '⚡ 30 Hari' : '🎉 Bonus'}
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Tips */}
        <Card className="border border-border">
          <CardContent className="p-4 md:p-6">
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              <Zap className="h-5 w-5 text-yellow-500" />
              Tips Dapat Coin Lebih Banyak
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                { icon: Calendar, text: 'Check-in setiap hari (+100 coin)' },
                { icon: Flame, text: 'Jaga streak 7 hari (+1000 bonus)' },
                { icon: Target, text: 'Streak 30 hari (+5000 bonus)' },
                { icon: Coins, text: 'Beli produk (cashback 1-5%)' },
                { icon: Crown, text: 'Naik tier untuk cashback lebih' },
                { icon: Trophy, text: 'Gunakan coin untuk diskon max 20%' },
              ].map(({ icon: Icon, text }, i) => (
                <div key={i} className="flex items-center gap-2 p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                  <Icon className="h-4 w-4 text-[#685AFF] shrink-0" />
                  <span className="text-sm text-muted-foreground">{text}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
