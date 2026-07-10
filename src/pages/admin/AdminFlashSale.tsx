import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';
import { formatPrice } from '@/shared/utils';
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Search,
  X,
  Zap,
  Clock,
  Package,
  Check,
  ChevronDown,
  ChevronRight,
  Flame,
  Calendar,
  TrendingDown,
  AlertCircle,
} from 'lucide-react';

interface Product {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  category: string;
}

interface ProductVariant {
  id: string;
  product_id: string;
  name: string;
  price: number;
  original_price: number;
  stock: number;
  is_active: boolean;
  product?: Product;
}

interface FlashSaleProduct {
  id: string;
  product_variant_id: string;
  sale_price: number;
  original_price: number;
  stock_limit: number;
  sold_count: number;
  start_time: string;
  end_time: string;
  is_active: boolean;
  max_buy_per_user: number;
  created_at: string;
  product_variant?: ProductVariant;
}

interface FlashSaleFormData {
  product_variant_id: string;
  sale_price: number;
  original_price: number;
  stock_limit: number;
  start_time: string;
  end_time: string;
  is_active: boolean;
  max_buy_per_user: number;
}

const emptyForm: FlashSaleFormData = {
  product_variant_id: '',
  sale_price: 0,
  original_price: 0,
  stock_limit: 100,
  start_time: '',
  end_time: '',
  is_active: true,
  max_buy_per_user: 5,
};

export default function AdminFlashSale() {
  const [flashSales, setFlashSales] = useState<FlashSaleProduct[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<FlashSaleFormData>(emptyForm);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [expandedProducts, setExpandedProducts] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetchFlashSales();
    fetchProducts();
  }, []);

  const fetchFlashSales = async () => {
    try {
      const { data, error } = await supabase
        .from('flash_sale_products')
        .select(`
          *,
          product_variant:product_variant_id (
            id,
            name,
            price,
            original_price,
            stock,
            is_active,
            product:product_id (id, name, slug, image, category)
          )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setFlashSales(data || []);
    } catch (error: any) {
      toast.error('Gagal memuat data flash sale');
      console.error('Error fetching flash sales:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    try {
      const { data, error } = await supabase
        .from('products')
        .select('id, name, slug, image, category')
        .eq('is_active', true)
        .order('name');

      if (error) throw error;
      setProducts(data || []);
    } catch (error) {
      console.error('Error fetching products:', error);
    }
  };

  const fetchVariantsByProduct = async (productId: string) => {
    try {
      const { data, error } = await supabase
        .from('product_variants')
        .select('*')
        .eq('product_id', productId)
        .eq('is_active', true)
        .order('price');

      if (error) throw error;
      setVariants(data || []);
    } catch (error) {
      console.error('Error fetching variants:', error);
    }
  };

  const handleProductSelect = (productId: string) => {
    setSelectedProductId(productId);
    setFormData(prev => ({ ...prev, product_variant_id: '' }));
    if (productId) {
      fetchVariantsByProduct(productId);
    } else {
      setVariants([]);
    }
  };

  const handleVariantSelect = (variantId: string) => {
    const variant = variants.find(v => v.id === variantId);
    if (variant) {
      setFormData(prev => ({
        ...prev,
        product_variant_id: variantId,
        original_price: variant.price,
        sale_price: Math.round(variant.price * 0.8), // Default 20% discount
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      if (editingId) {
        const { error } = await supabase
          .from('flash_sale_products')
          .update({
            sale_price: formData.sale_price,
            original_price: formData.original_price,
            stock_limit: formData.stock_limit,
            start_time: formData.start_time,
            end_time: formData.end_time,
            is_active: formData.is_active,
            max_buy_per_user: formData.max_buy_per_user,
          })
          .eq('id', editingId);

        if (error) throw error;
        toast.success('Flash sale berhasil diupdate');
      } else {
        const { error } = await supabase
          .from('flash_sale_products')
          .insert([{
            product_variant_id: formData.product_variant_id,
            sale_price: formData.sale_price,
            original_price: formData.original_price,
            stock_limit: formData.stock_limit,
            start_time: formData.start_time,
            end_time: formData.end_time,
            is_active: formData.is_active,
            max_buy_per_user: formData.max_buy_per_user,
          }]);

        if (error) throw error;
        toast.success('Flash sale berhasil ditambahkan');
      }

      setShowModal(false);
      setFormData(emptyForm);
      setEditingId(null);
      setSelectedProductId('');
      setVariants([]);
      fetchFlashSales();
    } catch (error: any) {
      toast.error(error.message || 'Gagal menyimpan flash sale');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (flashSale: FlashSaleProduct) => {
    setEditingId(flashSale.id);
    setFormData({
      product_variant_id: flashSale.product_variant_id,
      sale_price: flashSale.sale_price,
      original_price: flashSale.original_price,
      stock_limit: flashSale.stock_limit,
      start_time: flashSale.start_time.slice(0, 16), // Format for datetime-local
      end_time: flashSale.end_time.slice(0, 16),
      is_active: flashSale.is_active,
      max_buy_per_user: flashSale.max_buy_per_user,
    });

    // Load product and variants
    if (flashSale.product_variant?.product) {
      setSelectedProductId(flashSale.product_variant.product.id);
      fetchVariantsByProduct(flashSale.product_variant.product.id);
    }

    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Yakin ingin menghapus flash sale ini?')) return;

    try {
      const { error } = await supabase
        .from('flash_sale_products')
        .delete()
        .eq('id', id);

      if (error) throw error;
      toast.success('Flash sale berhasil dihapus');
      fetchFlashSales();
    } catch (error: any) {
      toast.error(error.message || 'Gagal menghapus flash sale');
    }
  };

  const toggleStatus = async (id: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('flash_sale_products')
        .update({ is_active: !currentStatus })
        .eq('id', id);

      if (error) throw error;
      toast.success(`Flash sale ${currentStatus ? 'dinonaktifkan' : 'diaktifkan'}`);
      fetchFlashSales();
    } catch (error: any) {
      toast.error(error.message || 'Gagal mengubah status');
    }
  };

  const toggleProductExpand = (productId: string) => {
    const newExpanded = new Set(expandedProducts);
    if (newExpanded.has(productId)) {
      newExpanded.delete(productId);
    } else {
      newExpanded.add(productId);
    }
    setExpandedProducts(newExpanded);
  };

  const getStatusBadge = (flashSale: FlashSaleProduct) => {
    const now = new Date();
    const startTime = new Date(flashSale.start_time);
    const endTime = new Date(flashSale.end_time);

    if (!flashSale.is_active) {
      return (
        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
          Nonaktif
        </span>
      );
    }

    if (now < startTime) {
      return (
        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
          <Clock className="w-3 h-3 mr-1" />
          Belum Mulai
        </span>
      );
    }

    if (now > endTime) {
      return (
        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700">
          <AlertCircle className="w-3 h-3 mr-1" />
          Berakhir
        </span>
      );
    }

    const remaining = flashSale.stock_limit - flashSale.sold_count;
    if (remaining <= 0) {
      return (
        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-700">
          <Flame className="w-3 h-3 mr-1" />
          Habis
        </span>
      );
    }

    return (
      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700">
        <Zap className="w-3 h-3 mr-1" />
        Aktif
      </span>
    );
  };

  const calculateDiscount = (original: number, sale: number) => {
    return Math.round(((original - sale) / original) * 100);
  };

  const filteredFlashSales = flashSales.filter(item =>
    item.product_variant?.product?.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.product_variant?.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Group by product
  const groupedByProduct = filteredFlashSales.reduce((acc, item) => {
    const productId = item.product_variant?.product?.id || 'unknown';
    if (!acc[productId]) {
      acc[productId] = {
        product: item.product_variant?.product,
        items: [],
      };
    }
    acc[productId].items.push(item);
    return acc;
  }, {} as Record<string, { product?: Product; items: FlashSaleProduct[] }>);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="flex items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <span className="text-slate-600 dark:text-slate-400">Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Zap className="w-8 h-8 text-red-500" />
            Flash Sale
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">
            Kelola produk flash sale dengan diskon terbatas
          </p>
        </div>
        <button
          onClick={() => {
            setEditingId(null);
            setFormData(emptyForm);
            setSelectedProductId('');
            setVariants([]);
            setShowModal(true);
          }}
          className="flex items-center gap-2 px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg font-medium transition-colors"
        >
          <Plus className="w-5 h-5" />
          Tambah Flash Sale
        </button>
      </div>

      {/* Search */}
      <div className="mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder="Cari produk flash sale..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
          />
        </div>
      </div>

      {/* Flash Sale List */}
      <div className="space-y-4">
        {Object.entries(groupedByProduct).length === 0 ? (
          <div className="text-center py-12 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
            <Zap className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <p className="text-slate-500 dark:text-slate-400">Belum ada flash sale</p>
            <button
              onClick={() => setShowModal(true)}
              className="mt-4 text-red-500 hover:text-red-600 font-medium"
            >
              Tambah flash sale pertama
            </button>
          </div>
        ) : (
          Object.entries(groupedByProduct).map(([productId, group]) => (
            <div
              key={productId}
              className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden"
            >
              {/* Product Header */}
              <button
                onClick={() => toggleProductExpand(productId)}
                className="w-full flex items-center gap-4 p-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
              >
                <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-700 dark:to-gray-800 flex items-center justify-center overflow-hidden">
                  {group.product?.image ? (
                    <img
                      src={group.product.image}
                      alt={group.product.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Package className="w-6 h-6 text-slate-400" />
                  )}
                </div>
                <div className="flex-1 text-left">
                  <h3 className="font-semibold text-slate-900 dark:text-white">
                    {group.product?.name || 'Produk Tidak Dikenal'}
                  </h3>
                  <p className="text-sm text-slate-500">
                    {group.items.length} varian flash sale
                  </p>
                </div>
                {expandedProducts.has(productId) ? (
                  <ChevronDown className="w-5 h-5 text-slate-400" />
                ) : (
                  <ChevronRight className="w-5 h-5 text-slate-400" />
                )}
              </button>

              {/* Flash Sale Items */}
              {expandedProducts.has(productId) && (
                <div className="border-t border-slate-200 dark:border-slate-700">
                  {group.items.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 border-b border-slate-100 dark:border-slate-700/50 last:border-0 hover:bg-slate-50 dark:hover:bg-slate-700/30"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        {/* Variant Info */}
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <span className="font-medium text-slate-900 dark:text-white">
                              {item.product_variant?.name}
                            </span>
                            {getStatusBadge(item)}
                          </div>

                          {/* Price Info */}
                          <div className="flex items-center gap-4 text-sm">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-red-500">
                                {formatPrice(item.sale_price)}
                              </span>
                              <span className="text-slate-400 line-through">
                                {formatPrice(item.original_price)}
                              </span>
                              <span className="px-2 py-0.5 bg-red-100 text-red-700 rounded text-xs font-medium">
                                -{calculateDiscount(item.original_price, item.sale_price)}%
                              </span>
                            </div>
                          </div>

                          {/* Time & Stock */}
                          <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-slate-500">
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {new Date(item.start_time).toLocaleString('id-ID')} -
                              {new Date(item.end_time).toLocaleString('id-ID')}
                            </span>
                            <span className="flex items-center gap-1">
                              <TrendingDown className="w-3 h-3" />
                              {item.sold_count}/{item.stock_limit} terjual
                            </span>
                            <span>
                              Max {item.max_buy_per_user} per user
                            </span>
                          </div>

                          {/* Progress Bar */}
                          <div className="mt-2">
                            <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-red-500 to-orange-500 rounded-full transition-all"
                                style={{ width: `${(item.sold_count / item.stock_limit) * 100}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => toggleStatus(item.id, item.is_active)}
                            className={`p-2 rounded-lg transition-colors ${
                              item.is_active
                                ? 'bg-green-100 text-green-700 hover:bg-green-200'
                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                            title={item.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                          >
                            {item.is_active ? (
                              <Check className="w-4 h-4" />
                            ) : (
                              <X className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            onClick={() => handleEdit(item)}
                            className="p-2 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors"
                            title="Edit"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(item.id)}
                            className="p-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition-colors"
                            title="Hapus"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                {editingId ? 'Edit Flash Sale' : 'Tambah Flash Sale'}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Product Select */}
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Produk
                </label>
                <select
                  value={selectedProductId}
                  onChange={(e) => handleProductSelect(e.target.value)}
                  disabled={editingId !== null}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-red-500/30 focus:border-red-500 disabled:opacity-50"
                >
                  <option value="">Pilih produk</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Variant Select */}
              {variants.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Varian
                  </label>
                  <select
                    value={formData.product_variant_id}
                    onChange={(e) => handleVariantSelect(e.target.value)}
                    disabled={editingId !== null}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-red-500/30 focus:border-red-500 disabled:opacity-50"
                  >
                    <option value="">Pilih varian</option>
                    {variants.map((variant) => (
                      <option key={variant.id} value={variant.id}>
                        {variant.name} - {formatPrice(variant.price)} (Stok: {variant.stock})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Prices */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Harga Asli
                  </label>
                  <input
                    type="number"
                    value={formData.original_price}
                    onChange={(e) => setFormData(prev => ({ ...prev, original_price: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Harga Flash Sale
                  </label>
                  <input
                    type="number"
                    value={formData.sale_price}
                    onChange={(e) => setFormData(prev => ({ ...prev, sale_price: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                  />
                  {formData.sale_price > 0 && formData.original_price > 0 && (
                    <p className="text-xs text-red-500 mt-1">
                      Diskon {calculateDiscount(formData.original_price, formData.sale_price)}%
                    </p>
                  )}
                </div>
              </div>

              {/* Stock & Max Buy */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Limit Stok
                  </label>
                  <input
                    type="number"
                    value={formData.stock_limit}
                    onChange={(e) => setFormData(prev => ({ ...prev, stock_limit: Number(e.target.value) }))}
                    min="1"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Max Beli/User
                  </label>
                  <input
                    type="number"
                    value={formData.max_buy_per_user}
                    onChange={(e) => setFormData(prev => ({ ...prev, max_buy_per_user: Number(e.target.value) }))}
                    min="1"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                  />
                </div>
              </div>

              {/* Time Range */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Mulai
                  </label>
                  <input
                    type="datetime-local"
                    value={formData.start_time}
                    onChange={(e) => setFormData(prev => ({ ...prev, start_time: e.target.value }))}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Berakhir
                  </label>
                  <input
                    type="datetime-local"
                    value={formData.end_time}
                    onChange={(e) => setFormData(prev => ({ ...prev, end_time: e.target.value }))}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                  />
                </div>
              </div>

              {/* Active Toggle */}
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="is_active"
                  checked={formData.is_active}
                  onChange={(e) => setFormData(prev => ({ ...prev, is_active: e.target.checked }))}
                  className="w-4 h-4 rounded border-slate-300 text-red-500 focus:ring-red-500"
                />
                <label htmlFor="is_active" className="text-sm text-slate-700 dark:text-slate-300">
                  Aktifkan flash sale
                </label>
              </div>

              {/* Submit */}
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving || !formData.product_variant_id}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-red-500 hover:bg-red-600 text-white font-medium transition-colors disabled:opacity-50"
                >
                  {saving ? (
                    <span className="flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Menyimpan...
                    </span>
                  ) : editingId ? (
                    'Update'
                  ) : (
                    'Simpan'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
