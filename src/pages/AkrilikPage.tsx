import AturlaProductListPage from "./AturlaProductListPage";

const CONFIG = {
  title: "Bunga Akrilik",
  description: "Bunga akrilik premium Aturla yang tahan lama, selalu indah, dan tidak layu. Hadiah abadi untuk orang tersayang.",
  keywords: "bunga akrilik, bunga plastik premium, bunga awet, bunga tidak layu, aturla",
  category: "Akrilik",
  heroEmoji: "💎",
  heroBg: "bg-gradient-to-br from-violet-50 to-white dark:from-stone-900 dark:to-stone-900",
  subcategories: [
    { id: "single",  label: "Single Stem" },
    { id: "bouquet", label: "Bouquet" },
    { id: "box",     label: "Flower Box" },
  ],
};

export default function AkrilikPage() {
  return <AturlaProductListPage config={CONFIG} />;
}
