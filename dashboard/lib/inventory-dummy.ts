// TODO: replace with GET /inventory
export type PrepAdvice = 'prepare_more' | 'enough' | 'no_forecast'

export type InventoryItem = {
  id: string
  name: string
  nameUrdu: string | null
  category: string
  price: number
  stock: number
  threshold: number
  available: boolean
  prepAdvice: PrepAdvice
  prepNote: string
}

export const INVENTORY_SEED: InventoryItem[] = [
  {
    id: 'inv-1',
    name: 'Chicken Burger',
    nameUrdu: 'چکن برگر',
    category: 'Burgers',
    price: 450,
    stock: 4,
    threshold: 8,
    available: true,
    prepAdvice: 'prepare_more',
    prepNote: 'Prepare 12 more for evening rush',
  },
  {
    id: 'inv-2',
    name: 'Zinger Burger',
    nameUrdu: 'زنگر برگر',
    category: 'Burgers',
    price: 520,
    stock: 0,
    threshold: 6,
    available: false,
    prepAdvice: 'prepare_more',
    prepNote: 'Out — prepare a fresh batch ASAP',
  },
  {
    id: 'inv-3',
    name: 'Chicken Shawarma',
    nameUrdu: 'چکن شوارما',
    category: 'Shawarma',
    price: 325,
    stock: 3,
    threshold: 10,
    available: true,
    prepAdvice: 'prepare_more',
    prepNote: 'Prepare 8 more wraps',
  },
  {
    id: 'inv-4',
    name: 'French Fries',
    nameUrdu: 'فرنچ فرائز',
    category: 'Sides',
    price: 220,
    stock: 48,
    threshold: 15,
    available: true,
    prepAdvice: 'enough',
    prepNote: 'Stock covers next 2 services',
  },
  {
    id: 'inv-5',
    name: 'Pepsi',
    nameUrdu: 'پیپسی',
    category: 'Drinks',
    price: 100,
    stock: 0,
    threshold: 20,
    available: false,
    prepAdvice: 'prepare_more',
    prepNote: 'Restock fridge immediately',
  },
  {
    id: 'inv-6',
    name: 'Chicken Biryani',
    nameUrdu: 'چکن بریانی',
    category: 'Rice',
    price: 420,
    stock: 22,
    threshold: 8,
    available: true,
    prepAdvice: 'enough',
    prepNote: 'Batch size looks good',
  },
  {
    id: 'inv-7',
    name: 'Club Sandwich',
    nameUrdu: null,
    category: 'Main Course',
    price: 580,
    stock: 14,
    threshold: 5,
    available: true,
    prepAdvice: 'no_forecast',
    prepNote: 'No forecast yet for this item',
  },
  {
    id: 'inv-8',
    name: 'Mint Lemonade',
    nameUrdu: 'پودینے والی لیموں',
    category: 'Drinks',
    price: 180,
    stock: 6,
    threshold: 12,
    available: true,
    prepAdvice: 'prepare_more',
    prepNote: 'Prepare 10 more glasses',
  },
  {
    id: 'inv-9',
    name: 'Loaded Fries',
    nameUrdu: null,
    category: 'Sides',
    price: 430,
    stock: 19,
    threshold: 6,
    available: true,
    prepAdvice: 'enough',
    prepNote: 'Enough for dinner service',
  },
  {
    id: 'inv-10',
    name: 'Garlic Mayo Dip',
    nameUrdu: 'گارلک میو',
    category: 'Sides',
    price: 80,
    stock: 2,
    threshold: 10,
    available: true,
    prepAdvice: 'no_forecast',
    prepNote: 'No forecast yet — check manually',
  },
]

export function stockStatus(stock: number, threshold: number) {
  if (stock === 0) return 'out' as const
  if (stock <= threshold) return 'low' as const
  return 'ok' as const
}
