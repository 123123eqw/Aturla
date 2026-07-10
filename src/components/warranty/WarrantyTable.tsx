import { Warranty } from '@/hooks/useWarranties'
import { WhatsAppButton } from './WhatsAppButton'
import { Shield, RefreshCw, Clock, AlertCircle, CheckCircle2, FileText } from 'lucide-react'

interface WarrantyTableProps {
  warranties: Warranty[]
  onClaim: (warranty: Warranty) => void
  onChangeAccount: (warranty: Warranty) => void
  onViewNotes: (warranty: Warranty) => void
}

export function WarrantyTable({ 
  warranties, 
  onClaim, 
  onChangeAccount,
  onViewNotes 
}: WarrantyTableProps) {
  const getStatusBadge = (status: string, daysRemaining: number) => {
    switch (status) {
      case 'active':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Aktif
            {daysRemaining <= 3 && (
              <span className="ml-1 text-red-600 dark:text-red-400">({daysRemaining}h)</span>
            )}
          </span>
        )
      case 'expired':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300">
            <AlertCircle className="w-3.5 h-3.5" />
            Kadaluarsa
          </span>
        )
      case 'claimed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
            <Shield className="w-3.5 h-3.5" />
            Diklaim
          </span>
        )
      default:
        return null
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    })
  }

  if (warranties.length === 0) {
    return (
      <div className="text-center py-12">
        <Shield className="w-12 h-12 mx-auto text-gray-300 dark:text-gray-600 mb-3" />
        <p className="text-gray-500 dark:text-gray-400">
          Tidak ada data garansi
        </p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
            <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
              Customer
            </th>
            <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
              Produk
            </th>
            <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
              Masa Aktif
            </th>
            <th className="text-center px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
              Klaim
            </th>
            <th className="text-center px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
              Ganti Akun
            </th>
            <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
              Status
            </th>
            <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
              Aksi
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
          {warranties.map((warranty) => (
            <tr 
              key={warranty.id}
              className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
            >
              {/* Customer */}
              <td className="px-4 py-4">
                <div className="space-y-1">
                  <p className="font-medium text-gray-900 dark:text-white">
                    {warranty.customer_name}
                  </p>
                  <WhatsAppButton phoneNumber={warranty.whatsapp_number} />
                </div>
              </td>

              {/* Product */}
              <td className="px-4 py-4">
                <p className="text-sm text-gray-900 dark:text-white">
                  {warranty.product_name || 'Produk'}
                </p>
                <p className="text-xs text-gray-500">
                  {warranty.duration_days} hari
                </p>
              </td>

              {/* Duration */}
              <td className="px-4 py-4">
                <div className="flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-400">
                  <Clock className="w-4 h-4" />
                  <span>
                    {formatDate(warranty.purchase_date)} - {formatDate(warranty.warranty_expiry_date)}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  {warranty.days_remaining > 0 
                    ? `${warranty.days_remaining} hari tersisa`
                    : 'Masa aktif habis'
                  }
                </p>
              </td>

              {/* Claims */}
              <td className="px-4 py-4 text-center">
                <span className={`text-sm font-medium ${
                  warranty.warranty_claims_count >= warranty.max_warranty_claims
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-gray-900 dark:text-white'
                }`}>
                  {warranty.warranty_claims_count}/{warranty.max_warranty_claims}
                </span>
              </td>

              {/* Account Changes */}
              <td className="px-4 py-4 text-center">
                <span className={`text-sm font-medium ${
                  warranty.account_changes_count >= warranty.max_account_changes
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-gray-900 dark:text-white'
                }`}>
                  {warranty.account_changes_count}/{warranty.max_account_changes}
                </span>
              </td>

              {/* Status */}
              <td className="px-4 py-4">
                {getStatusBadge(warranty.status, warranty.days_remaining)}
              </td>

              {/* Actions */}
              <td className="px-4 py-4">
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    onClick={() => onViewNotes(warranty)}
                    className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 
                      hover:text-blue-600 transition-colors"
                    title="Lihat catatan"
                  >
                    <FileText className="w-4 h-4" />
                  </button>
                  
                  <button
                    onClick={() => onClaim(warranty)}
                    disabled={
                      warranty.status !== 'active' || 
                      warranty.warranty_claims_count >= warranty.max_warranty_claims
                    }
                    className="p-1.5 rounded-lg text-gray-500 hover:bg-blue-50 dark:hover:bg-blue-900/30
                      hover:text-blue-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    title="Klaim garansi"
                  >
                    <Shield className="w-4 h-4" />
                  </button>
                  
                  <button
                    onClick={() => onChangeAccount(warranty)}
                    disabled={
                      warranty.status !== 'active' || 
                      warranty.account_changes_count >= warranty.max_account_changes
                    }
                    className="p-1.5 rounded-lg text-gray-500 hover:bg-purple-50 dark:hover:bg-purple-900/30
                      hover:text-purple-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    title="Ganti akun"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
