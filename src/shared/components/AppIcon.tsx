import { useState } from 'react';

// ─── App logo resolver ────────────────────────────────────────────────────────
// Maps keyword substrings (lowercase) → exact slug dari /images/products/
const SLUG_MAP: Record<string, string> = {
  // Streaming
  'netflix':         'netflix-premium',
  'spotify':         'spotify-premium',
  'youtube':         'youtube-premium',
  'prime video':     'prime-video',
  'amazon prime':    'prime-video',
  'amazon':          'prime-video',
  'hbo':             'hbo-max',
  'max':             'hbo-max',
  'viu':             'viu',
  'scribd':          'scribd',
  'apple music':     'apple-music',
  // AI Tools
  'chatgpt':         'chatgpt-plus',
  'claude':          'claude-ai',
  'gemini':          'gemini-ai',
  'grok':            'grok-ai',
  'perplexity':      'perplexity-ai',
  // Productivity
  'canva':           'canva-pro',
  'capcut':          'capcut-pro',
  'discord':         'discord-nitro',
  'microsoft 365':   'microsoft-365',
  'microsoft':       'microsoft-365',
  'office 365':      'microsoft-365',
  'google drive':    'google-drive',
  'gsuite':          'gsuite-payment',
  'google workspace':'gsuite-payment',
  'gmail':           'gmail-fresh',
  'getcontact':      'getcontact',
  'voucher bot':     'voucher-bot',
  'voucher':         'voucher-bot',
  'zoom':            'zoom-premium',
  // Creative
  'alight motion':   'alight-motion',
  'alight':          'alight-motion',
  'picsart':         'picsart',
  'meitu':           'meitu',
  'wink':            'wink',
  // VPN
  'surfshark':       'vpn-surfshark',
  'expressvpn':      'vpn-express',
  'express vpn':     'vpn-express',
  'hma':             'vpn-hma',
  'hide my ass':     'vpn-hma',
};

// All available slugs (for direct slug match from item.slug field)
const VALID_SLUGS = new Set([
  'alight-motion', 'apple-music', 'canva-pro', 'capcut-pro', 'chatgpt-plus',
  'claude-ai', 'discord-nitro', 'gemini-ai', 'getcontact', 'gmail-fresh',
  'google-drive', 'grok-ai', 'gsuite-payment', 'hbo-max', 'meitu',
  'microsoft-365', 'netflix-premium', 'perplexity-ai', 'picsart', 'prime-video',
  'scribd', 'spotify-premium', 'viu', 'voucher-bot', 'vpn-express',
  'vpn-hma', 'vpn-surfshark', 'wink', 'youtube-premium',
]);

const GRADIENTS = [
  'from-violet-500 to-purple-600', 'from-blue-500 to-cyan-600',
  'from-emerald-500 to-teal-600',  'from-orange-500 to-red-500',
  'from-pink-500 to-rose-600',     'from-amber-500 to-yellow-600',
  'from-indigo-500 to-blue-700',   'from-teal-500 to-emerald-600',
];

function resolveSlug(name: string): string | null {
  if (!name) return null;
  const lower = name.toLowerCase().trim();
  // 1. Try exact match in SLUG_MAP by longest key first (more specific wins)
  const sortedKeys = Object.keys(SLUG_MAP).sort((a, b) => b.length - a.length);
  for (const key of sortedKeys) {
    if (lower.includes(key)) return SLUG_MAP[key];
  }
  // 2. Try to use the product name directly as a slug pattern
  const nameAsSlug = lower.replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
  if (VALID_SLUGS.has(nameAsSlug)) return nameAsSlug;
  // 3. Try partial slug match
  for (const slug of VALID_SLUGS) {
    const slugWords = slug.replace(/-/g, ' ');
    if (lower.includes(slugWords) || slugWords.includes(lower)) return slug;
  }
  return null;
}

export interface AppIconItem {
  product_name?: string;
  name?: string;
  slug?: string;
}

export default function AppIcon({ item, size = 40 }: { item: AppIconItem; size?: number }) {
  const [failed, setFailed] = useState(false);
  const name     = item.product_name || item.name || '';
  // Direct slug from item, or resolve from name
  const rawSlug  = item.slug;
  const slug     = (rawSlug && VALID_SLUGS.has(rawSlug)) ? rawSlug : resolveSlug(name);
  const imgSrc   = slug ? `/images/products/${slug}.webp` : null;
  const gradient = GRADIENTS[(name.charCodeAt(0) || 65) % GRADIENTS.length];
  const initials = name.slice(0, 2).toUpperCase() || '?';
  const px       = `${size}px`;

  if (imgSrc && !failed) {
    return (
      <div
        className="flex-shrink-0 rounded-xl overflow-hidden bg-white border border-slate-100 shadow-sm"
        style={{ width: px, height: px, minWidth: px }}
      >
        <img
          src={imgSrc}
          alt={name}
          width={size}
          height={size}
          className="w-full h-full object-contain p-0.5"
          onError={() => setFailed(true)}
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex-shrink-0 rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center shadow-sm`}
      style={{ width: px, height: px, minWidth: px }}
    >
      <span className="text-white font-bold text-[11px] select-none">{initials}</span>
    </div>
  );
}
