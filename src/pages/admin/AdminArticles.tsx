import { useAuth } from '@/hooks/useAuth';
import { AdminGuard } from '@/components/PermissionGuard';
import { 
  FileText, Plus, Search, Edit2, Trash2, Eye, X, Save, 
  Image as ImageIcon, Calendar, Tag, Globe, CheckCircle, AlertCircle
} from 'lucide-react';
import { useState, useRef } from 'react';
import { articles as initialArticles, articleCategories, Article, createFAQ, GEO_TARGET } from '@/data/articles';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import { Textarea } from '@/shared/components/ui/textarea';
import { Badge } from '@/shared/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { Switch } from '@/shared/components/ui/switch';
import { useToast } from '@/shared/hooks';

export default function AdminArticles() {
  const { isAdmin } = useAuth();
  const { toast } = useToast();
  const [articles, setArticles] = useState<Article[]>(initialArticles);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingArticle, setEditingArticle] = useState<Article | null>(null);
  const [activeTab, setActiveTab] = useState('content');
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Form state
  const [formData, setFormData] = useState<Partial<Article>>({
    title: '',
    slug: '',
    description: '',
    content: '',
    image: '',
    category: articleCategories[0],
    tags: [],
    featured: false,
    author: 'Zuxop Editorial Team',
    metaKeywords: [],
  });
  const [tagInput, setTagInput] = useState('');
  const [keywordInput, setKeywordInput] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  const filteredArticles = articles.filter(article => {
    const matchesSearch = article.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         article.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || article.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const handleNewArticle = () => {
    setEditingArticle(null);
    setFormData({
      title: '',
      slug: '',
      description: '',
      content: '',
      image: '',
      category: articleCategories[0],
      tags: [],
      featured: false,
      author: 'Zuxop Editorial Team',
      date: new Date().toISOString().split('T')[0],
      metaKeywords: [],
    });
    setTagInput('');
    setKeywordInput('');
    setActiveTab('content');
    setIsModalOpen(true);
  };

  const handleEdit = (article: Article) => {
    setEditingArticle(article);
    setFormData({ ...article });
    setTagInput(article.tags?.join(', ') || '');
    setKeywordInput(article.metaKeywords?.join(', ') || '');
    setActiveTab('content');
    setIsModalOpen(true);
  };

  const handleDelete = (id: string) => {
    if (confirm('Apakah Anda yakin ingin menghapus artikel ini?')) {
      setArticles(articles.filter(a => a.id !== id));
      toast({ title: 'Artikel berhasil dihapus' });
    }
  };

  const generateSlug = (title: string) => {
    return title.toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .substring(0, 60);
  };

  const handleSave = () => {
    if (!formData.title || !formData.content) {
      toast({ 
        title: 'Error', 
        description: 'Judul dan konten wajib diisi',
        variant: 'destructive'
      });
      return;
    }

    const tagsArray = tagInput.split(',').map(t => t.trim()).filter(Boolean);
    const keywordsArray = keywordInput.split(',').map(k => k.trim()).filter(Boolean);
    
    const articleData: Article = {
      id: editingArticle?.id || Date.now().toString(),
      slug: formData.slug || generateSlug(formData.title || ''),
      title: formData.title || '',
      description: formData.description || '',
      content: formData.content || '',
      image: formData.image || 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?w=800',
      date: formData.date || new Date().toISOString().split('T')[0],
      category: formData.category || articleCategories[0],
      tags: tagsArray,
      featured: formData.featured || false,
      author: formData.author || 'Zuxop Editorial Team',
      readTime: Math.ceil((formData.content?.split(/\s+/).length || 0) / 200),
      metaKeywords: keywordsArray,
    };

    if (editingArticle) {
      setArticles(articles.map(a => a.id === editingArticle.id ? articleData : a));
      toast({ title: 'Artikel berhasil diupdate' });
    } else {
      setArticles([articleData, ...articles]);
      toast({ title: 'Artikel berhasil dibuat' });
    }
    setIsModalOpen(false);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    
    // Simulate upload - in production, upload to Supabase Storage
    const reader = new FileReader();
    reader.onloadend = () => {
      setFormData({ ...formData, image: reader.result as string });
      setIsUploading(false);
      toast({ title: 'Gambar berhasil diupload' });
    };
    reader.readAsDataURL(file);
  };

  const insertMarkdown = (syntax: string) => {
    const textarea = document.getElementById('content-editor') as HTMLTextAreaElement;
    if (!textarea) return;
    
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = formData.content || '';
    const before = text.substring(0, start);
    const after = text.substring(end);
    
    let insertion = syntax;
    if (syntax.includes('[]')) {
      insertion = syntax.replace('[]', '[Teks Link]');
    }
    
    const newContent = before + insertion + after;
    setFormData({ ...formData, content: newContent });
    
    setTimeout(() => {
      textarea.focus();
      const newCursor = start + insertion.length;
      textarea.setSelectionRange(newCursor, newCursor);
    }, 0);
  };

  return (
    <AdminGuard
      fallback={
        <div className="flex items-center justify-center h-64">
          <p className="text-red-500">Admin access required</p>
        </div>
      }
    >
      <div className="space-y-6 p-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileText className="w-6 h-6" />
            Manajemen Artikel
            <Badge variant="secondary">{articles.length} artikel</Badge>
          </h1>
          <Button onClick={handleNewArticle} className="gap-2">
            <Plus className="w-4 h-4" />
            Artikel Baru
          </Button>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Cari artikel..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger className="w-full sm:w-48">
              <SelectValue placeholder="Semua Kategori" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Kategori</SelectItem>
              {articleCategories.map(cat => (
                <SelectItem key={cat} value={cat}>{cat}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Articles Table */}
        <div className="bg-card rounded-xl border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium">Artikel</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Kategori</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Tanggal</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Status</th>
                  <th className="px-4 py-3 text-right text-sm font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredArticles.map((article) => (
                  <tr key={article.id} className="hover:bg-muted/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img 
                          src={article.image} 
                          alt={article.title}
                          className="w-12 h-12 rounded-lg object-cover"
                        />
                        <div className="min-w-0">
                          <p className="font-medium truncate max-w-xs">{article.title}</p>
                          <p className="text-sm text-muted-foreground truncate max-w-xs">
                            {article.slug}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{article.category}</Badge>
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {article.date}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        {article.featured && (
                          <Badge className="bg-primary text-primary-foreground">Featured</Badge>
                        )}
                        <Badge variant="secondary">Published</Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => window.open(`/article/${article.slug}`, '_blank')}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => handleEdit(article)}
                        >
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => handleDelete(article.id)}
                          className="text-red-500 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredArticles.length === 0 && (
            <div className="p-8 text-center text-muted-foreground">
              Tidak ada artikel yang ditemukan
            </div>
          )}
        </div>

        {/* Create/Edit Modal */}
        <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingArticle ? 'Edit Artikel' : 'Artikel Baru'}
              </DialogTitle>
            </DialogHeader>

            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="content">Konten</TabsTrigger>
                <TabsTrigger value="seo">SEO & Meta</TabsTrigger>
                <TabsTrigger value="settings">Pengaturan</TabsTrigger>
              </TabsList>

              {/* Content Tab */}
              <TabsContent value="content" className="space-y-4">
                {/* Image Upload */}
                <div className="space-y-2">
                  <Label>Gambar Utama</Label>
                  <div className="flex items-center gap-4">
                    {formData.image ? (
                      <div className="relative">
                        <img 
                          src={formData.image} 
                          alt="Preview" 
                          className="w-32 h-20 object-cover rounded-lg"
                        />
                        <Button
                          variant="destructive"
                          size="icon"
                          className="absolute -top-2 -right-2 w-6 h-6"
                          onClick={() => setFormData({ ...formData, image: '' })}
                        >
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    ) : (
                      <div 
                        className="w-32 h-20 bg-muted rounded-lg flex items-center justify-center cursor-pointer border-2 border-dashed border-muted-foreground/25 hover:border-primary"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        {isUploading ? (
                          <span className="text-xs">Uploading...</span>
                        ) : (
                          <ImageIcon className="w-6 h-6 text-muted-foreground" />
                        )}
                      </div>
                    )}
                    <div className="flex-1">
                      <Input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleImageUpload}
                      />
                      <Input
                        placeholder="Atau masukkan URL gambar"
                        value={formData.image}
                        onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                {/* Title */}
                <div className="space-y-2">
                  <Label>Judul Artikel</Label>
                  <Input
                    value={formData.title}
                    onChange={(e) => {
                      const title = e.target.value;
                      setFormData({ 
                        ...formData, 
                        title,
                        slug: formData.slug || generateSlug(title)
                      });
                    }}
                    placeholder="Masukkan judul artikel..."
                  />
                </div>

                {/* Slug */}
                <div className="space-y-2">
                  <Label>Slug URL</Label>
                  <Input
                    value={formData.slug}
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                    placeholder="judul-artikel-2026"
                  />
                </div>

                {/* Description */}
                <div className="space-y-2">
                  <Label>Deskripsi Singkat (Meta Description)</Label>
                  <Textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Deskripsi untuk SEO dan preview..."
                    rows={2}
                  />
                </div>

                {/* Markdown Toolbar */}
                <div className="space-y-2">
                  <Label>Konten (Markdown)</Label>
                  <div className="flex flex-wrap gap-1 p-2 bg-muted rounded-t-lg border">
                    <Button variant="ghost" size="sm" onClick={() => insertMarkdown('# ')}>H1</Button>
                    <Button variant="ghost" size="sm" onClick={() => insertMarkdown('## ')}>H2</Button>
                    <Button variant="ghost" size="sm" onClick={() => insertMarkdown('### ')}>H3</Button>
                    <div className="w-px h-6 bg-border mx-1" />
                    <Button variant="ghost" size="sm" onClick={() => insertMarkdown('**bold**')}>Bold</Button>
                    <Button variant="ghost" size="sm" onClick={() => insertMarkdown('*italic*')}>Italic</Button>
                    <Button variant="ghost" size="sm" onClick={() => insertMarkdown('[](url)')}>Link</Button>
                    <div className="w-px h-6 bg-border mx-1" />
                    <Button variant="ghost" size="sm" onClick={() => insertMarkdown('\n- ')}>List</Button>
                    <Button variant="ghost" size="sm" onClick={() => insertMarkdown('\n1. ')}>Number</Button>
                    <Button variant="ghost" size="sm" onClick={() => insertMarkdown('\n> ')}>Quote</Button>
                    <div className="w-px h-6 bg-border mx-1" />
                    <Button variant="ghost" size="sm" onClick={() => insertMarkdown('\n\n|  |  |\n|---|---|\n|  |  |')}>Table</Button>
                    <Button variant="ghost" size="sm" onClick={() => insertMarkdown('`code`')}>Code</Button>
                  </div>
                  <Textarea
                    id="content-editor"
                    value={formData.content}
                    onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                    placeholder="Tulis konten artikel dalam format Markdown..."
                    rows={15}
                    className="rounded-t-none font-mono text-sm"
                  />
                </div>
              </TabsContent>

              {/* SEO Tab */}
              <TabsContent value="seo" className="space-y-4">
                <div className="bg-muted/50 p-4 rounded-lg space-y-2">
                  <h4 className="font-medium flex items-center gap-2">
                    <Globe className="w-4 h-4" />
                    SEO Preview
                  </h4>
                  <div className="p-3 bg-white rounded border">
                    <p className="text-primary text-lg truncate">{formData.title || 'Judul Artikel'}</p>
                    <p className="text-green-600 text-sm">https://zuxop.com/article/{formData.slug || 'slug'}</p>
                    <p className="text-gray-600 text-sm line-clamp-2">
                      {formData.description || 'Deskripsi akan muncul di sini...'}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Meta Keywords (pisahkan dengan koma)</Label>
                  <Input
                    value={keywordInput}
                    onChange={(e) => setKeywordInput(e.target.value)}
                    placeholder="keyword1, keyword2, keyword3"
                  />
                  <p className="text-xs text-muted-foreground">
                    {keywordInput.split(',').filter(k => k.trim()).length} keywords
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>FAQ Items (untuk Rich Snippets)</Label>
                  <p className="text-xs text-muted-foreground">
                    FAQ akan otomatis dibuat dari konten yang mengandung Q: dan A:
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>Canonical URL</Label>
                  <Input
                    value={`https://zuxop.com/article/${formData.slug || 'slug'}`}
                    readOnly
                  />
                </div>
              </TabsContent>

              {/* Settings Tab */}
              <TabsContent value="settings" className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Kategori</Label>
                    <Select 
                      value={formData.category} 
                      onValueChange={(v) => setFormData({ ...formData, category: v })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {articleCategories.map(cat => (
                          <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Tanggal Publikasi</Label>
                    <Input
                      type="date"
                      value={formData.date}
                      onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Penulis</Label>
                  <Input
                    value={formData.author}
                    onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                    placeholder="Nama penulis"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Tags (pisahkan dengan koma)</Label>
                  <Input
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    placeholder="tag1, tag2, tag3"
                  />
                  <div className="flex flex-wrap gap-1 mt-2">
                    {tagInput.split(',').map((tag, i) => tag.trim() && (
                      <Badge key={i} variant="secondary">{tag.trim()}</Badge>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                  <div className="space-y-0.5">
                    <Label>Featured Article</Label>
                    <p className="text-sm text-muted-foreground">Tampilkan di halaman utama</p>
                  </div>
                  <Switch
                    checked={formData.featured}
                    onCheckedChange={(v) => setFormData({ ...formData, featured: v })}
                  />
                </div>

                <div className="bg-blue-50 p-4 rounded-lg">
                  <h4 className="font-medium flex items-center gap-2 text-blue-900">
                    <CheckCircle className="w-4 h-4" />
                    Geo Targeting (Auto)
                  </h4>
                  <p className="text-sm text-blue-700 mt-1">
                    Negara: {GEO_TARGET.country} | Bahasa: {GEO_TARGET.language} | 
                    Currency: {GEO_TARGET.currency}
                  </p>
                </div>
              </TabsContent>
            </Tabs>

            {/* Footer Actions */}
            <div className="flex justify-end gap-2 pt-4 border-t mt-4">
              <Button variant="outline" onClick={() => setIsModalOpen(false)}>
                Batal
              </Button>
              <Button onClick={handleSave} className="gap-2">
                <Save className="w-4 h-4" />
                {editingArticle ? 'Update Artikel' : 'Simpan Artikel'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AdminGuard>
  );
}
