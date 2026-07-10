import { useState, useEffect } from 'react'
import { Plus, Pencil, Trash2, X, Save, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { VariantService } from '@/services/admin.service'
import { formatPrice } from '@/data/products'
import type { ProductVariant } from '@/lib/supabase'

interface VariantManagerProps {
  productId: string
  productName: string
  onClose?: () => void
}

interface VariantForm {
  name: string
  price: number
  cost_price: number
  stock: number
  is_active: boolean
}

const defaultForm: VariantForm = {
  name: '',
  price: 0,
  cost_price: 0,
  stock: 0,
  is_active: true,
}

export default function VariantManager({ productId, productName, onClose }: VariantManagerProps) {
  const [variants, setVariants] = useState<ProductVariant[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<VariantForm>(defaultForm)

  const fetchVariants = async () => {
    setLoading(true)
    const { data, error } = await VariantService.getAll(productId)
    if (error) {
      toast.error('Gagal memuat varian')
    } else {
      setVariants(data || [])
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchVariants()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) {
      toast.error('Nama varian harus diisi')
      return
    }
    if (form.price <= 0) {
      toast.error('Harga harus lebih dari 0')
      return
    }

    setSaving(true)

    if (editingId) {
      // Update existing
      const { error } = await VariantService.update(editingId, form)
      if (error) {
        toast.error('Gagal mengupdate varian')
      } else {
        toast.success('Varian berhasil diupdate')
        resetForm()
        fetchVariants()
      }
    } else {
      // Create new
      const { error } = await VariantService.create({
        product_id: productId,
        ...form,
      })
      if (error) {
        toast.error('Gagal menambah varian')
      } else {
        toast.success('Varian berhasil ditambahkan')
        resetForm()
        fetchVariants()
      }
    }

    setSaving(false)
  }

  const handleEdit = (variant: ProductVariant) => {
    setEditingId(variant.id)
    setForm({
      name: variant.name,
      price: variant.price,
      cost_price: (variant as any).cost_price || 0,
      stock: variant.stock,
      is_active: variant.is_active,
    })
    setShowForm(true)
  }

  // Calculate profit
  const profit = form.price - form.cost_price
  const profitPercent = form.cost_price > 0 ? Math.round((profit / form.cost_price) * 100) : 0

  const handleDelete = async (id: string) => {
    if (!confirm('Yakin ingin menghapus varian ini?')) return

    const { error } = await VariantService.delete(id)
    if (error) {
      toast.error('Gagal menghapus varian')
    } else {
      toast.success('Varian berhasil dihapus')
      fetchVariants()
    }
  }

  const handleToggleActive = async (id: string, currentStatus: boolean) => {
    const { error } = await VariantService.toggleActive(id, !currentStatus)
    if (error) {
      toast.error('Gagal mengubah status')
    } else {
      fetchVariants()
    }
  }

  const resetForm = () => {
    setForm(defaultForm)
    setEditingId(null)
    setShowForm(false)
  }

  return (
    <div className="bg-card border border-border rounded-xl p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-bold text-foreground">Kelola Varian</h2>
          <p className="text-sm text-muted-foreground">{productName}</p>
        </div>
        <div className="flex items-center gap-2">
          {!showForm && (
            <button
              onClick={() => setShowForm(true)}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Tambah Varian
            </button>
          )}
          {onClose && (
            <button
              onClick={onClose}
              className="p-2 text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="mb-6 p-4 bg-secondary/50 rounded-lg border border-border">
          <h3 className="font-semibold text-foreground mb-4">
            {editingId ? 'Edit Varian' : 'Tambah Varian Baru'}
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-foreground mb-1">
                Nama Varian *
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="contoh: 1 Bulan, 3 Bulan, Premium"
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Stok
              </label>
              <input
                type="number"
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })}
                placeholder="10"
                min="0"
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Harga Modal (Rp)
              </label>
              <input
                type="number"
                value={form.cost_price}
                onChange={(e) => setForm({ ...form, cost_price: Number(e.target.value) })}
                placeholder="100000"
                min="0"
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Harga Jual (Rp) *
              </label>
              <input
                type="number"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                placeholder="150000"
                min="0"
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-emerald-600 mb-1">
                Profit (Otomatis)
              </label>
              <div className={`px-3 py-2 rounded-lg border bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800 ${profit < 0 ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800' : ''}`}>
                <span className={`text-sm font-semibold ${profit < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                  {profit >= 0 ? '+' : ''}{formatPrice(profit)} ({profitPercent}%)
                </span>
              </div>
            </div>
            
            <div className="flex items-center gap-2 md:col-span-3">
              <input
                type="checkbox"
                id="is_active"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                className="w-4 h-4 rounded border-border"
              />
              <label htmlFor="is_active" className="text-sm text-foreground">
                Varian Aktif
              </label>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {editingId ? 'Update' : 'Simpan'}
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 border border-border rounded-lg text-sm font-medium hover:bg-secondary transition-colors"
            >
              Batal
            </button>
          </div>
        </form>
      )}

      {/* Variants List */}
      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : variants.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <p>Belum ada varian untuk produk ini.</p>
          <p className="text-sm">Klik "Tambah Varian" untuk menambahkan.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {variants.map((variant) => (
            <div
              key={variant.id}
              className={`flex items-center justify-between p-4 rounded-lg border ${
                variant.is_active 
                  ? 'bg-background border-border' 
                  : 'bg-muted/50 border-muted opacity-60'
              }`}
            >
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-foreground">{variant.name}</span>
                  {!variant.is_active && (
                    <span className="text-xs px-2 py-0.5 bg-muted rounded text-muted-foreground">
                      Nonaktif
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                  <span className="font-semibold text-primary">{formatPrice(variant.price)}</span>
                  <span>Stok: {variant.stock}</span>
                </div>
              </div>
              
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleToggleActive(variant.id, variant.is_active)}
                  className={`px-3 py-1 text-xs rounded-lg transition-colors ${
                    variant.is_active
                      ? 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                      : 'bg-green-100 text-green-700 hover:bg-green-200'
                  }`}
                >
                  {variant.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                </button>
                <button
                  onClick={() => handleEdit(variant)}
                  className="p-2 text-muted-foreground hover:text-primary transition-colors"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(variant.id)}
                  className="p-2 text-muted-foreground hover:text-red-500 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
