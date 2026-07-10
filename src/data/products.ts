export interface ProductPackage {
  duration: string;
  price: number;
  originalPrice?: number;
  label?: string;
  discount?: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: string;
  logo: string;
  description: string;
  packages: ProductPackage[];
  features: string[];
  delivery: string;
  terms: string[];
  warranty: string[];
}

const defaultTerms = [
  "Produk digital dikirim melalui email atau akun login",
  "Pastikan email atau username benar",
  "Proses pengiriman 1–24 jam",
  "Tidak ada refund setelah produk dikirim",
];

const defaultWarranty = [
  "Garansi berlaku jika akun tidak bisa login",
  "Garansi mengikuti masa paket",
  "Garansi tidak berlaku jika akun diubah oleh pengguna",
];

const defaultFeatures = [
  "Premium account access",
  "Unlocked features",
  "Priority support",
];

const defaultDelivery = "Account details sent via email within 1–24 hours.";

export const products: Product[] = [
  {
    id: "alight-motion",
    slug: "alight-motion",
    name: "Alight Motion Premium",
    category: "Creative Tools",
    logo: "/images/products/alight-motion.webp",
    description: "Premium Alight Motion subscription at affordable prices.",
    packages: [
      { duration: "1 Tahun – 1 Akun", price: 7000, originalPrice: 10000 },
      { duration: "1 Tahun – 25 Akun", price: 60000, originalPrice: 75000, discount: "Save 20%" },
      { duration: "1 Tahun – 50 Akun", price: 100000, originalPrice: 130000, discount: "Save 23%" },
      { duration: "1 Tahun – 100 Akun", price: 180000, originalPrice: 250000, label: "Best Value" },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "apple-music",
    slug: "apple-music",
    name: "Apple Music Premium",
    category: "Streaming",
    logo: "/images/products/apple-music.webp",
    description: "Premium Apple Music subscription at affordable prices.",
    packages: [
      { duration: "Head – 1 Akun", price: 13000, originalPrice: 18000 },
      { duration: "Head – 5 Akun", price: 40000, originalPrice: 55000, discount: "Save 27%" },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "canva-pro",
    slug: "canva-pro",
    name: "Canva Pro/Edu Member",
    category: "Creative Tools",
    logo: "/images/products/canva-pro.webp",
    description: "Premium Canva subscription at affordable prices.",
    packages: [
      { duration: "Pro Head – 1 Akun", price: 7000, originalPrice: 10000 },
      { duration: "Pro Head – 5 Akun", price: 20000, originalPrice: 28000, discount: "Save 29%" },
      { duration: "Edu Head", price: 600000, originalPrice: 800000, label: "Best Value" },
      { duration: "Edu Member", price: 20000, originalPrice: 25000 },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "capcut-pro",
    slug: "capcut-pro",
    name: "CapCut Premium",
    category: "Creative Tools",
    logo: "/images/products/capcut-pro.webp",
    description: "Premium CapCut subscription at affordable prices.",
    packages: [
      { duration: "7 Hari – 1 Akun", price: 5000, originalPrice: 8000 },
      { duration: "30 Hari – 1 Akun", price: 15000, originalPrice: 20000, discount: "Save 25%" },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "chatgpt-plus",
    slug: "chatgpt-plus",
    name: "ChatGPT Plus",
    category: "AI Tools",
    logo: "/images/products/chatgpt-plus.webp",
    description: "Premium ChatGPT subscription at affordable prices.",
    packages: [
      { duration: "Plus – 1 Akun", price: 13000, originalPrice: 18000 },
      { duration: "Plus – 5 Akun", price: 30000, originalPrice: 42000, discount: "Save 29%" },
      { duration: "Business – 1 Akun", price: 15000, originalPrice: 20000 },
      { duration: "Business – 5 Akun", price: 40000, originalPrice: 55000, label: "Best Value" },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "claude-ai",
    slug: "claude-ai",
    name: "Claude AI Pro",
    category: "AI Tools",
    logo: "/images/products/claude-ai.webp",
    description: "Premium Claude AI subscription at affordable prices.",
    packages: [
      { duration: "7 Hari", price: 40000, originalPrice: 55000 },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "discord-nitro",
    slug: "discord-nitro",
    name: "Discord Nitro",
    category: "Productivity",
    logo: "/images/products/discord-nitro.webp",
    description: "Premium Discord subscription at affordable prices.",
    packages: [
      { duration: "3 Bulan – Code", price: 15000, originalPrice: 20000 },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "gsuite-payment",
    slug: "gsuite-payment",
    name: "GSuite Payment",
    category: "Productivity",
    logo: "/images/products/gsuite-payment.webp",
    description: "Premium GSuite Payment subscription at affordable prices.",
    packages: [
      { duration: "GSuite – QRIS", price: 4000, originalPrice: 6000 },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "gemini-ai",
    slug: "gemini-ai",
    name: "Gemini AI Pro/Plus",
    category: "AI Tools",
    logo: "/images/products/gemini-ai.webp",
    description: "Premium Gemini AI subscription at affordable prices.",
    packages: [
      { duration: "3 Bulan – Code", price: 30000, originalPrice: 40000 },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "getcontact",
    slug: "getcontact",
    name: "Getcontact Premium",
    category: "Productivity",
    logo: "/images/products/getcontact.webp",
    description: "Premium Getcontact subscription at affordable prices.",
    packages: [
      { duration: "1 Bulan - Premium", price: 10000, originalPrice: 14000 },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "gmail-fresh",
    slug: "gmail-fresh",
    name: "Gmail Fresh/Baru",
    category: "Productivity",
    logo: "/images/products/gmail-fresh.webp",
    description: "Premium Gmail Fresh subscription at affordable prices.",
    packages: [
      { duration: "Gmail", price: 6000, originalPrice: 12000 },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "google-drive",
    slug: "google-drive",
    name: "Google Drive Lifetime",
    category: "Productivity",
    logo: "/images/products/google-drive.webp",
    description: "Premium Google Drive subscription at affordable prices.",
    packages: [
      { duration: "Lifetime – 1TB", price: 80000, originalPrice: 110000 },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "grok-ai",
    slug: "grok-ai",
    name: "Grok AI (SuperGrok)",
    category: "AI Tools",
    logo: "/images/products/grok-ai.webp",
    description: "Premium Grok AI subscription at affordable prices.",
    packages: [
      { duration: "3 Hari – 1 Akun", price: 7000, originalPrice: 10000 },
      { duration: "3 Hari – 5 Akun", price: 20000, originalPrice: 28000, discount: "Save 29%" },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "hbo-max",
    slug: "hbo-max",
    name: "HBO Max Premium",
    category: "Streaming",
    logo: "/images/products/hbo-max.webp",
    description: "Premium HBO Max subscription at affordable prices.",
    packages: [
      { duration: "1 Bulan – 1 Akun", price: 20000, originalPrice: 28000 },
      { duration: "1 Bulan – 5 Akun", price: 70000, originalPrice: 95000, discount: "Save 26%" },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "meitu",
    slug: "meitu",
    name: "Meitu Premium",
    category: "Creative Tools",
    logo: "/images/products/meitu.webp",
    description: "Premium Meitu subscription at affordable prices.",
    packages: [
      { duration: "14 Hari", price: 10000, originalPrice: 14000 },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "microsoft-365",
    slug: "microsoft-365",
    name: "Microsoft 365 Fam/Personal",
    category: "Productivity",
    logo: "/images/products/microsoft-365.webp",
    description: "Premium Microsoft 365 subscription at affordable prices.",
    packages: [
      { duration: "1 Bulan – Famhead", price: 15000, originalPrice: 20000 },
      { duration: "1 Bulan – Individual", price: 10000, originalPrice: 14000 },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "perplexity-ai",
    slug: "perplexity-ai",
    name: "Perplexity AI Premium",
    category: "AI Tools",
    logo: "/images/products/perplexity-ai.webp",
    description: "Premium Perplexity AI subscription at affordable prices.",
    packages: [
      { duration: "1 Bulan – Code", price: 15000, originalPrice: 20000 },
      { duration: "1 Tahun – Code", price: 100000, originalPrice: 140000, label: "Best Value" },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "picsart",
    slug: "picsart",
    name: "Picsart Premium",
    category: "Creative Tools",
    logo: "/images/products/picsart.webp",
    description: "Premium Picsart subscription at affordable prices.",
    packages: [
      { duration: "1 Bulan – 1 Akun", price: 10000, originalPrice: 14000 },
      { duration: "1 Bulan – 5 Akun", price: 25000, originalPrice: 35000, discount: "Save 29%" },
      { duration: "1 Bulan – 10 Akun", price: 40000, originalPrice: 55000, label: "Best Value" },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "prime-video",
    slug: "prime-video",
    name: "Prime Video Premium",
    category: "Streaming",
    logo: "/images/products/prime-video.webp",
    description: "Premium Prime Video subscription at affordable prices.",
    packages: [
      { duration: "1 Bulan – 1 Akun", price: 15000, originalPrice: 20000 },
      { duration: "1 Bulan – 5 Akun", price: 40000, originalPrice: 55000, discount: "Save 27%" },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "scribd",
    slug: "scribd",
    name: "Scribd Premium",
    category: "Streaming",
    logo: "/images/products/scribd.webp",
    description: "Premium Scribd subscription at affordable prices.",
    packages: [
      { duration: "1 Bulan", price: 10000, originalPrice: 14000 },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "spotify-premium",
    slug: "spotify-premium",
    name: "Spotify Premium(Link)",
    category: "Streaming",
    logo: "/images/products/spotify-premium.webp",
    description: "Premium Spotify subscription at affordable prices.",
    packages: [
      { duration: "1 Bulan – Student", price: 7000, originalPrice: 35000 },
      { duration: "3 Bulan – Voucher H&M", price: 15000, originalPrice: 75000 },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "vpn-express",
    slug: "vpn-express",
    name: "VPN Express Premium",
    category: "VPN",
    logo: "/images/products/vpn-express.webp",
    description: "Premium VPN Express subscription at affordable prices.",
    packages: [
      { duration: "1 Bulan – 1 Akun", price: 10000, originalPrice: 14000 },
      { duration: "1 Bulan – 5 Akun", price: 25000, originalPrice: 35000, discount: "Save 29%" },
      { duration: "1 Bulan – 10 Akun", price: 40000, originalPrice: 55000, label: "Best Value" },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "vpn-hma",
    slug: "vpn-hma",
    name: "VPN HMA Premium",
    category: "VPN",
    logo: "/images/products/vpn-hma.webp",
    description: "Premium VPN HMA subscription at affordable prices.",
    packages: [
      { duration: "1 Bulan – 1 Akun", price: 10000, originalPrice: 14000 },
      { duration: "1 Bulan – 5 Akun", price: 25000, originalPrice: 35000, discount: "Save 29%" },
      { duration: "1 Bulan – 10 Akun", price: 35000, originalPrice: 48000, label: "Best Value" },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "vpn-surfshark",
    slug: "vpn-surfshark",
    name: "VPN Surfshark Premium",
    category: "VPN",
    logo: "/images/products/vpn-surfshark.webp",
    description: "Premium VPN Surfshark subscription at affordable prices.",
    packages: [
      { duration: "2 Bulan – Code", price: 13000, originalPrice: 18000 },
      { duration: "2 Bulan – Akun", price: 15000, originalPrice: 20000 },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "viu",
    slug: "viu",
    name: "Viu Premium",
    category: "Streaming",
    logo: "/images/products/viu.webp",
    description: "Premium Viu subscription at affordable prices.",
    packages: [
      { duration: "12 Bulan", price: 5000, originalPrice: 8000 },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "voucher-bot",
    slug: "voucher-bot",
    name: "Voucher BOT (Claim)",
    category: "Productivity",
    logo: "/images/products/voucher-bot.webp",
    description: "Premium Voucher BOT subscription at affordable prices.",
    packages: [
      { duration: "Alight Motion", price: 20000, originalPrice: 28000 },
      { duration: "Getcontact", price: 20000, originalPrice: 28000 },
      { duration: "CapCut ID", price: 15000, originalPrice: 20000 },
      { duration: "CapCut US", price: 15000, originalPrice: 20000 },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "wink",
    slug: "wink",
    name: "Wink Premium",
    category: "Creative Tools",
    logo: "/images/products/wink.webp",
    description: "Premium Wink subscription at affordable prices.",
    packages: [
      { duration: "7 Hari", price: 7000, originalPrice: 10000 },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "youtube-premium",
    slug: "youtube-premium",
    name: "YouTube Premium",
    category: "Streaming",
    logo: "/images/products/youtube-premium.webp",
    description: "Premium YouTube subscription at affordable prices.",
    packages: [
      { duration: "1 Bulan – 1 Akun", price: 15000, originalPrice: 20000 },
      { duration: "1 Bulan – 5 Akun", price: 40000, originalPrice: 55000, discount: "Save 27%" },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "netflix-premium",
    slug: "netflix-premium",
    name: "Netflix Premium",
    category: "Streaming",
    logo: "/images/products/netflix-premium.webp",
    description: "Premium Netflix subscription at affordable prices.",
    packages: [
      { duration: "3 Days – 1 Akun", price: 10000, originalPrice: 14000 },
      { duration: "30 Days – 1 Akun", price: 50000, originalPrice: 70000, discount: "Save 29%" },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
  {
    id: "zoom-premium",
    slug: "zoom-premium",
    name: "Zoom Premium",
    category: "Productivity",
    logo: "/images/products/zoom-premium.webp",
    description: "Premium Zoom subscription at affordable prices.",
    packages: [
      { duration: "14 Hari – 1 Akun", price: 7000, originalPrice: 10000 },
      { duration: "14 Hari – 5 Akun", price: 20000, originalPrice: 28000, discount: "Save 29%" },
      { duration: "14 Hari – 10 Akun", price: 30000, originalPrice: 42000 },
      { duration: "1 Bulan – 1 Akun", price: 10000, originalPrice: 14000 },
      { duration: "1 Bulan – 5 Akun", price: 30000, originalPrice: 42000, discount: "Save 29%" },
      { duration: "1 Bulan – 10 Akun", price: 50000, originalPrice: 70000, label: "Best Value" },
    ],
    features: defaultFeatures,
    delivery: defaultDelivery,
    terms: defaultTerms,
    warranty: defaultWarranty,
  },
];

// Helper function to get icon for any category name
function getCategoryIcon(categoryName: string): string {
  const iconMap: Record<string, string> = {
    "AI Tools": "",
    "Streaming": "",
    "Productivity": "",
    "Creative Tools": "",
    "VPN": "",
    "Apps Premium": "",
    "Top Up Game": "",
    "Game": "",
    "Education": "",
    "Utility": "",
    "Entertainment": "",
    "Finance": "",
    "Financial": "",
    "Keuangan": "",
    "Edukasi": "",
    "Learning": "",
    "Business": "",
    "Bisnis": "",
    "Social Media": "",
    "Communication": "",
    "Security": "",
    "Shopping": "",
    "Food": "",
    "Travel": "",
    "Health": "",
    "Sports": "",
    "Music": "",
    "Photo": "",
    "Video": "",
    "Design": "",
    "Development": "",
    "Marketing": "",
    "Analytics": "",
    "Cloud": "",
    "Storage": "",
    "Backup": "",
    "Antivirus": "",
    "Cleaning": "",
    "Tools": "",
    "Other": "",
  };
  
  // Try exact match first
  if (iconMap[categoryName]) {
    return iconMap[categoryName];
  }
  
  // Try case-insensitive match
  const lowerCategory = categoryName.toLowerCase();
  for (const [key, icon] of Object.entries(iconMap)) {
    if (key.toLowerCase() === lowerCategory) {
      return icon;
    }
  }
  
  // Try partial match
  if (lowerCategory.includes('ai') || lowerCategory.includes('intelligence')) return "";
  if (lowerCategory.includes('stream') || lowerCategory.includes('video')) return "";
  if (lowerCategory.includes('product') || lowerCategory.includes('work')) return "";
  if (lowerCategory.includes('creative') || lowerCategory.includes('design')) return "";
  if (lowerCategory.includes('vpn') || lowerCategory.includes('security')) return "";
  if (lowerCategory.includes('game') || lowerCategory.includes('play')) return "";
  if (lowerCategory.includes('education') || lowerCategory.includes('learn')) return "";
  if (lowerCategory.includes('finance') || lowerCategory.includes('money') || lowerCategory.includes('keuangan')) return "";
  if (lowerCategory.includes('health') || lowerCategory.includes('medical')) return "";
  if (lowerCategory.includes('social') || lowerCategory.includes('chat')) return "";
  
  // Default icon
  return "";
}

// Get all unique categories from products and create dynamic category list
export const categories = (() => {
  const uniqueCategories = [...new Set(products.map(p => p.category))];
  
  return uniqueCategories
    .map(category => ({
      name: category,
      icon: getCategoryIcon(category),
      count: products.filter(p => p.category === category).length
    }))
    .sort((a, b) => b.count - a.count); // Sort by count descending
})();

// Helper function to create slug from any category name
export function createCategorySlug(categoryName: string): string {
  const slugMap: Record<string, string> = {
    // Main categories with clean slugs
    "AI Tools": "ai-tools",
    "Streaming": "streaming",
    "Productivity": "productivity",
    "Creative Tools": "creative-tools",
    "VPN": "vpn",
    "Apps Premium": "apps-premium",
    "Top Up Game": "topup-game",
    "Game": "game",
    "Education": "education",
    "Utility": "utility",
    "Entertainment": "entertainment",
    "Nomor Virtual": "nokos",
    "Nokos": "nokos",
    "Voucher Digital": "voucher",
    "Finance": "finance",
    "Financial": "finance",
    "Keuangan": "keuangan",
    "Edukasi": "edukasi",
    "Business": "business",
    "Bisnis": "bisnis",
  };
  
  // Check direct mapping first
  if (slugMap[categoryName]) {
    return slugMap[categoryName];
  }
  
  // Generate slug automatically
  return categoryName
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .replace(/-+/g, '-') // Replace multiple hyphens with single
    .replace(/^-|-$/g, ''); // Remove leading/trailing hyphens
}

// Helper function to get category name from slug
export function getCategoryNameFromSlug(slug: string): string {
  const slugToNameMap: Record<string, string> = {
    "ai-tools": "AI Tools",
    "streaming": "Streaming",
    "productivity": "Productivity",
    "creative-tools": "Creative Tools",
    "vpn": "VPN",
    "apps-premium": "Apps Premium",
    "topup-game": "Top Up Game",
    "game": "Game",
    "education": "Education",
    "utility": "Utility",
    "entertainment": "Entertainment",
    "nokos": "Nomor Virtual",
    "voucher": "Voucher Digital",
    "finance": "Finance",
    "keuangan": "Keuangan",
    "edukasi": "Edukasi",
    "business": "Business",
    "bisnis": "Bisnis",
  };
  
  // Check direct mapping first
  if (slugToNameMap[slug]) {
    return slugToNameMap[slug];
  }
  
  // Convert slug to readable name
  return slug
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

// Get all available category slugs
export const getCategorySlugs = (): string[] => {
  return categories.map(cat => createCategorySlug(cat.name));
};

// Check if category exists
export const isValidCategory = (categoryName: string): boolean => {
  return categories.some(cat => cat.name.toLowerCase() === categoryName.toLowerCase());
};

// Get products by category name
export const getProductsByCategory = (categoryName: string) => {
  return products.filter(p => p.category.toLowerCase() === categoryName.toLowerCase());
};

export function formatPrice(price: number): string {
  return `Rp ${price.toLocaleString("id-ID")}`;
}
