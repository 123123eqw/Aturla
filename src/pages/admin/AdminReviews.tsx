import { useEffect, useState } from 'react';
import { reviewsService, Review } from '@/services/reviewsService';
import { useToast } from '@/shared/hooks';
import {
  CheckCircle,
  XCircle,
  Star,
  User,
  Mail,
  Clock,
  Filter,
  RefreshCw,
  Search,
  Trash2,
  MessageSquare,
  ExternalLink,
  Eye,
  EyeOff,
  Check,
  X,
} from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Input } from '@/shared/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Link } from 'react-router-dom';

interface ReviewWithProduct extends Review {
  product_name?: string;
  product_slug?: string;
  reviewer_type?: 'authenticated' | 'anonymous';
}

interface ReviewStats {
  total: number;
  approved: number;
  pending: number;
  today: number;
}

export default function AdminReviews() {
  const { toast } = useToast();
  const [reviews, setReviews] = useState<ReviewWithProduct[]>([]);
  const [stats, setStats] = useState<ReviewStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReview, setSelectedReview] = useState<ReviewWithProduct | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [processing, setProcessing] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [reviewsData, statsData] = await Promise.all([
        reviewsService.getAllReviews({ status: activeTab as 'approved' | 'pending' | 'all', limit: 100 }),
        reviewsService.getReviewStatsForAdmin(),
      ]);
      setReviews(reviewsData.reviews as ReviewWithProduct[]);
      setStats(statsData);
    } catch (error: any) {
      console.error('Error fetching reviews:', error);
      toast({
        title: 'Error',
        description: error.message || 'Gagal memuat data review',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const handleApprove = async (reviewId: string) => {
    try {
      setProcessing(reviewId);
      await reviewsService.approveReview(reviewId);
      toast({
        title: 'Review Disetujui',
        description: 'Review telah berhasil disetujui dan akan ditampilkan di halaman produk.',
      });
      await fetchData();
    } catch (error: any) {
      console.error('Error approving review:', error);
      toast({
        title: 'Gagal Menyetujui',
        description: error.message || 'Terjadi kesalahan saat menyetujui review.',
        variant: 'destructive',
      });
    } finally {
      setProcessing(null);
    }
  };

  const handleReject = async (reviewId: string) => {
    try {
      setProcessing(reviewId);
      await reviewsService.rejectReview(reviewId);
      toast({
        title: 'Review Ditolak',
        description: 'Review telah dihapus.',
      });
      setShowDeleteDialog(false);
      setSelectedReview(null);
      await fetchData();
    } catch (error: any) {
      console.error('Error rejecting review:', error);
      toast({
        title: 'Gagal Menolak',
        description: error.message || 'Terjadi kesalahan saat menolak review.',
        variant: 'destructive',
      });
    } finally {
      setProcessing(null);
    }
  };

  const filteredReviews = reviews.filter(
    (review) =>
      review.comment?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      review.user_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      review.title?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const StarRating = ({ rating }: { rating: number }) => (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`w-4 h-4 ${
            star <= rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'
          }`}
        />
      ))}
    </div>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Review Management</h1>
          <p className="text-muted-foreground">Kelola review produk dari pelanggan</p>
        </div>
        <Button onClick={fetchData} variant="outline" className="gap-2">
          <RefreshCw className="w-4 h-4" />
          Refresh
        </Button>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-blue-500" />
                <span className="text-sm text-muted-foreground">Total Review</span>
              </div>
              <p className="text-2xl font-bold mt-2">{stats.total}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-500" />
                <span className="text-sm text-muted-foreground">Disetujui</span>
              </div>
              <p className="text-2xl font-bold mt-2">{stats.approved}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-yellow-500" />
                <span className="text-sm text-muted-foreground">Pending</span>
              </div>
              <p className="text-2xl font-bold mt-2">{stats.pending}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <Star className="w-5 h-5 text-purple-500" />
                <span className="text-sm text-muted-foreground">Hari Ini</span>
              </div>
              <p className="text-2xl font-bold mt-2">{stats.today}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Reviews List */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5" />
              Daftar Review
            </CardTitle>
            <div className="flex items-center gap-2 ml-auto">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Cari review..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 w-64"
                />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="mb-4">
              <TabsTrigger value="pending" className="gap-2">
                <Clock className="w-4 h-4" />
                Pending
                {stats?.pending > 0 && (
                  <Badge variant="secondary" className="ml-1">
                    {stats.pending}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="approved" className="gap-2">
                <CheckCircle className="w-4 h-4" />
                Disetujui
              </TabsTrigger>
              <TabsTrigger value="all" className="gap-2">
                <Filter className="w-4 h-4" />
                Semua
              </TabsTrigger>
            </TabsList>

            <TabsContent value={activeTab} className="mt-0">
              {filteredReviews.length === 0 ? (
                <div className="text-center py-12">
                  <MessageSquare className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
                  <p className="text-muted-foreground">
                    {activeTab === 'pending'
                      ? 'Tidak ada review pending'
                      : activeTab === 'approved'
                      ? 'Belum ada review yang disetujui'
                      : 'Belum ada review'}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredReviews.map((review) => (
                    <div
                      key={review.id}
                      className="border rounded-lg p-4 hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex flex-col md:flex-row md:items-start gap-4">
                        {/* Rating & Product */}
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <StarRating rating={review.rating} />
                            <Badge
                              variant={review.is_approved ? 'default' : 'secondary'}
                              className="text-xs"
                            >
                              {review.is_approved ? (
                                <>
                                  <Eye className="w-3 h-3 mr-1" /> Tampil
                                </>
                              ) : (
                                <>
                                  <EyeOff className="w-3 h-3 mr-1" /> Pending
                                </>
                              )}
                            </Badge>
                            {!review.user_id && (
                              <Badge variant="outline" className="text-xs">
                                <User className="w-3 h-3 mr-1" /> Anonymous
                              </Badge>
                            )}
                            {review.is_verified_purchase && (
                              <Badge variant="outline" className="text-xs text-green-600 border-green-200">
                                <Check className="w-3 h-3 mr-1" /> Verified Purchase
                              </Badge>
                            )}
                          </div>

                          {review.title && (
                            <h4 className="font-semibold mb-1">{review.title}</h4>
                          )}
                          <p className="text-muted-foreground text-sm mb-3">
                            {review.comment}
                          </p>

                          {/* Reviewer Info */}
                          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <User className="w-4 h-4" />
                              {review.user_name}
                            </div>
                            {review.user_email && (
                              <div className="flex items-center gap-1">
                                <Mail className="w-4 h-4" />
                                {review.user_email}
                              </div>
                            )}
                            <div className="flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              {new Date(review.created_at).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2">
                          {!review.is_approved && (
                            <Button
                              size="sm"
                              className="gap-2"
                              onClick={() => handleApprove(review.id)}
                              disabled={processing === review.id}
                            >
                              {processing === review.id ? (
                                <RefreshCw className="w-4 h-4 animate-spin" />
                              ) : (
                                <Check className="w-4 h-4" />
                              )}
                              Setujui
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="destructive"
                            className="gap-2"
                            onClick={() => {
                              setSelectedReview(review);
                              setShowDeleteDialog(true);
                            }}
                            disabled={processing === review.id}
                          >
                            <Trash2 className="w-4 h-4" />
                            Hapus
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Konfirmasi Penolakan</DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin menolak dan menghapus review ini? Tindakan ini tidak dapat dibatalkan.
            </DialogDescription>
          </DialogHeader>
          {selectedReview && (
            <div className="bg-muted p-4 rounded-lg my-4">
              <div className="flex items-center gap-2 mb-2">
                <StarRating rating={selectedReview.rating} />
              </div>
              <p className="text-sm text-muted-foreground">
                "{selectedReview.comment}"
              </p>
              <p className="text-sm mt-2">— {selectedReview.user_name}</p>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowDeleteDialog(false);
                setSelectedReview(null);
              }}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => selectedReview && handleReject(selectedReview.id)}
              disabled={processing === selectedReview?.id}
            >
              {processing === selectedReview?.id ? (
                <RefreshCw className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <X className="w-4 h-4 mr-2" />
              )}
              Tolak & Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
