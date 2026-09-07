import Link from 'next/link'
import type { RecentOrder } from '@/lib/dashboard-home-dummy'
import { SourceBadge, StatusBadge } from './DashboardBadges'

export function RecentOrdersCard({ orders }: { orders: RecentOrder[] }) {
  return (
    <section
      aria-labelledby="recent-orders-heading"
      className="overflow-hidden rounded-xl border border-line bg-white"
    >
      <div className="flex items-baseline justify-between gap-4 px-6 pb-1 pt-6">
        <h2
          id="recent-orders-heading"
          className="text-[15px] font-semibold tracking-tight text-ink"
        >
          Recent Orders
        </h2>
        <Link
          href="/dashboard/orders"
          className="text-[13px] font-medium text-ink-muted transition hover:text-brand"
        >
          View all →
        </Link>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="min-w-full text-left">
          <thead>
            <tr className="border-y border-line">
              {[
                'Order ID',
                'Customer',
                'Items',
                'Total',
                'Source',
                'Status',
                'Time',
              ].map((col) => (
                <th
                  key={col}
                  className="whitespace-nowrap px-6 py-3 text-[11px] font-medium uppercase tracking-[0.06em] text-ink-muted first:pl-6 last:pr-6"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr
                key={order.id}
                className="border-b border-line last:border-b-0 transition-colors duration-150 hover:bg-[#FAFAF9]"
              >
                <td className="whitespace-nowrap px-6 py-4 text-[13px] font-medium text-ink">
                  {order.id}
                </td>
                <td className="whitespace-nowrap px-6 py-4 text-[13px] text-ink-muted">
                  {order.customer}
                </td>
                <td className="whitespace-nowrap px-6 py-4 text-[13px] tabular-nums text-ink">
                  {order.items}
                </td>
                <td className="whitespace-nowrap px-6 py-4 text-[13px] font-medium tabular-nums text-ink">
                  {order.total}
                </td>
                <td className="whitespace-nowrap px-6 py-4">
                  <SourceBadge source={order.source} />
                </td>
                <td className="whitespace-nowrap px-6 py-4">
                  <StatusBadge status={order.status} />
                </td>
                <td className="whitespace-nowrap px-6 py-4 text-[13px] text-ink-muted">
                  {order.time}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
