import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Clock, ArrowLeft, Home, RefreshCw } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { useTranslation } from 'react-i18next';

interface PaymentState {
  orderId: string;
  paymentType: string;
}

export default function PaymentPendingPage() {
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

  const handleRefreshStatus = () => {
    // In a real implementation, you would check payment status
    // For now, just navigate to success page after a delay
    setTimeout(() => {
      navigate('/payment/success', {
        state: {
          orderId: paymentData.orderId,
          paymentType: paymentData.paymentType,
          grossAmount: 0, // This would come from actual payment data
        }
      });
    }, 2000);
  };

  return (
    <>
      <Helmet>
        <title>{t('payment.pending.title')} | Zuxop Store</title>
        <meta name="description" content={t('payment.pending.description')} />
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

          {/* Pending Content */}
          <div className="text-center">
            {/* Pending Icon */}
            <div className="inline-flex items-center justify-center w-20 h-20 bg-yellow-100 rounded-full mb-6">
              <Clock className="w-10 h-10 text-yellow-600" />
            </div>

            {/* Pending Message */}
            <h1 className="font-display text-3xl md:text-4xl font-bold text-foreground mb-4">
              {t('payment.pending.heading')} <span className="text-yellow-600">{t('payment.pending.headingHighlight')}</span>
            </h1>
            
            <p className="text-lg text-muted-foreground mb-8">
              {t('payment.pending.description')}
            </p>

            {/* Order Details */}
            <div className="bg-card border border-card-border rounded-xl p-6 mb-8 text-left">
              <h2 className="font-display text-xl font-semibold text-foreground mb-4">
                {t('payment.pending.orderInfo')}
              </h2>
              
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('payment.pending.orderId')}:</span>
                  <span className="font-medium text-foreground">{paymentData.orderId}</span>
                </div>
                
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('payment.pending.paymentMethod')}:</span>
                  <span className="font-medium text-foreground capitalize">
                    {paymentData.paymentType.replace('_', ' ')}
                  </span>
                </div>
                
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('payment.pending.status')}:</span>
                  <span className="font-medium text-yellow-600">{t('payment.pending.statusProcessing')}</span>
                </div>
              </div>
            </div>

            {/* Instructions */}
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-6 mb-8">
              <h3 className="font-semibold text-yellow-900 mb-3">{t('payment.pending.whatToDo')}</h3>
              <ul className="text-yellow-800 space-y-2 text-left">
                <li className="flex items-start gap-2">
                  <span className="text-yellow-600 mt-1">•</span>
                  <span>{t('payment.pending.instruction1')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-yellow-600 mt-1">•</span>
                  <span>{t('payment.pending.instruction2')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-yellow-600 mt-1">•</span>
                  <span>{t('payment.pending.instruction3')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-yellow-600 mt-1">•</span>
                  <span>{t('payment.pending.instruction4')}</span>
                </li>
              </ul>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button
                onClick={handleRefreshStatus}
                className="px-6 py-3 rounded-xl font-display font-semibold bg-yellow-600 text-white hover:bg-yellow-700 transition-colors shadow-lg flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                {t('payment.pending.checkStatus')}
              </button>
              
              <button
                onClick={() => navigate('/cart')}
                className="px-6 py-3 rounded-xl font-display font-semibold bg-outline text-foreground hover:bg-outline/90 transition-colors border border-border"
              >
                {t('payment.pending.backToCart')}
              </button>
              
              <button
                onClick={() => window.location.href = `mailto:support@zuxop.com?subject=Payment Inquiry - ${paymentData.orderId}`}
                className="px-6 py-3 rounded-xl font-display font-semibold bg-outline text-foreground hover:bg-outline/90 transition-colors border border-border"
              >
                {t('payment.pending.contactSupport')}
              </button>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
