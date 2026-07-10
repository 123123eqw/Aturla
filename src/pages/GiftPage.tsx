import AturlaProductListPage from "./AturlaProductListPage";

const CONFIG = {
  title: "Gift Bouquet",
  description: "Money bouquet, snack bouquet, dan doll bouquet — hadiah unik dan berkesan dari Aturla.",
  keywords: "money bouquet, snack bouquet, doll bouquet, gift bouquet, hadiah unik, aturla",
  category: "Gift",
  heroEmoji: "🎁",
  heroBg: "bg-gradient-to-br from-amber-50 to-white dark:from-stone-900 dark:to-stone-900",
  subcategories: [
    { id: "money",  label: "Money Bouquet" },
    { id: "snack",  label: "Snack Bouquet" },
    { id: "doll",   label: "Doll Bouquet" },
  ],
};

export default function GiftPage() {
  return <AturlaProductListPage config={CONFIG} />;
}
