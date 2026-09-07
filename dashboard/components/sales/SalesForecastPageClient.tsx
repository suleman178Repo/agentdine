'use client'

import { useMemo, useState } from 'react'
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  FORECAST_ITEMS,
  getSalesForecastData,
  peakHourNote,
  type DateRange,
  type ForecastMode,
} from '@/lib/sales-forecast-dummy'

const RANGES: DateRange[] = [7, 30, 90]

function modeBadge(mode: ForecastMode) {
  if (mode === 'estimate') {
    return (
      <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-300/60">
        Estimate
      </span>
    )
  }
  if (mode === 'insufficient') {
    return (
      <span className="inline-flex rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-neutral-600 ring-1 ring-neutral-300">
        No history
      </span>
    )
  }
  return (
    <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-emerald-800 ring-1 ring-emerald-200">
      Forecast
    </span>
  )
}

export function SalesForecastPageClient() {
  const [range, setRange] = useState<DateRange>(7)
  const [forceEmpty, setForceEmpty] = useState(false)
  const [itemId, setItemId] = useState(FORECAST_ITEMS[0]?.id ?? '')

  const data = useMemo(
    () => getSalesForecastData(range, forceEmpty),
    [range, forceEmpty]
  )

  const selectedItem = useMemo(
    () => FORECAST_ITEMS.find((i) => i.id === itemId) ?? FORECAST_ITEMS[0],
    [itemId]
  )

  const peakLabel =
    data.peakHours.find((h) => h.hour === data.peakHour)?.label ?? ''

  return (
    <div className="flex w-full flex-col gap-4 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            Sales & Forecasting
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            Top sellers, peak hours, and per-item demand forecasts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full bg-white p-1 shadow-sm ring-1 ring-neutral-200">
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
                      ? 'bg-[#FF4D00] text-white shadow-md shadow-orange-500/30'
                      : 'text-neutral-600 hover:text-neutral-900'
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
                ? 'bg-neutral-900 text-white'
                : 'bg-[#FFF0E8] text-[#D13500] hover:bg-orange-100'
            }`}
            title="Preview empty sales state"
          >
            Empty
          </button>
        </div>
      </div>

      {/* Top-selling items */}
      <section className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm ring-1 ring-[#FF4D00]/10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-neutral-900">
              Top-selling items
            </h2>
            <p className="text-sm text-neutral-500">
              By quantity sold · last {range} days
            </p>
          </div>
        </div>

        {data.isEmpty || data.topSellers.length === 0 ? (
          <div className="flex h-[260px] items-center justify-center rounded-2xl bg-[#FFFDF9]">
            <p className="text-sm font-medium text-neutral-500">
              No sales in this period.
            </p>
          </div>
        ) : (
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.topSellers}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
              >
                <CartesianGrid
                  stroke="#E7E5E4"
                  strokeDasharray="4 4"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  tick={{ fill: '#A8A29E', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={120}
                  tick={{ fill: '#44403C', fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#FFF0E8' }}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #E7E5E4',
                  }}
                  formatter={(value) => [
                    typeof value === 'number' ? value : Number(value),
                    'Qty sold',
                  ]}
                />
                <Bar
                  dataKey="quantity"
                  fill="#FF4D00"
                  radius={[0, 8, 8, 0]}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Peak hours */}
      <section className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm ring-1 ring-[#FF4D00]/10">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-neutral-900">Peak hours</h2>
            <p className="text-sm text-neutral-500">
              Order volume across 24 hours · last {range} days
            </p>
          </div>
          <p className="rounded-full bg-[#FFF0E8] px-3 py-1.5 text-xs font-semibold text-[#D13500] ring-1 ring-orange-200">
            {peakHourNote(data.peakHour)}
          </p>
        </div>

        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data.peakHours}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                stroke="#E7E5E4"
                strokeDasharray="4 4"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fill: '#A8A29E', fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                interval={1}
              />
              <YAxis
                tick={{ fill: '#A8A29E', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={32}
              />
              <Tooltip
                cursor={{ fill: '#FFF0E8' }}
                contentStyle={{
                  borderRadius: 12,
                  border: '1px solid #E7E5E4',
                }}
                formatter={(value) => [
                  typeof value === 'number' ? value : Number(value),
                  'Orders',
                ]}
                labelFormatter={(label) => `Hour ${label}`}
              />
              <Bar dataKey="orders" radius={[6, 6, 0, 0]} barSize={14}>
                {data.peakHours.map((h) => (
                  <Cell
                    key={h.hour}
                    fill={
                      h.hour === data.peakHour ? '#D13500' : '#FFB347'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-center text-xs text-neutral-500">
          Busiest slot highlighted at{' '}
          <span className="font-semibold text-[#D13500]">{peakLabel}</span>
        </p>
      </section>

      {/* Per-item forecast */}
      <section className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm ring-1 ring-[#FF4D00]/10">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-neutral-900">
              Per-item forecast
            </h2>
            <p className="text-sm text-neutral-500">
              Demand outlook with confidence band
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectedItem ? modeBadge(selectedItem.mode) : null}
            <select
              value={itemId}
              onChange={(e) => setItemId(e.target.value)}
              className="rounded-full border border-neutral-200 bg-white px-3 py-2 text-sm font-semibold text-neutral-900 outline-none focus:border-[#FF4D00] focus:ring-2 focus:ring-[#FF4D00]/20"
            >
              {FORECAST_ITEMS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!selectedItem || selectedItem.mode === 'insufficient' ? (
          <div className="flex h-[280px] flex-col items-center justify-center gap-2 rounded-2xl bg-neutral-50">
            <p className="text-sm font-semibold text-neutral-800">
              Not enough history to forecast yet
            </p>
            <p className="max-w-sm text-center text-xs text-neutral-500">
              Keep taking orders for this item — forecasts appear after enough
              daily sales history.
            </p>
          </div>
        ) : (
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={selectedItem.series}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="bandFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FF4D00" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="#FF4D00" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="#E7E5E4"
                  strokeDasharray="4 4"
                  vertical={false}
                />
                <XAxis
                  dataKey="day"
                  tick={{ fill: '#A8A29E', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fill: '#A8A29E', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={36}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #E7E5E4',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="upper"
                  stroke="none"
                  fill="url(#bandFill)"
                  name="Upper"
                />
                <Area
                  type="monotone"
                  dataKey="lower"
                  stroke="none"
                  fill="#fff"
                  name="Lower"
                />
                <Line
                  type="monotone"
                  dataKey="forecast"
                  stroke="#FF4D00"
                  strokeWidth={2.5}
                  dot={false}
                  name="Forecast"
                  strokeDasharray={
                    selectedItem.mode === 'estimate' ? '6 4' : undefined
                  }
                />
                <Line
                  type="monotone"
                  dataKey="actual"
                  stroke="#171717"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#171717' }}
                  connectNulls={false}
                  name="Actual"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}

        {selectedItem?.mode === 'estimate' ? (
          <p className="mt-3 text-xs text-amber-800">
            Dashed line = rough estimate from limited history. Treat as
            directional, not exact.
          </p>
        ) : null}
        {selectedItem?.mode === 'normal' ? (
          <p className="mt-3 text-xs text-neutral-500">
            Shaded band = expected range. Black = past actuals · Orange =
            forecast.
          </p>
        ) : null}
      </section>
    </div>
  )
}
