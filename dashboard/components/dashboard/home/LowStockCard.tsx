import Link from 'next/link'
import type { LowStockItem } from '@/lib/dashboard-home-dummy'
import { stockDotClass } from './DashboardBadges'

export function LowStockCard({ items }: { items: LowStockItem[] }) {
  return (
    <section
      aria-labelledby="low-stock-heading"
      className="flex h-full flex-col rounded-xl border border-line bg-white"
    >
      <div className="flex items-baseline justify-between gap-3 px-6 pt-6">
        <h2
          id="low-stock-heading"
          className="text-[15px] font-semibold tracking-tight text-ink"
        >
          Low Stock Alerts
        </h2>
        <Link
          href="/dashboard/inventory"
          className="shrink-0 text-[13px] font-medium text-ink-muted transition hover:text-brand"
        >
          View inventory →
        </Link>
      </div>

      <ul className="mt-5 flex-1 px-2 pb-2">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-start gap-3 rounded-lg px-4 py-3.5 transition-colors duration-150 hover:bg-[#FAFAF9]"
          >
            <span
              className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${stockDotClass(item.status)}`}
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-ink">
                {item.name}
              </p>
              <p className="mt-1 text-[12px] text-ink-muted">
                {item.remaining} remaining · {item.status}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
