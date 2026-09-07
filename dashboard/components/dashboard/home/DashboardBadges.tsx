import type { OrderSource, OrderStatus, StockLevel } from '@/lib/dashboard-home-dummy'

export function StatusBadge({ status }: { status: OrderStatus }) {
  const styles: Record<OrderStatus, string> = {
    Confirmed: 'text-[#15803D] bg-[#F0FDF4]',
    Pending: 'text-[#A16207] bg-[#FFFBEB]',
    Cancelled: 'text-[#B91C1C] bg-[#FEF2F2]',
  }

  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium tracking-wide ${styles[status]}`}
    >
      {status}
    </span>
  )
}

export function SourceBadge({ source }: { source: OrderSource }) {
  const styles: Record<OrderSource, string> = {
    WhatsApp: 'text-[#1D4ED8] bg-[#EFF6FF]',
    Dashboard: 'text-[#D13500] bg-[#FFF7ED]',
    'Walk-in': 'text-[#57534E] bg-[#F5F5F4]',
  }

  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium tracking-wide ${styles[source]}`}
    >
      {source}
    </span>
  )
}

export function stockDotClass(status: StockLevel) {
  return status === 'Out of stock' ? 'bg-[#EF4444]' : 'bg-[#EAB308]'
}
