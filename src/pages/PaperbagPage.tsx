import AturlaProductListPage from "./AturlaProductListPage";

const CONFIG = {
  title: "Paper Bag",
  description: "Paper bag cantik dengan desain eksklusif Aturla. Tersedia berbagai ukuran dan motif untuk melengkapi hadiah spesialmu.",
  keywords: "paper bag, tas kertas, paper bag cantik, paper bag eksklusif, aturla",
  category: "Paper Bag",
  heroEmoji: "🛍️",
  heroBg: "bg-gradient-to-br from-sky-50 to-white dark:from-stone-900 dark:to-stone-900",
  subcategories: [
    { id: "small",  label: "Small" },
    { id: "medium", label: "Medium" },
    { id: "large",  label: "Large" },
  ],
};

export default function PaperbagPage() {
  return <AturlaProductListPage config={CONFIG} />;
}
