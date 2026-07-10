import { useState } from 'react'
import { X, Shield, AlertCircle } from 'lucide-react'
import { Warranty } from '@/hooks/useWarranties'

interface ClaimWarrantyModalProps {
  warranty: Warranty
  isOpen: boolean
  onClose: () => void
  onClaim: (reason: string) => Promise<boolean>
}

export function ClaimWarrantyModal({ 
  warranty, 
  isOpen, 
  onClose, 
  onClaim 
}: ClaimWarrantyModalProps) {
  const [reason, setReason] = useState('Akun bermasalah / tidak bisa login')
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (!isOpen) return null

  const remainingClaims = warranty.max_warranty_claims - warranty.warranty_claims_count
  const canClaim = remainingClaims > 0 && warranty.status === 'active'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canClaim) return

    setIsSubmitting(true)
    const success = await onClaim(reason)
    setIsSubmitting(false)
    
    if (success) {
      onClose()
      setReason('Akun bermasalah / tidak bisa login')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-blue-500" />
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Klaim Garansi
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {/* Info */}
          <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
            <p className="text-sm text-blue-700 dark:text-blue-300">
              <span className="font-medium">Produk:</span> {warranty.product_name}
            </p>
            <p className="text-sm text-blue-700 dark:text-blue-300">
              <span className="font-medium">Customer:</span> {warranty.customer_name}
            </p>
          </div>

          {/* Status */}
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-600 dark:text-gray-400">
              Sisa klaim garansi:
            </span>
            <span className={`font-semibold ${
              remainingClaims > 0 ? 'text-green-600' : 'text-red-600'
            }`}>
              {remainingClaims}x / {warranty.max_warranty_claims}x
            </span>
          </div>

          {/* Previous claims */}
          {warranty.claim_history.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Riwayat klaim:
              </p>
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {warranty.claim_history.map((claim, idx) => (
                  <div 
                    key={idx}
                    className="text-xs bg-gray-100 dark:bg-gray-700 rounded px-2 py-1.5"
                  >
                    <span className="font-medium">#{claim.claim_number}</span> - {claim.reason}
                    <span className="text-gray-500 ml-2">
                      {new Date(claim.claimed_at).toLocaleDateString('id-ID')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Reason input */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Alasan klaim:
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={!canClaim || isSubmitting}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg
                bg-white dark:bg-gray-700 text-gray-900 dark:text-white
                focus:ring-2 focus:ring-blue-500 focus:border-transparent
                disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <option value="Akun bermasalah / tidak bisa login">Akun bermasalah / tidak bisa login</option>
              <option value="Kualitas streaming buruk">Kualitas streaming buruk</option>
              <option value="Akun terlogout sendiri">Akun terlogout sendiri</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>

          {/* Warning if can't claim */}
          {!canClaim && (
            <div className="flex items-start gap-2 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
              <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-700 dark:text-red-300">
                {warranty.status === 'expired' 
                  ? 'Garansi sudah kadaluarsa dan tidak bisa diklaim.'
                  : 'Batas maksimal klaim garansi telah tercapai.'}
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 border border-gray-300 dark:border-gray-600 
                text-gray-700 dark:text-gray-300 font-medium rounded-lg
                hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={!canClaim || isSubmitting}
              className="flex-1 px-4 py-2.5 bg-blue-500 hover:bg-blue-600 
                disabled:bg-gray-400 disabled:cursor-not-allowed
                text-white font-medium rounded-lg transition-colors
                flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Memproses...
                </>
              ) : (
                'Klaim Garansi'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
