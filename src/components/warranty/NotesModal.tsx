import { useState } from 'react'
import { X, FileText, Save } from 'lucide-react'
import { Warranty } from '@/hooks/useWarranties'

interface NotesModalProps {
  warranty: Warranty
  isOpen: boolean
  onClose: () => void
  onSave: (notes: string) => Promise<boolean>
}

export function NotesModal({ 
  warranty, 
  isOpen, 
  onClose, 
  onSave 
}: NotesModalProps) {
  const [notes, setNotes] = useState(warranty.notes || '')
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    setIsSubmitting(true)
    const success = await onSave(notes)
    setIsSubmitting(false)
    
    if (success) {
      onClose()
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-lg animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-amber-500" />
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Catatan Garansi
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
          {/* Customer info */}
          <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-3">
            <p className="text-sm">
              <span className="font-medium text-gray-700 dark:text-gray-300">Customer:</span>{' '}
              <span className="text-gray-900 dark:text-white">{warranty.customer_name}</span>
            </p>
            <p className="text-sm mt-1">
              <span className="font-medium text-gray-700 dark:text-gray-300">Produk:</span>{' '}
              <span className="text-gray-900 dark:text-white">{warranty.product_name}</span>
            </p>
          </div>

          {/* Notes input */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Catatan:
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Tambahkan catatan tentang garansi ini..."
              rows={6}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg
                bg-white dark:bg-gray-700 text-gray-900 dark:text-white
                focus:ring-2 focus:ring-amber-500 focus:border-transparent
                resize-none placeholder:text-gray-400"
            />
          </div>

          {/* History */}
          {(warranty.claim_history.length > 0 || warranty.account_change_history.length > 0) && (
            <div className="space-y-3">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Riwayat aktivitas:
              </p>
              
              {warranty.claim_history.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-blue-600 dark:text-blue-400 uppercase">
                    Klaim Garansi
                  </p>
                  {warranty.claim_history.map((claim, idx) => (
                    <div 
                      key={idx}
                      className="text-sm bg-blue-50 dark:bg-blue-900/20 rounded px-3 py-2"
                    >
                      <span className="font-medium">#{claim.claim_number}</span> - {claim.reason}
                      <span className="text-gray-500 ml-2 text-xs">
                        {new Date(claim.claimed_at).toLocaleString('id-ID')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              
              {warranty.account_change_history.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-purple-600 dark:text-purple-400 uppercase">
                    Ganti Akun
                  </p>
                  {warranty.account_change_history.map((change, idx) => (
                    <div 
                      key={idx}
                      className="text-sm bg-purple-50 dark:bg-purple-900/20 rounded px-3 py-2"
                    >
                      <span className="font-medium">#{change.change_number}</span> → {change.new_account}
                      <span className="text-gray-500 ml-2 text-xs">
                        {new Date(change.changed_at).toLocaleString('id-ID')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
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
              Tutup
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 
                disabled:bg-gray-400 disabled:cursor-not-allowed
                text-white font-medium rounded-lg transition-colors
                flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Menyimpan...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Simpan
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
