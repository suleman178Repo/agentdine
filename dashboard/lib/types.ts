export type ApiOrder = {
  id: number
  customer_phone: string
  status: string
  total_amount: number
  order_source: string
  created_at: string
  items_count: number
}

export type ApiMenuItem = {
  id: number
  name: string
  name_urdu?: string | null
  price: number
  category: string
  is_available: boolean
  stock: number
  low_stock: boolean
  threshold?: number
  low_stock_threshold?: number
}

export type OrdersResponse = {
  orders: ApiOrder[]
  total: number
}

export type MenuResponse = {
  menu: ApiMenuItem[]
  total_items: number
}
