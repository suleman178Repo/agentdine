'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AlertTriangle, ChefHat, Package } from 'lucide-react'
import {
  EMPTY_OVERVIEW,
  OVERVIEW_DATA,
  formatOverviewMoney,
  type DateRange,
  type OverviewDataset,
  type PrepItem,
} from '@/lib/overview-dummy'

const RANGES: DateRange[] = [7, 30, 90]

const urgencyStyles: Record<
  PrepItem['urgency'],
  { bar: string; badge: string; label: string }
> = {
  high: {
    bar: 'bg-[#EF4444]',
    badge: 'bg-[#FEF2F2] text-[#B91C1C]',
    label: 'Urgent',
  },
  medium: {
    bar: 'bg-[#FF4D00]',
    badge: 'bg-[#FFF7ED] text-[#D13500]',
    label: 'Soon',
  },
  low: {
    bar: 'bg-[#22C55E]',
    badge: 'bg-[#F0FDF4] text-[#15803D]',
    label: 'Later',
  },
}

function OverviewSkeleton() {
  return (
    <div className="flex w-full flex-col gap-4" aria-busy aria-label="Loading overview">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-[118px] animate-pulse rounded-[24px] bg-white p-5"
          >
            <div className="h-3 w-24 rounded-full bg-[#E7E5E4]" />
            <div className="mt-5 h-8 w-28 rounded-full bg-[#E7E5E4]" />
            <div className="mt-4 h-3 w-20 rounded-full bg-[#F0ECE5]" />
          </div>
        ))}
      </div>

      <div className="h-[320px] animate-pulse rounded-[24px] bg-white p-5">
        <div className="h-4 w-32 rounded-full bg-[#E7E5E4]" />
        <div className="mt-6 h-[240px] rounded-2xl bg-[#F0ECE5]" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="h-[220px] animate-pulse rounded-[24px] bg-white p-5">
          <div className="h-4 w-28 rounded-full bg-[#E7E5E4]" />
          <div className="mt-5 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-12 rounded-2xl bg-[#F0ECE5]" />
            ))}
          </div>
        </div>
        <div className="h-[80px] animate-pulse rounded-[24px] bg-white p-5 xl:h-auto">
          <div className="h-10 rounded-full bg-[#FEE2E2]" />
        </div>
      </div>
    </div>
  )
}

function KpiCards({ data }: { data: OverviewDataset }) {
  if (data.isEmpty || data.kpis.totalOrders === 0) {
    return (
      <section
        aria-label="Key metrics"
        className="rounded-[24px] border border-dashed border-[#E7E5E4] bg-white px-6 py-12 text-center"
      >
        <Package className="mx-auto h-8 w-8 text-[#D6D3D1]" strokeWidth={1.5} />
        <p className="mt-3 text-base font-semibold text-[#171717]">
          No sales yet in this period.
        </p>
        <p className="mt-1 text-sm text-[#737373]">
          Orders and revenue will show up here once you start selling.
        </p>
      </section>
    )
  }

  const cards = [
    {
      id: 'revenue',
      label: 'Total Revenue',
      value: formatOverviewMoney(data.kpis.totalRevenue),
      hint: `Last ${data.range} days`,
    },
    {
      id: 'orders',
      label: 'Total Orders',
      value: data.kpis.totalOrders.toLocaleString('en-PK'),
      hint: `Last ${data.range} days`,
    },
    {
      id: 'aov',
      label: 'Avg Order Value',
      value: formatOverviewMoney(data.kpis.avgOrderValue),
      hint: 'Per completed order',
    },
    {
      id: 'items',
      label: 'Items Sold',
      value: data.kpis.itemsSold.toLocaleString('en-PK'),
      hint: 'Across all orders',
    },
  ]

  return (
    <section aria-label="Key metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <article
          key={card.id}
          className="rounded-[24px] bg-white p-5 transition hover:shadow-sm"
        >
          <p className="text-sm font-medium text-[#737373]">{card.label}</p>
          <p className="mt-3 text-3xl font-bold tracking-tight text-[#171717] lg:text-[2rem]">
            {card.value}
          </p>
          <p className="mt-3 text-xs text-[#A8A29E]">{card.hint}</p>
        </article>
      ))}
    </section>
  )
}

function SalesChart({ data }: { data: OverviewDataset }) {
  return (
    <section className="rounded-[24px] bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-[#171717]">Sales</h2>
          <p className="mt-0.5 text-sm text-[#737373]">
            Daily revenue and orders · last {data.range} days
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium text-[#737373]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#FF4D00]" />
            Revenue
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#171717]" />
            Orders
          </span>
        </div>
      </div>

      {data.isEmpty ? (
        <div className="flex h-[260px] items-center justify-center rounded-2xl bg-[#FFFDF9]">
          <p className="text-sm text-[#737373]">No sales yet in this period.</p>
        </div>
      ) : (
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data.sales} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FF4D00" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#FF4D00" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#E7E5E4" strokeDasharray="4 4" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: '#A8A29E', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
                minTickGap={28}
              />
              <YAxis
                yAxisId="revenue"
                tick={{ fill: '#A8A29E', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={56}
                tickFormatter={(v: number) =>
                  v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)
                }
              />
              <YAxis
                yAxisId="orders"
                orientation="right"
                tick={{ fill: '#A8A29E', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={36}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 16,
                  border: '1px solid #E7E5E4',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.06)',
                }}
                formatter={(value, name) => {
                  const n = typeof value === 'number' ? value : Number(value)
                  if (name === 'revenue') return [formatOverviewMoney(n), 'Revenue']
                  return [n.toLocaleString('en-PK'), 'Orders']
                }}
                labelStyle={{ color: '#171717', fontWeight: 600 }}
              />
              <Area
                yAxisId="revenue"
                type="monotone"
                dataKey="revenue"
                stroke="#FF4D00"
                strokeWidth={2.5}
                fill="url(#revenueFill)"
                name="revenue"
              />
              <Line
                yAxisId="orders"
                type="monotone"
                dataKey="orders"
                stroke="#171717"
                strokeWidth={2}
                dot={false}
                name="orders"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  )
}

function PrepBrief({ items }: { items: PrepItem[] }) {
  return (
    <section className="rounded-[24px] bg-white p-5">
      <div className="mb-4 flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFF7ED]">
          <ChefHat className="h-4 w-4 text-[#FF4D00]" strokeWidth={1.75} />
        </div>
        <div>
          <h2 className="text-xl font-semibold text-[#171717]">Prep brief</h2>
          <p className="text-sm text-[#737373]">Kitchen focus for this period</p>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="rounded-2xl bg-[#FFFDF9] px-4 py-6 text-center text-sm text-[#737373]">
          No prep tasks right now.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((item) => {
            const style = urgencyStyles[item.urgency]
            return (
              <li
                key={item.id}
                className="flex items-center gap-3 rounded-2xl border border-[#E7E5E4] bg-[#FFFDF9] px-3.5 py-3"
              >
                <span
                  className={`h-10 w-1 shrink-0 rounded-full ${style.bar}`}
                  aria-hidden
                />
                <p className="min-w-0 flex-1 text-sm font-medium text-[#171717]">
                  {item.message}
                </p>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${style.badge}`}
                >
                  {style.label}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function LowStockStrip({ count }: { count: number }) {
  if (count <= 0) return null

  return (
    <Link
      href="/dashboard/inventory"
      className="flex items-center gap-3 rounded-[24px] border border-[#FECACA] bg-[#FEF2F2] px-5 py-4 transition hover:bg-[#FEE2E2]"
    >
      <span className="inline-flex items-center gap-2 rounded-full bg-[#EF4444] px-3 py-1 text-xs font-semibold text-white">
        <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2} />
        {count} items low/out of stock
      </span>
      <p className="text-sm text-[#991B1B]">
        Review inventory and restock before service →
      </p>
    </Link>
  )
}

export function OverviewPageClient() {
  const [range, setRange] = useState<DateRange>(7)
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<OverviewDataset>(OVERVIEW_DATA[7])
  const [forceEmpty, setForceEmpty] = useState(false)

  useEffect(() => {
    setLoading(true)
    const t = window.setTimeout(() => {
      setData(forceEmpty ? { ...EMPTY_OVERVIEW, range } : OVERVIEW_DATA[range])
      setLoading(false)
    }, 450)
    return () => window.clearTimeout(t)
  }, [range, forceEmpty])

  return (
    <div className="flex w-full flex-col gap-4 p-4 lg:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#171717] lg:text-4xl">
            Overview
          </h1>
          <p className="mt-1 text-sm text-[#737373]">
            Here&apos;s what&apos;s happening with your restaurant.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full bg-white p-1 shadow-sm">
            {RANGES.map((r) => {
              const active = range === r && !forceEmpty
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setForceEmpty(false)
                    setRange(r)
                  }}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                    active
                      ? 'bg-[#FF4D00] text-white shadow-md shadow-[#FF4D00]/30'
                      : 'text-[#737373] hover:text-[#171717]'
                  }`}
                >
                  {r}
                </button>
              )
            })}
          </div>
          <button
            type="button"
            onClick={() => setForceEmpty(true)}
            className={`rounded-full px-3 py-2 text-xs font-medium transition ${
              forceEmpty
                ? 'bg-[#171717] text-white'
                : 'bg-[#FFF7ED] text-[#D13500] hover:bg-[#FFEDD5]'
            }`}
            title="Preview empty sales state"
          >
            Empty
          </button>
        </div>
      </div>

      {loading ? (
        <OverviewSkeleton />
      ) : (
        <>
          <KpiCards data={data} />
          <SalesChart data={data} />
          <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
            <PrepBrief items={data.prep} />
            <div className="flex flex-col gap-4">
              <LowStockStrip count={data.lowStockCount} />
              <aside className="flex flex-1 flex-col justify-center rounded-[24px] bg-[#1A1614] p-6 text-white">
                <p className="text-sm text-white/60">Period snapshot</p>
                <p className="mt-2 text-2xl font-bold tracking-tight lg:text-3xl">
                  {data.isEmpty
                    ? 'Waiting on first sale'
                    : `${data.kpis.totalOrders} orders`}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-white/65">
                  {data.isEmpty
                    ? 'Switch back to 7 / 30 / 90 to see live dummy metrics.'
                    : `Revenue tracked across the last ${data.range} days with prep and stock alerts on the side.`}
                </p>
                <div
                  aria-hidden
                  className="mt-5 h-1 w-16 rounded-full bg-[#FF4D00]"
                />
              </aside>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
