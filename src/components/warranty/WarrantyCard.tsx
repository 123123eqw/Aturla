import { Warranty } from '@/hooks/useWarranties'
import { WhatsAppButton } from './WhatsAppButton'
import { Shield, RefreshCw, Clock, AlertCircle, CheckCircle2, FileText, ChevronDown } from 'lucide-react'
import { useState } from 'react'

interface WarrantyCardProps {
  warranty: Warranty
  onClaim: (warranty: Warranty) => void
  onChangeAccount: (warranty: Warranty) => void
  onViewNotes: (warranty: Warranty) => void
}

export function WarrantyCard({ 
  warranty, 
  onClaim, 
  onChangeAccount,
  onViewNotes 
}: WarrantyCardProps) {
  const [isExpanded, setIsExpanded] = useState(false)

  const getStatusBadge = (status: string, daysRemaining: number) => {
    switch (status) {
      case 'active':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Aktif
            {daysRemaining <= 3 && daysRemaining > 0 && (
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

  const canClaim = warranty.status === 'active' && 
    warranty.warranty_claims_count < warranty.max_warranty_claims
  const canChangeAccount = warranty.status === 'active' && 
    warranty.account_changes_count < warranty.max_account_changes

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
      {/* Header - Always visible */}
      <div 
        className="p-4 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              {getStatusBadge(warranty.status, warranty.days_remaining)}
            </div>
            <h3 className="font-semibold text-gray-900 dark:text-white truncate">
              {warranty.customer_name}
            </h3>
            <p className="text-sm text-gray-500 mt-0.5">
              {warranty.product_name || 'Produk'}
            </p>
          </div>
          <ChevronDown 
            className={`w-5 h-5 text-gray-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} 
          />
        </div>

        {/* Quick info row */}
        <div className="flex items-center gap-4 mt-3 text-sm">
          <div className="flex items-center gap-1.5 text-gray-600 dark:text-gray-400">
            <Clock className="w-4 h-4" />
            <span>{warranty.days_remaining > 0 ? `${warranty.days_remaining} hari` : 'Habis'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-blue-500" />
            <span className={canClaim ? 'text-gray-600 dark:text-gray-400' : 'text-red-500'}>
              {warranty.warranty_claims_count}/{warranty.max_warranty_claims} klaim
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <RefreshCw className="w-4 h-4 text-purple-500" />
            <span className={canChangeAccount ? 'text-gray-600 dark:text-gray-400' : 'text-red-500'}>
              {warranty.account_changes_count}/{warranty.max_account_changes} ganti
            </span>
          </div>
        </div>
      </div>

      {/* Expanded content */}
      {isExpanded && (
        <div className="px-4 pb-4 border-t border-gray-100 dark:border-gray-700 pt-3 space-y-3">
          {/* Contact */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500">WhatsApp:</span>
            <WhatsAppButton phoneNumber={warranty.whatsapp_number} />
          </div>

          {/* Dates */}
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Pembelian:</span>
              <span className="text-gray-900 dark:text-gray-300">{formatDate(warranty.purchase_date)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Kadaluarsa:</span>
              <span className="text-gray-900 dark:text-gray-300">{formatDate(warranty.warranty_expiry_date)}</span>
            </div>
          </div>

          {/* Action buttons */}
          <div className="grid grid-cols-3 gap-2 pt-2">
            <button
              onClick={() => onViewNotes(warranty)}
              className="flex items-center justify-center gap-1.5 px-3 py-2 
                bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600
                text-gray-700 dark:text-gray-300 text-sm font-medium rounded-lg transition-colors"
            >
              <FileText className="w-4 h-4" />
              Catatan
            </button>
            
            <button
              onClick={() => onClaim(warranty)}
              disabled={!canClaim}
              className="flex items-center justify-center gap-1.5 px-3 py-2 
                bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 dark:disabled:bg-gray-700
                disabled:cursor-not-allowed
                text-white text-sm font-medium rounded-lg transition-colors"
            >
              <Shield className="w-4 h-4" />
              Klaim
            </button>
            
            <button
              onClick={() => onChangeAccount(warranty)}
              disabled={!canChangeAccount}
              className="flex items-center justify-center gap-1.5 px-3 py-2 
                bg-purple-500 hover:bg-purple-600 disabled:bg-gray-300 dark:disabled:bg-gray-700
                disabled:cursor-not-allowed
                text-white text-sm font-medium rounded-lg transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Ganti
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
