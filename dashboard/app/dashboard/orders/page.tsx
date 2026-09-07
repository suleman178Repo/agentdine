import type { Metadata } from 'next'
import { getMenu, getOrders } from '@/lib/api'
import { OrdersPageClient } from '@/components/orders/OrdersPageClient'
import type { ApiMenuItem, ApiOrder } from '@/lib/types'

export const metadata: Metadata = {
  title: 'Orders | AgentDine',
  description: 'Manage orders, filters, and manual entry',
}

export const dynamic = 'force-dynamic'

async function loadData(): Promise<{
  orders: ApiOrder[]
  menu: ApiMenuItem[]
  error: string | null
}> {
  try {
    const [ordersRes, menuRes] = await Promise.all([getOrders(), getMenu()])
    return {
      orders: ordersRes.data.orders ?? [],
      menu: menuRes.data.menu ?? [],
      error: null,
    }
  } catch {
    return {
      orders: [],
      menu: [],
      error:
        'Could not load live data. Start the API (e.g. http://localhost:8000) or set NEXT_PUBLIC_API_URL.',
    }
  }
}

export default async function OrdersPage() {
  const { orders, menu, error } = await loadData()
  return (
    <OrdersPageClient
      initialOrders={orders}
      menu={menu}
      loadError={error}
    />
  )
}
