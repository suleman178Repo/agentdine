// TODO: replace with GET /conversations
export type ChatRole = 'customer' | 'ai'

export type ChatMessage = {
  id: string
  role: ChatRole
  text: string
  /** When true, render with RTL / Urdu styling */
  urdu?: boolean
  at: string
}

export type Conversation = {
  id: string
  name: string | null
  phone: string
  lastMessage: string
  updatedAt: string
  unread: number
  /** Open = still needs attention / active thread */
  open: boolean
  messages: ChatMessage[]
}

function minsAgo(mins: number) {
  return new Date(Date.now() - mins * 60_000).toISOString()
}

function hoursAgo(hours: number) {
  return minsAgo(hours * 60)
}

export const DUMMY_CONVERSATIONS: Conversation[] = [
  {
    id: 'conv-1',
    name: 'Ahmed Khan',
    phone: '+92 333 1112233',
    lastMessage: 'Yes, deliver to Askari 11 please',
    updatedAt: minsAgo(4),
    unread: 2,
    open: true,
    messages: [
      {
        id: 'm1',
        role: 'customer',
        text: 'Assalam o alaikum, menu send kar dein',
        urdu: true,
        at: minsAgo(25),
      },
      {
        id: 'm2',
        role: 'ai',
        text: 'Wa alaikum assalam! Here’s today’s menu: Zinger Burger Rs. 520, Chicken Shawarma Rs. 325, Fries Rs. 220. What would you like?',
        at: minsAgo(24),
      },
      {
        id: 'm3',
        role: 'customer',
        text: '2 zinger aur 1 fries',
        urdu: true,
        at: minsAgo(20),
      },
      {
        id: 'm4',
        role: 'ai',
        text: 'Got it — 2× Zinger Burger + 1× Fries = Rs. 1,260. Confirm delivery address?',
        at: minsAgo(18),
      },
      {
        id: 'm5',
        role: 'customer',
        text: 'Yes, deliver to Askari 11 please',
        at: minsAgo(4),
      },
      {
        id: 'm6',
        role: 'ai',
        text: 'Order confirmed. ETA about 35–40 minutes. You’ll get updates here.',
        at: minsAgo(3),
      },
    ],
  },
  {
    id: 'conv-2',
    name: 'Sara Malik',
    phone: '+92 300 9998877',
    lastMessage: 'شکریہ، آرڈر مل گیا',
    updatedAt: minsAgo(42),
    unread: 0,
    open: false,
    messages: [
      {
        id: 'm1',
        role: 'customer',
        text: 'میرا آرڈر کہاں ہے؟',
        urdu: true,
        at: hoursAgo(2),
      },
      {
        id: 'm2',
        role: 'ai',
        text: 'Your rider is 8 minutes away. Order #2104 — Out for delivery.',
        at: hoursAgo(2),
      },
      {
        id: 'm3',
        role: 'customer',
        text: 'شکریہ، آرڈر مل گیا',
        urdu: true,
        at: minsAgo(42),
      },
      {
        id: 'm4',
        role: 'ai',
        text: 'Great! Enjoy your meal. Rate us anytime ⭐',
        at: minsAgo(40),
      },
    ],
  },
  {
    id: 'conv-3',
    name: null,
    phone: '+92 321 5556677',
    lastMessage: 'Do you have mint lemonade?',
    updatedAt: hoursAgo(3),
    unread: 1,
    open: true,
    messages: [
      {
        id: 'm1',
        role: 'customer',
        text: 'Hi, are you open?',
        at: hoursAgo(3.5),
      },
      {
        id: 'm2',
        role: 'ai',
        text: 'Yes — we’re open until 11pm. How can I help?',
        at: hoursAgo(3.4),
      },
      {
        id: 'm3',
        role: 'customer',
        text: 'Do you have mint lemonade?',
        at: hoursAgo(3),
      },
    ],
  },
  {
    id: 'conv-4',
    name: 'Bilal Hussain',
    phone: '+92 300 7776655',
    lastMessage: 'Cancel please — wrong address',
    updatedAt: hoursAgo(8),
    unread: 0,
    open: true,
    messages: [
      {
        id: 'm1',
        role: 'customer',
        text: 'I ordered a family deal',
        at: hoursAgo(9),
      },
      {
        id: 'm2',
        role: 'ai',
        text: 'Family Deal is Rs. 1,800. Confirm to place the order?',
        at: hoursAgo(8.8),
      },
      {
        id: 'm3',
        role: 'customer',
        text: 'Cancel please — wrong address',
        at: hoursAgo(8),
      },
      {
        id: 'm4',
        role: 'ai',
        text: 'Cancelled. No charge. Message us when you’re ready to reorder.',
        at: hoursAgo(7.9),
      },
    ],
  },
  {
    id: 'conv-5',
    name: 'Hassan Ali',
    phone: '+92 355 4443322',
    lastMessage: 'ٹھیک ہے کل آرڈر کروں گا',
    updatedAt: hoursAgo(26),
    unread: 0,
    open: false,
    messages: [
      {
        id: 'm1',
        role: 'ai',
        text: 'Welcome to AgentDine! Reply with “menu” to see today’s specials.',
        at: hoursAgo(27),
      },
      {
        id: 'm2',
        role: 'customer',
        text: 'menu',
        at: hoursAgo(26.5),
      },
      {
        id: 'm3',
        role: 'ai',
        text: 'Popular today: Chicken Burger, Shawarma, Biryani. Want recommendations?',
        at: hoursAgo(26.4),
      },
      {
        id: 'm4',
        role: 'customer',
        text: 'ٹھیک ہے کل آرڈر کروں گا',
        urdu: true,
        at: hoursAgo(26),
      },
    ],
  },
]

/** Empty list for demo of empty inbox state (unused by default). */
export const EMPTY_CONVERSATIONS: Conversation[] = []
