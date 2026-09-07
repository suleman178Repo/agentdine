import type { ApiMenuItem, ApiOrder } from './types'

function startOfLocalDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

function parseCreatedAt(s: string) {
  return new Date(s)
}

export function computeDashboardStats(orders: ApiOrder[], menu: ApiMenuItem[]) {
  const now = new Date()
  const todayStart = startOfLocalDay(now)
  const yesterdayStart = new Date(todayStart)
  yesterdayStart.setDate(yesterdayStart.getDate() - 1)
  const weekStart = new Date(todayStart)
  weekStart.setDate(weekStart.getDate() - 7)
  const prevWeekStart = new Date(todayStart)
  prevWeekStart.setDate(prevWeekStart.getDate() - 14)

  const ordersToday = orders.filter(
    (o) => startOfLocalDay(parseCreatedAt(o.created_at)).getTime() === todayStart.getTime()
  )
  const ordersYesterday = orders.filter(
    (o) => startOfLocalDay(parseCreatedAt(o.created_at)).getTime() === yesterdayStart.getTime()
  )

  const ordersTodayCount = ordersToday.length
  const ordersYesterdayCount = ordersYesterday.length
  const ordersDayDelta = ordersTodayCount - ordersYesterdayCount

  const revenueToday = ordersToday.reduce((s, o) => s + o.total_amount, 0)

  const revenueThisWeek = orders
    .filter((o) => parseCreatedAt(o.created_at) >= weekStart)
    .reduce((s, o) => s + o.total_amount, 0)
  const revenuePrevWeek = orders
    .filter((o) => {
      const t = parseCreatedAt(o.created_at)
      return t >= prevWeekStart && t < weekStart
    })
    .reduce((s, o) => s + o.total_amount, 0)

  let revenueWeekPct: number | null = null
  if (revenuePrevWeek > 0) {
    revenueWeekPct = ((revenueThisWeek - revenuePrevWeek) / revenuePrevWeek) * 100
  } else if (revenueThisWeek > 0) {
    revenueWeekPct = 100
  }

  const lowStockItems = menu.filter((m) => m.low_stock)
  const lowStockCount = lowStockItems.length

  const uniquePhones = new Set(orders.map((o) => o.customer_phone))
  const totalCustomers = uniquePhones.size

  const firstOrderByPhone = new Map<string, number>()
  for (const o of orders) {
    const t = parseCreatedAt(o.created_at).getTime()
    const prev = firstOrderByPhone.get(o.customer_phone)
    if (prev === undefined || t < prev) firstOrderByPhone.set(o.customer_phone, t)
  }
  let newCustomersToday = 0
  for (const t of Array.from(firstOrderByPhone.values())) {
    if (startOfLocalDay(new Date(t)).getTime() === todayStart.getTime()) {
      newCustomersToday += 1
    }
  }

  return {
    ordersTodayCount,
    ordersDayDelta,
    revenueToday,
    revenueWeekPct,
    lowStockCount,
    lowStockItems,
    totalCustomers,
    newCustomersToday,
  }
}

export function formatPkRupees(amount: number) {
  return `Rs. ${amount.toLocaleString('en-PK', { maximumFractionDigits: 0 })}`
}

export function formatOrderTime(iso: string) {
  return parseCreatedAt(iso).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}
