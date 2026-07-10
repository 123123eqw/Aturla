import AturlaProductListPage from "./AturlaProductListPage";

const CONFIG = {
  title: "Buket Bunga",
  description: "Koleksi buket bunga handmade premium Aturla. Dibuat dengan cinta untuk wisuda, ulang tahun, anniversary, dan setiap momen spesial.",
  keywords: "buket bunga, buket wisuda, buket ulang tahun, buket anniversary, buket handmade premium, aturla",
  category: "Buket Bunga",
  heroEmoji: "🌸",
  heroBg: "bg-gradient-to-br from-rose-50 to-white dark:from-stone-900 dark:to-stone-900",
  subcategories: [
    { id: "wisuda",      label: "Wisuda" },
    { id: "anniversary", label: "Anniversary" },
    { id: "birthday",    label: "Ulang Tahun" },
    { id: "romance",     label: "Love & Romance" },
    { id: "sympathy",    label: "Sympathy" },
  ],
};

export default function BuketPage() {
  return <AturlaProductListPage config={CONFIG} />;
}
