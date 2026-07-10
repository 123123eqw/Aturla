import { useQuery } from '@tanstack/react-query'
import { nokosApi } from '../lib/nokos-api'

// ─── Query Keys ────────────────────────────────────────────────────────────────
export const nokosKeys = {
  countries: () => ['nokos', 'countries'] as const,
  apps: () => ['nokos', 'apps'] as const,
  countriesForApp: (app: string) => ['nokos', 'countries-for-app', app] as const,
  services: (country: string, product?: string) => ['nokos', 'services', country, product ?? ''] as const,
  products: (country: string, operator: string) => ['nokos', 'products', country, operator] as const,
}

// ─── Cache TTL ────────────────────────────────────────────────────────────────
//
//  Data Nokos ada 2 jenis dengan kebijakan cache berbeda:
//
//  1. LOGO (icon apps + bendera negara)
//     → PERMANENT di module memory (tidak di-cache React Query, langsung di-compute)
//     → Dihasilkan oleh getServiceIcon() dari flagcdn + Google Favicon CDN
//     → Tidak pernah invalid — URL domain tidak berubah
//
//  2. DATA KATALOG (apps, negara, operator, harga, stok)
//     → Sync 2x sehari dari 5SIM + nokos.co.id
//     → Cache 2 hari (47 jam) — sedikit di bawah 48 jam agar expired
//       tepat sebelum sync berikutnya di hari ke-2
//     → Invalid hanya saat sync cron jalan (melalui Redis TTL di server)
//
//  Semua query refetchOnMount: false — navigate keluar-masuk halaman tidak refetch

const TWO_DAYS = 47 * 60 * 60 * 1000  // 47 jam (sedikit < 48 jam / 2 hari)
const TWO_DAYS_GC = 48 * 60 * 60 * 1000  // 48 jam GC

// ─── useNokosApps ─────────────────────────────────────────────────────────────
export function useNokosApps() {
  const { data: apps = [], isLoading: loading, error, refetch } = useQuery({
    queryKey: nokosKeys.apps(),
    queryFn: () => nokosApi.getApps(),
    staleTime: TWO_DAYS,
    gcTime: TWO_DAYS_GC,
    retry: 2,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  })
  return {
    apps,
    loading,
    error: error instanceof Error ? error.message : error ? String(error) : null,
    refetch,
  }
}

// ─── useNokosCountriesForApp ──────────────────────────────────────────────────
export function useNokosCountriesForApp(app: string | null) {
  const { data: countries = [], isLoading: loading, error, refetch } = useQuery({
    queryKey: nokosKeys.countriesForApp(app ?? ''),
    queryFn: () => nokosApi.getCountriesForApp(app!),
    enabled: !!app,
    staleTime: TWO_DAYS,
    gcTime: TWO_DAYS_GC,
    retry: 2,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  })
  return {
    countries,
    loading: loading && !!app,
    error: error instanceof Error ? error.message : error ? String(error) : null,
    refetch,
  }
}

// ─── useNokosCountries ────────────────────────────────────────────────────────
export function useNokosCountries() {
  const { data: countries = [], isLoading: loading, error, refetch } = useQuery({
    queryKey: nokosKeys.countries(),
    queryFn: () => nokosApi.getCountries(),
    staleTime: TWO_DAYS,
    gcTime: TWO_DAYS_GC,
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 5000),
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  })
  return {
    countries,
    loading,
    error: error instanceof Error ? error.message : error ? String(error) : null,
    refetch,
  }
}

// ─── useNokosServices ─────────────────────────────────────────────────────────
export function useNokosServices(country: string | null, product?: string | null) {
  const { data: services = [], isLoading: loading, error, refetch } = useQuery({
    queryKey: nokosKeys.services(country ?? '', product ?? undefined),
    queryFn: () => nokosApi.getServices(country!, product || undefined),
    enabled: !!country,
    staleTime: TWO_DAYS,
    gcTime: TWO_DAYS_GC,
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 4000),
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  })
  return {
    services,
    loading: loading && !!country,
    error: error instanceof Error ? error.message : error ? String(error) : null,
    refetch,
  }
}

// ─── useNokosProducts ─────────────────────────────────────────────────────────
export function useNokosProducts(country: string | null, operator: string | null) {
  const { data: products = [], isLoading: loading, error } = useQuery({
    queryKey: nokosKeys.products(country ?? '', operator ?? ''),
    queryFn: () => nokosApi.getProducts(country!, operator!),
    enabled: !!country && !!operator,
    staleTime: TWO_DAYS,
    gcTime: TWO_DAYS_GC,
    retry: 1,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  })
  return {
    products,
    loading: loading && !!country && !!operator,
    error: error instanceof Error ? error.message : error ? String(error) : null,
  }
}
