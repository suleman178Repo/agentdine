// TODO: replace with GET /analytics/sales + /forecasts
import { DUMMY_MENU_SEED } from '@/lib/menu-dummy'

export type DateRange = 7 | 30 | 90

export type TopSeller = {
  name: string
  quantity: number
}

export type HourBucket = {
  hour: number
  label: string
  orders: number
}

export type ForecastMode = 'normal' | 'estimate' | 'insufficient'

export type ForecastPoint = {
  day: string
  actual: number | null
  forecast: number
  lower: number
  upper: number
}

export type ForecastItem = {
  id: string
  name: string
  mode: ForecastMode
  series: ForecastPoint[]
}

function hourLabel(h: number) {
  if (h === 0) return '12a'
  if (h < 12) return `${h}a`
  if (h === 12) return '12p'
  return `${h - 12}p`
}

function buildTopSellers(range: DateRange, empty: boolean): TopSeller[] {
  if (empty) return []
  const scale = range === 7 ? 1 : range === 30 ? 3.8 : 11
  const base = [
    { name: 'Zinger Burger', quantity: 86 },
    { name: 'Chicken Shawarma', quantity: 72 },
    { name: 'Chicken Biryani', quantity: 58 },
    { name: 'French Fries', quantity: 51 },
    { name: 'Mint Lemonade', quantity: 44 },
    { name: 'Club Sandwich', quantity: 31 },
  ]
  return base.map((item) => ({
    ...item,
    quantity: Math.round(item.quantity * scale * (0.85 + (item.quantity % 7) * 0.02)),
  }))
}

function buildPeakHours(range: DateRange): HourBucket[] {
  const boost = range === 7 ? 1 : range === 30 ? 1.35 : 1.7
  return Array.from({ length: 24 }, (_, hour) => {
    let orders = 2
    if (hour >= 12 && hour <= 14) orders = 18 + (hour === 13 ? 6 : 0)
    else if (hour >= 19 && hour <= 22) orders = 22 + (hour === 20 ? 14 : hour === 21 ? 8 : 2)
    else if (hour >= 8 && hour <= 10) orders = 8
    else if (hour >= 15 && hour <= 17) orders = 10
    else if (hour < 7 || hour > 23) orders = 1
    return {
      hour,
      label: hourLabel(hour),
      orders: Math.round(orders * boost),
    }
  })
}

function buildForecastSeries(seed: number, mode: ForecastMode): ForecastPoint[] {
  if (mode === 'insufficient') return []

  return Array.from({ length: 14 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (13 - i))
    const wave = Math.sin((i + seed) * 0.55) * 4 + 18 + seed
    const forecast = Math.max(4, Math.round(wave))
    const band = mode === 'estimate' ? 7 : 4
    const isPast = i < 10
    return {
      day: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
      actual: isPast
        ? Math.max(3, Math.round(forecast + Math.sin(i * 1.2) * 2 - 1))
        : null,
      forecast,
      lower: Math.max(1, forecast - band),
      upper: forecast + band,
    }
  })
}

const FORECAST_MODES: ForecastMode[] = [
  'normal',
  'normal',
  'estimate',
  'insufficient',
  'normal',
  'estimate',
]

export const FORECAST_ITEMS: ForecastItem[] = DUMMY_MENU_SEED.map((item, i) => {
  const mode = FORECAST_MODES[i % FORECAST_MODES.length]
  return {
    id: item.id,
    name: item.name,
    mode,
    series: buildForecastSeries(i + 2, mode),
  }
})

export type SalesForecastDataset = {
  range: DateRange
  topSellers: TopSeller[]
  peakHours: HourBucket[]
  peakHour: number
  isEmpty: boolean
}

export function getSalesForecastData(
  range: DateRange,
  empty = false
): SalesForecastDataset {
  const peakHours = buildPeakHours(range)
  const peakHour = peakHours.reduce((best, h) =>
    h.orders > best.orders ? h : best
  ).hour

  return {
    range,
    topSellers: buildTopSellers(range, empty),
    peakHours,
    peakHour,
    isEmpty: empty,
  }
}

export function peakHourNote(hour: number) {
  const label =
    hour === 0
      ? '12 AM'
      : hour < 12
        ? `${hour} AM`
        : hour === 12
          ? '12 PM'
          : `${hour - 12} PM`
  return `Peak at ${label} — staff extra help.`
}
