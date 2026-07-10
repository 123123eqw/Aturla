// ─────────────────────────────────────────────────────────────────────────
// Target cities for local SEO (Fase 6 — GEO SEO).
// Each entry powers a /lokasi/:citySlug landing page targeting local search
// queries like "beli software murah di Medan".
// Expanded to 40 cities for maximum GEO coverage across Indonesia.
// ─────────────────────────────────────────────────────────────────────────

export interface City {
  slug: string;
  name: string;
  province: string;
  /** Short, human description used in copy + meta description. */
  blurb: string;
  /** Approximate latitude/longitude for LocalBusiness/Place schema. */
  lat: number;
  lng: number;
}

export const CITIES: City[] = [
  // ── Tier 1: Top 5 cities by population & digital spend ──────────────────
  {
    slug: 'jakarta',
    name: 'Jakarta',
    province: 'DKI Jakarta',
    blurb: 'ibu kota Indonesia dengan kebutuhan produk digital tertinggi',
    lat: -6.2088,
    lng: 106.8456,
  },
  {
    slug: 'surabaya',
    name: 'Surabaya',
    province: 'Jawa Timur',
    blurb: 'kota terbesar kedua di Indonesia dengan komunitas gamer yang besar',
    lat: -7.2575,
    lng: 112.7521,
  },
  {
    slug: 'medan',
    name: 'Medan',
    province: 'Sumatera Utara',
    blurb: 'kota terbesar di Pulau Sumatera dengan pertumbuhan digital pesat',
    lat: 3.5952,
    lng: 98.6722,
  },
  {
    slug: 'bandung',
    name: 'Bandung',
    province: 'Jawa Barat',
    blurb: 'kota kreatif dengan komunitas digital dan startup yang aktif',
    lat: -6.9175,
    lng: 107.6191,
  },
  {
    slug: 'makassar',
    name: 'Makassar',
    province: 'Sulawesi Selatan',
    blurb: 'pusat ekonomi Indonesia Timur dengan pasar digital yang berkembang',
    lat: -5.1477,
    lng: 119.4327,
  },

  // ── Tier 2: 10 major cities ─────────────────────────────────────────────
  {
    slug: 'semarang',
    name: 'Semarang',
    province: 'Jawa Tengah',
    blurb: 'ibu kota Jawa Tengah dengan komunitas digital yang aktif',
    lat: -6.9667,
    lng: 110.4167,
  },
  {
    slug: 'tangerang',
    name: 'Tangerang',
    province: 'Banten',
    blurb: 'kota penyangga ibu kota dengan pertumbuhan digital pesat',
    lat: -6.1781,
    lng: 106.6300,
  },
  {
    slug: 'bekasi',
    name: 'Bekasi',
    province: 'Jawa Barat',
    blurb: 'kota metropolitan di timur Jakarta dengan jutaan pengguna internet',
    lat: -6.2383,
    lng: 106.9756,
  },
  {
    slug: 'depok',
    name: 'Depok',
    province: 'Jawa Barat',
    blurb: 'kota pendidikan di selatan Jakarta dengan populasi mahasiswa besar',
    lat: -6.4025,
    lng: 106.7942,
  },
  {
    slug: 'palembang',
    name: 'Palembang',
    province: 'Sumatera Selatan',
    blurb: 'salah satu kota tertua di Indonesia dengan ekonomi digital yang tumbuh',
    lat: -2.9761,
    lng: 104.7754,
  },
  {
    slug: 'batam',
    name: 'Batam',
    province: 'Kepulauan Riau',
    blurb: 'kota industri dan perdagangan bebas dekat Singapura',
    lat: 1.0456,
    lng: 104.0305,
  },
  {
    slug: 'yogyakarta',
    name: 'Yogyakarta',
    province: 'DI Yogyakarta',
    blurb: 'kota pelajar dan pusat budaya dengan komunitas gamer terbesar di Jawa',
    lat: -7.7956,
    lng: 110.3695,
  },
  {
    slug: 'pekanbaru',
    name: 'Pekanbaru',
    province: 'Riau',
    blurb: 'ibu kota Riau dengan pertumbuhan ekonomi digital yang tinggi',
    lat: 0.5333,
    lng: 101.4500,
  },
  {
    slug: 'denpasar',
    name: 'Denpasar',
    province: 'Bali',
    blurb: 'ibu kota Bali dengan komunitas internasional dan digital yang besar',
    lat: -8.6500,
    lng: 115.2167,
  },
  {
    slug: 'balikpapan',
    name: 'Balikpapan',
    province: 'Kalimantan Timur',
    blurb: 'kota minyak dan pusat bisnis Kalimantan Timur',
    lat: -1.2675,
    lng: 116.8289,
  },

  // ── Tier 3: 25 secondary cities ─────────────────────────────────────────
  {
    slug: 'bandar-lampung',
    name: 'Bandar Lampung',
    province: 'Lampung',
    blurb: 'ibu kota Lampung di ujung selatan Sumatera',
    lat: -5.4297,
    lng: 105.2619,
  },
  {
    slug: 'padang',
    name: 'Padang',
    province: 'Sumatera Barat',
    blurb: 'ibu kota Sumatera Barat di pantai barat Sumatera',
    lat: -0.9492,
    lng: 100.3543,
  },
  {
    slug: 'malang',
    name: 'Malang',
    province: 'Jawa Timur',
    blurb: 'kota pendidikan di Jawa Timur dengan iklim sejuk dan komunitas digital aktif',
    lat: -7.9797,
    lng: 112.6304,
  },
  {
    slug: 'samarinda',
    name: 'Samarinda',
    province: 'Kalimantan Timur',
    blurb: 'ibu kota Kalimantan Timur di tepi Sungai Mahakam',
    lat: -0.5022,
    lng: 117.1536,
  },
  {
    slug: 'manado',
    name: 'Manado',
    province: 'Sulawesi Utara',
    blurb: 'ibu kota Sulawesi Utara dengan komunitas digital yang berkembang',
    lat: 1.4748,
    lng: 124.8421,
  },
  {
    slug: 'pontianak',
    name: 'Pontianak',
    province: 'Kalimantan Barat',
    blurb: 'kota khatulistiwa, ibu kota Kalimantan Barat',
    lat: -0.0263,
    lng: 109.3425,
  },
  {
    slug: 'banjarmasin',
    name: 'Banjarmasin',
    province: 'Kalimantan Selatan',
    blurb: 'kota seribu sungai, pusat perdagangan Kalimantan Selatan',
    lat: -3.3194,
    lng: 114.5908,
  },
  {
    slug: 'bogor',
    name: 'Bogor',
    province: 'Jawa Barat',
    blurb: 'kota hujan di selatan Jakarta dengan jutaan penduduk urban',
    lat: -6.5971,
    lng: 106.8060,
  },
  {
    slug: 'solo',
    name: 'Solo',
    province: 'Jawa Tengah',
    blurb: 'kota budaya di Jawa Tengah, pusat batik dan kuliner',
    lat: -7.5755,
    lng: 110.8243,
  },
  {
    slug: 'serang',
    name: 'Serang',
    province: 'Banten',
    blurb: 'ibu kota Banten di barat Jawa',
    lat: -6.1200,
    lng: 106.1503,
  },
  {
    slug: 'jambi',
    name: 'Jambi',
    province: 'Jambi',
    blurb: 'ibu kota Provinsi Jambi di Pulau Sumatera',
    lat: -1.6101,
    lng: 103.6132,
  },
  {
    slug: 'tasikmalaya',
    name: 'Tasikmalaya',
    province: 'Jawa Barat',
    blurb: 'kota di selatan Jawa Barat dengan populasi besar',
    lat: -7.3506,
    lng: 108.2207,
  },
  {
    slug: 'cilegon',
    name: 'Cilegon',
    province: 'Banten',
    blurb: 'kota industri baja di ujung barat Jawa',
    lat: -6.0022,
    lng: 106.0016,
  },
  {
    slug: 'kupang',
    name: 'Kupang',
    province: 'Nusa Tenggara Timur',
    blurb: 'ibu kota NTT di Pulau Timor',
    lat: -10.1772,
    lng: 123.6070,
  },
  {
    slug: 'mataram',
    name: 'Mataram',
    province: 'Nusa Tenggara Barat',
    blurb: 'ibu kota NTB di Pulau Lombok',
    lat: -8.5833,
    lng: 116.1167,
  },
  {
    slug: 'jayapura',
    name: 'Jayapura',
    province: 'Papua',
    blurb: 'ibu kota Papua di ujung timur Indonesia',
    lat: -2.5337,
    lng: 140.7181,
  },
  {
    slug: 'ambon',
    name: 'Ambon',
    province: 'Maluku',
    blurb: 'ibu kota Maluku di Kepulauan Maluku',
    lat: -3.6548,
    lng: 128.1905,
  },
  {
    slug: 'palu',
    name: 'Palu',
    province: 'Sulawesi Tengah',
    blurb: 'ibu kota Sulawesi Tengah di Teluk Palu',
    lat: -0.9003,
    lng: 119.8779,
  },
  {
    slug: 'kendari',
    name: 'Kendari',
    province: 'Sulawesi Tenggara',
    blurb: 'ibu kota Sulawesi Tenggara di Teluk Kendari',
    lat: -3.9985,
    lng: 122.5127,
  },
  {
    slug: 'cirebon',
    name: 'Cirebon',
    province: 'Jawa Barat',
    blurb: 'kota pelabuhan bersejarah di pantai utara Jawa Barat',
    lat: -6.7063,
    lng: 108.5570,
  },
  {
    slug: 'sukabumi',
    name: 'Sukabumi',
    province: 'Jawa Barat',
    blurb: 'kota di Jawa Barat bagian selatan',
    lat: -6.9226,
    lng: 106.9265,
  },
  {
    slug: 'purwokerto',
    name: 'Purwokerto',
    province: 'Jawa Tengah',
    blurb: 'kota pendidikan di Jawa Tengah bagian selatan',
    lat: -7.4208,
    lng: 109.2326,
  },
  {
    slug: 'kediri',
    name: 'Kediri',
    province: 'Jawa Timur',
    blurb: 'kota di Jawa Timur bagian barat',
    lat: -7.8167,
    lng: 112.0167,
  },
  {
    slug: 'madiun',
    name: 'Madiun',
    province: 'Jawa Timur',
    blurb: 'kota di Jawa Timur bagian barat',
    lat: -7.6298,
    lng: 111.5239,
  },
  {
    slug: 'tegal',
    name: 'Tegal',
    province: 'Jawa Tengah',
    blurb: 'kota industri di pantai utara Jawa Tengah',
    lat: -6.8667,
    lng: 109.1400,
  },
  {
    slug: 'bitung',
    name: 'Bitung',
    province: 'Sulawesi Utara',
    blurb: 'kota pelabuhan di ujung timur Sulawesi Utara',
    lat: 1.4406,
    lng: 125.1974,
  },
  {
    slug: 'sorong',
    name: 'Sorong',
    province: 'Papua Barat Daya',
    blurb: 'kota terbesar di Papua Barat, gerbang Raja Ampat',
    lat: -0.8761,
    lng: 131.2559,
  },
];

export const CITY_SLUGS = CITIES.map((c) => c.slug);

export function getCityBySlug(slug?: string): City | undefined {
  if (!slug) return undefined;
  return CITIES.find((c) => c.slug === slug.toLowerCase());
}
