// TODO: replace with GET /menu
export type DummyMenuItem = {
  id: string
  name: string
  nameUrdu: string | null
  category: string
  price: number
  available: boolean
  stock: number
  perishable: boolean
}

export const MENU_CATEGORIES = [
  'Burgers',
  'Shawarma',
  'Main Course',
  'Rice',
  'Sides',
  'Drinks',
] as const

export type MenuCategory = (typeof MENU_CATEGORIES)[number]

export const DUMMY_MENU_SEED: DummyMenuItem[] = [
  {
    id: 'd1',
    name: 'Zinger Burger',
    nameUrdu: 'زنگر برگر',
    category: 'Burgers',
    price: 350,
    available: true,
    stock: 47,
    perishable: true,
  },
  {
    id: 'd2',
    name: 'Chicken Shawarma',
    nameUrdu: 'چکن شوارما',
    category: 'Shawarma',
    price: 280,
    available: true,
    stock: 32,
    perishable: true,
  },
  {
    id: 'd3',
    name: 'Mutton Karahi',
    nameUrdu: null,
    category: 'Main Course',
    price: 1200,
    available: false,
    stock: 0,
    perishable: true,
  },
  {
    id: 'd4',
    name: 'Chicken Biryani',
    nameUrdu: 'چکن بریانی',
    category: 'Rice',
    price: 420,
    available: true,
    stock: 18,
    perishable: true,
  },
  {
    id: 'd5',
    name: 'French Fries',
    nameUrdu: null,
    category: 'Sides',
    price: 150,
    available: true,
    stock: 60,
    perishable: false,
  },
  {
    id: 'd6',
    name: 'Mint Lemonade',
    nameUrdu: 'پودینے والی لیموں',
    category: 'Drinks',
    price: 120,
    available: true,
    stock: 24,
    perishable: true,
  },
]
