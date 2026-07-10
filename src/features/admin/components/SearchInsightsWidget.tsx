/**
 * SearchInsightsWidget
 * Shows zero-result searches and popular searches in admin dashboard.
 * These are revenue opportunities — zero results = missing products!
 */
import { useQuery } from '@tanstack/react-query';
import { getZeroResultSearches, getPopularSearches } from '@/services/searchAnalytics.service';
import { getZeroResultActionLink } from '@/lib/nokos-query-detector';
import { TrendingUp, Search, AlertTriangle, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';

interface SearchInsightsWidgetProps {
  days?: number;
}

export function SearchInsightsWidget({ days = 7 }: SearchInsightsWidgetProps) {
  const { data: zeroResults = [], isLoading: loadingZero } = useQuery({
    queryKey: ['admin-zero-searches', days],
    queryFn: () => getZeroResultSearches(days, 8),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const { data: popular = [], isLoading: loadingPopular } = useQuery({
    queryKey: ['admin-popular-searches', days],
    queryFn: () => getPopularSearches(days, 8),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  if (loadingZero && loadingPopular) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-4 animate-pulse">
        <div className="h-4 bg-gray-100 rounded w-1/3 mb-4" />
        <div className="space-y-2">
          {[1,2,3,4].map(i => (
            <div key={i} className="h-7 bg-gray-50 rounded" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="grid sm:grid-cols-2 gap-4">
      {/* Zero-Result Searches — Revenue Opportunities */}
      <div className="bg-white rounded-xl border border-gray-100 p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-red-50 flex items-center justify-center">
              <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-900">Zero Results</h3>
              <p className="text-[10px] text-gray-400">Pencarian tanpa hasil — tambah produk ini!</p>
            </div>
          </div>
          <span className="text-[10px] bg-red-50 text-red-600 px-2 py-0.5 rounded-full font-medium">
            {days}d
          </span>
        </div>

        {zeroResults.length === 0 ? (
          <p className="text-xs text-gray-400 py-4 text-center">
            Belum ada data pencarian
          </p>
        ) : (
          <div className="space-y-1.5">
            {zeroResults.map((item, i) => {
              const action = getZeroResultActionLink(item.query);
              return (
              <div
                key={item.query}
                className="flex items-center justify-between p-2 rounded-lg bg-red-50/50 hover:bg-red-50 transition-colors group"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[10px] text-red-300 font-mono w-4 flex-shrink-0">
                    {i + 1}.
                  </span>
                  <span className="text-xs text-gray-700 font-medium truncate">
                    "{item.query}"
                    {action.isNokos && (
                      <span className="ml-1 text-[9px] text-violet-500 font-bold align-middle">📱</span>
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                  <span className="text-[10px] text-red-600 font-semibold bg-red-100 px-1.5 py-0.5 rounded">
                    {Number(item.search_count)}×
                  </span>
                  <Link
                    to={action.href}
                    className="opacity-0 group-hover:opacity-100 transition-opacity"
                    title={action.label}
                  >
                    <ExternalLink className={`w-3 h-3 ${action.isNokos ? 'text-violet-400 hover:text-violet-600' : 'text-red-400 hover:text-red-600'}`} />
                  </Link>
                </div>
              </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Popular Searches */}
      <div className="bg-white rounded-xl border border-gray-100 p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center">
              <TrendingUp className="w-3.5 h-3.5 text-blue-500" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-900">Popular Searches</h3>
              <p className="text-[10px] text-gray-400">Pencarian terbanyak {days} hari terakhir</p>
            </div>
          </div>
          <span className="text-[10px] bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full font-medium">
            {days}d
          </span>
        </div>

        {popular.length === 0 ? (
          <p className="text-xs text-gray-400 py-4 text-center">
            Belum ada data pencarian
          </p>
        ) : (
          <div className="space-y-1.5">
            {popular.map((item, i) => {
              const isZero = Number(item.avg_results) === 0;
              const action = isZero ? getZeroResultActionLink(item.query) : null;
              return (
              <div
                key={item.query}
                className="flex items-center justify-between p-2 rounded-lg bg-blue-50/50 hover:bg-blue-50 transition-colors group"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[10px] text-blue-300 font-mono w-4 flex-shrink-0">
                    {i + 1}.
                  </span>
                  <span className="text-xs text-gray-700 font-medium truncate">
                    "{item.query}"
                    {action?.isNokos && (
                      <span className="ml-1 text-[9px] text-violet-500 font-bold align-middle">📱</span>
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                    isZero ? 'text-red-600 bg-red-100' : 'text-blue-600 bg-blue-100'
                  }`}>
                    {Number(item.search_count)}×
                  </span>
                  {isZero && (
                    <span className="text-[9px] text-red-400">no results</span>
                  )}
                  {action && (
                    <Link
                      to={action.href}
                      className="opacity-0 group-hover:opacity-100 transition-opacity"
                      title={action.label}
                    >
                      <ExternalLink className={`w-3 h-3 ${action.isNokos ? 'text-violet-400 hover:text-violet-600' : 'text-red-400 hover:text-red-600'}`} />
                    </Link>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
