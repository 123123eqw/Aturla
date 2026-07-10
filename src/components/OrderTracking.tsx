import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { 
  Search, 
  Truck, 
  CheckCircle, 
  Clock, 
  Package,
  AlertCircle,
  Loader2,
  ChevronRight,
  Copy,
  Check
} from "lucide-react";
import { useToast } from "@/shared/hooks";
import { cn } from "@/lib/utils";

interface OrderStatus {
  code: string;
  status: "pending" | "processing" | "completed" | "cancelled";
  product: string;
  amount: number;
  date: string;
  steps: Array<{
    title: string;
    description: string;
    time: string;
    completed: boolean;
    current: boolean;
  }>;
}

// Mock order data for demo
const MOCK_ORDERS: Record<string, OrderStatus> = {
  "ZXP-2026-0001": {
    code: "ZXP-2026-0001",
    status: "completed",
    product: "Netflix Premium 1 Bulan",
    amount: 45000,
    date: "2026-04-28T10:30:00",
    steps: [
      { title: "Pesanan Diterima", description: "Pembayaran berhasil diverifikasi", time: "10:30", completed: true, current: false },
      { title: "Diproses", description: "Order sedang diproses oleh sistem", time: "10:31", completed: true, current: false },
      { title: "Pengiriman", description: "Produk sedang dikirim ke akun Anda", time: "10:32", completed: true, current: false },
      { title: "Selesai", description: "Order berhasil dikirim", time: "10:33", completed: true, current: true },
    ],
  },
  "ZXP-2026-0002": {
    code: "ZXP-2026-0002",
    status: "processing",
    product: "Mobile Legends 172 Diamond",
    amount: 24000,
    date: "2026-04-28T14:15:00",
    steps: [
      { title: "Pesanan Diterima", description: "Pembayaran berhasil diverifikasi", time: "14:15", completed: true, current: false },
      { title: "Diproses", description: "Order sedang diproses oleh sistem", time: "14:16", completed: true, current: true },
      { title: "Pengiriman", description: "Produk sedang dikirim ke akun Anda", time: "-", completed: false, current: false },
      { title: "Selesai", description: "Order berhasil dikirim", time: "-", completed: false, current: false },
    ],
  },
};

interface OrderTrackingProps {
  variant?: "default" | "compact" | "page";
  className?: string;
  initialCode?: string;
}

export default function OrderTracking({
  variant = "default",
  className,
  initialCode = "",
}: OrderTrackingProps) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [orderCode, setOrderCode] = useState(initialCode);
  const [isSearching, setIsSearching] = useState(false);
  const [orderData, setOrderData] = useState<OrderStatus | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();

    if (!orderCode.trim()) {
      toast({
        title: "Kode pesanan diperlukan",
        description: "Silakan masukkan kode pesanan Anda",
        variant: "destructive",
      });
      return;
    }

    setIsSearching(true);

    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Check mock data or generate random status
    const mockOrder = MOCK_ORDERS[orderCode.toUpperCase()];
    
    if (mockOrder) {
      setOrderData(mockOrder);
    } else {
              // For demo, generate a random order based on code
              const randomStatuses: Array<"processing" | "completed"> = ["processing", "completed"];
              const randomStatus = randomStatuses[Math.floor(Math.random() * randomStatuses.length)];
              setOrderData({
                code: orderCode.toUpperCase(),
                status: randomStatus,
                product: "Produk Digital",
                amount: 50000,
                date: new Date().toISOString(),
                steps: [
                  { title: "Pesanan Diterima", description: "Pembayaran berhasil diverifikasi", time: "10:00", completed: true, current: false },
                  { title: "Diproses", description: "Order sedang diproses oleh sistem", time: "10:01", completed: true, current: randomStatus === "processing" },
                  { title: "Pengiriman", description: "Produk sedang dikirim", time: randomStatus === "completed" ? "10:02" : "-", completed: randomStatus === "completed", current: false },
                  { title: "Selesai", description: "Order berhasil dikirim", time: randomStatus === "completed" ? "10:03" : "-", completed: randomStatus === "completed", current: randomStatus === "completed" },
                ],
              });
    }

    setIsSearching(false);
  };

  const copyOrderCode = () => {
    navigator.clipboard.writeText(orderData?.code || "");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: "Kode pesanan disalin" });
  };

  const getStatusBadge = (status: string) => {
    const configs: Record<string, { color: string; icon: typeof Clock }> = {
      pending: { color: "bg-yellow-100 text-yellow-700", icon: Clock },
      processing: { color: "bg-blue-100 text-blue-700", icon: Loader2 },
      completed: { color: "bg-green-100 text-green-700", icon: CheckCircle },
      cancelled: { color: "bg-red-100 text-red-700", icon: AlertCircle },
    };
    const config = configs[status] || configs.pending;
    const Icon = config.icon;

    return (
      <Badge className={cn(config.color)}>
        <Icon className={cn("h-3 w-3 mr-1", status === "processing" && "animate-spin")} />
        {status === "pending" && "Menunggu"}
        {status === "processing" && "Diproses"}
        {status === "completed" && "Selesai"}
        {status === "cancelled" && "Dibatalkan"}
      </Badge>
    );
  };

  // Compact variant for dashboard
  if (variant === "compact") {
    return (
      <Card className={cn("border-0 shadow-none", className)}>
        <CardHeader className="px-0 pt-0">
          <CardTitle className="text-lg flex items-center gap-2">
            <Truck className="h-5 w-5 text-[#685AFF]" />
            Lacak Pesanan
          </CardTitle>
        </CardHeader>
        <CardContent className="px-0 pb-0">
          <form onSubmit={handleSearch} className="flex gap-2">
            <Input
              value={orderCode}
              onChange={(e) => setOrderCode(e.target.value)}
              placeholder="ZXP-2026-XXXX"
              className="flex-1"
            />
            <Button type="submit" disabled={isSearching} size="sm">
              {isSearching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    );
  }

  // Page variant - Full page
  if (variant === "page") {
    return (
      <div className={cn("max-w-2xl mx-auto", className)}>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-6 w-6 text-[#685AFF]" />
              Lacak Pesanan
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSearch} className="flex gap-3 mb-8">
              <Input
                value={orderCode}
                onChange={(e) => setOrderCode(e.target.value)}
                placeholder="Masukkan kode pesanan (contoh: ZXP-2026-0001)"
                className="flex-1 text-lg"
              />
              <Button 
                type="submit" 
                disabled={isSearching}
                className="bg-[#685AFF] hover:bg-[#574AE2]"
              >
                {isSearching ? (
                  <Loader2 className="h-5 w-5 animate-spin mr-2" />
                ) : (
                  <Search className="h-5 w-5 mr-2" />
                )}
                Cari
              </Button>
            </form>

            {orderData && (
              <div className="space-y-6">
                {/* Order Info */}
                <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <p className="text-sm text-gray-500">Kode Pesanan</p>
                      <div className="flex items-center gap-2">
                        <p className="font-mono font-bold text-lg">{orderData.code}</p>
                        <button
                          onClick={copyOrderCode}
                          className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
                        >
                          {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    {getStatusBadge(orderData.status)}
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-500">Produk</span>
                      <span className="font-medium">{orderData.product}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Total</span>
                      <span className="font-bold text-[#685AFF]">
                        Rp {orderData.amount.toLocaleString('id-ID')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Tanggal</span>
                      <span>{new Date(orderData.date).toLocaleDateString('id-ID')}</span>
                    </div>
                  </div>
                </div>

                {/* Tracking Steps */}
                <div className="space-y-0">
                  {orderData.steps.map((step, idx) => (
                    <div key={idx} className="flex gap-4">
                      <div className="flex flex-col items-center">
                        <div className={cn(
                          "w-10 h-10 rounded-full flex items-center justify-center",
                          step.completed ? "bg-emerald-500 text-white" : 
                          step.current ? "bg-[#685AFF] text-white" : "bg-gray-200 dark:bg-gray-700 text-gray-500"
                        )}>
                          {step.completed ? (
                            <CheckCircle className="h-5 w-5" />
                          ) : step.current ? (
                            <Loader2 className="h-5 w-5 animate-spin" />
                          ) : (
                            <Clock className="h-5 w-5" />
                          )}
                        </div>
                        {idx < orderData.steps.length - 1 && (
                          <div className={cn(
                            "w-0.5 h-12 mt-2",
                            step.completed ? "bg-emerald-500" : "bg-gray-200 dark:bg-gray-700"
                          )} />
                        )}
                      </div>
                      <div className={cn(
                        "flex-1 pb-8",
                        idx === orderData.steps.length - 1 && "pb-0"
                      )}>
                        <div className="flex items-start justify-between">
                          <div>
                            <h4 className={cn(
                              "font-semibold",
                              step.current && "text-[#685AFF]"
                            )}>
                              {step.title}
                            </h4>
                            <p className="text-sm text-gray-500">{step.description}</p>
                          </div>
                          <span className="text-sm text-gray-400 font-mono">{step.time}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Actions */}
                <div className="flex gap-3 pt-4 border-t">
                  <Button 
                    variant="outline" 
                    className="flex-1"
                    onClick={() => navigate(`/invoice/${orderData.code}`)}
                  >
                    Lihat Invoice
                  </Button>
                  <Button 
                    className="flex-1 bg-[#685AFF] hover:bg-[#574AE2]"
                    onClick={() => navigate('/contact')}
                  >
                    Butuh Bantuan?
                  </Button>
                </div>
              </div>
            )}

            {!orderData && !isSearching && orderCode && (
              <div className="text-center py-8">
                <AlertCircle className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500">Pesanan tidak ditemukan</p>
                <p className="text-sm text-gray-400 mt-1">
                  Pastikan kode pesanan yang dimasukkan benar
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // Default variant
  return (
    <div className={cn("w-full", className)}>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Truck className="h-5 w-5 text-[#685AFF]" />
            Lacak Pesanan
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSearch} className="space-y-4">
            <div className="flex gap-2">
              <Input
                value={orderCode}
                onChange={(e) => setOrderCode(e.target.value)}
                placeholder="Masukkan kode pesanan"
                className="flex-1"
              />
              <Button type="submit" disabled={isSearching}>
                {isSearching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
              </Button>
            </div>

            {orderData && (
              <div className="mt-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <p className="font-mono font-bold">{orderData.code}</p>
                    <p className="text-sm text-gray-500">{orderData.product}</p>
                  </div>
                  {getStatusBadge(orderData.status)}
                </div>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="w-full"
                  onClick={() => navigate(`/track/${orderData.code}`)}
                >
                  Lihat Detail
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
