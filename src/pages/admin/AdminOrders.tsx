import { useEffect, useState, useRef, useCallback, lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { formatPrice } from '@/data/products';
import { processOrderCommission } from '@/hooks/useCommission';
import { useToastNotification } from '@/hooks/useToastNotification';
import { useSoundNotification } from '@/hooks/useSoundNotification';
import { RealtimeIndicator } from '@/components/RealtimeIndicator';
import { ToastContainer } from '@/components/ToastContainer';
import AppIcon from '@/shared/components/AppIcon';
import type { AppIconItem } from '@/shared/components/AppIcon';

// Lazy load warranty section
const AdminWarrantiesSection = lazy(() => import('@/pages/admin/AdminWarranties'));
const AdminPremiumAccountsSection = lazy(() => import('@/pages/admin/AdminPremiumAccounts'));

import {
  Search,
  Loader2,
  Clock,
  CheckCircle,
  XCircle,
  Eye,
  X,
  RefreshCw,
  Filter,
  Key,
  Send,
  Copy,
  Check,
  Radio,
  Sparkles,
  Bell,
  Link2,
  ExternalLink,
  RotateCcw,
  Shield,
  Camera,
} from 'lucide-react';

interface OrderItem {
  product_name: string;
  name?: string;
  variant_name?: string;
  duration?: string;
  quantity: number;
  price: number;
  account_email?: string;
  account_password?: string;
  account_notes?: string;
}

interface AccountCredential {
  email: string;
  password: string;
  notes: string;
  active_days: string;   // durasi aktif dalam hari (string untuk input)
  active_until: string;  // tanggal berakhir (YYYY-MM-DD)
}

/** Expand items by quantity for credential form — each unit gets its own form */
function expandItemsForCredentials(items: OrderItem[]): { item: OrderItem; unitIndex: number; originalIndex: number }[] {
  const expanded: { item: OrderItem; unitIndex: number; originalIndex: number }[] = [];
  items.forEach((item, originalIndex) => {
    const qty = item.quantity || 1;
    for (let i = 0; i < qty; i++) {
      expanded.push({ item, unitIndex: i, originalIndex });
    }
  });
  return expanded;
}

interface Order {
  id: string;
  invoice_code: string;
  customer_name: string;
  customer_email: string;
  customer_whatsapp: string;
  total_amount: number;
  discount_amount: number;
  final_amount: number;
  status: string;
  payment_method: string;
  items: OrderItem[];
  voucher_code: string | null;
  user_id: string | null;
  payment_proof_url: string | null;
  created_at: string;
  expires_at: string;
}

// Helper to format customer info for display
// Guest orders have auto-generated emails like 081234@customer.zuxop.com
// Show WhatsApp number instead for guest orders
function formatCustomerInfo(order: Order): { displayName: string; displayContact: string } {
  const isGuestEmail = order.customer_email.endsWith('@customer.zuxop.com');

  if (isGuestEmail) {
    // For guest orders, show WhatsApp number instead of fake email
    return {
      displayName: order.customer_name,
      displayContact: `📱 ${order.customer_whatsapp || order.customer_email.replace('@customer.zuxop.com', '')}`
    };
  }

  // For registered users, show email
  return {
    displayName: order.customer_name,
    displayContact: order.customer_email
  };
}

export default function AdminOrders() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'orders' | 'warranties' | 'premium-accounts'>('orders');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [updating, setUpdating] = useState<string | null>(null);
  const [accountCredentials, setAccountCredentials] = useState<Record<number, AccountCredential>>({});
  const [savingAccounts, setSavingAccounts] = useState(false);
  const [accountsSaved, setAccountsSaved] = useState(false);
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);
  const [newOrderIds, setNewOrderIds] = useState<Set<string>>(new Set());
  const [updatedOrderIds, setUpdatedOrderIds] = useState<Set<string>>(new Set());
  const [guestAccessLink, setGuestAccessLink] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [guestTokenInfo, setGuestTokenInfo] = useState<{
    token: string;
    access_count: number;
    max_access: number;
    is_active: boolean;
    expires_at: string;
  } | null>(null);
  const [resettingAccess, setResettingAccess] = useState(false);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [refundReason, setRefundReason] = useState('');
  const [refunding, setRefunding] = useState(false);
  const [refundType, setRefundType] = useState<'full' | 'partial'>('full');
  const [selectedRefundItems, setSelectedRefundItems] = useState<Record<number, number>>({});
  // selectedRefundItems = { itemIndex: quantityToRefund }

  const { toasts, addToast, removeToast, showSuccess, showInfo, showError } = useToastNotification();
  const { playNewOrder, playSuccess, playNotification, playError } = useSoundNotification();

  // Refs for realtime
  const channelRef = useRef<any>(null);
  const reconnectTimeoutRef = useRef<any>(null);
  const reconnectAttemptsRef = useRef(0);
  const selectedOrderRef = useRef<Order | null>(null);
  const hasAutoSelectedFromUrl = useRef(false);
  const MAX_RECONNECT_ATTEMPTS = 5;

  // Keep selectedOrderRef in sync
  selectedOrderRef.current = selectedOrder;

  // ── On-demand realtime ────────────────────────────────────────────────────
  // Channel hanya aktif saat tab 'orders' dibuka, unsubscribe saat ganti tab.
  // Admin buka "Warranties" → channel tutup. Balik ke "orders" → subscribe lagi.
  const setupRealtimeSubscription = useCallback(() => {
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }

    // Orders subscription — admin butuh notif instant order baru
    const channel = supabase
      .channel('admin-orders')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (payload) => {
        handleRealtimeChange(payload);
      })
      .subscribe((status) => {
        setIsRealtimeConnected(status === 'SUBSCRIBED');
        if (status === 'SUBSCRIBED') {
          reconnectAttemptsRef.current = 0;
        } else if (status === 'CHANNEL_ERROR') {
          handleReconnect();
        }
      });

    channelRef.current = channel;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reconnection logic
  const handleReconnect = useCallback(() => {
    if (reconnectAttemptsRef.current >= MAX_RECONNECT_ATTEMPTS) {
      showError('Realtime connection failed. Please refresh the page.');
      return;
    }

    reconnectAttemptsRef.current++;
    const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current), 30000);

    reconnectTimeoutRef.current = setTimeout(() => {
      setupRealtimeSubscription();
    }, delay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showError]);

  // Refs to track previous orders for comparison
  const prevOrdersRef = useRef<Order[]>([]);

  // Initial data fetch — sekali saat mount
  useEffect(() => {
    fetchOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── On-demand realtime — hanya aktif saat tab 'orders' terbuka ───────────
  // Saat admin ganti ke tab "Warranties" atau "Premium Accounts":
  //   → cleanup() dipanggil React → channel unsubscribe otomatis
  // Saat admin balik ke tab "orders":
  //   → useEffect jalan lagi → channel subscribe ulang
  useEffect(() => {
    if (activeTab !== 'orders') {
      // Tutup channel saat ganti tab
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
        setIsRealtimeConnected(false);
      }
      return;
    }

    // Tab orders aktif — subscribe
    setupRealtimeSubscription();

    return () => {
      // Cleanup saat: ganti tab, atau komponen unmount
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  // Handle realtime changes with specific logic for each event type
  const handleRealtimeChange = (payload: any) => {
    const { eventType, new: newRecord, old: oldRecord } = payload;

    switch (eventType) {
      case 'INSERT':
        // New order received
        if (newRecord) {
          playNewOrder();
          showInfo('Order Baru Masuk!', `Invoice #${newRecord.invoice_code} - ${newRecord.customer_name}`);

          // Highlight new order
          setNewOrderIds(prev => new Set(prev).add(newRecord.id));
          setTimeout(() => {
            setNewOrderIds(prev => {
              const next = new Set(prev);
              next.delete(newRecord.id);
              return next;
            });
          }, 5000);

          // Add to orders list
          setOrders(prev => [newRecord, ...prev]);
        }
        break;

      case 'UPDATE':
        if (newRecord && oldRecord) {
          const oldStatus = oldRecord.status;
          const newStatus = newRecord.status;

          // Status changed
          if (oldStatus !== newStatus) {
            setUpdatedOrderIds(prev => new Set(prev).add(newRecord.id));
            setTimeout(() => {
              setUpdatedOrderIds(prev => {
                const next = new Set(prev);
                next.delete(newRecord.id);
                return next;
              });
            }, 3000);

            // Play sound based on new status
            if (newStatus === 'paid' || newStatus === 'completed') {
              playSuccess();
              showSuccess('Pembayaran Berhasil!', `Invoice #${newRecord.invoice_code}`);
            } else if (newStatus === 'expired') {
              playError();
              showError('Invoice Kadaluarsa', `Invoice #${newRecord.invoice_code}`);
            } else if (newStatus === 'cancelled') {
              playError();
              showError('Order Dibatalkan', `Invoice #${newRecord.invoice_code}`);
            } else {
              playNotification();
              showInfo('Status Diupdate', `Invoice #${newRecord.invoice_code}: ${newStatus}`);
            }
          }

          // Update local state
          setOrders(prev => prev.map(o => o.id === newRecord.id ? { ...o, ...newRecord } : o));
        }
        break;

      case 'DELETE':
        if (oldRecord) {
          showInfo('Order Dihapus', `Invoice #${oldRecord.invoice_code}`);
          setOrders(prev => prev.filter(o => o.id !== oldRecord.id));
        }
        break;
    }

    // Update prev orders ref
    prevOrdersRef.current = orders;
  };

  // Auto-update expired orders
  const updateExpiredOrders = async (ordersData: Order[]) => {
    const now = new Date();
    const expiredOrders = ordersData.filter(
      (order) => order.status === 'pending' && new Date(order.expires_at) < now
    );

    if (expiredOrders.length > 0) {
      const expiredIds = expiredOrders.map((o) => o.id);
      await supabase
        .from('orders')
        .update({ status: 'expired' })
        .in('id', expiredIds);

      // Update local state
      return ordersData.map((order) =>
        expiredIds.includes(order.id) ? { ...order, status: 'expired' } : order
      );
    }
    return ordersData;
  };

  const initAccountCredentials = (order: Order) => {
    const initial: Record<number, AccountCredential> = {};
    const expanded = expandItemsForCredentials(order.items || []);
    expanded.forEach(({ item, unitIndex }, flatIndex) => {
      // Load existing credentials: check accounts array first, then legacy single fields
      const accounts = (item as any).accounts as Array<{
        email?: string; password?: string; notes?: string;
        active_days?: string; active_until?: string;
      }> | undefined;
      if (accounts && accounts[unitIndex]) {
        initial[flatIndex] = {
          email: accounts[unitIndex].email || '',
          password: accounts[unitIndex].password || '',
          notes: accounts[unitIndex].notes || '',
          active_days: accounts[unitIndex].active_days || '',
          active_until: accounts[unitIndex].active_until || '',
        };
      } else if (unitIndex === 0) {
        // Legacy: first unit uses the old single fields
        initial[flatIndex] = {
          email: item.account_email || '',
          password: item.account_password || '',
          notes: item.account_notes || '',
          active_days: (item as any).active_days || '',
          active_until: (item as any).active_until || '',
        };
      } else {
        initial[flatIndex] = { email: '', password: '', notes: '', active_days: '', active_until: '' };
      }
    });
    setAccountCredentials(initial);
    setGuestAccessLink(null);
    setCopiedLink(false);
  };

  /** Hitung tanggal berakhir dari jumlah hari aktif */
  const calcActiveUntil = (days: string): string => {
    const d = parseInt(days);
    if (!d || d <= 0) return '';
    const date = new Date();
    date.setDate(date.getDate() + d);
    return date.toISOString().split('T')[0];
  };

  /** Hitung jumlah hari dari tanggal berakhir */
  const calcActiveDays = (until: string): string => {
    if (!until) return '';
    const diff = Math.ceil((new Date(until).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return diff > 0 ? String(diff) : '0';
  };

  const generateGuestAccessLink = async (orderId: string, customerEmail: string) => {
    try {
      const { data: token, error } = await supabase
        .rpc('generate_guest_access_token', {
          p_order_id: orderId,
          p_customer_email: customerEmail,
          p_expires_days: 30
        });

      if (error) {
        console.error('Error generating guest token:', error);
        return null;
      }

      if (token) {
        const baseUrl = window.location.origin;
        return `${baseUrl}/access/${token}`;
      }
      return null;
    } catch (err) {
      console.error('Error generating guest access:', err);
      return null;
    }
  };

  const copyGuestLink = () => {
    if (guestAccessLink) {
      navigator.clipboard.writeText(guestAccessLink);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      showSuccess('Link akses guest telah disalin!');
    }
  };

  // Fetch guest token info for admin
  const fetchGuestTokenInfo = async (orderId: string) => {
    try {
      const { data, error } = await supabase
        .rpc('get_guest_token_by_order', { p_order_id: orderId });

      if (error) {
        console.error('Error fetching guest token:', error);
        return;
      }

      if (data && data.length > 0) {
        setGuestTokenInfo(data[0]);
      } else {
        setGuestTokenInfo(null);
      }
    } catch (err) {
      console.error('Error fetching token info:', err);
    }
  };

  // Reset guest access count (for when there are issues with delivered accounts)
  const resetGuestAccess = async () => {
    if (!selectedOrder) return;

    const confirmMessage = guestTokenInfo
      ? `Reset akses guest?\n\nSaat ini: ${guestTokenInfo.access_count}/${guestTokenInfo.max_access}x\nSetelah reset: 0/${guestTokenInfo.max_access + 10}x (ditambah 10)`
      : 'Reset akses guest?';

    if (!confirm(confirmMessage)) return;

    setResettingAccess(true);
    try {
      const { data, error } = await supabase
        .rpc('reset_guest_access_count', {
          p_order_id: selectedOrder.id,
          p_additional_access: 10
        });

      if (error) throw error;

      if (data) {
        showSuccess('Akses guest berhasil direset! Customer bisa akses lagi 10x.');
        // Refresh token info
        await fetchGuestTokenInfo(selectedOrder.id);
      } else {
        showError('Gagal reset akses - token tidak ditemukan');
      }
    } catch (error: any) {
      showError(error.message || 'Gagal mereset akses guest');
    } finally {
      setResettingAccess(false);
    }
  };

  // Load guest token info when order is selected
  useEffect(() => {
    if (selectedOrder && !selectedOrder.user_id) {
      fetchGuestTokenInfo(selectedOrder.id);
    } else {
      setGuestTokenInfo(null);
    }
  }, [selectedOrder]);

  // Calculate partial refund total from selected items
  const calculatePartialRefundTotal = useCallback(() => {
    if (!selectedOrder?.items) return 0;
    let total = 0;
    Object.entries(selectedRefundItems).forEach(([idx, qty]) => {
      const item = selectedOrder.items[Number(idx)];
      if (item && qty > 0) {
        total += (item.price || 0) * qty;
      }
    });
    return total;
  }, [selectedOrder, selectedRefundItems]);

  // Check if all items are selected at full quantity
  const isFullRefund = useCallback(() => {
    if (refundType === 'full') return true;
    if (!selectedOrder?.items) return false;
    return selectedOrder.items.every((item, idx) => {
      const selected = selectedRefundItems[idx] || 0;
      return selected >= (item.quantity || 1);
    });
  }, [refundType, selectedOrder, selectedRefundItems]);

  // Toggle item selection for partial refund
  const toggleRefundItem = (index: number, maxQty: number) => {
    setSelectedRefundItems(prev => {
      if (prev[index] !== undefined) {
        // Deselect
        const next = { ...prev };
        delete next[index];
        return next;
      }
      // Select with full quantity
      return { ...prev, [index]: maxQty };
    });
  };

  // Change quantity for a selected refund item
  const changeRefundItemQty = (index: number, qty: number, maxQty: number) => {
    const clamped = Math.max(0, Math.min(qty, maxQty));
    if (clamped <= 0) {
      setSelectedRefundItems(prev => {
        const next = { ...prev };
        delete next[index];
        return next;
      });
    } else {
      setSelectedRefundItems(prev => ({ ...prev, [index]: clamped }));
    }
  };

  // Refund a product order (admin only) — supports per-item partial refund
  const refundOrder = async () => {
    if (!selectedOrder) return;
    if (!refundReason.trim()) {
      showError('Masukkan alasan refund terlebih dahulu');
      return;
    }
    setRefunding(true);
    try {
      // Build p_refund_items based on refund type
      let refundItems: { item_index: number; quantity: number }[] | null = null;

      if (refundType === 'partial' && Object.keys(selectedRefundItems).length > 0) {
        // Only send if it's actually partial (not all items fully selected)
        if (!isFullRefund()) {
          refundItems = Object.entries(selectedRefundItems).map(([idx, qty]) => ({
            item_index: Number(idx),
            quantity: qty,
          }));
        }
        // If it's effectively a full refund, pass null for backward compat
      }

      const { data, error } = await supabase.rpc('admin_refund_order', {
        p_order_id: selectedOrder.id,
        p_reason: refundReason.trim(),
        p_refund_items: refundItems,
      });

      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Refund gagal');

      const isGuest = data.is_guest;
      const isPartial = data.is_partial;
      const amount = formatPrice(data.refund_amount || selectedOrder.final_amount);

      if (isGuest) {
        showSuccess(`Refund berhasil! Order #${selectedOrder.invoice_code} ditandai refunded. (Guest — saldo tidak dikembalikan ke wallet)`);
      } else if (isPartial) {
        showSuccess(`Refund parsial berhasil! ${amount} dikembalikan ke wallet customer.`);
      } else {
        showSuccess(`Refund berhasil! ${amount} dikembalikan ke wallet customer.`);
      }

      setShowRefundModal(false);
      setRefundReason('');
      setRefundType('full');
      setSelectedRefundItems({});
      setSelectedOrder(null);
      fetchOrders();
    } catch (err: any) {
      showError(err.message || 'Gagal memproses refund');
    } finally {
      setRefunding(false);
    }
  };

  const sendAccounts = async () => {
    if (!selectedOrder) return;
    setSavingAccounts(true);
    try {
      const expanded = expandItemsForCredentials(selectedOrder.items || []);

      // Group credentials back by original item index
      const credentialsByItem: Record<number, Array<{
        email: string; password: string; notes: string;
        active_days: string; active_until: string;
      }>> = {};
      expanded.forEach(({ originalIndex }, flatIndex) => {
        if (!credentialsByItem[originalIndex]) credentialsByItem[originalIndex] = [];
        credentialsByItem[originalIndex].push({
          email: accountCredentials[flatIndex]?.email || '',
          password: accountCredentials[flatIndex]?.password || '',
          notes: accountCredentials[flatIndex]?.notes || '',
          active_days: accountCredentials[flatIndex]?.active_days || '',
          active_until: accountCredentials[flatIndex]?.active_until || '',
        });
      });

      const updatedItems = selectedOrder.items.map((item, index) => {
        const creds = credentialsByItem[index] || [];
        return {
          ...item,
          // Legacy fields: use first credential for backward compatibility
          account_email: creds[0]?.email || '',
          account_password: creds[0]?.password || '',
          account_notes: creds[0]?.notes || '',
          active_days: creds[0]?.active_days || '',
          active_until: creds[0]?.active_until || '',
          // New: full accounts array for multi-quantity orders
          accounts: creds,
        };
      });

      const { error } = await supabase
        .from('orders')
        .update({ items: updatedItems })
        .eq('id', selectedOrder.id);

      if (error) throw error;

      // ── Auto-sync ke premium_account_slots ──────────────────────────────
      // Untuk setiap credential yang punya email, upsert ke premium_accounts + slots
      const syncResults: { success: boolean; email: string; action?: string; error?: string }[] = [];

      for (const [itemIdx, creds] of Object.entries(credentialsByItem)) {
        const itemProductName = selectedOrder.items[Number(itemIdx)]?.product_name || '';
        for (const cred of creds) {
          if (!cred.email.trim()) continue; // skip jika email kosong

          const premiumStart = new Date().toISOString().split('T')[0];
          const premiumEnd = cred.active_until || null;

          try {
            const { data: syncResult, error: syncError } = await supabase.rpc(
              'upsert_premium_slot_from_order',
              {
                p_account_email: cred.email.trim(),
                p_account_password: cred.password.trim(),
                p_order_id: selectedOrder.id,
                p_order_invoice: selectedOrder.invoice_code,
                p_customer_name: selectedOrder.customer_name,
                p_customer_email: selectedOrder.customer_email.endsWith('@customer.zuxop.com')
                  ? ''
                  : selectedOrder.customer_email,
                p_customer_phone: selectedOrder.customer_whatsapp || '',
                p_premium_start: premiumStart,
                p_premium_end: premiumEnd,
                p_price: selectedOrder.final_amount || selectedOrder.total_amount,
                p_slot_name: null,
                p_notes: cred.notes.trim() || null,
                p_product_name: itemProductName,
              }
            );

            if (syncError) {
              syncResults.push({ success: false, email: cred.email, error: syncError.message });
            } else if (syncResult?.success) {
              syncResults.push({ success: true, email: cred.email, action: syncResult.action });
            } else {
              syncResults.push({ success: false, email: cred.email, error: syncResult?.error || 'Unknown error' });
            }
          } catch (syncErr: any) {
            // Jangan gagalkan seluruh proses jika sync gagal — log saja
            syncResults.push({ success: false, email: cred.email, error: syncErr.message });
          }
        }
      }

      // Cek hasil sync
      const syncFailed = syncResults.filter(r => !r.success);
      const syncOk = syncResults.filter(r => r.success);

      // Generate guest access link if this is a guest order (no user_id)
      if (!selectedOrder.user_id) {
        const link = await generateGuestAccessLink(selectedOrder.id, selectedOrder.customer_email);
        if (link) {
          setGuestAccessLink(link);
          if (syncOk.length > 0) {
            showSuccess(`Akun dikirim & ${syncOk.length} slot premium tersinkron! Link akses guest dibuat.`);
          } else {
            showSuccess('Link akses guest berhasil dibuat! Salin dan kirim ke customer.');
          }
        }
      } else {
        if (syncOk.length > 0 && syncFailed.length === 0) {
          showSuccess(`Akun berhasil dikirim! ${syncOk.length} slot premium tersinkron ke menu Akun Premium.`);
        } else if (syncOk.length > 0 && syncFailed.length > 0) {
          showSuccess(`Akun dikirim. ${syncOk.length} slot tersinkron, ${syncFailed.length} gagal sync (tidak kritis).`);
        } else {
          showSuccess('Akun berhasil dikirim ke user!');
        }
      }

      setAccountsSaved(true);
      setTimeout(() => setAccountsSaved(false), 3000);
      fetchOrders();
    } catch (error: any) {
      showError(error.message || 'Gagal mengirim akun');
    } finally {
      setSavingAccounts(false);
    }
  };

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100); // Pagination: load latest 100 orders to prevent timeout on large datasets

      if (error) throw error;

      // Auto-update expired orders
      const updatedOrders = await updateExpiredOrders(data || []);
      setOrders(updatedOrders);

      // Auto-select order from URL query param (only once on initial load)
      const orderIdFromUrl = searchParams.get('id');
      if (orderIdFromUrl && !hasAutoSelectedFromUrl.current) {
        hasAutoSelectedFromUrl.current = true;
        const orderToSelect = updatedOrders.find(o => o.id === orderIdFromUrl);
        if (orderToSelect) {
          setSelectedOrder(orderToSelect);
          initAccountCredentials(orderToSelect);
        } else {
          // Order not in latest 100 — fetch it directly
          const { data: singleOrder } = await supabase
            .from('orders')
            .select('*')
            .eq('id', orderIdFromUrl)
            .single();
          if (singleOrder) {
            setSelectedOrder(singleOrder);
            initAccountCredentials(singleOrder);
          }
        }
      }
    } catch {
      showError('Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  // Deduct stock when order is paid/completed
  const deductStock = async (order: Order) => {
    try {
      for (const item of order.items) {
        // Find the product variant
        const { data: variant, error: findError } = await supabase
          .from('product_variants')
          .select('id, stock, sold_count')
          .eq('name', item.variant_name || item.product_name)
          .single();

        if (findError || !variant) {
          continue;
        }

        // Update stock and sold count
        const newStock = Math.max(0, variant.stock - item.quantity);
        const newSoldCount = (variant.sold_count || 0) + item.quantity;

        const { error: updateError } = await supabase
          .from('product_variants')
          .update({
            stock: newStock,
            sold_count: newSoldCount,
            updated_at: new Date().toISOString()
          })
          .eq('id', variant.id);

      }
    } catch {
      // Ignore stock deduction errors
    }
  };

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    setUpdating(orderId);
    try {
      // Get order details first
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .select('*')
        .eq('id', orderId)
        .single();

      if (orderError) throw orderError;

      // Check if this is a status change to paid/completed
      const isCompleting = (newStatus === 'paid' || newStatus === 'completed') &&
        order.status !== 'paid' && order.status !== 'completed';

      // If marking as paid, use the RPC function to properly process cashback & coins
      if (isCompleting) {
        // If order is awaiting_confirmation, first update to pending so RPC can process it
        if (order.status === 'awaiting_confirmation') {
          const { error: preUpdateError } = await supabase
            .from('orders')
            .update({ status: 'pending', updated_at: new Date().toISOString() })
            .eq('id', orderId);
          if (preUpdateError) throw preUpdateError;
        }

        const { data: rpcResult, error: rpcError } = await supabase.rpc('process_payment_success_complete', {
          p_order_id: orderId,
          p_gateway_ref: 'ADMIN-MANUAL',
          p_gateway_payload: { approved_by: 'admin', approved_at: new Date().toISOString() },
          p_idempotency_key: `admin_${orderId}_${Date.now()}`,
        });

        // Check both RPC error AND RPC result indicating failure
        if (rpcError || (rpcResult && rpcResult.success === false)) {
          console.warn('[AdminOrders] RPC failed, using direct update. Error:', rpcError?.message || rpcResult?.error);
          // Fallback: direct update if RPC fails (e.g., order already paid or status mismatch)
          const { error } = await supabase
            .from('orders')
            .update({
              status: newStatus,
              paid_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            })
            .eq('id', orderId);
          if (error) throw error;
        }

        // Deduct stock
        if (order.items) {
          await deductStock(order);
        }

        // Create notification for cashback if earned
        const cashbackEarned = rpcResult?.cashback?.earned || 0;
        if (cashbackEarned > 0 && order.user_id) {
          // Notification is auto-created by earn_coins DB function (user + admin)
          showSuccess(`Order paid! Cashback ${cashbackEarned} coin diberikan ke user.`);
        }
      } else {
        const { error } = await supabase
          .from('orders')
          .update({ status: newStatus, updated_at: new Date().toISOString() })
          .eq('id', orderId);

        if (error) throw error;
      }

      // Process affiliate commission when order is marked as paid
      if (newStatus === 'paid' || newStatus === 'completed') {
        const commissionResult = await processOrderCommission(orderId);
        if (commissionResult.success && commissionResult.commission && commissionResult.commission > 0) {
          showSuccess(`Order paid! Cashback & commission processed. Commission: ${formatPrice(commissionResult.commission)}`);
        } else {
          showSuccess(`Order status updated to ${newStatus}. Cashback processed.`);
        }
      } else {
        showSuccess(`Order status updated to ${newStatus}`);
      }

      fetchOrders();
    } catch (error: any) {
      showError(error.message || 'Failed to update order');
    } finally {
      setUpdating(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400 animate-pulse">
            <Clock className="w-3 h-3" />
            Pending
          </span>
        );
      case 'awaiting_confirmation':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400">
            <Bell className="w-3 h-3" />
            Menunggu Konfirmasi
          </span>
        );
      case 'paid':
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
            <CheckCircle className="w-3 h-3" />
            {status === 'paid' ? 'Paid' : 'Completed'}
          </span>
        );
      case 'expired':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400">
            <XCircle className="w-3 h-3" />
            Expired
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400">
            <XCircle className="w-3 h-3" />
            Cancelled
          </span>
        );
      case 'refunded':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400">
            <RotateCcw className="w-3 h-3" />
            Refunded
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400">
            {status}
          </span>
        );
    }
  };

  const filteredOrders = orders.filter((order) => {
    const matchesSearch =
      order.invoice_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.customer_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.customer_email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (order.customer_whatsapp?.toLowerCase() || '').includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === 'all' || order.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  if (loading) {
    return (
      <>
        <ToastContainer toasts={toasts} onRemove={removeToast} />
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </>
    );
  }

  return (
    <>
      <ToastContainer toasts={toasts} onRemove={removeToast} />
      <div className="space-y-6">
        {/* Tab Switcher */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-fit">
          <button
            onClick={() => setActiveTab('orders')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'orders'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
          >
            📦 Orders
          </button>
          <button
            onClick={() => setActiveTab('warranties')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'warranties'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
          >
            🛡️ Garansi
          </button>
          <button
            onClick={() => setActiveTab('premium-accounts')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'premium-accounts'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
          >
            🔑 Akun Premium
          </button>
        </div>

        {activeTab === 'warranties' ? (
          <Suspense fallback={<div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>}>
            <AdminWarrantiesSection />
          </Suspense>
        ) : activeTab === 'premium-accounts' ? (
          <Suspense fallback={<div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>}>
            <AdminPremiumAccountsSection />
          </Suspense>
        ) : (
          <>
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex flex-1 gap-4">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search invoice, name, email, or WhatsApp..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder-slate-400 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                  />
                </div>

                <div className="relative">
                  <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="pl-9 pr-8 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none appearance-none"
                  >
                    <option value="all">All Status</option>
                    <option value="pending">Pending</option>
                    <option value="awaiting_confirmation">Menunggu Konfirmasi</option>
                    <option value="paid">Paid</option>
                    <option value="completed">Completed</option>
                    <option value="expired">Expired</option>
                    <option value="cancelled">Cancelled</option>
                    <option value="refunded">Refunded</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <RealtimeIndicator isConnected={isRealtimeConnected} channelName="Orders" />
                <button
                  onClick={fetchOrders}
                  className="flex items-center gap-2 px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  Refresh
                </button>
              </div>
            </div>

            {/* Orders List — Card Style */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
              {/* Column headers */}
              {filteredOrders.length > 0 && (
                <div className="hidden md:grid md:grid-cols-[48px_1fr_130px_100px_110px] items-center gap-4 px-5 py-2 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
                  <span />
                  <span>Produk & Customer</span>
                  <span className="text-right">Jumlah</span>
                  <span className="text-right">Status</span>
                  <span className="text-right">Actions</span>
                </div>
              )}

              {filteredOrders.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                    <XCircle className="w-7 h-7 text-slate-400" />
                  </div>
                  <p className="text-slate-400 text-sm">No orders found</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredOrders.map((order) => {
                    const items = Array.isArray(order.items) ? order.items : [];
                    const first = items[0] || ({} as OrderItem);
                    const name = first.product_name || first.name || '—';
                    const extraCount = items.length - 1;
                    const totalQty = items.reduce((n, i) => n + (i.quantity || 1), 0);
                    const amount = order.final_amount || order.total_amount;
                    const time = new Date(order.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
                    const date = new Date(order.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
                    const { displayName, displayContact } = formatCustomerInfo(order);

                    return (
                      <div
                        key={order.id}
                        onClick={() => setSelectedOrder(order)}
                        className={`flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group ${newOrderIds.has(order.id)
                          ? 'bg-emerald-50 dark:bg-emerald-950/30 animate-pulse'
                          : updatedOrderIds.has(order.id)
                            ? 'bg-blue-50 dark:bg-blue-950/30'
                            : ''
                          }`}
                      >
                        {/* App icon */}
                        <div className="relative flex-shrink-0">
                          {newOrderIds.has(order.id) && (
                            <Sparkles className="absolute -top-1 -right-1 w-3.5 h-3.5 text-emerald-500 animate-bounce z-10" />
                          )}
                          <AppIcon item={first as AppIconItem} size={40} />
                          {extraCount > 0 && (
                            <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-slate-700 text-white text-[9px] font-bold flex items-center justify-center border-2 border-white dark:border-slate-900">
                              +{extraCount}
                            </span>
                          )}
                        </div>

                        {/* Product & customer */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-slate-900 dark:text-white truncate max-w-[220px] group-hover:text-primary transition-colors">
                              {name}
                            </span>
                            {totalQty > 1 && (
                              <span className="text-[11px] text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded font-mono">
                                ×{totalQty}
                              </span>
                            )}
                            {order.voucher_code && (
                              <span className="text-[10px] bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 px-1.5 py-0.5 rounded font-medium">
                                {order.voucher_code}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            <span className="text-[11px] text-slate-500 truncate max-w-[140px]">{displayName}</span>
                            <span className="text-slate-300">·</span>
                            <span className="text-[11px] font-mono text-slate-400">{order.invoice_code}</span>
                            {order.payment_method && (
                              <>
                                <span className="text-slate-300">·</span>
                                <span className="text-[11px] uppercase text-slate-400 hidden sm:inline">{order.payment_method}</span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Amount */}
                        <div className="text-right flex-shrink-0 hidden md:block">
                          <div className="text-sm font-bold text-slate-900 dark:text-white">{formatPrice(amount)}</div>
                          {order.discount_amount > 0 && (
                            <div className="text-[10px] text-green-600">-{formatPrice(order.discount_amount)}</div>
                          )}
                        </div>

                        {/* Status */}
                        <div className="flex-shrink-0 hidden md:flex flex-col items-end gap-1">
                          {getStatusBadge(order.status)}
                          <span className="text-[10px] text-slate-400 whitespace-nowrap">{date} {time}</span>
                        </div>

                        {/* Actions */}
                        <div className="flex-shrink-0 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => setSelectedOrder(order)}
                            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 transition-colors"
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {(order.status === 'pending' || order.status === 'awaiting_confirmation') && (
                            <button
                              onClick={() => updateOrderStatus(order.id, 'paid')}
                              disabled={updating === order.id}
                              className="px-3 py-1.5 rounded-lg bg-green-600 text-white text-xs font-medium hover:bg-green-700 disabled:opacity-50 flex items-center gap-1 transition-colors"
                            >
                              {updating === order.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <><CheckCircle className="w-3 h-3" /> Konfirmasi</>
                              )}
                            </button>
                          )}
                        </div>

                        {/* Mobile: amount + status below */}
                        <div className="md:hidden flex flex-col items-end gap-1 flex-shrink-0">
                          <span className="text-sm font-bold text-slate-900 dark:text-white">{formatPrice(amount)}</span>
                          {getStatusBadge(order.status)}
                          <span className="text-[10px] text-slate-400 whitespace-nowrap">{date} {time}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Order Detail Modal */}
            {selectedOrder && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
                <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
                  <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-800">
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                      Order Details
                    </h2>
                    <button
                      onClick={() => { setSelectedOrder(null); setShowAccountForm(false); setAccountsSaved(false); }}
                      className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Invoice</span>
                      <span className="font-mono font-medium text-primary">
                        {selectedOrder.invoice_code}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Status</span>
                      {getStatusBadge(selectedOrder.status)}
                    </div>

                    {(() => {
                      const isGuest = selectedOrder.customer_email.endsWith('@customer.zuxop.com');
                      return (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">Customer</span>
                            <span className="text-slate-900 dark:text-white">{selectedOrder.customer_name}</span>
                          </div>

                          {isGuest ? (
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500">WhatsApp</span>
                              <span className="text-slate-900 dark:text-white font-medium">
                                📱 {selectedOrder.customer_whatsapp || selectedOrder.customer_email.replace('@customer.zuxop.com', '')}
                              </span>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center justify-between">
                                <span className="text-slate-500">Email</span>
                                <span className="text-slate-900 dark:text-white">{selectedOrder.customer_email}</span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-slate-500">WhatsApp</span>
                                <span className="text-slate-900 dark:text-white">
                                  {selectedOrder.customer_whatsapp || '-'}
                                </span>
                              </div>
                            </>
                          )}
                        </>
                      );
                    })()}

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Payment Method</span>
                      <span className="text-slate-900 dark:text-white uppercase">
                        {selectedOrder.payment_method}
                      </span>
                    </div>

                    {selectedOrder.voucher_code && (
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Voucher</span>
                        <span className="text-primary font-medium">{selectedOrder.voucher_code}</span>
                      </div>
                    )}

                    {/* Payment Proof */}
                    {selectedOrder.payment_proof_url && (
                      <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                        <h3 className="font-medium text-slate-900 dark:text-white mb-3 flex items-center gap-2">
                          <Camera className="w-4 h-4 text-emerald-500" />
                          Bukti Pembayaran
                        </h3>
                        <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3">
                          <img
                            src={selectedOrder.payment_proof_url}
                            alt="Bukti Pembayaran"
                            className="w-full max-h-64 object-contain rounded-lg bg-white cursor-pointer hover:opacity-90 transition-opacity"
                            onClick={() => window.open(selectedOrder.payment_proof_url!, '_blank')}
                          />
                          <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-2 text-center">
                            Klik gambar untuk melihat ukuran penuh
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                      <h3 className="font-medium text-slate-900 dark:text-white mb-3">Items</h3>
                      <div className="space-y-2">
                        {selectedOrder.items?.map((item, index) => (
                          <div
                            key={index}
                            className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-lg"
                          >
                            <div>
                              <p className="font-medium text-slate-900 dark:text-white">
                                {item.product_name}
                              </p>
                              <p className="text-sm text-slate-500">
                                {item.variant_name || item.duration} x{item.quantity}
                              </p>
                            </div>
                            <span className="font-medium text-slate-900 dark:text-white">
                              {formatPrice(item.price * item.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
                      <span className="font-semibold text-slate-900 dark:text-white">Total</span>
                      <span className="text-xl font-bold text-primary">
                        {formatPrice(selectedOrder.final_amount || selectedOrder.total_amount)}
                      </span>
                    </div>

                    {(selectedOrder.status === 'paid' || selectedOrder.status === 'completed') && (
                      <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                        <button
                          onClick={() => {
                            if (!showAccountForm) initAccountCredentials(selectedOrder);
                            setShowAccountForm(!showAccountForm);
                          }}
                          className="flex items-center gap-2 w-full px-4 py-2.5 rounded-lg bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800 text-violet-700 dark:text-violet-300 font-medium hover:bg-violet-100 dark:hover:bg-violet-950/50 transition-colors"
                        >
                          <Key className="w-4 h-4" />
                          {showAccountForm ? 'Tutup Form Akun' : 'Kirim Akun ke User'}
                        </button>

                        {showAccountForm && (
                          <div className="mt-4 space-y-4">
                            <div className="flex items-start gap-2 p-3 bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-800 rounded-xl">
                              <Key className="w-4 h-4 text-violet-500 flex-shrink-0 mt-0.5" />
                              <p className="text-xs text-violet-700 dark:text-violet-300">
                                Isi credentials untuk setiap item. Setelah dikirim, akun akan <strong>otomatis tersinkron</strong> ke menu <strong>Akun Premium</strong> beserta slot penggunanya.
                              </p>
                            </div>
                            {expandItemsForCredentials(selectedOrder.items || []).map(({ item, unitIndex }, flatIndex) => {
                              const cred = accountCredentials[flatIndex];
                              const hasActiveUntil = !!cred?.active_until;
                              const isExpired = hasActiveUntil && new Date(cred.active_until) < new Date();
                              const daysLeft = hasActiveUntil
                                ? Math.ceil((new Date(cred.active_until).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                                : null;

                              return (
                                <div key={flatIndex} className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
                                  <div className="flex items-center gap-3 mb-3">
                                    <div className="w-9 h-9 rounded-lg bg-violet-100 dark:bg-violet-900/50 flex items-center justify-center flex-shrink-0">
                                      <Key className="w-5 h-5 text-violet-600 dark:text-violet-300" />
                                    </div>
                                    <div className="flex-1">
                                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                                        {item.product_name}
                                        {(item.quantity || 1) > 1 && (
                                          <span className="ml-2 text-xs font-normal text-violet-600 dark:text-violet-400">
                                            (Akun {unitIndex + 1} dari {item.quantity})
                                          </span>
                                        )}
                                      </p>
                                      <p className="text-xs text-slate-500 dark:text-slate-400">{item.variant_name || item.duration}</p>
                                    </div>
                                    {cred?.email && (
                                      <span className="text-xs bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300 px-2.5 py-1 rounded-full font-medium">✓ Sudah terkirim</span>
                                    )}
                                  </div>
                                  <div className="space-y-2.5">
                                    {/* Email */}
                                    <div>
                                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Email Akun</label>
                                      <input
                                        type="text"
                                        placeholder="contoh: user@example.com"
                                        value={cred?.email || ''}
                                        onChange={(e) => setAccountCredentials(prev => ({
                                          ...prev,
                                          [flatIndex]: { ...prev[flatIndex], email: e.target.value }
                                        }))}
                                        className="w-full px-3 py-2.5 text-sm text-slate-900 dark:text-white rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-violet-500/30 focus:border-violet-500 outline-none"
                                      />
                                    </div>
                                    {/* Password */}
                                    <div>
                                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Password Akun</label>
                                      <input
                                        type="text"
                                        placeholder="masukkan password"
                                        value={cred?.password || ''}
                                        onChange={(e) => setAccountCredentials(prev => ({
                                          ...prev,
                                          [flatIndex]: { ...prev[flatIndex], password: e.target.value }
                                        }))}
                                        className="w-full px-3 py-2.5 text-sm text-slate-900 dark:text-white rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-violet-500/30 focus:border-violet-500 outline-none"
                                      />
                                    </div>
                                    {/* Waktu Aktif + Tanggal Berakhir */}
                                    <div className="grid grid-cols-2 gap-2">
                                      <div>
                                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                                          Waktu Aktif (hari)
                                        </label>
                                        <input
                                          type="number"
                                          min="1"
                                          placeholder="mis: 30"
                                          value={cred?.active_days || ''}
                                          onChange={(e) => {
                                            const days = e.target.value;
                                            const until = calcActiveUntil(days);
                                            setAccountCredentials(prev => ({
                                              ...prev,
                                              [flatIndex]: { ...prev[flatIndex], active_days: days, active_until: until }
                                            }));
                                          }}
                                          className="w-full px-3 py-2.5 text-sm text-slate-900 dark:text-white rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-violet-500/30 focus:border-violet-500 outline-none"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                                          Tanggal Berakhir
                                        </label>
                                        <input
                                          type="date"
                                          value={cred?.active_until || ''}
                                          onChange={(e) => {
                                            const until = e.target.value;
                                            const days = calcActiveDays(until);
                                            setAccountCredentials(prev => ({
                                              ...prev,
                                              [flatIndex]: { ...prev[flatIndex], active_until: until, active_days: days }
                                            }));
                                          }}
                                          className="w-full px-3 py-2.5 text-sm text-slate-900 dark:text-white rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-violet-500/30 focus:border-violet-500 outline-none"
                                        />
                                      </div>
                                    </div>
                                    {/* Status masa aktif */}
                                    {hasActiveUntil && (
                                      <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium ${isExpired
                                        ? 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800'
                                        : daysLeft !== null && daysLeft <= 7
                                          ? 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                                          : 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                                        }`}>
                                        <Clock className="w-3.5 h-3.5 flex-shrink-0" />
                                        {isExpired
                                          ? 'Masa aktif sudah berakhir'
                                          : daysLeft === 0
                                            ? 'Berakhir hari ini'
                                            : `Aktif ${daysLeft} hari lagi — berakhir ${new Date(cred.active_until).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`
                                        }
                                      </div>
                                    )}
                                    {/* Catatan */}
                                    <div>
                                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Catatan (opsional)</label>
                                      <input
                                        type="text"
                                        placeholder="mis: link login, instruksi aktivasi"
                                        value={cred?.notes || ''}
                                        onChange={(e) => setAccountCredentials(prev => ({
                                          ...prev,
                                          [flatIndex]: { ...prev[flatIndex], notes: e.target.value }
                                        }))}
                                        className="w-full px-3 py-2.5 text-sm text-slate-900 dark:text-white rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-violet-500/30 focus:border-violet-500 outline-none"
                                      />
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                            <button
                              onClick={sendAccounts}
                              disabled={savingAccounts}
                              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-semibold transition-colors disabled:opacity-50"
                            >
                              {savingAccounts ? (
                                <><Loader2 className="w-4 h-4 animate-spin" /> Menyimpan...</>
                              ) : accountsSaved ? (
                                <><Check className="w-4 h-4" /> Berhasil Dikirim!</>
                              ) : (
                                <><Send className="w-4 h-4" /> Kirim Akun ke User</>
                              )}
                            </button>

                            {/* Guest Access Link Section */}
                            {guestAccessLink && (
                              <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl">
                                <div className="flex items-center gap-2 mb-3">
                                  <Link2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                                  <span className="font-medium text-blue-900 dark:text-blue-300">
                                    Link Akses Guest (Guest User)
                                  </span>
                                </div>
                                <p className="text-xs text-blue-700 dark:text-blue-400 mb-3">
                                  Kirim link ini ke customer via WhatsApp/Email. Link ini hanya untuk user yang belum daftar.
                                </p>
                                <div className="flex gap-2">
                                  <input
                                    type="text"
                                    readOnly
                                    value={guestAccessLink}
                                    className="flex-1 px-3 py-2 text-xs font-mono bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-700 rounded-lg text-slate-700 dark:text-slate-300"
                                  />
                                  <button
                                    onClick={copyGuestLink}
                                    className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                                    title="Copy link"
                                  >
                                    {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                                  </button>
                                  <a
                                    href={guestAccessLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-3 py-2 bg-slate-600 hover:bg-slate-700 text-white rounded-lg transition-colors"
                                    title="Buka link"
                                  >
                                    <ExternalLink className="w-4 h-4" />
                                  </a>
                                </div>
                                <a
                                  href={`https://wa.me/${selectedOrder?.customer_whatsapp?.replace(/\D/g, '') || '6285830277488'}?text=${encodeURIComponent(
                                    `Halo ${selectedOrder?.customer_name},\n\nPesanan Anda telah dikirim!\n\nInvoice: ${selectedOrder?.invoice_code}\n\nSilakan akses akun Anda melalui link berikut:\n${guestAccessLink}\n\nLink ini bersifat pribadi dan akan expired dalam 30 hari.\n\nTerima kasih telah berbelanja di Zuxop Store!`
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mt-3 w-full flex items-center justify-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium transition-colors"
                                >
                                  <ExternalLink className="w-4 h-4" />
                                  Kirim via WhatsApp
                                </a>
                              </div>
                            )}

                            {/* Guest Token Status & Reset Section */}
                            {guestTokenInfo && (
                              <div className="mt-4 p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl">
                                <div className="flex items-center gap-2 mb-3">
                                  <Shield className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                                  <span className="font-medium text-amber-900 dark:text-amber-300">
                                    Status Akses Guest
                                  </span>
                                </div>

                                {/* Progress Bar */}
                                <div className="mb-3">
                                  <div className="flex justify-between text-xs mb-1">
                                    <span className="text-amber-700 dark:text-amber-400">
                                      Akses terpakai: {guestTokenInfo.access_count} / {guestTokenInfo.max_access}x
                                    </span>
                                    <span className={`font-medium ${guestTokenInfo.access_count >= guestTokenInfo.max_access ? 'text-red-600' : 'text-amber-700 dark:text-amber-400'}`}>
                                      {guestTokenInfo.access_count >= guestTokenInfo.max_access
                                        ? 'Habis!'
                                        : `${guestTokenInfo.max_access - guestTokenInfo.access_count} tersisa`}
                                    </span>
                                  </div>
                                  <div className="h-2 bg-amber-200 dark:bg-amber-800 rounded-full overflow-hidden">
                                    <div
                                      className={`h-full rounded-full transition-all ${guestTokenInfo.access_count >= guestTokenInfo.max_access
                                        ? 'bg-red-500'
                                        : guestTokenInfo.access_count >= guestTokenInfo.max_access * 0.8
                                          ? 'bg-amber-500'
                                          : 'bg-green-500'
                                        }`}
                                      style={{ width: `${Math.min((guestTokenInfo.access_count / guestTokenInfo.max_access) * 100, 100)}%` }}
                                    />
                                  </div>
                                </div>

                                {/* Status & Reset Button */}
                                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                                  <div className="text-xs text-amber-700 dark:text-amber-400">
                                    <p>Status: {guestTokenInfo.is_active ? 'Aktif' : 'Nonaktif'}</p>
                                    {guestTokenInfo.expires_at && (
                                      <p>Expired: {new Date(guestTokenInfo.expires_at).toLocaleDateString('id-ID')}</p>
                                    )}
                                  </div>

                                  {/* Reset Button - Show when access is low or exhausted */}
                                  {guestTokenInfo.access_count >= guestTokenInfo.max_access * 0.5 && (
                                    <button
                                      onClick={resetGuestAccess}
                                      disabled={resettingAccess}
                                      className="flex items-center gap-2 px-3 py-2 bg-amber-600 hover:bg-amber-700 disabled:bg-amber-400 text-white rounded-lg text-sm font-medium transition-colors"
                                    >
                                      {resettingAccess ? (
                                        <><Loader2 className="w-4 h-4 animate-spin" /> Resetting...</>
                                      ) : (
                                        <><RotateCcw className="w-4 h-4" /> Reset Akses (+10)</>
                                      )}
                                    </button>
                                  )}
                                </div>

                                {/* Warning Message */}
                                {guestTokenInfo.access_count >= guestTokenInfo.max_access && (
                                  <div className="mt-3 p-2 bg-red-100 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg">
                                    <p className="text-xs text-red-700 dark:text-red-400">
                                      <strong>Batas akses tercapai!</strong> Customer tidak bisa lihat akun lagi.
                                      {selectedOrder?.items?.some(item => !item.account_email) && (
                                        <span className="block mt-1">
                                          Ada akun yang belum dikirim. Klik "Reset Akses" biar customer bisa lihat lagi.
                                        </span>
                                      )}
                                    </p>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {(selectedOrder.status === 'pending' || selectedOrder.status === 'awaiting_confirmation') && (
                      <div className="flex gap-3 pt-4">
                        <button
                          onClick={() => {
                            updateOrderStatus(selectedOrder.id, 'paid');
                            setSelectedOrder(null);
                          }}
                          className="flex-1 px-4 py-2.5 rounded-lg bg-green-600 text-white hover:bg-green-700 transition-colors flex items-center justify-center gap-2"
                        >
                          <CheckCircle className="w-4 h-4" />
                          Konfirmasi Pembayaran
                        </button>
                        <button
                          onClick={() => {
                            updateOrderStatus(selectedOrder.id, 'cancelled');
                            setSelectedOrder(null);
                          }}
                          className="flex-1 px-4 py-2.5 rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors"
                        >
                          Batalkan
                        </button>
                      </div>
                    )}

                    {/* Refund button — only for paid/completed/processing */}
                    {(selectedOrder.status === 'paid' || selectedOrder.status === 'completed' || selectedOrder.status === 'processing') && (
                      <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                        <button
                          onClick={() => { setShowRefundModal(true); setRefundReason(''); setRefundType('full'); setSelectedRefundItems({}); }}
                          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-orange-300 dark:border-orange-700 bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-400 hover:bg-orange-100 dark:hover:bg-orange-900/30 transition-colors font-medium text-sm"
                        >
                          <RotateCcw className="w-4 h-4" />
                          Refund Order Ini
                        </button>
                        {!selectedOrder.user_id && (
                          <p className="text-xs text-slate-400 text-center mt-1.5">
                            Guest order — status akan diubah ke Refunded (tidak ada wallet)
                          </p>
                        )}
                      </div>
                    )}

                    {/* Already refunded info */}
                    {(selectedOrder.status === 'refunded' || ((selectedOrder as any).refunded_items && (selectedOrder as any).refunded_items.length > 0)) && (
                      <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                        <div className="flex items-start gap-3 p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
                          <RotateCcw className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
                          <div className="text-sm flex-1">
                            <p className="font-medium text-blue-800 dark:text-blue-300">
                              {selectedOrder.status === 'refunded' ? 'Order sudah direfund' : 'Ada item yang sudah direfund'}
                            </p>
                            {/* Show refunded items detail */}
                            {(selectedOrder as any).refunded_items && (selectedOrder as any).refunded_items.length > 0 && (
                              <div className="mt-1.5 space-y-0.5">
                                {((selectedOrder as any).refunded_items as any[]).map((ri: any, i: number) => (
                                  <p key={i} className="text-blue-600 dark:text-blue-400 text-xs">
                                    • {ri.product_name} x{ri.quantity_refunded} = {formatPrice(ri.refund_amount)}
                                  </p>
                                ))}
                              </div>
                            )}
                            {(selectedOrder as any).refund_reason && (
                              <p className="text-blue-600 dark:text-blue-400 mt-1 text-xs">
                                Alasan: {(selectedOrder as any).refund_reason}
                              </p>
                            )}
                            {(selectedOrder as any).refunded_at && (
                              <p className="text-blue-500 dark:text-blue-500 mt-0.5 text-xs">
                                {new Date((selectedOrder as any).refunded_at).toLocaleString('id-ID')}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Refund Confirmation Modal */}
            {showRefundModal && selectedOrder && (
              <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60">
                <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
                  <div className="p-6">
                    {/* Header */}
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center flex-shrink-0">
                        <RotateCcw className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-slate-900 dark:text-white">Konfirmasi Refund</h3>
                        <p className="text-xs text-slate-500">#{selectedOrder.invoice_code}</p>
                      </div>
                      <button
                        onClick={() => { setShowRefundModal(false); setRefundReason(''); setRefundType('full'); setSelectedRefundItems({}); }}
                        className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <X className="w-5 h-5 text-slate-400" />
                      </button>
                    </div>

                    {/* Refund Type Toggle */}
                    {selectedOrder.items && selectedOrder.items.length > 1 && (
                      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-4">
                        <button
                          onClick={() => { setRefundType('full'); setSelectedRefundItems({}); }}
                          className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${refundType === 'full'
                            ? 'bg-white dark:bg-slate-700 text-orange-600 dark:text-orange-400 shadow-sm'
                            : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                            }`}
                        >
                          Refund Semua
                        </button>
                        <button
                          onClick={() => {
                            setRefundType('partial');
                            // Pre-select all items at full quantity
                            const initial: Record<number, number> = {};
                            selectedOrder.items?.forEach((item, idx) => {
                              initial[idx] = item.quantity || 1;
                            });
                            setSelectedRefundItems(initial);
                          }}
                          className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${refundType === 'partial'
                            ? 'bg-white dark:bg-slate-700 text-orange-600 dark:text-orange-400 shadow-sm'
                            : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                            }`}
                        >
                          Pilih Item
                        </button>
                      </div>
                    )}

                    {/* Per-Item Selection (only in partial mode) */}
                    {refundType === 'partial' && selectedOrder.items && (
                      <div className="mb-4 space-y-2">
                        <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                          Pilih item yang ingin direfund:
                        </label>
                        {selectedOrder.items.map((item, index) => {
                          const isSelected = selectedRefundItems[index] !== undefined;
                          const maxQty = item.quantity || 1;
                          const selectedQty = selectedRefundItems[index] || 0;
                          const itemTotal = item.price * (isSelected ? selectedQty : 0);

                          return (
                            <div
                              key={index}
                              className={`p-3 rounded-xl border-2 transition-all cursor-pointer ${isSelected
                                ? 'border-orange-300 dark:border-orange-700 bg-orange-50 dark:bg-orange-900/20'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600'
                                }`}
                              onClick={() => toggleRefundItem(index, maxQty)}
                            >
                              <div className="flex items-center gap-3">
                                {/* Checkbox */}
                                <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-colors ${isSelected
                                  ? 'border-orange-500 bg-orange-500'
                                  : 'border-slate-300 dark:border-slate-600'
                                  }`}>
                                  {isSelected && <Check className="w-3 h-3 text-white" />}
                                </div>

                                {/* Item info */}
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-sm text-slate-900 dark:text-white truncate">
                                    {item.product_name}
                                  </p>
                                  <p className="text-xs text-slate-500">
                                    {item.variant_name || item.duration || ''} · {formatPrice(item.price)}/pcs
                                  </p>
                                </div>

                                {/* Item total */}
                                <span className={`text-sm font-medium ${isSelected ? 'text-orange-600 dark:text-orange-400' : 'text-slate-400'}`}>
                                  {isSelected ? formatPrice(itemTotal) : '—'}
                                </span>
                              </div>

                              {/* Quantity selector (only when selected and qty > 1) */}
                              {isSelected && maxQty > 1 && (
                                <div className="flex items-center gap-2 mt-2 ml-8" onClick={e => e.stopPropagation()}>
                                  <span className="text-xs text-slate-500">Jumlah refund:</span>
                                  <div className="flex items-center gap-1">
                                    <button
                                      onClick={() => changeRefundItemQty(index, selectedQty - 1, maxQty)}
                                      className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-600 flex items-center justify-center text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors text-sm font-bold"
                                    >
                                      −
                                    </button>
                                    <input
                                      type="number"
                                      min={1}
                                      max={maxQty}
                                      value={selectedQty}
                                      onChange={e => changeRefundItemQty(index, parseInt(e.target.value) || 0, maxQty)}
                                      className="w-12 h-7 text-center text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-1 focus:ring-orange-500 outline-none"
                                    />
                                    <button
                                      onClick={() => changeRefundItemQty(index, selectedQty + 1, maxQty)}
                                      className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-600 flex items-center justify-center text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors text-sm font-bold"
                                    >
                                      +
                                    </button>
                                    <span className="text-xs text-slate-400">/ {maxQty}</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Order summary */}
                    <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4 mb-4 space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Customer</span>
                        <span className="font-medium text-slate-900 dark:text-white">{selectedOrder.customer_name}</span>
                      </div>
                      {refundType === 'partial' && Object.keys(selectedRefundItems).length > 0 ? (
                        <>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Total Order</span>
                            <span className="text-slate-700 dark:text-slate-300">{formatPrice(selectedOrder.final_amount || selectedOrder.total_amount)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Jumlah Refund</span>
                            <span className="font-bold text-orange-600 dark:text-orange-400">
                              {formatPrice(calculatePartialRefundTotal())}
                              {isFullRefund() && <span className="text-xs font-normal text-slate-400 ml-1">(full)</span>}
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="flex justify-between">
                          <span className="text-slate-500">Jumlah Refund</span>
                          <span className="font-bold text-orange-600 dark:text-orange-400">
                            {formatPrice(selectedOrder.final_amount || selectedOrder.total_amount)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-slate-500">Metode Bayar</span>
                        <span className="uppercase text-slate-700 dark:text-slate-300">{selectedOrder.payment_method}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Tipe User</span>
                        <span className={`font-medium ${selectedOrder.user_id ? 'text-green-600' : 'text-slate-500'}`}>
                          {selectedOrder.user_id ? '✅ Login — saldo dikembalikan ke wallet' : '👤 Guest — tidak ada wallet'}
                        </span>
                      </div>
                    </div>

                    {/* Reason input */}
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Alasan Refund <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        value={refundReason}
                        onChange={e => setRefundReason(e.target.value)}
                        placeholder="Contoh: Stok habis, produk tidak tersedia, dll."
                        rows={3}
                        className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 outline-none resize-none"
                      />
                      {/* Quick reason chips */}
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {['Stok habis', 'Produk tidak tersedia', 'Kesalahan harga', 'Permintaan customer'].map(r => (
                          <button
                            key={r}
                            onClick={() => setRefundReason(r)}
                            className="px-2.5 py-1 rounded-full text-xs border border-slate-200 dark:border-slate-700 hover:border-orange-400 hover:text-orange-600 transition-colors"
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Warning */}
                    <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 mb-5 text-xs text-amber-700 dark:text-amber-400">
                      <span className="text-base leading-none">⚠️</span>
                      <span>
                        {refundType === 'partial' && !isFullRefund()
                          ? <>Refund parsial — hanya item yang dipilih yang akan direfund. Order tetap aktif.</>
                          : <>Tindakan ini tidak bisa dibatalkan. Order akan ditandai <strong>Refunded</strong> dan tidak masuk ke laporan pendapatan.</>
                        }
                      </span>
                    </div>

                    {/* Buttons */}
                    <div className="flex gap-3">
                      <button
                        onClick={() => { setShowRefundModal(false); setRefundReason(''); setRefundType('full'); setSelectedRefundItems({}); }}
                        disabled={refunding}
                        className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-sm font-medium"
                      >
                        Batal
                      </button>
                      <button
                        onClick={refundOrder}
                        disabled={refunding || !refundReason.trim() || (refundType === 'partial' && Object.keys(selectedRefundItems).length === 0)}
                        className="flex-1 px-4 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white transition-colors text-sm font-medium flex items-center justify-center gap-2"
                      >
                        {refunding
                          ? <><Loader2 className="w-4 h-4 animate-spin" />Memproses...</>
                          : <><RotateCcw className="w-4 h-4" />
                            {refundType === 'partial' && !isFullRefund()
                              ? `Refund ${formatPrice(calculatePartialRefundTotal())}`
                              : 'Proses Refund'
                            }
                          </>
                        }
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
