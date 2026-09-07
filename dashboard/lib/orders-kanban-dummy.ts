// TODO: replace with GET /orders (live board) + SSE
export type KanbanStatus =
  | 'new'
  | 'preparing'
  | 'out_for_delivery'
  | 'delivered'
  | 'failed'
  | 'cancelled'

export type OrderSourceChip = 'WhatsApp' | 'Dashboard'

export type FailureReason =
  | 'wrong_address'
  | 'customer_unreachable'
  | 'customer_refused'
  | 'restaurant_error'
  | 'rider_error'

export type KanbanLineItem = {
  name: string
  qty: number
  price: number
}

export type KanbanOrder = {
  id: string
  customerPhone: string
  total: number
  source: OrderSourceChip
  createdAt: string
  itemCount: number
  status: KanbanStatus
  address: string
  lineItems: KanbanLineItem[]
  failureReason: FailureReason | null
}

export const KANBAN_COLUMNS: {
  id: Exclude<KanbanStatus, 'cancelled'>
  title: string
  subtitle: string
}[] = [
  { id: 'new', title: 'New', subtitle: 'Confirmed' },
  { id: 'preparing', title: 'Preparing', subtitle: 'In kitchen' },
  { id: 'out_for_delivery', title: 'Out for delivery', subtitle: 'On the way' },
  { id: 'delivered', title: 'Delivered', subtitle: 'Completed' },
  { id: 'failed', title: 'Failed', subtitle: 'Needs review' },
]

export const FAILURE_REASONS: { value: FailureReason; label: string }[] = [
  { value: 'wrong_address', label: 'Wrong address' },
  { value: 'customer_unreachable', label: 'Customer unreachable' },
  { value: 'customer_refused', label: 'Customer refused' },
  { value: 'restaurant_error', label: 'Restaurant error' },
  { value: 'rider_error', label: 'Rider error' },
]

export function failureReasonLabel(reason: FailureReason | null) {
  if (!reason) return null
  return FAILURE_REASONS.find((r) => r.value === reason)?.label ?? reason
}

export function statusLabel(status: KanbanStatus) {
  switch (status) {
    case 'new':
      return 'New'
    case 'preparing':
      return 'Preparing'
    case 'out_for_delivery':
      return 'Out for delivery'
    case 'delivered':
      return 'Delivered'
    case 'failed':
      return 'Failed'
    case 'cancelled':
      return 'Cancelled'
  }
}

/** Valid next statuses from current (excluding cancel, handled separately). */
export function nextStatuses(status: KanbanStatus): KanbanStatus[] {
  switch (status) {
    case 'new':
      return ['preparing']
    case 'preparing':
      return ['out_for_delivery']
    case 'out_for_delivery':
      return ['delivered', 'failed']
    default:
      return []
  }
}

export function isActiveStatus(status: KanbanStatus) {
  return (
    status === 'new' ||
    status === 'preparing' ||
    status === 'out_for_delivery'
  )
}

function minsAgo(mins: number) {
  return new Date(Date.now() - mins * 60_000).toISOString()
}

export const INITIAL_KANBAN_ORDERS: KanbanOrder[] = [
  {
    id: '#2108',
    customerPhone: '+92 300 1112233',
    total: 1450,
    source: 'WhatsApp',
    createdAt: minsAgo(4),
    itemCount: 3,
    status: 'new',
    address: 'House 12, Street 4, Gulberg III, Lahore',
    lineItems: [
      { name: 'Chicken Burger', qty: 2, price: 450 },
      { name: 'Fries Large', qty: 1, price: 250 },
      { name: 'Pepsi', qty: 2, price: 150 },
    ],
    failureReason: null,
  },
  {
    id: '#2107',
    customerPhone: '+92 321 4455667',
    total: 890,
    source: 'Dashboard',
    createdAt: minsAgo(9),
    itemCount: 2,
    status: 'new',
    address: 'Flat 5B, Askari 11, Lahore',
    lineItems: [
      { name: 'Zinger Wrap', qty: 1, price: 520 },
      { name: 'Mint Margarita', qty: 1, price: 370 },
    ],
    failureReason: null,
  },
  {
    id: '#2106',
    customerPhone: '+92 333 7788990',
    total: 2100,
    source: 'WhatsApp',
    createdAt: minsAgo(18),
    itemCount: 4,
    status: 'preparing',
    address: 'Shop 2, MM Alam Road, Lahore',
    lineItems: [
      { name: 'Family Deal', qty: 1, price: 1800 },
      { name: 'Garlic Mayo', qty: 2, price: 150 },
    ],
    failureReason: null,
  },
  {
    id: '#2105',
    customerPhone: '+92 301 2223344',
    total: 650,
    source: 'Dashboard',
    createdAt: minsAgo(25),
    itemCount: 2,
    status: 'preparing',
    address: '42 Cavalry Ground, Lahore',
    lineItems: [
      { name: 'Chicken Shawarma', qty: 2, price: 325 },
    ],
    failureReason: null,
  },
  {
    id: '#2104',
    customerPhone: '+92 345 5566778',
    total: 1780,
    source: 'WhatsApp',
    createdAt: minsAgo(38),
    itemCount: 5,
    status: 'out_for_delivery',
    address: 'Block C, DHA Phase 5, Lahore',
    lineItems: [
      { name: 'Chicken Burger', qty: 3, price: 450 },
      { name: 'Loaded Fries', qty: 1, price: 430 },
    ],
    failureReason: null,
  },
  {
    id: '#2103',
    customerPhone: '+92 312 8899001',
    total: 980,
    source: 'Dashboard',
    createdAt: minsAgo(52),
    itemCount: 3,
    status: 'out_for_delivery',
    address: 'Johar Town, Block H2, Lahore',
    lineItems: [
      { name: 'Club Sandwich', qty: 1, price: 580 },
      { name: 'Cold Coffee', qty: 2, price: 200 },
    ],
    failureReason: null,
  },
  {
    id: '#2102',
    customerPhone: '+92 300 9988776',
    total: 1240,
    source: 'WhatsApp',
    createdAt: minsAgo(75),
    itemCount: 3,
    status: 'delivered',
    address: 'Model Town Link Road, Lahore',
    lineItems: [
      { name: 'Beef Burger', qty: 2, price: 480 },
      { name: 'Onion Rings', qty: 1, price: 280 },
    ],
    failureReason: null,
  },
  {
    id: '#2101',
    customerPhone: '+92 333 1122334',
    total: 560,
    source: 'Dashboard',
    createdAt: minsAgo(95),
    itemCount: 1,
    status: 'delivered',
    address: 'Faisal Town, Lahore',
    lineItems: [{ name: 'Chicken Broast Piece', qty: 2, price: 280 }],
    failureReason: null,
  },
  {
    id: '#2100',
    customerPhone: '+92 321 6677889',
    total: 1320,
    source: 'WhatsApp',
    createdAt: minsAgo(110),
    itemCount: 3,
    status: 'failed',
    address: 'Incorrect pin — Township, Lahore',
    lineItems: [
      { name: 'Chicken Burger', qty: 2, price: 450 },
      { name: 'Fries', qty: 1, price: 220 },
      { name: 'Coke', qty: 2, price: 100 },
    ],
    failureReason: 'wrong_address',
  },
  {
    id: '#2099',
    customerPhone: '+92 301 4455667',
    total: 740,
    source: 'Dashboard',
    createdAt: minsAgo(140),
    itemCount: 2,
    status: 'failed',
    address: 'Wapda Town, Lahore',
    lineItems: [
      { name: 'Zinger Burger', qty: 1, price: 520 },
      { name: 'Pepsi', qty: 1, price: 220 },
    ],
    failureReason: 'customer_unreachable',
  },
]

const DEMO_ITEMS: KanbanLineItem[][] = [
  [
    { name: 'Chicken Burger', qty: 2, price: 450 },
    { name: 'Fries', qty: 1, price: 220 },
  ],
  [
    { name: 'Zinger Wrap', qty: 1, price: 520 },
    { name: 'Mint Margarita', qty: 1, price: 370 },
  ],
  [
    { name: 'Shawarma Platter', qty: 1, price: 890 },
    { name: 'Pepsi', qty: 2, price: 150 },
  ],
]

let simCounter = 2110

export function createSimulatedOrder(): KanbanOrder {
  const lines = DEMO_ITEMS[simCounter % DEMO_ITEMS.length]
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0)
  const id = `#${simCounter++}`
  const phones = [
    '+92 300 5551212',
    '+92 321 7778899',
    '+92 333 4445566',
    '+92 345 1122334',
  ]
  const addresses = [
    'Street 9, Phase 6 DHA, Lahore',
    'Canal Bank Road, Lahore',
    'Garden Town, Lahore',
    'Bahria Town Sector C, Lahore',
  ]
  const i = simCounter % phones.length

  return {
    id,
    customerPhone: phones[i],
    total,
    source: simCounter % 2 === 0 ? 'WhatsApp' : 'Dashboard',
    createdAt: new Date().toISOString(),
    itemCount: lines.reduce((s, l) => s + l.qty, 0),
    status: 'new',
    address: addresses[i],
    lineItems: lines,
    failureReason: null,
  }
}
