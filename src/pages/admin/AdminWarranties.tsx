import { useState } from 'react'
import { useAuth } from '@/features/auth'
import { useWarranties, Warranty } from '@/hooks/useWarranties'
import { WarrantyTable } from '@/components/warranty/WarrantyTable'
import { WarrantyCard } from '@/components/warranty/WarrantyCard'
import { ClaimWarrantyModal } from '@/components/warranty/ClaimWarrantyModal'
import { ChangeAccountModal } from '@/components/warranty/ChangeAccountModal'
import { NotesModal } from '@/components/warranty/NotesModal'
import { RealtimeIndicator } from '@/components/RealtimeIndicator'
import { 
  Shield, 
  Search, 
  Filter, 
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Clock,
  FileX,
  AlertTriangle
} from 'lucide-react'
import { Navigate } from 'react-router-dom'

export default function AdminWarranties() {
  const { user, isAdmin } = useAuth()
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [selectedWarranty, setSelectedWarranty] = useState<Warranty | null>(null)
  const [modalType, setModalType] = useState<'claim' | 'change' | 'notes' | null>(null)

  const {
    warranties,
    stats,
    isLoading,
    isRealtimeConnected,
    fetchWarranties,
    claimWarranty,
    changeAccount,
    updateNotes,
  } = useWarranties(undefined, true) // Admin mode

  // Redirect if not admin
  if (!isAdmin) {
    return <Navigate to="/" replace />
  }

  const handleSearch = () => {
    fetchWarranties(searchQuery || undefined, statusFilter || undefined)
  }

  const handleClaim = async (reason: string) => {
    if (!selectedWarranty) return false
    return await claimWarranty(selectedWarranty.id, reason)
  }

  const handleChangeAccount = async (newAccount: string) => {
    if (!selectedWarranty) return false
    return await changeAccount(selectedWarranty.id, newAccount)
  }

  const handleUpdateNotes = async (notes: string) => {
    if (!selectedWarranty) return false
    return await updateNotes(selectedWarranty.id, notes)
  }

  const openModal = (warranty: Warranty, type: 'claim' | 'change' | 'notes') => {
    setSelectedWarranty(warranty)
    setModalType(type)
  }

  const closeModal = () => {
    setSelectedWarranty(null)
    setModalType(null)
  }

  // Stats cards
  const StatCard = ({ 
    icon: Icon, 
    label, 
    value, 
    color,
    subtext 
  }: { 
    icon: any, 
    label: string, 
    value: number | string, 
    color: string,
    subtext?: string 
  }) => (
    <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
      <div className="flex items-start justify-between">
        <div className={`p-2 rounded-lg ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
        {subtext && (
          <span className="text-xs text-gray-500 dark:text-gray-400">{subtext}</span>
        )}
      </div>
      <p className="text-2xl font-bold text-gray-900 dark:text-white mt-3">{value}</p>
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
    </div>
  )

  return (
    <div className="bg-gray-50 dark:bg-gray-900 rounded-xl">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 rounded-t-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-xl">
                <Shield className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900 dark:text-white">
                  Manajemen Garansi
                </h1>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Kelola garansi pembelian pelanggan
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <RealtimeIndicator isConnected={isRealtimeConnected} channelName="Warranties" />
              <button
                onClick={() => fetchWarranties()}
                className="flex items-center gap-2 px-3 py-2 text-sm font-medium
                  border border-gray-300 dark:border-gray-600 rounded-lg
                  hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                Refresh
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <StatCard
              icon={CheckCircle2}
              label="Aktif"
              value={stats.active}
              color="bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"
              subtext={`${Math.round((stats.active / stats.total) * 100) || 0}%`}
            />
            <StatCard
              icon={AlertCircle}
              label="Kadaluarsa"
              value={stats.expired}
              color="bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400"
            />
            <StatCard
              icon={Shield}
              label="Diklaim"
              value={stats.claimed}
              color="bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400"
              subtext={`${stats.total_claims} klaim`}
            />
            <StatCard
              icon={Clock}
              label="Total"
              value={stats.total}
              color="bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400"
            />
          </div>
        )}

        {/* Filters */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari nama, WhatsApp, atau produk..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg
                  bg-white dark:bg-gray-700 text-gray-900 dark:text-white
                  focus:ring-2 focus:ring-blue-500 focus:border-transparent
                  placeholder:text-gray-400"
              />
            </div>
            <div className="flex gap-2">
              <div className="relative">
                <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value)
                    fetchWarranties(searchQuery || undefined, e.target.value || undefined)
                  }}
                  className="pl-9 pr-8 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg
                    bg-white dark:bg-gray-700 text-gray-900 dark:text-white
                    focus:ring-2 focus:ring-blue-500 focus:border-transparent
                    appearance-none cursor-pointer"
                >
                  <option value="">Semua Status</option>
                  <option value="active">Aktif</option>
                  <option value="expired">Kadaluarsa</option>
                  <option value="claimed">Diklaim</option>
                </select>
              </div>
              <button
                onClick={handleSearch}
                className="px-4 py-2.5 bg-blue-500 hover:bg-blue-600 
                  text-white font-medium rounded-lg transition-colors"
              >
                Cari
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-500 rounded-full animate-spin" />
            </div>
          ) : warranties.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-center">
              <FileX className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-3" />
              <p className="text-gray-500 dark:text-gray-400 font-medium">
                Tidak ada data garansi
              </p>
              <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
                {searchQuery || statusFilter 
                  ? 'Coba ubah filter pencarian' 
                  : 'Garansi akan muncul otomatis saat ada pembayaran'
                }
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block">
                <WarrantyTable
                  warranties={warranties}
                  onClaim={(w) => openModal(w, 'claim')}
                  onChangeAccount={(w) => openModal(w, 'change')}
                  onViewNotes={(w) => openModal(w, 'notes')}
                />
              </div>

              {/* Mobile Cards */}
              <div className="lg:hidden divide-y divide-gray-200 dark:divide-gray-700">
                {warranties.map((warranty) => (
                  <WarrantyCard
                    key={warranty.id}
                    warranty={warranty}
                    onClaim={(w) => openModal(w, 'claim')}
                    onChangeAccount={(w) => openModal(w, 'change')}
                    onViewNotes={(w) => openModal(w, 'notes')}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {/* Expired warning */}
        {stats && stats.expired > 0 && (
          <div className="flex items-start gap-3 p-4 bg-amber-50 dark:bg-amber-900/20 rounded-xl">
            <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
                {stats.expired} garansi kadaluarsa
              </p>
              <p className="text-sm text-amber-700 dark:text-amber-400 mt-0.5">
                Garansi yang kadaluarsa tidak bisa diklaim atau diganti akun.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {selectedWarranty && modalType === 'claim' && (
        <ClaimWarrantyModal
          warranty={selectedWarranty}
          isOpen={true}
          onClose={closeModal}
          onClaim={handleClaim}
        />
      )}

      {selectedWarranty && modalType === 'change' && (
        <ChangeAccountModal
          warranty={selectedWarranty}
          isOpen={true}
          onClose={closeModal}
          onChange={handleChangeAccount}
        />
      )}

      {selectedWarranty && modalType === 'notes' && (
        <NotesModal
          warranty={selectedWarranty}
          isOpen={true}
          onClose={closeModal}
          onSave={handleUpdateNotes}
        />
      )}
    </div>
  )
}
