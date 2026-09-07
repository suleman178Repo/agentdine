// TODO: replace with GET /analytics/summary
export type OrderStatus = 'Confirmed' | 'Pending' | 'Cancelled'
export type OrderSource = 'WhatsApp' | 'Dashboard' | 'Walk-in'
export type StockLevel = 'Low' | 'Out of stock'

export type DashboardStat = {
  id: string
  label: string
  value: string
  delta: string
  tone?: 'default' | 'warn'
}

export type RecentOrder = {
  id: string
  customer: string
  items: number
  total: string
  source: OrderSource
  status: OrderStatus
  time: string
}

export type LowStockItem = {
  id: string
  name: string
  remaining: number
  status: StockLevel
}

export const DASHBOARD_STATS: DashboardStat[] = [
  {
    id: 'orders',
    label: 'Orders Today',
    value: '24',
    delta: '+3 from yesterday',
  },
  {
    id: 'revenue',
    label: 'Revenue Today',
    value: 'Rs. 18,450',
    delta: '+12% this week',
  },
  {
    id: 'stock',
    label: 'Low Stock',
    value: '3 items',
    delta: 'Needs restock',
    tone: 'warn',
  },
  {
    id: 'customers',
    label: 'Total Customers',
    value: '142',
    delta: '12 new today',
  },
]

export const RECENT_ORDERS: RecentOrder[] = [
  {
    id: '#1042',
    customer: '+92 300 1234567',
    items: 2,
    total: 'Rs. 430',
    source: 'WhatsApp',
    status: 'Confirmed',
    time: '2 min ago',
  },
  {
    id: '#1041',
    customer: '+92 321 9876543',
    items: 4,
    total: 'Rs. 1,280',
    source: 'Dashboard',
    status: 'Pending',
    time: '8 min ago',
  },
  {
    id: '#1040',
    customer: '+92 333 5551212',
    items: 1,
    total: 'Rs. 350',
    source: 'Walk-in',
    status: 'Confirmed',
    time: '15 min ago',
  },
  {
    id: '#1039',
    customer: '+92 301 4447788',
    items: 3,
    total: 'Rs. 890',
    source: 'WhatsApp',
    status: 'Confirmed',
    time: '22 min ago',
  },
  {
    id: '#1038',
    customer: '+92 345 2200199',
    items: 2,
    total: 'Rs. 520',
    source: 'WhatsApp',
    status: 'Cancelled',
    time: '34 min ago',
  },
  {
    id: '#1037',
    customer: '+92 312 6677889',
    items: 5,
    total: 'Rs. 2,150',
    source: 'Dashboard',
    status: 'Pending',
    time: '41 min ago',
  },
]

export const LOW_STOCK_ITEMS: LowStockItem[] = [
  {
    id: '1',
    name: 'Zinger Burger',
    remaining: 4,
    status: 'Low',
  },
  {
    id: '2',
    name: 'Chicken Shawarma',
    remaining: 2,
    status: 'Low',
  },
  {
    id: '3',
    name: 'Pepsi',
    remaining: 0,
    status: 'Out of stock',
  },
]

export const AI_INSIGHT = {
  title: 'AgentDine Intelligence',
  message:
    'Your restaurant received 12% more orders this week than last week.',
  footnote: 'Based on recent order activity',
  href: '/dashboard',
}
