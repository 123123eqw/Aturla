import { useState } from 'react';
import { formatPrice } from '@/data/products';
import {
  X, Copy, CheckCircle, ExternalLink, Zap, Shield, Clock,
  ChevronRight, MessageCircle,
} from 'lucide-react';
import { toast } from 'sonner';

// ─── Config ───────────────────────────────────────────────────────────────────
// Ganti dengan nomor WA dan alamat wallet kamu
const ADMIN_WHATSAPP = '6285830277488';

const CRYPTO_WALLETS: Record<string, { address: string; network: string; icon: string }[]> = {
  USDT: [
    { address: 'TYourUSDTTRC20AddressHere', network: 'TRC20 (Tron)', icon: '💲' },
    { address: '0xYourUSDTERC20AddressHere', network: 'ERC20 (Ethereum)', icon: '💲' },
    { address: '0xYourUSDTBEP20AddressHere', network: 'BEP20 (BSC)', icon: '💲' },
  ],
  BTC: [
    { address: 'YourBitcoinAddressHere', network: 'Bitcoin Network', icon: '₿' },
  ],
  ETH: [
    { address: '0xYourEthereumAddressHere', network: 'ERC20 (Ethereum)', icon: 'Ξ' },
  ],
  USDC: [
    { address: '0xYourUSDCAddressHere', network: 'ERC20 (Ethereum)', icon: '💵' },
    { address: '0xYourUSDCBEP20AddressHere', network: 'BEP20 (BSC)', icon: '💵' },
  ],
};

const CRYPTO_OPTIONS = [
  { id: 'USDT', name: 'Tether USDT', icon: '💲', color: '#26a17b', recommended: true },
  { id: 'BTC', name: 'Bitcoin', icon: '₿', color: '#f7931a', recommended: false },
  { id: 'ETH', name: 'Ethereum', icon: 'Ξ', color: '#627eea', recommended: false },
  { id: 'USDC', name: 'USD Coin', icon: '💵', color: '#2775ca', recommended: false },
];

// ─── Props ────────────────────────────────────────────────────────────────────
interface CryptoPaymentModalProps {
  open: boolean;
  onClose: () => void;
  amount: number;                    // IDR amount
  invoiceCode?: string;
  customerName?: string;
  customerEmail?: string;
  mode: 'checkout' | 'topup';       // checkout = beli produk, topup = isi saldo
}

// ─── Component ────────────────────────────────────────────────────────────────
export function CryptoPaymentModal({
  open,
  onClose,
  amount,
  invoiceCode,
  customerName,
  customerEmail,
  mode,
}: CryptoPaymentModalProps) {
  const [step, setStep] = useState<'select' | 'detail'>('select');
  const [selectedCrypto, setSelectedCrypto] = useState('USDT');
  const [selectedWallet, setSelectedWallet] = useState(0);
  const [copied, setCopied] = useState<string | null>(null);

  if (!open) return null;

  const wallets = CRYPTO_WALLETS[selectedCrypto] || [];
  const wallet = wallets[selectedWallet];
  const crypto = CRYPTO_OPTIONS.find(c => c.id === selectedCrypto)!;

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopied(label);
    toast.success(`${label} disalin!`);
    setTimeout(() => setCopied(null), 2000);
  };

  // Build WhatsApp message
  const buildWAMessage = () => {
    const lines = [
      `Halo Admin Zuxop! 👋`,
      ``,
      mode === 'topup'
        ? `Saya ingin *Top Up Saldo* dengan Crypto:`
        : `Saya ingin *Bayar Pesanan* dengan Crypto:`,
      ``,
      `💰 Nominal: *${formatPrice(amount)}*`,
      `🪙 Crypto: *${selectedCrypto}*`,
      `🌐 Network: *${wallet?.network}*`,
      invoiceCode ? `📋 Invoice: *${invoiceCode}*` : '',
      customerName ? `👤 Nama: *${customerName}*` : '',
      customerEmail ? `📧 Email: *${customerEmail}*` : '',
      ``,
      `Saya sudah transfer ke alamat:`,
      `\`${wallet?.address}\``,
      ``,
      `Mohon dikonfirmasi. Terima kasih! 🙏`,
    ].filter(Boolean).join('\n');

    return encodeURIComponent(lines);
  };

  const openWhatsApp = () => {
    const msg = buildWAMessage();
    window.open(`https://wa.me/${ADMIN_WHATSAPP}?text=${msg}`, '_blank');
  };

  const handleClose = () => {
    setStep('select');
    setSelectedCrypto('USDT');
    setSelectedWallet(0);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden max-h-[95vh] flex flex-col">

        {/* Header */}
        <div className="relative bg-gradient-to-br from-[#685AFF] to-[#8B5CF6] p-5 text-white flex-shrink-0">
          <button
            onClick={handleClose}
            className="absolute top-4 right-4 w-8 h-8 bg-white/20 hover:bg-white/30 rounded-full flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center text-xl">
              🪙
            </div>
            <div>
              <h2 className="font-bold text-lg leading-tight">
                {mode === 'topup' ? 'Top Up dengan Crypto' : 'Bayar dengan Crypto'}
              </h2>
              <p className="text-white/70 text-xs">Aman · Cepat · Tanpa Perantara</p>
            </div>
          </div>

          {/* Amount */}
          <div className="bg-white/15 rounded-xl px-4 py-3">
            <p className="text-white/70 text-xs mb-0.5">
              {mode === 'topup' ? 'Nominal Top Up' : 'Total Pembayaran'}
            </p>
            <p className="text-2xl font-bold">{formatPrice(amount)}</p>
            {invoiceCode && (
              <p className="text-white/60 text-xs mt-0.5">Invoice: {invoiceCode}</p>
            )}
          </div>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto">
          {step === 'select' ? (
            <div className="p-5 space-y-5">
              {/* Copywriting */}
              <div className="bg-gradient-to-br from-violet-50 to-blue-50 dark:from-violet-900/20 dark:to-blue-900/20 rounded-2xl p-4 border border-violet-200 dark:border-violet-800">
                <p className="text-sm font-semibold text-violet-800 dark:text-violet-300 mb-2">
                  🚀 Kenapa bayar dengan Crypto?
                </p>
                <ul className="space-y-1.5 text-xs text-violet-700 dark:text-violet-400">
                  <li className="flex items-center gap-2"><CheckCircle className="w-3.5 h-3.5 flex-shrink-0" />Tidak perlu kartu kredit atau rekening bank</li>
                  <li className="flex items-center gap-2"><CheckCircle className="w-3.5 h-3.5 flex-shrink-0" />Privat & aman — langsung dari wallet kamu</li>
                  <li className="flex items-center gap-2"><CheckCircle className="w-3.5 h-3.5 flex-shrink-0" />Konfirmasi dalam 15–30 menit via WhatsApp</li>
                  <li className="flex items-center gap-2"><CheckCircle className="w-3.5 h-3.5 flex-shrink-0" />Diterima: USDT, BTC, ETH, USDC</li>
                </ul>
              </div>

              {/* Crypto Selection */}
              <div>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">
                  Pilih Cryptocurrency
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {CRYPTO_OPTIONS.map(c => (
                    <button
                      key={c.id}
                      onClick={() => { setSelectedCrypto(c.id); setSelectedWallet(0); }}
                      className={`relative p-3.5 rounded-xl border-2 text-left transition-all ${
                        selectedCrypto === c.id
                          ? 'border-[#685AFF] bg-[#685AFF]/5 shadow-sm'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      {c.recommended && (
                        <span className="absolute -top-2 -right-2 bg-emerald-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                          REKOMENDASI
                        </span>
                      )}
                      <span className="text-2xl block mb-1">{c.icon}</span>
                      <p className="font-bold text-sm text-slate-900 dark:text-white">{c.id}</p>
                      <p className="text-xs text-slate-400">{c.name}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Network Selection */}
              {wallets.length > 1 && (
                <div>
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Pilih Network
                  </p>
                  <div className="space-y-2">
                    {wallets.map((w, i) => (
                      <button
                        key={i}
                        onClick={() => setSelectedWallet(i)}
                        className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 transition-all text-left ${
                          selectedWallet === i
                            ? 'border-[#685AFF] bg-[#685AFF]/5'
                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold ${
                          selectedWallet === i ? 'bg-[#685AFF] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                        }`}>
                          {i + 1}
                        </div>
                        <div className="flex-1">
                          <p className="font-medium text-sm text-slate-900 dark:text-white">{w.network}</p>
                        </div>
                        {selectedWallet === i && <CheckCircle className="w-4 h-4 text-[#685AFF]" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Warning */}
              <div className="flex items-start gap-2.5 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-200 dark:border-amber-800">
                <span className="text-amber-500 text-base flex-shrink-0 mt-0.5">⚠️</span>
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  Pastikan memilih network yang benar. Mengirim ke network yang salah akan mengakibatkan kehilangan dana permanen.
                </p>
              </div>

              <button
                onClick={() => setStep('detail')}
                className="w-full py-3.5 bg-[#685AFF] hover:bg-[#574AE2] text-white font-semibold rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                Lihat Alamat Wallet <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="p-5 space-y-4">
              {/* Back */}
              <button
                onClick={() => setStep('select')}
                className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-colors"
              >
                ← Ganti Crypto/Network
              </button>

              {/* Selected crypto info */}
              <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <span className="text-2xl">{crypto.icon}</span>
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">{selectedCrypto}</p>
                  <p className="text-xs text-slate-400">{wallet?.network}</p>
                </div>
              </div>

              {/* Wallet Address */}
              <div>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Alamat Wallet Tujuan
                </p>
                <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-3 border border-slate-200 dark:border-slate-700">
                  <p className="text-xs text-slate-500 mb-2 font-medium">Kirim {selectedCrypto} ke alamat ini:</p>
                  <div className="flex items-start gap-2">
                    <code className="text-xs font-mono flex-1 break-all text-slate-800 dark:text-slate-200 leading-relaxed">
                      {wallet?.address}
                    </code>
                    <button
                      onClick={() => copyText(wallet?.address, 'Alamat wallet')}
                      className="flex-shrink-0 p-2 bg-[#685AFF]/10 hover:bg-[#685AFF]/20 text-[#685AFF] rounded-lg transition-colors"
                    >
                      {copied === 'Alamat wallet' ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Amount */}
              <div className="bg-[#685AFF]/5 border border-[#685AFF]/20 rounded-xl p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-500 mb-0.5">Nominal yang harus ditransfer</p>
                    <p className="font-bold text-lg text-[#685AFF]">{formatPrice(amount)}</p>
                    <p className="text-xs text-slate-400 mt-0.5">Setara dalam {selectedCrypto} sesuai kurs saat transfer</p>
                  </div>
                  <button
                    onClick={() => copyText(amount.toString(), 'Nominal')}
                    className="p-2 text-slate-400 hover:text-[#685AFF] transition-colors"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Steps */}
              <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">Langkah Pembayaran</p>
                <ol className="space-y-2.5">
                  {[
                    { step: '1', text: `Buka wallet crypto kamu (Trust Wallet, Binance, dll)` },
                    { step: '2', text: `Kirim ${selectedCrypto} ke alamat di atas via ${wallet?.network}` },
                    { step: '3', text: `Screenshot bukti transfer` },
                    { step: '4', text: `Klik tombol "Konfirmasi via WhatsApp" di bawah` },
                    { step: '5', text: `Admin akan memproses dalam 15–30 menit` },
                  ].map(item => (
                    <li key={item.step} className="flex items-start gap-3">
                      <span className="w-5 h-5 bg-[#685AFF] text-white text-xs font-bold rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                        {item.step}
                      </span>
                      <p className="text-sm text-slate-600 dark:text-slate-400">{item.text}</p>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Trust badges */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { icon: Shield, label: 'Aman & Terenkripsi' },
                  { icon: Clock, label: 'Proses 15-30 Menit' },
                  { icon: Zap, label: 'Tanpa Biaya Tambahan' },
                ].map(b => (
                  <div key={b.label} className="text-center p-2 bg-slate-50 dark:bg-slate-800 rounded-xl">
                    <b.icon className="w-4 h-4 text-[#685AFF] mx-auto mb-1" />
                    <p className="text-[10px] text-slate-500 leading-tight">{b.label}</p>
                  </div>
                ))}
              </div>

              {/* CTA */}
              <button
                onClick={openWhatsApp}
                className="w-full py-4 bg-[#25D366] hover:bg-[#1ebe5d] text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2.5 shadow-lg shadow-green-500/20"
              >
                <MessageCircle className="w-5 h-5" />
                Konfirmasi via WhatsApp
                <ExternalLink className="w-4 h-4 opacity-70" />
              </button>

              <p className="text-center text-xs text-slate-400">
                Setelah transfer, kirim bukti ke WhatsApp admin untuk konfirmasi cepat
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
