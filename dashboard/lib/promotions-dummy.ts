// TODO: replace with GET /promotions
export type DiscountPlanItem = {
  id: string
  name: string
  stock: number
  daysOfCover: number
  originalPrice: number
  /** Base suggested discount before clamping to max */
  suggestedDiscount: number
}

export const CLEARANCE_ITEMS: DiscountPlanItem[] = [
  {
    id: 'p1',
    name: 'Chicken Burger',
    stock: 18,
    daysOfCover: 0.6,
    originalPrice: 450,
    suggestedDiscount: 25,
  },
  {
    id: 'p2',
    name: 'Zinger Wrap',
    stock: 12,
    daysOfCover: 0.8,
    originalPrice: 520,
    suggestedDiscount: 20,
  },
  {
    id: 'p3',
    name: 'Chicken Shawarma',
    stock: 22,
    daysOfCover: 1.1,
    originalPrice: 325,
    suggestedDiscount: 15,
  },
  {
    id: 'p4',
    name: 'Mint Lemonade',
    stock: 30,
    daysOfCover: 0.4,
    originalPrice: 180,
    suggestedDiscount: 35,
  },
  {
    id: 'p5',
    name: 'Garlic Mayo Dip',
    stock: 40,
    daysOfCover: 0.9,
    originalPrice: 80,
    suggestedDiscount: 40,
  },
]

export const BROADCAST_CUSTOMER_COUNT = 86

export function clampDiscount(suggested: number, maxPct: number) {
  return Math.min(suggested, Math.max(0, Math.round(maxPct)))
}

export function discountedPrice(original: number, discountPct: number) {
  return Math.round(original * (1 - discountPct / 100))
}

export function discountTier(pct: number): 'low' | 'mid' | 'high' {
  if (pct >= 30) return 'high'
  if (pct >= 15) return 'mid'
  return 'low'
}

export function buildBroadcastMessage(
  items: Array<{ name: string; discountPct: number; newPrice: number }>,
  maxPct: number
) {
  const lines = items
    .slice(0, 4)
    .map(
      (i) =>
        `• *${i.name}* — ${i.discountPct}% off → *Rs. ${i.newPrice.toLocaleString('en-PK')}*`
    )
    .join('\n')

  return `🌙 *End-of-day specials* at AgentDine!\n\nClearance up to *${maxPct}%* off:\n${lines}\n\nReply on WhatsApp to order before we close. Limited stock!`
}
