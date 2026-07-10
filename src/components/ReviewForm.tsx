import { useState, useEffect } from "react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { Label } from "@/shared/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { StarRating } from "./StarRating";
import { reviewsService, CreateReviewInput } from "@/services/reviewsService";
import { useToast } from "@/shared/hooks";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabase";
import { Send, Star, LogIn } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface ReviewFormProps {
  productId: string;
  productName: string;
  onReviewSubmitted?: () => void;
  existingReview?: {
    id: string;
    rating: number;
    title?: string;
    comment: string;
  } | null;
}

export default function ReviewForm({
  productId,
  productName,
  onReviewSubmitted,
  existingReview,
}: ReviewFormProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    rating: existingReview?.rating || 0,
    title: existingReview?.title || "",
    comment: existingReview?.comment || "",
    userName: "",
    userEmail: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Populate user data when logged in
  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        userName: user.user_metadata?.full_name || user.email?.split('@')[0] || '',
        userEmail: user.email || '',
      }));
    }
  }, [user]);

  const isLoggedIn = !!user;

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (formData.rating === 0) {
      newErrors.rating = "Silakan pilih rating";
    }
    if (!formData.comment.trim()) {
      newErrors.comment = "Silakan tulis review Anda";
    }
    if (formData.comment.trim().length < 10) {
      newErrors.comment = "Review minimal 10 karakter";
    }
    // Only validate name/email for anonymous users
    if (!isLoggedIn && !formData.userName.trim()) {
      newErrors.userName = "Silakan masukkan nama Anda";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Redirect to login if not logged in
    if (!isLoggedIn) {
      toast({
        title: "Login Diperlukan",
        description: "Silakan login terlebih dahulu untuk menulis review.",
        variant: "destructive",
      });
      navigate("/login", { state: { from: window.location.pathname } });
      return;
    }

    if (!validateForm()) {
      toast({
        title: "Form tidak valid",
        description: "Silakan periksa kembali form Anda",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const reviewData: CreateReviewInput = {
        product_id: productId,
        user_name: formData.userName.trim(),
        user_email: formData.userEmail.trim() || undefined,
        rating: formData.rating,
        title: formData.title.trim() || undefined,
        comment: formData.comment.trim(),
        user_id: user?.id || null, // Pass user_id from useAuth() to avoid race condition
      };

      if (existingReview) {
        await reviewsService.updateReview(existingReview.id, reviewData);
        toast({
          title: "Review diperbarui!",
          description: "Terima kasih telah memperbarui review Anda. Perubahan akan ditampilkan setelah moderasi admin.",
        });
      } else {
        await reviewsService.createReview(reviewData);
        toast({
          title: "Review terkirim!",
          description: "Terima kasih atas review Anda. Review akan ditampilkan setelah disetujui oleh admin.",
        });
      }

      // Reset form
      setFormData({
        rating: 0,
        title: "",
        comment: "",
        userName: "",
        userEmail: "",
      });

      onReviewSubmitted?.();
    } catch (error: any) {
      console.error("Error submitting review:", error);
      toast({
        title: "Gagal mengirim review",
        description: error.message || "Terjadi kesalahan. Silakan coba lagi.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="border-2 border-[#685AFF]/20">
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Star className="h-5 w-5 text-[#685AFF]" />
          {existingReview ? "Edit Review" : "Tulis Review"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Rating */}
          <div className="space-y-2">
            <Label>
              Rating <span className="text-red-500">*</span>
            </Label>
            <div className="flex items-center gap-2">
              <StarRating
                rating={formData.rating}
                size="lg"
                interactive
                onChange={(rating) => setFormData({ ...formData, rating })}
              />
              <span className="text-sm text-gray-500">
                {formData.rating > 0 ? `${formData.rating} bintang` : "Pilih rating"}
              </span>
            </div>
            {errors.rating && (
              <p className="text-sm text-red-500">{errors.rating}</p>
            )}
          </div>

          {/* Login required message for anonymous users */}
          {!isLoggedIn && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
              <div className="flex items-start gap-3">
                <LogIn className="h-5 w-5 text-amber-600 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-amber-900">
                    Login Diperlukan
                  </p>
                  <p className="text-sm text-amber-700 mt-1">
                    Silakan login terlebih dahulu untuk menulis review produk ini.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-3 border-amber-300 text-amber-700 hover:bg-amber-100"
                    onClick={() => navigate("/login", { state: { from: window.location.pathname } })}
                  >
                    <LogIn className="h-4 w-4 mr-2" />
                    Login Sekarang
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Show user info for logged in users */}
          {isLoggedIn && (
            <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
              <p className="text-sm text-gray-600">
                Menulis review sebagai: <span className="font-medium text-gray-900">{formData.userName}</span>
                {formData.userEmail && (
                  <span className="text-gray-500"> ({formData.userEmail})</span>
                )}
              </p>
            </div>
          )}

          {/* Title (optional) */}
          <div className="space-y-2">
            <Label htmlFor="title">Judul Review (opsional)</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="Ringkasan singkat review Anda"
              disabled={isSubmitting}
            />
          </div>

          {/* Comment */}
          <div className="space-y-2">
            <Label htmlFor="comment">
              Review <span className="text-red-500">*</span>
            </Label>
            <Textarea
              id="comment"
              value={formData.comment}
              onChange={(e) => setFormData({ ...formData, comment: e.target.value })}
              placeholder={`Ceritakan pengalaman Anda dengan ${productName}...`}
              rows={4}
              disabled={isSubmitting}
            />
            {errors.comment && (
              <p className="text-sm text-red-500">{errors.comment}</p>
            )}
            <p className="text-xs text-gray-500">
              Minimal 10 karakter
            </p>
          </div>

          {/* Submit Button */}
          <Button
            type="submit"
            className="w-full bg-[#685AFF] hover:bg-[#574AE2]"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <span className="animate-spin mr-2">⏳</span>
                Mengirim...
              </>
            ) : (
              <>
                <Send className="h-4 w-4 mr-2" />
                {existingReview ? "Perbarui Review" : "Kirim Review"}
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
