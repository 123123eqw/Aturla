import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card'
import { Badge } from '@/shared/components/ui/badge'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/components/ui/table'
import { Skeleton } from '@/shared/components/ui/skeleton'
import { toast } from 'sonner'
import { format } from 'date-fns'
import { id } from 'date-fns/locale'
import { Search, RefreshCw, Phone, Calendar, DollarSign, Clock, CheckCircle, XCircle, AlertCircle, ChevronDown } from 'lucide-react'

interface NokosOrder {
  id: string
  user_id: string
  service: string
  country: string
  operator: string
  phone: string
  upstream_id: string
  status: 'PENDING' | 'RECEIVED' | 'CANCELED' | 'TIMEOUT' | 'FINISHED' | 'BANNED'
  price_idr: number
  price_usd: number
  otp?: string
  sms_text?: string
  expires_at: string
  created_at: string
  updated_at: string
  _provider?: '5sim' | 'nokosapi'
  user?: {
    email: string
    name?: string
  }
}

const STATUS_CONFIG = {
  PENDING: { color: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-300', icon: Clock, label: 'Menunggu Nomor' },
  RECEIVED: { color: 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-300', icon: CheckCircle, label: 'Nomor Aktif' },
  CANCELED: { color: 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-300', icon: XCircle, label: 'Dibatalkan' },
  TIMEOUT: { color: 'bg-orange-100 text-orange-800 dark:bg-orange-900/20 dark:text-orange-300', icon: AlertCircle, label: 'Kadaluarsa' },
  FINISHED: { color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-300', icon: CheckCircle, label: 'Selesai' },
  BANNED: { color: 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-300', icon: XCircle, label: 'Diblokir' },
}

const ITEMS_PER_PAGE = 50

export default function AdminNokosOrders() {
  const [orders, setOrders] = useState<NokosOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [refreshing, setRefreshing] = useState(false)
  const [currentPage, setCurrentPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)

  // Debounce search input — only trigger fetch after 400ms of inactivity
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm)
      setCurrentPage(0) // reset to first page on new search
    }, 400)
    return () => clearTimeout(timer)
  }, [searchTerm])

  // Reset page when status filter changes
  useEffect(() => {
    setCurrentPage(0)
  }, [statusFilter])

  const fetchOrders = async (page = 0, append = false) => {
    try {
      if (page === 0) {
        setLoading(true)
      } else {
        setLoadingMore(true)
      }

      const offset = page * ITEMS_PER_PAGE
      const rangeEnd = offset + ITEMS_PER_PAGE - 1

      // Build filter helper — applies status + search + pagination range
      const buildFilter = (query: any) => {
        if (statusFilter !== 'all') query = query.eq('status', statusFilter)
        if (debouncedSearchTerm) {
          query = query.or(`phone.ilike.%${debouncedSearchTerm}%,service.ilike.%${debouncedSearchTerm}%`)
        }
        return query.order('created_at', { ascending: false }).range(offset, rangeEnd)
      }

      // Fetch from BOTH providers in parallel
      const [fivesimRes, nokosapiRes] = await Promise.all([
        buildFilter(supabase.from('nokos_orders').select('*')),
        buildFilter(supabase.from('nokosapi_orders').select('*')),
      ])

      if (fivesimRes.error) console.warn('[AdminNokosOrders] nokos_orders:', fivesimRes.error.message)
      if (nokosapiRes.error) console.warn('[AdminNokosOrders] nokosapi_orders:', nokosapiRes.error.message)

      const fivesimOrders = (fivesimRes.data || []).map((o: any) => ({
        ...o, _provider: '5sim' as const,
      }))
      const nokosapiOrders = (nokosapiRes.data || []).map((o: any) => ({
        ...o,
        upstream_id: o.upstream_id ?? o.activation_id ?? null,
        operator: o.server ? `nokos:${o.server}` : (o.operator ?? 'nokos:s2'),
        _provider: 'nokosapi' as const,
      }))

      // Merge, sort desc, take ITEMS_PER_PAGE
      let merged: NokosOrder[] = [...fivesimOrders, ...nokosapiOrders]
      merged.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      const pageSlice = merged.slice(0, ITEMS_PER_PAGE)

      // If either provider returned a full page, there might be more data
      const mightHaveMore =
        (fivesimRes.data?.length ?? 0) >= ITEMS_PER_PAGE ||
        (nokosapiRes.data?.length ?? 0) >= ITEMS_PER_PAGE
      setHasMore(mightHaveMore)

      // Enrich with user profiles
      let enriched: NokosOrder[] = pageSlice
      if (pageSlice.length > 0) {
        try {
          const userIds = [...new Set(pageSlice.map((o: any) => o.user_id).filter(Boolean))]
          if (userIds.length > 0) {
            const { data: profiles } = await supabase
              .from('profiles')
              .select('id, email, name')
              .in('id', userIds.slice(0, 100))

            if (profiles) {
              const profileMap = new Map(profiles.map(p => [p.id, p]))
              enriched = pageSlice.map((order: any) => ({
                ...order,
                user: profileMap.get(order.user_id) || null,
              }))
            }
          }
        } catch (profileErr) {
          console.warn('[AdminNokosOrders] Could not fetch profiles:', profileErr)
        }
      }

      if (append) {
        setOrders(prev => [...prev, ...enriched])
      } else {
        setOrders(enriched)
      }
    } catch (error) {
      console.error('Error fetching nokos orders:', error)
      toast.error('Gagal memuat data nokos orders')
    } finally {
      setLoading(false)
      setRefreshing(false)
      setLoadingMore(false)
    }
  }

  // Fetch on filter/search changes (debounced)
  useEffect(() => {
    fetchOrders(0, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, debouncedSearchTerm])

  const handleRefresh = () => {
    setRefreshing(true)
    setCurrentPage(0)
    fetchOrders(0, false)
  }

  const handleLoadMore = () => {
    const nextPage = currentPage + 1
    setCurrentPage(nextPage)
    fetchOrders(nextPage, true)
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(amount)
  }

  const formatDate = (dateString: string) => {
    try {
      return format(new Date(dateString), 'dd MMM yyyy, HH:mm', { locale: id })
    } catch {
      return dateString
    }
  }

  const getStatusBadge = (status: string) => {
    const config = STATUS_CONFIG[status as keyof typeof STATUS_CONFIG]
    if (!config) return <Badge>{status}</Badge>

    const Icon = config.icon
    return (
      <Badge className={config.color}>
        <Icon className="w-3 h-3 mr-1" />
        {config.label}
      </Badge>
    )
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Nokos Orders</h1>
        </div>
        <Card>
          <CardContent className="p-6">
            <div className="space-y-4">
              {[...Array(10)].map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Nokos Orders</h1>
          <p className="text-muted-foreground">Kelola semua transaksi nomor virtual</p>
        </div>
        <Button onClick={handleRefresh} disabled={refreshing} variant="outline">
          <RefreshCw className={`w-4 h-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Phone className="w-4 h-4 text-blue-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Loaded Orders</p>
                <p className="text-2xl font-bold">{orders.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <div className="p-2 bg-green-100 rounded-lg">
                <CheckCircle className="w-4 h-4 text-green-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Berhasil</p>
                <p className="text-2xl font-bold">
                  {orders.filter(o => o.status === 'RECEIVED' || o.status === 'FINISHED').length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <Clock className="w-4 h-4 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Pending</p>
                <p className="text-2xl font-bold">
                  {orders.filter(o => o.status === 'PENDING').length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <div className="p-2 bg-red-100 rounded-lg">
                <XCircle className="w-4 h-4 text-red-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Gagal/Batal</p>
                <p className="text-2xl font-bold">
                  {orders.filter(o => ['CANCELED', 'TIMEOUT', 'BANNED'].includes(o.status)).length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Profit Summary */}
      {(() => {
        const IDR_RATE = 18000;
        const successOrders = orders.filter(o => o.status === 'RECEIVED' || o.status === 'FINISHED');
        const totalRevenue = successOrders.reduce((sum, o) => sum + (o.price_idr || 0), 0);
        const totalModal = successOrders.reduce((sum, o) => sum + ((o.price_usd || 0) * IDR_RATE), 0);
        const totalProfit = totalRevenue - totalModal;
        return (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="border-green-200 bg-green-50 dark:bg-green-900/10 dark:border-green-800">
              <CardContent className="p-4">
                <p className="text-sm font-medium text-green-700 dark:text-green-400">💰 Revenue Nokos</p>
                <p className="text-xl font-bold text-green-800 dark:text-green-300">{formatCurrency(totalRevenue)}</p>
                <p className="text-xs text-green-600 dark:text-green-500">{successOrders.length} order berhasil</p>
              </CardContent>
            </Card>
            <Card className="border-orange-200 bg-orange-50 dark:bg-orange-900/10 dark:border-orange-800">
              <CardContent className="p-4">
                <p className="text-sm font-medium text-orange-700 dark:text-orange-400">📦 Modal (Cost 5SIM)</p>
                <p className="text-xl font-bold text-orange-800 dark:text-orange-300">{formatCurrency(totalModal)}</p>
                <p className="text-xs text-orange-600 dark:text-orange-500">Kurs: Rp 18,000/USD</p>
              </CardContent>
            </Card>
            <Card className={totalProfit >= 0
              ? 'border-emerald-200 bg-emerald-50 dark:bg-emerald-900/10 dark:border-emerald-800'
              : 'border-red-200 bg-red-50 dark:bg-red-900/10 dark:border-red-800'}>
              <CardContent className="p-4">
                <p className={`text-sm font-medium ${totalProfit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
                  {totalProfit >= 0 ? '📈 Profit Nokos' : '📉 RUGI Nokos'}
                </p>
                <p className={`text-xl font-bold ${totalProfit >= 0 ? 'text-emerald-800 dark:text-emerald-300' : 'text-red-800 dark:text-red-300'}`}>
                  {formatCurrency(totalProfit)}
                </p>
                <p className={`text-xs ${totalProfit >= 0 ? 'text-emerald-600 dark:text-emerald-500' : 'text-red-600 dark:text-red-500'}`}>
                  Margin: {totalRevenue > 0 ? ((totalProfit / totalRevenue) * 100).toFixed(1) : 0}%
                </p>
              </CardContent>
            </Card>
          </div>
        );
      })()}

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                <Input
                  placeholder="Cari berdasarkan nomor, layanan, atau email..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="w-full sm:w-48">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Filter status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Status</SelectItem>
                  <SelectItem value="PENDING">Menunggu Nomor</SelectItem>
                  <SelectItem value="RECEIVED">Nomor Aktif</SelectItem>
                  <SelectItem value="FINISHED">Selesai</SelectItem>
                  <SelectItem value="CANCELED">Dibatalkan</SelectItem>
                  <SelectItem value="TIMEOUT">Kadaluarsa</SelectItem>
                  <SelectItem value="BANNED">Diblokir</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {/* Show debounce indicator while user is typing */}
          {searchTerm !== debouncedSearchTerm && (
            <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
              <Loader className="w-3 h-3 animate-spin" />
              Menunggu...
            </p>
          )}
        </CardContent>
      </Card>

      {/* Orders Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Layanan</TableHead>
                  <TableHead>Negara</TableHead>
                  <TableHead>Nomor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>OTP</TableHead>
                  <TableHead>Harga</TableHead>
                  <TableHead>Tanggal</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                      {searchTerm || statusFilter !== 'all'
                        ? 'Tidak ada order yang cocok dengan filter'
                        : 'Belum ada order nokos'}
                    </TableCell>
                  </TableRow>
                ) : (
                  orders.map((order) => (
                    <TableRow key={`${order._provider}-${order.id}`}>
                      <TableCell className="font-mono text-xs">
                        {order.id.slice(0, 8)}...
                      </TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium text-sm">
                            {(order.user as any)?.name || 'Unknown'}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {order.user?.email}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="capitalize">
                        <div className="font-medium">{order.service}</div>
                        <div className="text-xs text-muted-foreground">{order.operator}</div>
                      </TableCell>
                      <TableCell className="capitalize">{order.country}</TableCell>
                      <TableCell className="font-mono">{order.phone}</TableCell>
                      <TableCell>{getStatusBadge(order.status)}</TableCell>
                      <TableCell>
                        {order.otp ? (
                          <div className="font-mono font-bold text-green-600">
                            {order.otp}
                          </div>
                        ) : order.status === 'RECEIVED' ? (
                          <span className="text-amber-600 text-sm">Menunggu SMS...</span>
                        ) : (
                          <span className="text-muted-foreground text-sm">-</span>
                        )}
                      </TableCell>
                      <TableCell>{formatCurrency(order.price_idr)}</TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {formatDate(order.created_at)}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Load More button */}
          {hasMore && (
            <div className="p-4 border-t flex justify-center">
              <Button
                variant="outline"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="min-w-[160px]"
              >
                {loadingMore ? (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                    Memuat...
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-4 h-4 mr-2" />
                    Load More ({ITEMS_PER_PAGE} per halaman)
                  </>
                )}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// Minimal inline spinner used inside the debounce indicator
function Loader({ className }: { className?: string }) {
  return (
    <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  )
}
