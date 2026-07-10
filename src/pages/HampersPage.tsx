import AturlaProductListPage from "./AturlaProductListPage";

const CONFIG = {
  title: "Hampers & Gift Box",
  description: "Paket hampers dan gift box premium dari Aturla. Pilihan hadiah elegan untuk lebaran, natal, ulang tahun, dan pernikahan.",
  keywords: "hampers, gift box, hampers lebaran, hampers ulang tahun, hampers pernikahan, aturla",
  category: "Hampers",
  heroEmoji: "🧺",
  heroBg: "bg-gradient-to-br from-emerald-50 to-white dark:from-stone-900 dark:to-stone-900",
  subcategories: [
    { id: "lebaran",   label: "Lebaran" },
    { id: "birthday",  label: "Ulang Tahun" },
    { id: "wedding",   label: "Pernikahan" },
    { id: "natal",     label: "Natal" },
  ],
};

export default function HampersPage() {
  return <AturlaProductListPage config={CONFIG} />;
}
