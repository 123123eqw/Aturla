import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, QrCode, MessageCircle, Clock, Copy, CheckCircle, Shield, Truck, Mail } from "lucide-react";
import { useTranslation } from 'react-i18next';
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { useStore } from "@/store/useStore";
import { formatPrice } from "@/data/products";
import QRISPaymentModal from "@/components/QRISPaymentModal";

interface LocationState {
  cart: Array<{
    productName: string;
    packageDuration: string;
    quantity: number;
    price: number;
    email: string;
    notes?: string;
  }>;
  discount: number;
  total: number;
  discountedTotal: number;
}

export default function CheckoutPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { clearCart } = useStore();

  // Get cart data from location state
  const state = location.state as LocationState;
  const [cart, setCart] = useState(state?.cart || []);
  const [discount] = useState(state?.discount || 0);
  const [total] = useState(state?.total || 0);
  const [discountedTotal] = useState(state?.discountedTotal || 0);

  // QRIS payment state
  const [showQRISModal, setShowQRISModal] = useState(false);
  const [copied, setCopied] = useState(false);

  // Redirect if no cart data
  useEffect(() => {
    if (!state || !state.cart || state.cart.length === 0) {
      navigate('/cart');
    }
  }, [state, navigate]);

  // WhatsApp order handler
  const handleWhatsAppOrder = () => {
    const waNumber = "628123456789"; // Replace with your actual number
    const items = cart
      .map((item) => {
        const notesLine = item.notes ? `\n  Notes: ${item.notes}` : "";
        return `• ${item.productName} (${item.packageDuration}) x${item.quantity} - ${formatPrice(item.price * item.quantity)}\n  Email: ${item.email}${notesLine}`;
      })
      .join("\n");
    const discountLine = discount > 0 ? `\n\nDiscount: -${formatPrice(discount)}` : "";
    const message = `Hello Zuxop Store,\n\nI want to order:\n\n${items}\n\nSubtotal: ${formatPrice(total)}${discountLine}\n\nTotal: ${formatPrice(discountedTotal)}\n\nPlease process my order.`;
    window.open(`https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`, "_blank");
  };

  // QRIS payment handlers
  const handleQRISPayment = () => {
    setShowQRISModal(true);
  };

  const handleQRISConfirm = () => {
    clearCart();
    setShowQRISModal(false);
    navigate('/products', { 
      replace: true,
      state: { 
        message: 'Order placed! Please send payment receipt to WhatsApp for verification.',
        type: 'success'
      } 
    });
  };

  // Copy order details
  const handleCopyOrderDetails = () => {
    const items = cart
      .map((item) => {
        const notesLine = item.notes ? `\n  Notes: ${item.notes}` : "";
        return `• ${item.productName} (${item.packageDuration}) x${item.quantity} - ${formatPrice(item.price * item.quantity)}\n  Email: ${item.email}${notesLine}`;
      })
      .join("\n");
    
    const discountLine = discount > 0 ? `\n\nDiscount: -${formatPrice(discount)}` : "";
    const orderDetails = `Order Details - Zuxop Store\n\n${items}\n\nSubtotal: ${formatPrice(total)}${discountLine}\n\nTotal: ${formatPrice(discountedTotal)}\n\nMerchant: Zuxop Store\nWhatsApp: https://wa.me/628123456789`;
    
    navigator.clipboard.writeText(orderDetails);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!state || !state.cart || state.cart.length === 0) {
    return null; // Will redirect
  }

  return (
    <>
      <Helmet>
        <title>Checkout – Zuxop Store</title>
        <meta name="description" content="Complete your order at Zuxop Store. Choose your preferred payment method." />
      </Helmet>
      <Header />
      
      <main className="pt-20 pb-16 min-h-screen bg-gradient-to-br from-background via-background to-secondary/20">
        <div className="container max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="mb-8">
            <button
              onClick={() => navigate('/cart')}
              className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors mb-4"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Cart
            </button>
            
            <div className="text-center">
              <h1 className="text-3xl font-bold text-gray-900 mb-2">Checkout</h1>
              <p className="text-gray-600">Complete your order and choose payment method</p>
            </div>
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            {/* Order Summary */}
            <div className="lg:col-span-2">
              <div className="bg-white rounded-2xl shadow-lg p-6 mb-6">
                <div className="flex items-center gap-2 mb-6">
                  <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                    <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                    </svg>
                  </div>
                  <h2 className="text-xl font-bold text-gray-900">Order Summary</h2>
                </div>

                <div className="space-y-4">
                  {cart.map((item, index) => (
                    <div key={index} className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center flex-shrink-0">
                          <span className="text-white font-bold text-sm">{index + 1}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <div className="flex-1">
                              <h4 className="font-semibold text-gray-900 text-sm leading-tight">
                                {item.productName}
                              </h4>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                  {item.packageDuration}
                                </span>
                                <span className="text-xs text-gray-500">
                                  ×{item.quantity}
                                </span>
                              </div>
                            </div>
                            <div className="text-right flex-shrink-0">
                              <div className="font-bold text-gray-900">
                                {formatPrice(item.price * item.quantity)}
                              </div>
                              <div className="text-xs text-gray-500">
                                {formatPrice(item.price)} each
                              </div>
                            </div>
                          </div>
                          
                          <div className="space-y-1">
                            <div className="flex items-center gap-1 text-xs text-gray-600">
                              <Mail className="w-3 h-3" />
                              <span className="truncate">{item.email}</span>
                            </div>
                            {item.notes && (
                              <div className="flex items-start gap-1 text-xs text-amber-600 bg-amber-50 rounded-lg p-2">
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
                </div>
              </div>

              {/* Delivery Information */}
              <div className="bg-white rounded-2xl shadow-lg p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Truck className="w-5 h-5 text-blue-600" />
                  <h2 className="text-xl font-bold text-gray-900">Delivery Information</h2>
                </div>
                
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg">
                    <Mail className="w-5 h-5 text-green-600" />
                    <div>
                      <div className="font-medium text-green-900">Digital Delivery</div>
                      <div className="text-sm text-green-700">Products will be delivered to your email after payment verification</div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-lg">
                    <Clock className="w-5 h-5 text-blue-600" />
                    <div>
                      <div className="font-medium text-blue-900">Processing Time</div>
                      <div className="text-sm text-blue-700">Orders are processed within 1-2 hours after payment confirmation</div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3 p-3 bg-purple-50 rounded-lg">
                    <Shield className="w-5 h-5 text-purple-600" />
                    <div>
                      <div className="font-medium text-purple-900">Secure Payment</div>
                      <div className="text-sm text-purple-700">Your payment information is protected and secure</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Payment Section */}
            <div className="lg:col-span-1">
              <div className="bg-white rounded-2xl shadow-lg p-6 sticky top-24">
                <h2 className="text-xl font-bold text-gray-900 mb-6">Payment Method</h2>
                
                {/* Price Summary */}
                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-4 mb-6">
                  <div className="space-y-2">
                    {total > discountedTotal && (
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-gray-600">Subtotal:</span>
                        <span className="font-medium">{formatPrice(total)}</span>
                      </div>
                    )}
                    {discount > 0 && (
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-gray-600">Discount:</span>
                        <span className="font-medium text-green-600">-{formatPrice(discount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center pt-2 border-t border-blue-200">
                      <span className="text-lg font-bold text-gray-900">Total:</span>
                      <span className="text-xl font-bold text-blue-600">{formatPrice(discountedTotal)}</span>
                    </div>
                  </div>
                </div>

                {/* Payment Methods */}
                <div className="space-y-3">
                  {/* QRIS Payment */}
                  <button
                    onClick={handleQRISPayment}
                    className="w-full px-4 py-3 rounded-xl font-display font-semibold bg-gradient-to-r from-blue-600 to-blue-700 text-white hover:from-blue-700 hover:to-blue-800 transition-all duration-200 shadow-lg flex items-center justify-center gap-2"
                  >
                    <QrCode className="w-4 h-4" />
                    Pay with QRIS
                  </button>
                  
                  {/* WhatsApp Order */}
                  <button
                    onClick={handleWhatsAppOrder}
                    className="w-full px-4 py-3 rounded-xl font-display font-semibold bg-green-600 text-white hover:bg-green-700 transition-colors shadow-lg flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Order via WhatsApp
                  </button>
                  
                  {/* Copy Order Details */}
                  <button
                    onClick={handleCopyOrderDetails}
                    className="w-full px-4 py-3 rounded-xl font-display font-semibold bg-gray-600 text-white hover:bg-gray-700 transition-colors shadow-lg flex items-center justify-center gap-2"
                  >
                    {copied ? (
                      <>
                        <CheckCircle className="w-4 h-4" />
                        Order Details Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        Copy Order Details
                      </>
                    )}
                  </button>
                </div>

                {/* Security Badge */}
                <div className="mt-6 pt-6 border-t border-gray-200">
                  <div className="flex items-center justify-center gap-2 text-sm text-gray-500">
                    <Shield className="w-4 h-4" />
                    <span>Secure Checkout</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
      
      <Footer />
      
      {/* QRIS Payment Modal */}
      <QRISPaymentModal
        isOpen={showQRISModal}
        onClose={() => setShowQRISModal(false)}
        amount={discountedTotal}
        merchantName="Zuxop Store"
        qrCodeUrl="/images/qris-code.png"
        onConfirm={handleQRISConfirm}
        cartItems={cart}
        discount={discount}
        total={total}
      />
    </>
  );
}
