// TODO: replace with GET /analytics/summary
export type DateRange = 7 | 30 | 90

export type OverviewKpis = {
  totalRevenue: number
  totalOrders: number
  avgOrderValue: number
  itemsSold: number
}

export type SalesPoint = {
  date: string
  label: string
  revenue: number
  orders: number
}

export type PrepItem = {
  id: string
  message: string
  urgency: 'high' | 'medium' | 'low'
}

export type OverviewDataset = {
  range: DateRange
  kpis: OverviewKpis
  sales: SalesPoint[]
  prep: PrepItem[]
  lowStockCount: number
  isEmpty: boolean
}

function buildSales(
  days: number,
  seed: number,
  empty: boolean
): SalesPoint[] {
  if (empty) {
    return Array.from({ length: Math.min(days, 14) }, (_, i) => {
      const d = new Date()
      d.setDate(d.getDate() - (Math.min(days, 14) - 1 - i))
      return {
        date: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
        revenue: 0,
        orders: 0,
      }
    })
  }

  return Array.from({ length: days }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (days - 1 - i))
    const wave = Math.sin((i + seed) * 0.45) * 0.35 + 1
    const weekendBoost = d.getDay() === 0 || d.getDay() === 6 ? 1.25 : 1
    const revenue = Math.round((4200 + seed * 80 + i * 95) * wave * weekendBoost)
    const orders = Math.max(4, Math.round(revenue / (380 + (seed % 40))))
    return {
      date: d.toISOString().slice(0, 10),
      label: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
      revenue,
      orders,
    }
  })
}

function kpisFromSales(sales: SalesPoint[]): OverviewKpis {
  const totalRevenue = sales.reduce((s, p) => s + p.revenue, 0)
  const totalOrders = sales.reduce((s, p) => s + p.orders, 0)
  const itemsSold = Math.round(totalOrders * 2.4)
  const avgOrderValue = totalOrders === 0 ? 0 : Math.round(totalRevenue / totalOrders)
  return { totalRevenue, totalOrders, avgOrderValue, itemsSold }
}

const PREP_BY_RANGE: Record<DateRange, PrepItem[]> = {
  7: [
    { id: '1', message: 'Prepare 12 more Chicken Burger', urgency: 'high' },
    { id: '2', message: 'Prep 8 Zinger wraps for evening rush', urgency: 'high' },
    { id: '3', message: 'Restock fries bags before 6pm', urgency: 'medium' },
    { id: '4', message: 'Portion 6 dessert boxes', urgency: 'low' },
  ],
  30: [
    { id: '1', message: 'Prepare 18 more Chicken Burger', urgency: 'high' },
    { id: '2', message: 'Batch sauce for weekend catering', urgency: 'medium' },
    { id: '3', message: 'Prep 10 shawarma trays', urgency: 'medium' },
    { id: '4', message: 'Label chilled drinks for fridge 2', urgency: 'low' },
    { id: '5', message: 'Thaw buns for tomorrow lunch', urgency: 'low' },
  ],
  90: [
    { id: '1', message: 'Prepare 9 more Chicken Burger', urgency: 'medium' },
    { id: '2', message: 'Order spice mix — 2 days left', urgency: 'high' },
    { id: '3', message: 'Prep salad garnish for dinner', urgency: 'low' },
  ],
}

function makeDataset(range: DateRange, seed: number, empty = false): OverviewDataset {
  const sales = buildSales(range, seed, empty)
  const kpis = empty
    ? { totalRevenue: 0, totalOrders: 0, avgOrderValue: 0, itemsSold: 0 }
    : kpisFromSales(sales)

  // Chart: downsample long ranges for readability
  let chartSales = sales
  if (range === 30) {
    chartSales = sales.filter((_, i) => i % 2 === 0 || i === sales.length - 1)
  } else if (range === 90) {
    chartSales = sales.filter((_, i) => i % 3 === 0 || i === sales.length - 1)
  }

  return {
    range,
    kpis,
    sales: chartSales,
    prep: empty ? [] : PREP_BY_RANGE[range],
    lowStockCount: empty ? 0 : range === 7 ? 3 : range === 30 ? 5 : 2,
    isEmpty: empty,
  }
}

export const OVERVIEW_DATA: Record<DateRange, OverviewDataset> = {
  7: makeDataset(7, 3),
  30: makeDataset(30, 7),
  90: makeDataset(90, 11),
}

/** Empty-period dataset for UI empty states (used when period has no sales). */
export const EMPTY_OVERVIEW: OverviewDataset = makeDataset(7, 0, true)

export function formatOverviewMoney(amount: number) {
  return `Rs. ${amount.toLocaleString('en-PK', { maximumFractionDigits: 0 })}`
}
