// ============================================================================
// Shared Nokos Country & Region Data
// ============================================================================
// Centralized constants used by multiple nokos pages and components.
// Previously duplicated across NokosNegaraPage, NokosCountryGrid, seo-prerender.
// ============================================================================

/** Country English key → Indonesian display name */
export const NOKOS_DISPLAY_NAMES: Record<string, string> = {
  indonesia: 'Indonesia', india: 'India', philippines: 'Filipina',
  vietnam: 'Vietnam', thailand: 'Thailand', malaysia: 'Malaysia',
  singapore: 'Singapura', japan: 'Jepang', korea: 'Korea Selatan',
  china: 'China', hongkong: 'Hong Kong', taiwan: 'Taiwan',
  cambodia: 'Kamboja', laos: 'Laos', myanmar: 'Myanmar',
  mongolia: 'Mongolia', nepal: 'Nepal', srilanka: 'Sri Lanka',
  bangladesh: 'Bangladesh', pakistan: 'Pakistan', afghanistan: 'Afganistan',
  usa: 'Amerika Serikat', unitedstates: 'Amerika Serikat',
  england: 'Inggris', unitedkingdom: 'Inggris', uk: 'Inggris',
  canada: 'Kanada', australia: 'Australia', newzealand: 'Selandia Baru',
  germany: 'Jerman', france: 'Prancis', netherlands: 'Belanda',
  italy: 'Italia', spain: 'Spanyol', portugal: 'Portugal',
  russia: 'Rusia', turkey: 'Turki', poland: 'Polandia',
  ukraine: 'Ukraina', romania: 'Rumania', czech: 'Ceko',
  hungary: 'Hungaria', austria: 'Austria', switzerland: 'Swiss',
  belgium: 'Belgium', sweden: 'Swedia', norway: 'Norwegia',
  denmark: 'Denmark', finland: 'Finlandia', ireland: 'Ireland',
  greece: 'Yunani', croatia: 'Kroasia', serbia: 'Serbia',
  bulgaria: 'Bulgaria', slovakia: 'Slovakia', slovenia: 'Slovenia',
  estonia: 'Estonia', latvia: 'Latvia', lithuania: 'Lithuania',
  iceland: 'Islandia', luxembourg: 'Luxembourg', malta: 'Malta',
  cyprus: 'Siprus', albania: 'Albania', montenegro: 'Montenegro',
  northmacedonia: 'Makedonia Utara', moldova: 'Moldova', belarus: 'Belarus',
  georgia: 'Georgia', armenia: 'Armenia', azerbaijan: 'Azerbaijan',
  kazakhstan: 'Kazakhstan', uzbekistan: 'Uzbekistan', kyrgyzstan: 'Kyrgyzstan',
  tajikistan: 'Tajikistan', turkmenistan: 'Turkmenistan',
  saudiarabia: 'Arab Saudi', uae: 'Uni Emirat Arab', israel: 'Israel',
  iran: 'Iran', iraq: 'Irak', kuwait: 'Kuwait', qatar: 'Qatar',
  oman: 'Oman', bahrain: 'Bahrain', jordan: 'Yordania', lebanon: 'Lebanon',
  egypt: 'Mesir', morocco: 'Maroko', algeria: 'Aljazair', tunisia: 'Tunisia',
  nigeria: 'Nigeria', southafrica: 'Afrika Selatan', kenya: 'Kenya',
  tanzania: 'Tanzania', uganda: 'Uganda', ghana: 'Ghana', ethiopia: 'Ethiopia',
  cameroon: 'Kamerun', senegal: 'Senegal', zimbabwe: 'Zimbabwe', zambia: 'Zambia',
  brazil: 'Brasil', mexico: 'Meksiko', argentina: 'Argentina',
  colombia: 'Kolombia', chile: 'Chili', peru: 'Peru',
  brunei: 'Brunei', timorleste: 'Timor Leste', maldives: 'Maladewa', fiji: 'Fiji',
};

/** Countries shown first in listings */
export const NOKOS_POPULAR_COUNTRIES = [
  'Indonesia', 'Amerika Serikat', 'Inggris', 'India', 'Singapura',
  'Malaysia', 'Thailand', 'Filipina', 'Australia', 'Kanada',
  'Jerman', 'Prancis', 'Belanda', 'Rusia', 'Brasil',
];

/** Country name → 2-letter code (ISO 3166-1 alpha-2, lowercase) */
export const NOKOS_COUNTRY_CODES: Record<string, string> = {
  indonesia: 'id', india: 'in', filipina: 'ph', vietnam: 'vn',
  thailand: 'th', malaysia: 'my', singapura: 'sg', jepang: 'jp',
  'korea selatan': 'kr', china: 'cn', 'hong kong': 'hk', taiwan: 'tw',
  kamboja: 'kh', laos: 'la', myanmar: 'mm', mongolia: 'mn',
  nepal: 'np', 'sri lanka': 'lk', bangladesh: 'bd', pakistan: 'pk',
  afganistan: 'af', 'amerika serikat': 'us', inggris: 'gb',
  kanada: 'ca', australia: 'au', 'selandia baru': 'nz',
  jerman: 'de', prancis: 'fr', belanda: 'nl', italia: 'it',
  spanyol: 'es', portugal: 'pt', rusia: 'ru', turki: 'tr',
  polandia: 'pl', ukraina: 'ua', rumania: 'ro', ceko: 'cz',
  hungaria: 'hu', austria: 'at', swiss: 'ch', belgium: 'be',
  swedia: 'se', norwegia: 'no', denmark: 'dk', finlandia: 'fi',
  ireland: 'ie', yunani: 'gr', kroasia: 'hr', serbia: 'rs',
  bulgaria: 'bg', slovakia: 'sk', slovenia: 'si', estonia: 'ee',
  latvia: 'lv', lithuania: 'lt', islandia: 'is', luxembourg: 'lu',
  malta: 'mt', siprus: 'cy', albania: 'al', montenegro: 'me',
  'makedonia utara': 'mk', moldova: 'md', belarus: 'by',
  georgia: 'ge', armenia: 'am', azerbaijan: 'az', kazakhstan: 'kz',
  uzbekistan: 'uz', kyrgyzstan: 'kg', tajikistan: 'tj', turkmenistan: 'tm',
  'arab saudi': 'sa', 'uni emirat arab': 'ae', israel: 'il', iran: 'ir',
  irak: 'iq', kuwait: 'kw', qatar: 'qa', oman: 'om', bahrain: 'bh',
  yordania: 'jo', lebanon: 'lb', mesir: 'eg', maroko: 'ma',
  aljazair: 'dz', tunisia: 'tn', nigeria: 'ng', 'afrika selatan': 'za',
  kenya: 'ke', tanzania: 'tz', uganda: 'ug', ghana: 'gh',
  ethiopia: 'et', kamerun: 'cm', senegal: 'sn', zimbabwe: 'zw',
  zambia: 'zm', brasil: 'br', meksiko: 'mx', argentina: 'ar',
  kolombia: 'co', chili: 'cl', peru: 'pe', brunei: 'bn',
  'timor leste': 'tl', maladewa: 'mv', fiji: 'fj',
};

export type RegionKey = 'all' | 'asia' | 'europe' | 'america' | 'middleeast' | 'africa' | 'oceania';

export interface RegionDefinition {
  key: RegionKey;
  label: string;
  countries: string[];
}

export const NOKOS_REGIONS: RegionDefinition[] = [
  {
    key: 'asia',
    label: 'Asia',
    countries: [
      'Indonesia', 'India', 'Filipina', 'Vietnam', 'Thailand', 'Malaysia', 'Singapura',
      'Jepang', 'Korea Selatan', 'China', 'Hong Kong', 'Taiwan', 'Kamboja', 'Laos',
      'Myanmar', 'Mongolia', 'Nepal', 'Sri Lanka', 'Bangladesh', 'Pakistan', 'Afganistan',
      'Kazakhstan', 'Uzbekistan', 'Kyrgyzstan', 'Tajikistan', 'Turkmenistan',
      'Brunei', 'Timor Leste', 'Maladewa',
    ],
  },
  {
    key: 'europe',
    label: 'Eropa',
    countries: [
      'Inggris', 'Jerman', 'Prancis', 'Belanda', 'Italia', 'Spanyol', 'Portugal',
      'Rusia', 'Turki', 'Polandia', 'Ukraina', 'Rumania', 'Ceko', 'Hungaria',
      'Austria', 'Swiss', 'Belgium', 'Swedia', 'Norwegia', 'Denmark', 'Finlandia',
      'Ireland', 'Yunani', 'Kroasia', 'Serbia', 'Bulgaria', 'Slovakia', 'Slovenia',
      'Estonia', 'Latvia', 'Lithuania', 'Islandia', 'Luxembourg', 'Malta', 'Siprus',
      'Albania', 'Montenegro', 'Makedonia Utara', 'Moldova', 'Belarus', 'Georgia',
      'Armenia', 'Azerbaijan',
    ],
  },
  {
    key: 'america',
    label: 'Amerika',
    countries: [
      'Amerika Serikat', 'Kanada', 'Brasil', 'Meksiko', 'Argentina',
      'Kolombia', 'Chili', 'Peru',
    ],
  },
  {
    key: 'middleeast',
    label: 'Timur Tengah',
    countries: [
      'Arab Saudi', 'Uni Emirat Arab', 'Israel', 'Iran', 'Irak',
      'Kuwait', 'Qatar', 'Oman', 'Bahrain', 'Yordania', 'Lebanon', 'Turki',
    ],
  },
  {
    key: 'africa',
    label: 'Afrika',
    countries: [
      'Mesir', 'Maroko', 'Aljazair', 'Tunisia', 'Nigeria', 'Afrika Selatan',
      'Kenya', 'Tanzania', 'Uganda', 'Ghana', 'Ethiopia', 'Kamerun',
      'Senegal', 'Zimbabwe', 'Zambia',
    ],
  },
  {
    key: 'oceania',
    label: 'Oseania',
    countries: ['Australia', 'Selandia Baru', 'Fiji'],
  },
];

/**
 * Returns the 2-letter country code for a given display name, case-insensitive.
 * Falls back to 'id' for unknown countries.
 */
export function getNokosCountryCode(displayName: string): string {
  const key = displayName.toLowerCase().replace(/[\s\-_]/g, '');
  return NOKOS_COUNTRY_CODES[key] || 'id';
}

/**
 * Returns the Indonesian display name for a given country slug.
 */
export function getNokosDisplayName(slug: string): string {
  return NOKOS_DISPLAY_NAMES[slug.toLowerCase()] || slug;
}

/**
 * Sorts countries with popular ones first, then alphabetically.
 */
export function sortNokosCountries(countries: string[]): string[] {
  const popular = NOKOS_POPULAR_COUNTRIES;
  return [...countries].sort((a, b) => {
    const aIdx = popular.indexOf(a);
    const bIdx = popular.indexOf(b);
    if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
    if (aIdx !== -1) return -1;
    if (bIdx !== -1) return 1;
    return a.localeCompare(b);
  });
}
