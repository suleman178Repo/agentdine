// TODO: replace with GET /admin/overview + /admin/restaurants
export type SubscriptionStatus = 'trial' | 'active' | 'suspended'
export type SubscriptionPlan = 'Starter' | 'Growth' | 'Scale'

export type AdminRestaurant = {
  id: string
  name: string
  ownerEmail: string
  ownerName: string
  cuisine: string
  city: string
  phone: string
  isActive: boolean
  subscriptionStatus: SubscriptionStatus
  subscriptionPlan: SubscriptionPlan
  whatsappConnected: boolean
  whatsappSetupPending: boolean
  menuItems: number
  orders30d: number
  revenue30d: number
  lastOrderAt: string | null
  createdAt: string
  botTestedAt: string | null
}

export type SetupRequestStatus = 'pending' | 'approved' | 'rejected'

export type SetupRequest = {
  id: string
  restaurantId: string
  restaurantName: string
  ownerName: string
  ownerEmail: string
  whatsappNumber: string
  city: string
  phone: string
  requestedSince: string
  submittedAt: string
  status: SetupRequestStatus
  notes: string
}

export type AdminOverview = {
  restaurantsTotal: number
  restaurantsActive: number
  whatsappConnected: number
  signups7d: number
  orders24h: number
  orders7d: number
  orders30d: number
  gmv30d: number
  pendingWhatsappSetup: number
}

export const ADMIN_RESTAURANTS: AdminRestaurant[] = [
  {
    id: 'rst-001',
    name: 'Spicebay Kitchen',
    ownerEmail: 'ayesha@spicebay.pk',
    ownerName: 'Ayesha Khan',
    cuisine: 'Pakistani',
    city: 'Karachi',
    phone: '+92 300 1112233',
    isActive: true,
    subscriptionStatus: 'active',
    subscriptionPlan: 'Growth',
    whatsappConnected: true,
    whatsappSetupPending: false,
    menuItems: 48,
    orders30d: 1842,
    revenue30d: 2_184_500,
    lastOrderAt: '2026-03-31T18:22:00Z',
    createdAt: '2025-11-12T10:00:00Z',
    botTestedAt: '2025-11-13T14:00:00Z',
  },
  {
    id: 'rst-002',
    name: 'The Grill House',
    ownerEmail: 'omar@grillhouse.pk',
    ownerName: 'Omar Farooq',
    cuisine: 'BBQ',
    city: 'Lahore',
    phone: '+92 321 4455667',
    isActive: true,
    subscriptionStatus: 'active',
    subscriptionPlan: 'Scale',
    whatsappConnected: true,
    whatsappSetupPending: false,
    menuItems: 72,
    orders30d: 3201,
    revenue30d: 4_812_000,
    lastOrderAt: '2026-03-31T19:05:00Z',
    createdAt: '2025-08-03T09:30:00Z',
    botTestedAt: '2025-08-04T11:00:00Z',
  },
  {
    id: 'rst-003',
    name: 'Urban Platter',
    ownerEmail: 'sara@urbanplatter.pk',
    ownerName: 'Sara Ahmed',
    cuisine: 'Continental',
    city: 'Islamabad',
    phone: '+92 333 7788990',
    isActive: false,
    subscriptionStatus: 'suspended',
    subscriptionPlan: 'Starter',
    whatsappConnected: false,
    whatsappSetupPending: true,
    menuItems: 22,
    orders30d: 214,
    revenue30d: 186_400,
    lastOrderAt: '2026-02-18T12:40:00Z',
    createdAt: '2026-01-20T08:15:00Z',
    botTestedAt: null,
  },
  {
    id: 'rst-004',
    name: 'Wok Express',
    ownerEmail: 'bilal@wokexpress.pk',
    ownerName: 'Bilal Hussain',
    cuisine: 'Chinese',
    city: 'Karachi',
    phone: '+92 301 5566778',
    isActive: true,
    subscriptionStatus: 'active',
    subscriptionPlan: 'Growth',
    whatsappConnected: true,
    whatsappSetupPending: false,
    menuItems: 35,
    orders30d: 1105,
    revenue30d: 1_245_800,
    lastOrderAt: '2026-03-31T16:10:00Z',
    createdAt: '2025-12-01T13:00:00Z',
    botTestedAt: '2025-12-02T10:00:00Z',
  },
  {
    id: 'rst-005',
    name: 'Fork & Flame',
    ownerEmail: 'hina@forkflame.pk',
    ownerName: 'Hina Raza',
    cuisine: 'Cafe',
    city: 'Faisalabad',
    phone: '+92 345 1122334',
    isActive: true,
    subscriptionStatus: 'trial',
    subscriptionPlan: 'Starter',
    whatsappConnected: false,
    whatsappSetupPending: true,
    menuItems: 8,
    orders30d: 0,
    revenue30d: 0,
    lastOrderAt: null,
    createdAt: '2026-03-28T11:20:00Z',
    botTestedAt: '2026-03-28T15:00:00Z',
  },
  {
    id: 'rst-006',
    name: 'Foodcloud Cafe',
    ownerEmail: 'danish@foodcloud.pk',
    ownerName: 'Danish Ali',
    cuisine: 'Cafe',
    city: 'Lahore',
    phone: '+92 312 9988776',
    isActive: true,
    subscriptionStatus: 'active',
    subscriptionPlan: 'Growth',
    whatsappConnected: true,
    whatsappSetupPending: false,
    menuItems: 41,
    orders30d: 967,
    revenue30d: 892_300,
    lastOrderAt: '2026-03-31T14:55:00Z',
    createdAt: '2026-02-14T16:45:00Z',
    botTestedAt: '2026-02-15T09:00:00Z',
  },
  {
    id: 'rst-007',
    name: 'Naan Stop',
    ownerEmail: 'zain@naanstop.pk',
    ownerName: 'Zain Malik',
    cuisine: 'Fast food',
    city: 'Karachi',
    phone: '+92 300 2223344',
    isActive: true,
    subscriptionStatus: 'trial',
    subscriptionPlan: 'Starter',
    whatsappConnected: false,
    whatsappSetupPending: true,
    menuItems: 12,
    orders30d: 48,
    revenue30d: 42_100,
    lastOrderAt: '2026-03-30T20:12:00Z',
    createdAt: '2026-03-25T09:00:00Z',
    botTestedAt: null,
  },
]

export const SETUP_REQUESTS: SetupRequest[] = [
  {
    id: 'req-101',
    restaurantId: 'rst-007',
    restaurantName: 'Naan Stop',
    ownerName: 'Zain Malik',
    ownerEmail: 'zain@naanstop.pk',
    whatsappNumber: '+92 300 2223344',
    city: 'Karachi',
    phone: '+92 300 2223344',
    requestedSince: '2026-03-30T09:14:00Z',
    submittedAt: '2026-03-30T09:14:00Z',
    status: 'pending',
    notes: 'Managed WhatsApp setup — waiting on Meta number ID.',
  },
  {
    id: 'req-102',
    restaurantId: 'rst-005',
    restaurantName: 'Fork & Flame',
    ownerName: 'Hina Raza',
    ownerEmail: 'hina@forkflame.pk',
    whatsappNumber: '+92 345 1122334',
    city: 'Faisalabad',
    phone: '+92 345 1122334',
    requestedSince: '2026-03-29T16:40:00Z',
    submittedAt: '2026-03-29T16:40:00Z',
    status: 'pending',
    notes: 'Requested founder-managed WhatsApp connection.',
  },
  {
    id: 'req-103',
    restaurantId: 'rst-003',
    restaurantName: 'Urban Platter',
    ownerName: 'Sara Ahmed',
    ownerEmail: 'sara@urbanplatter.pk',
    whatsappNumber: '+92 333 7788990',
    city: 'Islamabad',
    phone: '+92 333 7788990',
    requestedSince: '2026-03-27T11:05:00Z',
    submittedAt: '2026-03-27T11:05:00Z',
    status: 'pending',
    notes: 'Reconnect after suspension — number verify needed.',
  },
  {
    id: 'req-104',
    restaurantId: 'rst-000',
    restaurantName: 'Quick Bite Corner',
    ownerName: 'Ali Raza',
    ownerEmail: 'ali@quickbite.pk',
    whatsappNumber: '+92 345 7788990',
    city: 'Rawalpindi',
    phone: '+92 345 7788990',
    requestedSince: '2026-03-25T08:22:00Z',
    submittedAt: '2026-03-25T08:22:00Z',
    status: 'rejected',
    notes: 'Incomplete business docs; asked to resubmit.',
  },
  {
    id: 'req-105',
    restaurantId: 'rst-000b',
    restaurantName: 'Saffron Lane',
    ownerName: 'Nadia Bukhari',
    ownerEmail: 'nadia@saffronlane.pk',
    whatsappNumber: '+92 301 3344556',
    city: 'Multan',
    phone: '+92 301 3344556',
    requestedSince: '2026-03-20T07:50:00Z',
    submittedAt: '2026-03-20T07:50:00Z',
    status: 'approved',
    notes: 'Connected via Meta console — cleared pending.',
  },
]

export type AdminRestaurantUserRole = 'owner' | 'staff'

export type AdminRestaurantUser = {
  id: string
  email: string
  name: string
  role: AdminRestaurantUserRole
}

export type AdminRestaurantDetail = AdminRestaurant & {
  users: AdminRestaurantUser[]
  phoneNumberId: string | null
  whatsappTokenSet: boolean
}

const RESTAURANT_USERS: Record<string, AdminRestaurantUser[]> = {
  'rst-001': [
    {
      id: 'u-1',
      email: 'ayesha@spicebay.pk',
      name: 'Ayesha Khan',
      role: 'owner',
    },
    {
      id: 'u-2',
      email: 'kitchen@spicebay.pk',
      name: 'Hassan Ali',
      role: 'staff',
    },
  ],
  'rst-002': [
    {
      id: 'u-3',
      email: 'omar@grillhouse.pk',
      name: 'Omar Farooq',
      role: 'owner',
    },
    {
      id: 'u-4',
      email: 'ops@grillhouse.pk',
      name: 'Nadia Sheikh',
      role: 'staff',
    },
    {
      id: 'u-5',
      email: 'shift@grillhouse.pk',
      name: 'Usman Riaz',
      role: 'staff',
    },
  ],
  'rst-003': [
    {
      id: 'u-6',
      email: 'sara@urbanplatter.pk',
      name: 'Sara Ahmed',
      role: 'owner',
    },
  ],
  'rst-004': [
    {
      id: 'u-7',
      email: 'bilal@wokexpress.pk',
      name: 'Bilal Hussain',
      role: 'owner',
    },
    {
      id: 'u-8',
      email: 'front@wokexpress.pk',
      name: 'Amna Tariq',
      role: 'staff',
    },
  ],
  'rst-005': [
    {
      id: 'u-9',
      email: 'hina@forkflame.pk',
      name: 'Hina Raza',
      role: 'owner',
    },
  ],
  'rst-006': [
    {
      id: 'u-10',
      email: 'danish@foodcloud.pk',
      name: 'Danish Ali',
      role: 'owner',
    },
  ],
  'rst-007': [
    {
      id: 'u-11',
      email: 'zain@naanstop.pk',
      name: 'Zain Malik',
      role: 'owner',
    },
  ],
}

export function getAdminRestaurant(id: string) {
  return ADMIN_RESTAURANTS.find((r) => r.id === id) ?? null
}

export function getAdminRestaurantDetail(
  id: string
): AdminRestaurantDetail | null {
  const restaurant = getAdminRestaurant(id)
  if (!restaurant) return null
  return {
    ...restaurant,
    users: RESTAURANT_USERS[id] ?? [
      {
        id: `u-${id}`,
        email: restaurant.ownerEmail,
        name: restaurant.ownerName,
        role: 'owner',
      },
    ],
    phoneNumberId: restaurant.whatsappConnected
      ? `pnid_${id.replace('-', '')}_demo`
      : null,
    whatsappTokenSet: restaurant.whatsappConnected,
  }
}

/** Newest first — matches GET /admin/restaurants sort by created_at desc */
export function getAdminRestaurantsSorted() {
  return [...ADMIN_RESTAURANTS].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )
}

export function getAdminOverview(): AdminOverview {
  const restaurantsTotal = ADMIN_RESTAURANTS.length
  const restaurantsActive = ADMIN_RESTAURANTS.filter((r) => r.isActive).length
  const whatsappConnected = ADMIN_RESTAURANTS.filter(
    (r) => r.whatsappConnected
  ).length
  const pendingWhatsappSetup = ADMIN_RESTAURANTS.filter(
    (r) => r.whatsappSetupPending
  ).length
  const orders30d = ADMIN_RESTAURANTS.reduce((s, r) => s + r.orders30d, 0)
  const gmv30d = ADMIN_RESTAURANTS.reduce((s, r) => s + r.revenue30d, 0)

  // Dummy windowed order volumes (platform-level)
  const orders24h = 186
  const orders7d = 1240
  const signups7d = 3

  return {
    restaurantsTotal,
    restaurantsActive,
    whatsappConnected,
    signups7d,
    orders24h,
    orders7d,
    orders30d,
    gmv30d,
    pendingWhatsappSetup,
  }
}

export function formatPkr(amount: number) {
  return `Rs ${amount.toLocaleString('en-PK')}`
}

export function formatAdminDate(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-PK', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function formatAdminDateTime(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-PK', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** @deprecated use getAdminOverview */
export function getAdminOverviewStats() {
  return getAdminOverview()
}
