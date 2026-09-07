// TODO: replace with GET /customers
export type CustomerTag = 'new' | 'active' | 'vip' | 'inactive'

export type DummyCustomerOrder = {
  id: string
  date: string
  total: number
  itemsCount: number
  status: string
}

export type DummyCustomer = {
  id: string
  phone: string
  name: string | null
  address: string
  totalOrders: number
  totalSpent: number
  firstOrderAt: string
  lastOrderAt: string
  tag: CustomerTag
  blacklisted: boolean
  failedDeliveries: number
  orders: DummyCustomerOrder[]
}

function daysAgo(days: number, hour = 14) {
  const d = new Date()
  d.setDate(d.getDate() - days)
  d.setHours(hour, 20, 0, 0)
  return d.toISOString()
}

export const DUMMY_CUSTOMERS: DummyCustomer[] = [
  {
    id: 'c1',
    phone: '+923001234567',
    name: null,
    address: 'House 12, Street 4, Gulberg III, Lahore',
    totalOrders: 1,
    totalSpent: 430,
    firstOrderAt: daysAgo(2, 14),
    lastOrderAt: daysAgo(2, 14),
    tag: 'new',
    blacklisted: false,
    failedDeliveries: 0,
    orders: [
      {
        id: 'o101',
        date: daysAgo(2, 14),
        total: 430,
        itemsCount: 2,
        status: 'confirmed',
      },
    ],
  },
  {
    id: 'c2',
    phone: '+923331112233',
    name: 'Ahmed Khan',
    address: 'Flat 5B, Askari 11, Lahore',
    totalOrders: 6,
    totalSpent: 2840,
    firstOrderAt: daysAgo(60, 11),
    lastOrderAt: daysAgo(0, 19),
    tag: 'active',
    blacklisted: false,
    failedDeliveries: 1,
    orders: [
      {
        id: 'o88',
        date: daysAgo(0, 19),
        total: 520,
        itemsCount: 3,
        status: 'confirmed',
      },
      {
        id: 'o72',
        date: daysAgo(8, 12),
        total: 350,
        itemsCount: 1,
        status: 'confirmed',
      },
      {
        id: 'o55',
        date: daysAgo(18, 20),
        total: 890,
        itemsCount: 4,
        status: 'confirmed',
      },
      {
        id: 'o50',
        date: daysAgo(25, 13),
        total: 410,
        itemsCount: 2,
        status: 'failed',
      },
      {
        id: 'o44',
        date: daysAgo(35, 18),
        total: 280,
        itemsCount: 1,
        status: 'confirmed',
      },
      {
        id: 'o30',
        date: daysAgo(60, 11),
        total: 390,
        itemsCount: 2,
        status: 'confirmed',
      },
    ],
  },
  {
    id: 'c3',
    phone: '+923009998877',
    name: 'Sara Malik',
    address: 'Block C, DHA Phase 5, Lahore',
    totalOrders: 14,
    totalSpent: 12450,
    firstOrderAt: daysAgo(200, 9),
    lastOrderAt: daysAgo(1, 13),
    tag: 'vip',
    blacklisted: false,
    failedDeliveries: 0,
    orders: [
      {
        id: 'o200',
        date: daysAgo(1, 13),
        total: 2100,
        itemsCount: 5,
        status: 'confirmed',
      },
      {
        id: 'o199',
        date: daysAgo(5, 18),
        total: 980,
        itemsCount: 3,
        status: 'confirmed',
      },
      {
        id: 'o190',
        date: daysAgo(12, 20),
        total: 1450,
        itemsCount: 4,
        status: 'confirmed',
      },
      {
        id: 'o185',
        date: daysAgo(20, 12),
        total: 760,
        itemsCount: 2,
        status: 'confirmed',
      },
      {
        id: 'o180',
        date: daysAgo(28, 19),
        total: 1120,
        itemsCount: 3,
        status: 'confirmed',
      },
      {
        id: 'o170',
        date: daysAgo(40, 14),
        total: 890,
        itemsCount: 3,
        status: 'confirmed',
      },
      {
        id: 'o160',
        date: daysAgo(55, 11),
        total: 540,
        itemsCount: 2,
        status: 'confirmed',
      },
      {
        id: 'o150',
        date: daysAgo(70, 16),
        total: 1320,
        itemsCount: 4,
        status: 'confirmed',
      },
      {
        id: 'o140',
        date: daysAgo(90, 10),
        total: 680,
        itemsCount: 2,
        status: 'confirmed',
      },
      {
        id: 'o130',
        date: daysAgo(110, 17),
        total: 920,
        itemsCount: 3,
        status: 'confirmed',
      },
      {
        id: 'o120',
        date: daysAgo(130, 13),
        total: 410,
        itemsCount: 1,
        status: 'confirmed',
      },
    ],
  },
  {
    id: 'c4',
    phone: '+923007776655',
    name: 'Bilal Hussain',
    address: 'Johar Town, Block H2, Lahore',
    totalOrders: 8,
    totalSpent: 3200,
    firstOrderAt: daysAgo(150, 16),
    lastOrderAt: daysAgo(45, 10),
    tag: 'inactive',
    blacklisted: false,
    failedDeliveries: 2,
    orders: [
      {
        id: 'o40',
        date: daysAgo(45, 10),
        total: 410,
        itemsCount: 2,
        status: 'confirmed',
      },
      {
        id: 'o38',
        date: daysAgo(60, 19),
        total: 550,
        itemsCount: 3,
        status: 'failed',
      },
      {
        id: 'o22',
        date: daysAgo(90, 12),
        total: 480,
        itemsCount: 2,
        status: 'failed',
      },
      {
        id: 'o12',
        date: daysAgo(150, 16),
        total: 620,
        itemsCount: 3,
        status: 'confirmed',
      },
    ],
  },
  {
    id: 'c5',
    phone: '+923554443322',
    name: 'Hassan Ali',
    address: 'Model Town Link Road, Lahore',
    totalOrders: 3,
    totalSpent: 990,
    firstOrderAt: daysAgo(20, 8),
    lastOrderAt: daysAgo(0, 9),
    tag: 'active',
    blacklisted: true,
    failedDeliveries: 3,
    orders: [
      {
        id: 'o301',
        date: daysAgo(0, 9),
        total: 280,
        itemsCount: 2,
        status: 'failed',
      },
      {
        id: 'o300',
        date: daysAgo(12, 14),
        total: 350,
        itemsCount: 1,
        status: 'failed',
      },
      {
        id: 'o299',
        date: daysAgo(20, 8),
        total: 360,
        itemsCount: 2,
        status: 'failed',
      },
    ],
  },
  {
    id: 'c6',
    phone: '+923218887766',
    name: null,
    address: 'Bahria Town Sector C, Lahore',
    totalOrders: 4,
    totalSpent: 1680,
    firstOrderAt: daysAgo(30, 15),
    lastOrderAt: daysAgo(3, 21),
    tag: 'active',
    blacklisted: false,
    failedDeliveries: 0,
    orders: [
      {
        id: 'o410',
        date: daysAgo(3, 21),
        total: 520,
        itemsCount: 2,
        status: 'confirmed',
      },
      {
        id: 'o405',
        date: daysAgo(10, 18),
        total: 440,
        itemsCount: 2,
        status: 'confirmed',
      },
      {
        id: 'o400',
        date: daysAgo(20, 12),
        total: 360,
        itemsCount: 1,
        status: 'confirmed',
      },
      {
        id: 'o395',
        date: daysAgo(30, 15),
        total: 360,
        itemsCount: 2,
        status: 'confirmed',
      },
    ],
  },
]
