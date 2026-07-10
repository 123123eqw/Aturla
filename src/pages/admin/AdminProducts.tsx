import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Plus,
  Search,
  Filter,
  Edit2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  X,
  RefreshCw,
  Package,
  Check,
  ChevronDown,
  Layers,
  FileText,
  Shield,
  Loader2,
  Pencil,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatPrice } from '@/shared/utils';
import { generateProductSEO } from '@/utils/seoGenerator';
import { sitemapService } from '@/services/sitemap.service';
import { useQueryClient } from '@tanstack/react-query';
import { invalidateCache } from '@/services/cached-api.service';

interface ProductVariant {
  id: string;
  product_id: string;
  name: string;
  price: number;
  cost_price: number; // Harga modal/pokok
  stock: number;
  sold_count: number; // For best sellers tracking
  is_active: boolean;
  cashback_type?: 'percentage' | 'fixed';
  cashback_value?: number;
  created_at: string;
}

interface Product {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  image: string | null;
  category: string;
  terms: string | null;
  warranty: string | null;
  price: number;
  original_price: number | null;
  stock: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  product_variants?: ProductVariant[];
}

interface ProductFormData {
  slug: string;
  name: string;
  description: string;
  image: string;
  category: string;
  terms: string;
  warranty: string;
}

interface VariantFormData {
  name: string;
  price: number;
  cost_price: number; // Harga modal/pokok
  original_price: number;
  stock: number;
  is_active: boolean;
  cashback_type: 'percentage' | 'fixed';
  cashback_value: number;
}

const emptyProductForm: ProductFormData = {
  slug: '',
  name: '',
  description: '',
  image: '',
  category: '',
  terms: '',
  warranty: '',
};

const emptyVariantForm: VariantFormData = {
  name: '',
  price: 0,
  cost_price: 0,
  original_price: 0,
  stock: 0,
  is_active: true,
  cashback_type: 'percentage',
  cashback_value: 0,
};

const resizeImage = (file: File): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 512;
          canvas.height = 512;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas context not available'));
            return;
          }

          const scale = Math.min(512 / img.width, 512 / img.height);
          const w = img.width * scale;
          const h = img.height * scale;
          const x = (512 - w) / 2;
          const y = (512 - h) / 2;

          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, 512, 512);
          ctx.drawImage(img, x, y, w, h);
          canvas.toBlob(blob => {
            if (blob) resolve(blob);
            else reject(new Error('Canvas to Blob conversion failed'));
          }, 'image/png');
        } catch (err) {
          reject(new Error(`Image processing error: ${err}`));
        }
      };
      img.onerror = () => {
        reject(new Error('Gagal memuat gambar. Pastikan file adalah gambar yang valid (PNG, JPG, WEBP).'));
      };
      img.src = reader.result as string;
    };
    reader.onerror = () => {
      reject(new Error('Gagal membaca file gambar.'));
    };
    reader.readAsDataURL(file);
  });
};

// Helper to clear all product caches
function clearAllProductCaches(queryClient: ReturnType<typeof useQueryClient>) {
  // Clear localStorage cache
  try {
    localStorage.removeItem('zuxop_products_cache');
    localStorage.removeItem('zuxop_products_cache_time');
  } catch {
    // Ignore localStorage errors
  }

  // Clear ALL React Query cache completely for products
  // Use exact: false to match all queries starting with ['products']
  queryClient.removeQueries({
    queryKey: ['products'],
    exact: false
  });

  // Also invalidate to trigger refetch
  queryClient.invalidateQueries({
    queryKey: ['products'],
    exact: false,
    refetchType: 'all'
  });

  // Force clear all cache entries that might contain products
  queryClient.clear();
}

export default function AdminProducts() {
  const queryClient = useQueryClient();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedProducts, setExpandedProducts] = useState<Set<string>>(new Set());

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const PAGE_SIZE = 100; // tampilkan semua produk — cukup untuk ratusan produk sebelum perlu paginasi

  // Product modal
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productForm, setProductForm] = useState<ProductFormData>(emptyProductForm);
  const [savingProduct, setSavingProduct] = useState(false);
  const [deletingProduct, setDeletingProduct] = useState<string | null>(null);
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [showGallery, setShowGallery] = useState(false);
  const [regeneratingSitemap, setRegeneratingSitemap] = useState(false);
  const [dbCategories, setDbCategories] = useState<string[]>([]);
  const [newCategoryInput, setNewCategoryInput] = useState('');

  // SEO Preview State
  const [seoPreview, setSeoPreview] = useState<{
    title: string;
    description: string;
    keywords: string;
  } | null>(null);

  // Variant modal
  const [showVariantModal, setShowVariantModal] = useState(false);
  const [editingVariant, setEditingVariant] = useState<ProductVariant | null>(null);
  const [variantProductId, setVariantProductId] = useState<string | null>(null);
  const [variantForm, setVariantForm] = useState<VariantFormData>(emptyVariantForm);
  const [savingVariant, setSavingVariant] = useState(false);
  const [deletingVariant, setDeletingVariant] = useState<string | null>(null);

  useEffect(() => {
    fetchProducts();
    fetchDbCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage]);

  const fetchDbCategories = async () => {
    try {
      const { data } = await supabase
        .from('categories')
        .select('name')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });
      if (data) {
        setDbCategories(data.map(c => c.name));
      }
    } catch (err) {
      console.error('Failed to fetch categories:', err);
    }
  };

  const handleCreateCategory = async () => {
    const name = newCategoryInput.trim();
    if (!name) return;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    try {
      // First check if category already exists (case-insensitive)
      const { data: existing } = await supabase
        .from('categories')
        .select('name')
        .ilike('name', name)
        .limit(1);

      if (existing && existing.length > 0) {
        // Category exists, just use it
        toast.info(`Kategori "${existing[0].name}" sudah ada, dipilih otomatis`);
        setDbCategories(prev => prev.includes(existing[0].name) ? prev : [...prev, existing[0].name]);
        setProductForm(prev => ({ ...prev, category: existing[0].name }));
        setNewCategoryInput('');
        return;
      }

      // Try to insert with unique slug handling
      let finalSlug = slug;
      const { data: slugCheck } = await supabase
        .from('categories')
        .select('slug')
        .eq('slug', slug)
        .limit(1);

      if (slugCheck && slugCheck.length > 0) {
        finalSlug = `${slug}-${Date.now().toString(36).slice(-4)}`;
      }

      const { error } = await supabase
        .from('categories')
        .insert({ name, slug: finalSlug, is_active: true, sort_order: dbCategories.length + 1 });

      if (error) throw error;

      toast.success(`Kategori "${name}" berhasil ditambahkan`);
      setDbCategories(prev => [...prev, name]);
      setProductForm(prev => ({ ...prev, category: name }));
      setNewCategoryInput('');
    } catch (err: any) {
      if (err?.code === '23505') {
        toast.error('Kategori dengan nama atau slug ini sudah ada');
        setProductForm(prev => ({ ...prev, category: name }));
      } else {
        console.error('Create category error:', err);
        toast.error(`Gagal membuat kategori: ${err.message || 'Unknown error'}`);
      }
    }
  };

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const from = (currentPage - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      // Separate count query to avoid PostgREST count inflation with resource embedding
      const [dataResult, countResult] = await Promise.all([
        supabase
          .from('products')
          .select(`*, product_variants (*)`)
          .order('created_at', { ascending: true })   // urutan upload (oldest first)
          .range(from, to),
        supabase
          .from('products')
          .select('id', { count: 'exact', head: true }),
      ]);

      if (dataResult.error) throw dataResult.error;
      if (countResult.error) throw countResult.error;

      const count = countResult.count || 0;
      setProducts(dataResult.data || []);
      setTotalCount(count);
      setHasMore(count > to + 1);
    } catch (err) {
      console.error('[AdminProducts] Error fetching products:', err);
      toast.error('Failed to load products');
    } finally {
      setLoading(false);
    }
  };

  const toggleExpand = (productId: string) => {
    setExpandedProducts(prev => {
      const newSet = new Set(prev);
      if (newSet.has(productId)) {
        newSet.delete(productId);
      } else {
        newSet.add(productId);
      }
      return newSet;
    });
  };

  // Product CRUD
  const openAddProductModal = () => {
    setEditingProduct(null);
    setProductForm(emptyProductForm);
    setSelectedImageFile(null);
    setPreviewImage(null);
    setShowGallery(false);
    setSeoPreview(null);
    setShowProductModal(true);
  };

  const openEditProductModal = (product: Product) => {
    setEditingProduct(product);
    setProductForm({
      slug: product.slug,
      name: product.name,
      description: product.description || '',
      image: product.image || '',
      category: product.category,
      terms: product.terms || '',
      warranty: product.warranty || '',
    });
    setSelectedImageFile(null);
    // Coba baca dari file yang tersedia, entah itu property 'image' atau 'logo' if backend uses 'logo'
    setPreviewImage(product.image || (product as any).logo || null);
    setShowGallery(false);
    setShowProductModal(true);
  };

  const closeProductModal = () => {
    setShowProductModal(false);
    setEditingProduct(null);
    setProductForm(emptyProductForm);
    setSelectedImageFile(null);
    setPreviewImage(null);
    setShowGallery(false);
    setSeoPreview(null);
  };

  const fetchGalleryImages = async () => {
    try {
      const { data, error } = await supabase.storage.from('Zuxop Produk').list('', {
        limit: 100,
        offset: 0,
        sortBy: { column: 'created_at', order: 'desc' }
      });

      if (error) {
        throw error;
      }

      if (data) {
        const urls = data
          .filter(file => file.name && file.name !== '.emptyFolderPlaceholder')
          .map(file => supabase.storage.from('Zuxop Produk').getPublicUrl(file.name).data.publicUrl);
        setGalleryImages(urls);
      }
    } catch (err: any) {
      toast.error(err.message || "Gagal mengambil galeri Supabase. Pastikan nama Bucket 'Zuxop Produk' benar dan Public/RLS diatur.");
    }
  };

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!productForm.slug || !productForm.name || !productForm.category) {
      toast.error('Please fill in all required fields (Slug, Name and Category)');
      return;
    }

    setSavingProduct(true);
    try {
      let finalImagePath = productForm.image;

      // Step 1: Upload image to Supabase Storage if selected
      if (selectedImageFile) {
        try {
          // Step 1a: Resize image
          let blob: Blob;
          try {
            blob = await resizeImage(selectedImageFile);
          } catch (resizeErr: any) {
            toast.error(`Gagal resize gambar: ${resizeErr?.message || 'Unknown error'}. Coba gunakan gambar lain.`, { duration: 10000 });
            setSavingProduct(false);
            return;
          }

          // Step 1b: Upload to Supabase Storage
          const safeName = selectedImageFile.name.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
          const filename = `${Date.now()}_${safeName}.png`;

          const { data: uploadData, error: uploadError } = await supabase.storage
            .from('Zuxop Produk')
            .upload(filename, blob, {
              contentType: 'image/png',
              cacheControl: '31536000',
              upsert: false
            });

          if (uploadError) {
            toast.error(`Upload gagal: ${uploadError.message || JSON.stringify(uploadError)}`, { duration: 10000 });
            setSavingProduct(false);
            return;
          }

          // Step 1c: Get public URL
          const { data: publicData } = supabase.storage
            .from('Zuxop Produk')
            .getPublicUrl(uploadData.path);

          finalImagePath = publicData.publicUrl;
          toast.success('Gambar berhasil diupload!');
        } catch (uploadErr: any) {
          const errMsg = uploadErr?.message || uploadErr?.toString() || 'Error tidak diketahui';
          toast.error(`Upload error: ${errMsg}`, { duration: 10000 });
          setSavingProduct(false);
          return;
        }
      }

      // Step 2: Prepare payload - only include columns that exist in DB
      const imageUrl = finalImagePath || null;
      const payload: Record<string, any> = {
        name: productForm.name,
        slug: productForm.slug,
        category: productForm.category,
        description: productForm.description || null,
        logo: imageUrl,
        image: imageUrl,
        terms: productForm.terms || null,
        warranty: productForm.warranty || null,
      };

      // Step 3: Insert or Update
      const savedProductSlug = productForm.slug;
      if (editingProduct) {
        const { data, error } = await supabase
          .from('products')
          .update(payload)
          .eq('id', editingProduct.id)
          .select();

        if (error) {
          throw new Error(`Gagal update produk: ${error.message} (code: ${error.code}, details: ${error.details})`);
        }
        toast.success('Product updated successfully');
      } else {
        const { data, error } = await supabase
          .from('products')
          .insert(payload)
          .select();

        if (error) {
          throw new Error(`Gagal simpan produk: ${error.message} (code: ${error.code}, details: ${error.details})`);
        }

        // Create a default variant for the new product so it appears in search
        if (data && data[0]?.id) {
          const { error: variantError } = await supabase
            .from('product_variants')
            .insert({
              product_id: data[0].id,
              name: 'Default',
              price: 0,
              stock: 0,
              is_active: true,
            });

          if (variantError) {
            console.warn('Failed to create default variant:', variantError);
            // Don't fail the whole operation if variant creation fails
          } else {
            toast.success('Produk dan variant default berhasil dibuat');
          }
        }

        toast.success('Product created successfully');
      }

      // Step 4: Regenerate sitemap untuk produk baru
      // Produk baru otomatis masuk ke sitemap
      await sitemapService.notifyNewProduct(savedProductSlug);
      toast.success('Sitemap updated - Produk akan muncul di search engine');

      // Step 5: Invalidate Redis cache agar data terbaru tersedia
      try {
        await invalidateCache('zuxop:products:*')
        if (savedProductSlug) {
          await invalidateCache(`zuxop:product:${savedProductSlug}`)
        }
      } catch {
        // Cache invalidation fail — jangan gagalkan save
      }

      // Step 6: Clear React Query and localStorage caches
      clearAllProductCaches(queryClient);

      // Step 7: Reload page to ensure fresh data across all tabs/windows
      toast.success('Halaman akan refresh dalam 2 detik untuk memuat data terbaru...');
      setTimeout(() => {
        window.location.reload();
      }, 2000);

      closeProductModal();
    } catch (error: any) {
      const msg = error?.message || error?.toString() || 'Unknown error';
      toast.error(msg, { duration: 8000 });
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {

    // Invalidate cache setelah delete
    try {
      await invalidateCache('zuxop:products:*')
      await invalidateCache(`zuxop:product:${product.slug}`)
    } catch {
      // Silent fail
    }

    // Clear React Query and localStorage caches
    clearAllProductCaches(queryClient);

    if (!confirm(`Are you sure you want to delete "${product.name}"?`)) {
      return;
    }

    setDeletingProduct(product.id);
    try {
      const { error } = await supabase.from('products').delete().eq('id', product.id);

      if (error) throw error;
      toast.success('Product deleted successfully');
      fetchProducts();
    } catch (error: any) {
      toast.error(error.message || 'Failed to delete product');
    } finally {
      setDeletingProduct(null);
    }
  };

  const toggleProductActive = async (product: Product) => {
    try {
      const { error } = await supabase
        .from('products')
        .update({ is_active: !product.is_active })
        .eq('id', product.id);

      if (error) throw error;
      toast.success(`Product ${product.is_active ? 'deactivated' : 'activated'}`);
      fetchProducts();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update product');
    }
  };

  // Variant CRUD
  const openAddVariantModal = (productId: string) => {
    setEditingVariant(null);
    setVariantProductId(productId);
    setVariantForm(emptyVariantForm);
    setShowVariantModal(true);
  };

  const openEditVariantModal = (variant: ProductVariant) => {
    setEditingVariant(variant);
    setVariantProductId(variant.product_id);
    setVariantForm({
      name: variant.name,
      price: variant.price,
      cost_price: (variant as any).cost_price || 0,
      original_price: (variant as any).original_price || 0,
      stock: variant.stock,
      is_active: variant.is_active,
      cashback_type: variant.cashback_type || 'percentage',
      cashback_value: variant.cashback_value || 0,
    });
    setShowVariantModal(true);
  };

  const closeVariantModal = () => {
    setShowVariantModal(false);
    setEditingVariant(null);
    setVariantProductId(null);
    setVariantForm(emptyVariantForm);
  };

  const handleVariantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!variantForm.name || !variantProductId) {
      toast.error('Please fill in variant name');
      return;
    }

    setSavingVariant(true);
    try {
      if (editingVariant) {
        const { error } = await supabase
          .from('product_variants')
          .update({
            name: variantForm.name,
            price: variantForm.price,
            cost_price: variantForm.cost_price,
            original_price: variantForm.original_price,
            stock: variantForm.stock,
            is_active: variantForm.is_active,
            cashback_type: variantForm.cashback_type,
            cashback_value: variantForm.cashback_value,
          })
          .eq('id', editingVariant.id);

        if (error) throw error;
        toast.success('Variant updated successfully');
      } else {
        const { error } = await supabase.from('product_variants').insert({
          product_id: variantProductId,
          name: variantForm.name,
          price: variantForm.price,
          cost_price: variantForm.cost_price,
          original_price: variantForm.original_price,
          stock: variantForm.stock,
          is_active: variantForm.is_active,
          cashback_type: variantForm.cashback_type,
          cashback_value: variantForm.cashback_value,
        });

        if (error) throw error;
        toast.success('Variant created successfully');
      }

      closeVariantModal();
      fetchProducts();
    } catch (error: any) {
      toast.error(error.message || 'Failed to save variant');
    } finally {
      setSavingVariant(false);
    }
  };

  const handleDeleteVariant = async (variant: ProductVariant) => {
    if (!confirm(`Are you sure you want to delete variant "${variant.name}"?`)) {
      return;
    }

    setDeletingVariant(variant.id);
    try {
      const { error } = await supabase.from('product_variants').delete().eq('id', variant.id);

      if (error) throw error;
      toast.success('Variant deleted successfully');
      fetchProducts();
    } catch (error: any) {
      toast.error(error.message || 'Failed to delete variant');
    } finally {
      setDeletingVariant(null);
    }
  };

  const toggleVariantActive = async (variant: ProductVariant) => {
    try {
      const { error } = await supabase
        .from('product_variants')
        .update({ is_active: !variant.is_active })
        .eq('id', variant.id);

      if (error) throw error;
      toast.success(`Variant ${variant.is_active ? 'deactivated' : 'activated'}`);
      fetchProducts();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update variant');
    }
  };

  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const uniqueCategories = Array.from(new Set(products.map(p => p.category))).sort();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder="Search products..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={async () => {
              try {
                // Clear React Query cache (frontend)
                queryClient.invalidateQueries({ queryKey: ['products'] });
                queryClient.invalidateQueries({ queryKey: ['admin-products'] });
                // Try to clear server cache (may fail if Redis not configured - that's OK)
                try { await invalidateCache('zuxop:products:*'); } catch (_e) { /* Redis not configured, skip */ }
                toast.success('Cache produk berhasil dihapus');
              } catch (err) {
                toast.error('Gagal menghapus cache');
              }
            }}
            className="flex items-center gap-2 px-4 py-2.5 bg-amber-100 text-amber-800 rounded-lg hover:bg-amber-200 transition-colors dark:bg-amber-900/30 dark:text-amber-200 dark:hover:bg-amber-900/50"
          >
            <RefreshCw className="w-5 h-5" />
            Clear Cache
          </button>
          <button
            onClick={async () => {
              setRegeneratingSitemap(true);
              try {
                const result = await sitemapService.regenerate();
                if (result.success) {
                  toast.success(result.message);
                } else {
                  toast.error(result.message);
                }
              } catch (error) {
                toast.error('Failed to regenerate sitemap');
              } finally {
                setRegeneratingSitemap(false);
              }
            }}
            disabled={regeneratingSitemap}
            className="flex items-center gap-2 px-4 py-2.5 bg-secondary text-secondary-foreground rounded-lg hover:bg-secondary/80 transition-colors disabled:opacity-50"
          >
            {regeneratingSitemap ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <RefreshCw className="w-5 h-5" />
            )}
            {regeneratingSitemap ? 'Updating...' : 'Regenerate Sitemap'}
          </button>
          <button
            onClick={openAddProductModal}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Add Product
          </button>
        </div>
      </div>

      {/* Products List */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">No products found</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredProducts.map((product) => {
              const isExpanded = expandedProducts.has(product.id);
              const variantCount = product.product_variants?.length || 0;

              return (
                <div key={product.id}>
                  {/* Product Row */}
                  <div className="flex items-center gap-4 p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    {/* Expand Button */}
                    <button
                      onClick={() => toggleExpand(product.id)}
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-5 h-5 text-slate-500" />
                      ) : (
                        <ChevronRight className="w-5 h-5 text-slate-500" />
                      )}
                    </button>

                    {/* Product Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-slate-900 dark:text-white truncate">
                          {product.name}
                        </p>
                        {variantCount > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400">
                            <Layers className="w-3 h-3" />
                            {variantCount} variants
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-500">{product.slug}</p>
                    </div>

                    {/* Category */}
                    <span className="hidden sm:inline-flex px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {product.category}
                    </span>

                    {/* Price */}
                    <div className="hidden md:block text-right">
                      <p className="font-medium text-slate-900 dark:text-white">
                        {formatPrice(product.price)}
                      </p>
                    </div>

                    {/* Stock */}
                    <span className={`hidden lg:inline-flex font-medium ${product.stock > 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {product.stock}
                    </span>

                    {/* Status */}
                    <button
                      onClick={() => toggleProductActive(product)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${product.is_active
                        ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                    >
                      {product.is_active ? (
                        <>
                          <Check className="w-3 h-3" />
                          Active
                        </>
                      ) : (
                        'Inactive'
                      )}
                    </button>

                    {/* Actions */}
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openAddVariantModal(product.id)}
                        className="p-2 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20 text-blue-600"
                        title="Add Variant"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openEditProductModal(product)}
                        className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400"
                        title="Edit Product"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteProduct(product)}
                        disabled={deletingProduct === product.id}
                        className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600 disabled:opacity-50"
                        title="Delete Product"
                      >
                        {deletingProduct === product.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Variants (Expanded) */}
                  {isExpanded && variantCount > 0 && (
                    <div className="bg-slate-50 dark:bg-slate-800/30 border-t border-slate-200 dark:border-slate-800">
                      <div className="px-4 py-2 text-xs font-medium text-slate-500 uppercase tracking-wider">
                        Variants
                      </div>
                      <div className="divide-y divide-slate-200 dark:divide-slate-700">
                        {product.product_variants?.map((variant) => (
                          <div
                            key={variant.id}
                            className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 px-4 py-3 pl-4 sm:pl-12 hover:bg-slate-100 dark:hover:bg-slate-800/50"
                          >
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-slate-800 dark:text-slate-200">
                                {variant.name}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 sm:gap-4">
                              <p className="font-medium text-slate-900 dark:text-white">
                                {formatPrice(variant.price)}
                              </p>
                              {(variant.cashback_value ?? 0) > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400">
                                  🔥 {variant.cashback_type === 'fixed'
                                    ? `${variant.cashback_value} Coin`
                                    : `Cashback ${variant.cashback_value}%`}
                                </span>
                              )}
                              <span className={`font-medium text-sm ${variant.stock > 0 ? 'text-green-600' : 'text-red-600'}`}>
                                Stock: {variant.stock}
                              </span>
                              <button
                                onClick={() => toggleVariantActive(variant)}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${variant.is_active
                                  ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                  }`}
                              >
                                {variant.is_active ? 'Active' : 'Inactive'}
                              </button>
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => openEditVariantModal(variant)}
                                  className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteVariant(variant)}
                                  disabled={deletingVariant === variant.id}
                                  className="p-1.5 rounded hover:bg-red-100 dark:hover:bg-red-900/30 text-red-600 disabled:opacity-50"
                                >
                                  {deletingVariant === variant.id ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Trash2 className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* No variants message */}
                  {isExpanded && variantCount === 0 && (
                    <div className="bg-slate-50 dark:bg-slate-800/30 border-t border-slate-200 dark:border-slate-800 px-4 py-6 text-center">
                      <p className="text-sm text-slate-500 mb-2">No variants for this product</p>
                      <button
                        onClick={() => openAddVariantModal(product.id)}
                        className="text-sm text-primary hover:underline"
                      >
                        + Add first variant
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pagination Controls */}
      {totalCount > PAGE_SIZE && (
        <div className="flex items-center justify-between px-4 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <div className="text-sm text-slate-500 dark:text-slate-400">
            Showing {((currentPage - 1) * PAGE_SIZE) + 1}-{Math.min(currentPage * PAGE_SIZE, totalCount)} of {totalCount} products
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1 || loading}
              className="px-3 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Previous
            </button>
            <span className="px-3 py-1.5 text-sm font-medium text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 rounded-lg">
              Page {currentPage}
            </span>
            <button
              onClick={() => setCurrentPage(p => p + 1)}
              disabled={!hasMore || loading}
              className="px-3 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Product Modal */}
      {showProductModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                {editingProduct ? 'Edit Product' : 'Add Product'}
              </h2>
              <button
                onClick={closeProductModal}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleProductSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Name *
                  </label>
                  <input
                    type="text"
                    value={productForm.name}
                    onChange={(e) => {
                      const newName = e.target.value;
                      // Auto-generate slug if not editing
                      const newSlug = !editingProduct
                        ? newName.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').substring(0, 50)
                        : productForm.slug;
                      setProductForm({ ...productForm, name: newName, slug: newSlug });

                      // Generate SEO preview
                      if (newName && productForm.category) {
                        const seo = generateProductSEO(newName, productForm.category);
                        setSeoPreview({
                          title: seo.title,
                          description: seo.description,
                          keywords: seo.keywords,
                        });
                      }
                    }}
                    className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                    required
                  />
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Slug *
                  </label>
                  <input
                    type="text"
                    value={productForm.slug}
                    onChange={(e) => setProductForm({ ...productForm, slug: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                    required
                  />
                </div>

                <div className="col-span-2 space-y-4 my-2 p-4 border border-slate-200 dark:border-slate-700 rounded-lg">
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Product Image / Logo
                  </label>
                  <div className="flex flex-col sm:flex-row gap-4 items-start">
                    <div className="w-24 h-24 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 flex items-center justify-center overflow-hidden shrink-0">
                      {(previewImage) ? (
                        <img src={previewImage} alt="Preview" className="w-full h-full object-contain" />
                      ) : (
                        <ImageIcon className="w-8 h-8 text-slate-300" />
                      )}
                    </div>

                    <div className="flex-1 space-y-3 w-full">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="file"
                          accept="image/*"
                          id="image_upload"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              setSelectedImageFile(file);
                              // Use FileReader for preview (data: URL is CSP-safe)
                              const reader = new FileReader();
                              reader.onload = () => setPreviewImage(reader.result as string);
                              reader.readAsDataURL(file);
                              setShowGallery(false);
                            }
                          }}
                        />
                        <label
                          htmlFor="image_upload"
                          className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium rounded-lg cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                        >
                          Upload Logo
                        </label>

                        <button
                          type="button"
                          onClick={async () => {
                            if (!showGallery) await fetchGalleryImages();
                            setShowGallery(!showGallery);
                          }}
                          className="px-4 py-2 border text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 text-sm font-medium rounded-lg cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                        >
                          {showGallery ? 'Hide Gallery' : 'Choose Existing'}
                        </button>
                      </div>

                      {showGallery && (
                        <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                          {galleryImages.length === 0 ? (
                            <p className="text-sm text-slate-500">Tidak ada gambar (.png) di Bucket Supabase Anda</p>
                          ) : (
                            <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto custom-scrollbar">
                              {galleryImages.map(img => (
                                <button
                                  key={img}
                                  type="button"
                                  onClick={() => {
                                    setSelectedImageFile(null);
                                    setPreviewImage(img);
                                    setProductForm({ ...productForm, image: img });
                                    setShowGallery(false);
                                  }}
                                  className={`w-12 h-12 border-2 rounded overflow-hidden ${previewImage === img ? 'border-primary' : 'border-transparent'} hover:opacity-80 transition`}
                                >
                                  <img src={img} alt="gallery" className="w-full h-full object-cover" />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="col-span-2">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category *
                  </label>
                  <select
                    value={productForm.category}
                    onChange={(e) => {
                      const newCategory = e.target.value;
                      if (newCategory === '__new__') return; // handled by input below
                      setProductForm({ ...productForm, category: newCategory });

                      // Regenerate SEO preview when category changes
                      if (productForm.name && newCategory) {
                        const seo = generateProductSEO(productForm.name, newCategory);
                        setSeoPreview({
                          title: seo.title,
                          description: seo.description,
                          keywords: seo.keywords,
                        });
                      }
                    }}
                    className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                    required
                  >
                    <option value="">-- Pilih Kategori --</option>
                    {dbCategories.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                    {/* Also show categories from existing products that aren't in DB */}
                    {uniqueCategories
                      .filter(cat => !dbCategories.includes(cat))
                      .map(cat => (
                        <option key={`existing-${cat}`} value={cat}>{cat} (dari produk)</option>
                      ))
                    }
                  </select>
                  {/* Add new category inline */}
                  <div className="flex gap-2 mt-2">
                    <input
                      type="text"
                      value={newCategoryInput}
                      onChange={(e) => setNewCategoryInput(e.target.value)}
                      placeholder="Atau tambah kategori baru..."
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-primary/20"
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleCreateCategory(); } }}
                    />
                    <button
                      type="button"
                      onClick={handleCreateCategory}
                      disabled={!newCategoryInput.trim()}
                      className="px-3 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      + Tambah
                    </button>
                  </div>
                </div>

                {/* SEO Preview Section */}
                {seoPreview && (
                  <div className="col-span-2 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                    <div className="flex items-center gap-2 mb-3">
                      <Search className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <h3 className="text-sm font-semibold text-blue-900 dark:text-blue-300">
                        SEO Preview (Auto-Generated)
                      </h3>
                    </div>

                    {/* Google Search Preview */}
                    <div className="bg-white dark:bg-slate-800 p-3 rounded border border-slate-200 dark:border-slate-700 mb-3">
                      <p className="text-xs text-green-700 dark:text-green-400 mb-0.5">
                        https://zuxop.com/product/{productForm.slug || '...'}
                      </p>
                      <p className="text-sm text-blue-700 dark:text-blue-400 font-medium line-clamp-1">
                        {seoPreview.title}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-0.5">
                        {seoPreview.description}
                      </p>
                    </div>

                    {/* Keywords */}
                    <div className="flex flex-wrap gap-1">
                      {seoPreview.keywords.split(',').slice(0, 8).map((kw, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 text-xs bg-blue-100 dark:bg-blue-800 text-blue-800 dark:text-blue-200 rounded-full"
                        >
                          {kw.trim()}
                        </span>
                      ))}
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 italic">
                      SEO akan diterapkan otomatis saat produk ditampilkan di halaman publik.
                    </p>
                  </div>
                )}



                <div className="col-span-2">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Description
                  </label>
                  <textarea
                    value={productForm.description}
                    onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                    rows={3}
                    className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none resize-none"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Syarat & Ketentuan Produk
                  </label>
                  <textarea
                    value={productForm.terms}
                    onChange={(e) => setProductForm({ ...productForm, terms: e.target.value })}
                    placeholder="Masukkan syarat dan ketentuan (satu per baris)"
                    rows={4}
                    className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none resize-none"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Ketentuan Garansi
                  </label>
                  <textarea
                    value={productForm.warranty}
                    onChange={(e) => setProductForm({ ...productForm, warranty: e.target.value })}
                    placeholder="Masukkan ketentuan garansi (satu per baris)"
                    rows={4}
                    className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none resize-none"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={closeProductModal}
                  className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {savingProduct ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    'Save Product'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Variant Modal */}
      {showVariantModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-md max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-800 flex-shrink-0">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                {editingVariant ? 'Edit Variant' : 'Add Variant'}
              </h2>
              <button
                onClick={closeVariantModal}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleVariantSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Variant Name *
                </label>
                <input
                  type="text"
                  value={variantForm.name}
                  onChange={(e) => setVariantForm({ ...variantForm, name: e.target.value })}
                  placeholder="e.g., 1 Month, Premium, etc."
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Price *
                </label>
                <input
                  type="number"
                  value={variantForm.price}
                  onChange={(e) => setVariantForm({ ...variantForm, price: Number(e.target.value) })}
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Harga Modal (Cost Price)
                </label>
                <input
                  type="number"
                  value={variantForm.cost_price}
                  onChange={(e) => setVariantForm({ ...variantForm, cost_price: Number(e.target.value) })}
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                />
                <p className="text-xs text-slate-500 mt-1">
                  Harga beli/pokok untuk kalkulasi profit margin
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Original Price (Display)
                </label>
                <input
                  type="number"
                  value={variantForm.original_price}
                  onChange={(e) => setVariantForm({ ...variantForm, original_price: Number(e.target.value) })}
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                />
                <p className="text-xs text-slate-500 mt-1">
                  Harga coret yang ditampilkan ke customer (opsional)
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Stock
                </label>
                <input
                  type="number"
                  value={variantForm.stock}
                  onChange={(e) => setVariantForm({ ...variantForm, stock: Number(e.target.value) })}
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                />
              </div>

              {/* Cashback Section */}
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4 space-y-3">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  🔥 Cashback (ZUX Coin)
                </label>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Cashback Type
                  </label>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="cashback_type"
                        value="percentage"
                        checked={variantForm.cashback_type === 'percentage'}
                        onChange={() => setVariantForm({ ...variantForm, cashback_type: 'percentage' })}
                        className="w-4 h-4 text-primary focus:ring-primary"
                      />
                      <span className="text-sm text-slate-700 dark:text-slate-300">Percentage (%)</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="cashback_type"
                        value="fixed"
                        checked={variantForm.cashback_type === 'fixed'}
                        onChange={() => setVariantForm({ ...variantForm, cashback_type: 'fixed' })}
                        className="w-4 h-4 text-primary focus:ring-primary"
                      />
                      <span className="text-sm text-slate-700 dark:text-slate-300">Fixed (Coin)</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Cashback Value
                  </label>
                  <input
                    type="number"
                    value={variantForm.cashback_value}
                    onChange={(e) => {
                      let val = Number(e.target.value);
                      if (val < 0) val = 0;
                      if (variantForm.cashback_type === 'percentage' && val > 100) val = 100;
                      setVariantForm({ ...variantForm, cashback_value: val });
                    }}
                    min={0}
                    max={variantForm.cashback_type === 'percentage' ? 100 : undefined}
                    className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                  />
                  <p className="text-xs text-slate-500 mt-1">
                    {variantForm.cashback_type === 'percentage'
                      ? `e.g. 5 = 5% dari harga (${variantForm.price > 0 ? `≈ ${Math.floor(variantForm.price * variantForm.cashback_value / 100)} coin` : ''})`
                      : `e.g. 300 = 300 coin per pembelian`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="variant_is_active"
                  checked={variantForm.is_active}
                  onChange={(e) => setVariantForm({ ...variantForm, is_active: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary"
                />
                <label htmlFor="variant_is_active" className="text-sm text-slate-700 dark:text-slate-300">
                  Active
                </label>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={closeVariantModal}
                  className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingVariant}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {savingVariant ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    'Save Variant'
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
