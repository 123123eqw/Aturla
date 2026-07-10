import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { CheckCircle, ArrowLeft, Home, Receipt } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { formatPrice } from "@/data/products";
import { useTranslation } from 'react-i18next';

interface PaymentState {
  orderId: string;
  paymentType: string;
  grossAmount: number;
}

export default function PaymentSuccessPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [paymentData, setPaymentData] = useState<PaymentState | null>(null);

  useEffect(() => {
    const state = location.state as PaymentState;
    if (state) {
      setPaymentData(state);
    } else {
      // If no payment data, redirect to home
      navigate('/');
    }
  }, [location.state, navigate]);

  if (!paymentData) {
    return null;
  }

  return (
    <>
      <Helmet>
        <title>{t('payment.success.title')} | Zuxop Store</title>
        <meta name="description" content={t('payment.success.description')} />
      </Helmet>

      <Header />
      
      <main className="pt-20 pb-16 min-h-screen bg-gradient-to-br from-background via-background to-secondary/20">
        <div className="container max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Back Button */}
          <button
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-8"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('common.back')}
          </button>

          {/* Success Content */}
          <div className="text-center">
            {/* Success Icon */}
            <div className="inline-flex items-center justify-center w-20 h-20 bg-green-100 rounded-full mb-6">
              <CheckCircle className="w-10 h-10 text-green-600" />
            </div>

            {/* Success Message */}
            <h1 className="font-display text-3xl md:text-4xl font-bold text-foreground mb-4">
              {t('payment.success.heading')} <span className="text-green-600">{t('payment.success.headingHighlight')}</span>
            </h1>
            
            <p className="text-lg text-muted-foreground mb-8">
              {t('payment.success.description')}
            </p>

            {/* Order Details */}
            <div className="bg-card border border-card-border rounded-xl p-6 mb-8 text-left">
              <h2 className="font-display text-xl font-semibold text-foreground mb-4 flex items-center gap-2">
                <Receipt className="w-5 h-5" />
                {t('payment.success.orderDetails')}
              </h2>
              
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('payment.success.orderId')}:</span>
                  <span className="font-medium text-foreground">{paymentData.orderId}</span>
                </div>
                
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('payment.success.paymentMethod')}:</span>
                  <span className="font-medium text-foreground capitalize">
                    {paymentData.paymentType.replace('_', ' ')}
                  </span>
                </div>
                
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('payment.success.totalAmount')}:</span>
                  <span className="font-bold text-primary text-lg">
                    {formatPrice(paymentData.grossAmount)}
                  </span>
                </div>
              </div>
            </div>

            {/* Next Steps */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 mb-8">
              <h3 className="font-semibold text-blue-900 mb-3">{t('payment.success.whatNext')}</h3>
              <ul className="text-blue-800 space-y-2 text-left">
                <li className="flex items-start gap-2">
                  <span className="text-blue-600 mt-1">•</span>
                  <span>{t('payment.success.instruction1')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-blue-600 mt-1">•</span>
                  <span>{t('payment.success.instruction2')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-blue-600 mt-1">•</span>
                  <span>{t('payment.success.instruction3')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-blue-600 mt-1">•</span>
                  <span>{t('payment.success.instruction4')}</span>
                </li>
              </ul>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button
                onClick={() => navigate('/')}
                className="px-6 py-3 rounded-xl font-display font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-lg flex items-center justify-center gap-2"
              >
                <Home className="w-4 h-4" />
                {t('payment.success.backToShopping')}
              </button>
              
              <button
                onClick={() => window.location.href = `mailto:support@zuxop.com?subject=Order Inquiry - ${paymentData.orderId}`}
                className="px-6 py-3 rounded-xl font-display font-semibold bg-outline text-foreground hover:bg-outline/90 transition-colors border border-border"
              >
                {t('payment.success.contactSupport')}
              </button>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
