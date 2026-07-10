import { cn } from '@/shared/utils'

type OrderStatus = 'pending' | 'paid' | 'processing' | 'completed' | 'cancelled' | 'expired' | 'refunded'

interface StatusBadgeProps {
  status: OrderStatus
  className?: string
}

const statusConfig: Record<OrderStatus, { label: string; className: string }> = {
  pending: {
    label: 'Menunggu Pembayaran',
    className: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400 border-yellow-200 dark:border-yellow-800',
  },
  paid: {
    label: 'Dibayar',
    className: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 border-blue-200 dark:border-blue-800',
  },
  processing: {
    label: 'Diproses',
    className: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800',
  },
  completed: {
    label: 'Selesai',
    className: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 border-green-200 dark:border-green-800',
  },
  cancelled: {
    label: 'Dibatalkan',
    className: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-800',
  },
  expired: {
    label: 'Kadaluarsa',
    className: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400 border-gray-200 dark:border-gray-700',
  },
  refunded: {
    label: 'Dikembalikan',
    className: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400 border-purple-200 dark:border-purple-800',
  },
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = statusConfig[status] || statusConfig.pending

  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border transition-colors',
        config.className,
        className
      )}
    >
      <span className={cn(
        'w-1.5 h-1.5 rounded-full mr-1.5',
        status === 'pending' && 'bg-yellow-500 animate-pulse',
        status === 'paid' && 'bg-blue-500',
        status === 'processing' && 'bg-indigo-500 animate-pulse',
        status === 'completed' && 'bg-green-500',
        status === 'cancelled' && 'bg-red-500',
        status === 'expired' && 'bg-gray-500',
        status === 'refunded' && 'bg-purple-500',
      )} />
      {config.label}
    </span>
  )
}

export default StatusBadge
