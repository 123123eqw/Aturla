import { useState, useEffect } from 'react';
import { X, Clock, Copy, CheckCircle } from 'lucide-react';
import { formatPrice } from '@/data/products';

interface QRISPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  amount: number;
  merchantName?: string;
  qrCodeUrl?: string;
  onConfirm?: () => void;
  cartItems?: Array<{
    productName: string;
    packageDuration: string;
    quantity: number;
    price: number;
    email: string;
    notes?: string;
  }>;
  discount?: number;
  total?: number;
  whatsappNumber?: string;
}

export default function QRISPaymentModal({ 
  isOpen, 
  onClose, 
  amount, 
  merchantName = 'Zuxop Store',
  qrCodeUrl = '/images/qris-code.png',
  onConfirm,
  cartItems = [],
  discount = 0,
  total = amount,
  whatsappNumber = ''
}: QRISPaymentModalProps) {
  const [copied, setCopied] = useState(false);
  const [countdown, setCountdown] = useState(900); // 15 minutes in seconds

  useEffect(() => {
    if (!isOpen) return;

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 0) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleCopyInstructions = async () => {
    try {
      // Format cart items for copy instructions
      const items = cartItems
        .map((item) => {
          const notesLine = item.notes ? `\n  Notes: ${item.notes}` : "";
          return `• ${item.productName} (${item.packageDuration}) x${item.quantity} - ${formatPrice(item.price * item.quantity)}${notesLine}`;
        })
        .join("\n");
      
      const discountLine = discount > 0 ? `\n\nDiscount: -${formatPrice(discount)}` : "";
      const subtotalLine = total > amount ? `\n\nSubtotal: ${formatPrice(total)}` : "";
      
      const instructions = `QRIS Payment Instructions:\n\n1. Scan QR code above with any banking app or e-wallet\n2. Enter amount: ${formatPrice(amount)}\n3. Confirm payment\n4. Save transaction receipt\n5. Send receipt to WhatsApp for verification\n\nOrder Details:\n${items}${subtotalLine}${discountLine}\n\nTotal: ${formatPrice(amount)}\n\nWhatsApp: https://wa.me/6285830277488\n\nMerchant: ${merchantName}`;
      
      // Try modern clipboard API first
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(instructions);
      } else {
        // Fallback for older browsers or non-secure contexts
        const textArea = document.createElement("textarea");
        textArea.value = instructions;
        textArea.style.position = "fixed";
        textArea.style.left = "-999999px";
        textArea.style.top = "-999999px";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        
        try {
          document.execCommand('copy');
        } catch (err) {
          console.error('Fallback: Oops, unable to copy', err);
          // Show alert as last resort
          alert('Unable to copy automatically. Please copy manually:\n\n' + instructions);
          return;
        }
        
        document.body.removeChild(textArea);
      }
      
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
      // Show alert as fallback
      const items = cartItems
        .map((item) => {
          const notesLine = item.notes ? `\n  Notes: ${item.notes}` : "";
          return `• ${item.productName} (${item.packageDuration}) x${item.quantity} - ${formatPrice(item.price * item.quantity)}${notesLine}`;
        })
        .join("\n");
      
      const discountLine = discount > 0 ? `\n\nDiscount: -${formatPrice(discount)}` : "";
      const subtotalLine = total > amount ? `\n\nSubtotal: ${formatPrice(total)}` : "";
      
      const instructions = `QRIS Payment Instructions:\n\n1. Scan QR code above with any banking app or e-wallet\n2. Enter amount: ${formatPrice(amount)}\n3. Confirm payment\n4. Save transaction receipt\n5. Send receipt to WhatsApp for verification\n\nOrder Details:\n${items}${subtotalLine}${discountLine}\n\nTotal: ${formatPrice(amount)}\n\nWhatsApp: https://wa.me/6285830277488\n\nMerchant: ${merchantName}`;
      
      alert('Unable to copy automatically. Please copy manually:\n\n' + instructions);
    }
  };

  const handleWhatsApp = () => {
    // Format cart items for WhatsApp message
    const items = cartItems
      .map((item) => {
        const notesLine = item.notes ? `\n  Notes: ${item.notes}` : "";
        return `• ${item.productName} (${item.packageDuration}) x${item.quantity} - ${formatPrice(item.price * item.quantity)}${notesLine}`;
      })
      .join("\n");
    
    const discountLine = discount > 0 ? `\n\nDiscount: -${formatPrice(discount)}` : "";
    const subtotalLine = total > amount ? `\n\nSubtotal: ${formatPrice(total)}` : "";
    
    const message = `Hello Zuxop Store,\n\nI have made a QRIS payment for:\n\n${items}${subtotalLine}${discountLine}\n\nTotal: ${formatPrice(amount)}\n\nMerchant: ${merchantName}\n\nTransaction receipt has been sent. Please verify and process my order.\n\nThank you!`;
    
    window.open(`https://wa.me/6285830277488?text=${encodeURIComponent(message)}`, '_blank');
  };

  const isExpired = countdown <= 0;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl max-w-md w-full p-6 relative max-h-[85vh] overflow-y-auto mt-16 scrollbar-hide">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
        >
          <X className="w-5 h-5 text-gray-600 dark:text-gray-300" />
        </button>

        {/* Header */}
        <div className="text-center mb-6">
          <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center mx-auto mb-3">
            <img src="/favicon.ico" alt="Zuxop Store" className="w-6 h-6" loading="lazy" decoding="async" width={24} height={24} />
          </div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Bayar dengan QRIS</h2>
          <p className="text-gray-600 dark:text-gray-400 text-sm mb-3">
            Scan dengan aplikasi banking atau e-wallet
          </p>
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl px-4 py-3 inline-block">
            <p className="text-sm opacity-90">Total Pembayaran</p>
            <p className="text-2xl font-bold">{formatPrice(amount)}</p>
          </div>
        </div>

        {/* QR Code */}
        <div className="text-center mb-6">
          <div className="relative inline-block">
            <img
              src={qrCodeUrl}
              alt="QRIS Payment Code"
              width={256}
              height={256}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className={`w-64 h-64 mx-auto rounded-lg border-2 border-gray-200 dark:border-gray-700 ${isExpired ? 'opacity-50 grayscale' : ''}`}
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTkyIiBoZWlnaHQ9IjE5MiIgdmlld0JveD0iMCAwIDE5MiAxOTIiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIxOTIiIGhlaWdodD0iMTkyIiBmaWxsPSIjRjNGNEY2Ii8+CjxwYXRoIGQ9Ik00OCA0OEg1NlY1Nkg0OFY0OFoiIGZpbGw9IndoaXRlIi8+CjxwYXRoIGQ9Ik00OCA2NEg1NlY3Mkg0OFY2NFoiIGZpbGw9IndoaXRlIi8+CjxwYXRoIGQ9Ik00OCA4MEg1NlY4OEg0OFY4MCIgZmlsbD0id2hpdGUiLz4KPCEtLT4KPC9zdmc+';
              }}
            />
            
            {/* Expired Overlay */}
            {isExpired && (
              <div className="absolute inset-0 bg-black/50 rounded-lg flex items-center justify-center">
                <div className="text-center text-white">
                  <Clock className="w-8 h-8 mx-auto mb-2" />
                  <p className="font-semibold">QR Code Expired</p>
                </div>
              </div>
            )}
          </div>
          
          {/* Timer */}
          <div className="mt-4">
            <div className={`text-2xl font-mono font-bold ${isExpired ? 'text-red-500' : 'text-blue-600'}`}>
              {formatTime(countdown)}
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {isExpired ? 'QR code has expired' : 'Time remaining'}
            </p>
          </div>
        </div>

        {/* Order Details */}
        {cartItems.length > 0 && (
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border border-blue-100 dark:border-blue-800 rounded-2xl p-5 mb-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
              </div>
              <h3 className="font-bold text-gray-900 dark:text-white text-lg">Ringkasan Pesanan</h3>
            </div>
            
            <div className="space-y-3">
              {cartItems.map((item, index) => (
                <div key={index} className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center flex-shrink-0">
                      <span className="text-white font-bold text-sm">{index + 1}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex-1">
                          <h4 className="font-semibold text-gray-900 dark:text-white text-sm leading-tight">
                            {item.productName}
                          </h4>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200">
                              {item.packageDuration}
                            </span>
                            <span className="text-xs text-gray-500 dark:text-gray-400">
                              ×{item.quantity}
                            </span>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <div className="font-bold text-gray-900 dark:text-white">
                            {formatPrice(item.price * item.quantity)}
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">
                            {formatPrice(item.price)} each
                          </div>
                        </div>
                      </div>
                      
                      <div className="space-y-1">
                        {item.notes && (
                          <div className="flex items-start gap-1 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 rounded-lg p-2">
                            <svg className="w-3 h-3 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                            <span className="italic">{item.notes}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              
              {/* Price Summary */}
              <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl p-4 text-white shadow-lg">
                <div className="space-y-2">
                  {whatsappNumber && (
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-blue-100">WhatsApp:</span>
                      <span className="font-medium">{whatsappNumber}</span>
                    </div>
                  )}
                  {total > amount && (
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-blue-100">Subtotal:</span>
                      <span className="font-medium">{formatPrice(total)}</span>
                    </div>
                  )}
                  {discount > 0 && (
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-blue-100">Diskon:</span>
                      <span className="font-medium text-green-300">-{formatPrice(discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-blue-100">Biaya Layanan:</span>
                    <span className="font-medium text-green-300">GRATIS</span>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-blue-400">
                    <span className="text-lg font-bold">Total Pembayaran:</span>
                    <span className="text-xl font-bold">{formatPrice(amount)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Instructions */}
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 mb-6">
          <h3 className="font-semibold text-blue-900 dark:text-blue-300 mb-3">Cara Pembayaran:</h3>
          <ol className="text-sm text-blue-800 dark:text-blue-200 space-y-2">
            <li className="flex items-start gap-2">
              <span className="text-blue-600 dark:text-blue-400 mt-1">1.</span>
              <span>Buka aplikasi banking atau e-wallet (OVO, DANA, ShopeePay, dll)</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-600 dark:text-blue-400 mt-1">2.</span>
              <span>Scan QR code di atas</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-600 dark:text-blue-400 mt-1">3.</span>
              <span>Masukkan jumlah yang tepat: {formatPrice(amount)}</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-600 dark:text-blue-400 mt-1">4.</span>
              <span>Konfirmasi pembayaran dan simpan bukti pembayaran</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-600 mt-1">5.</span>
              <span>Kirim bukti pembayaran ke WhatsApp untuk verifikasi</span>
            </li>
          </ol>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3">
          <button
            onClick={handleCopyInstructions}
            className="w-full px-4 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
          >
            {copied ? (
              <>
                <CheckCircle className="w-4 h-4" />
                Instructions Copied!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Salin Instruksi Pembayaran
              </>
            )}
          </button>
          
          <button
            onClick={handleWhatsApp}
            className="w-full px-4 py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors"
          >
            Kirim Bukti ke WhatsApp
          </button>
          
          {isExpired && (
            <button
              onClick={() => window.location.reload()}
              className="w-full px-4 py-3 bg-gray-600 text-white rounded-lg font-medium hover:bg-gray-700 transition-colors"
            >
              Generate New QR Code
            </button>
          )}
        </div>

        {/* Important Note */}
        <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <p className="text-sm text-yellow-800">
            <strong>Penting:</strong> Silakan simpan bukti pembayaran Anda dan kirim ke WhatsApp untuk verifikasi pesanan. Pesanan Anda akan diproses setelah konfirmasi pembayaran.
          </p>
        </div>
      </div>
    </div>
  );
}
