'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Check,
  ChevronDown,
  ChevronRight,
  MessageCircle,
  Send,
  Sparkles,
} from 'lucide-react'
import { MENU_CATEGORIES, type MenuCategory } from '@/lib/menu-dummy'

import {
  defaultOnboarding,
  loadOnboarding,
  saveOnboarding,
  type OnboardingPersisted,
} from '@/lib/onboarding-storage'

type StepId = 'profile' | 'menu' | 'bot' | 'whatsapp'

const STEPS: { id: StepId; label: string }[] = [
  { id: 'profile', label: 'Profile' },
  { id: 'menu', label: 'Menu' },
  { id: 'bot', label: 'Bot test' },
  { id: 'whatsapp', label: 'WhatsApp' },
]

type ImportRow = {
  id: string
  name: string
  price: number | null
  category: string
}

type ChatMsg = { id: string; role: 'user' | 'bot'; text: string }

function parseMenuPaste(text: string): ImportRow[] {
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, i) => {
      const priceMatch = line.match(/(\d+(?:\.\d+)?)\s*$/)
      const name = priceMatch
        ? line.slice(0, priceMatch.index).replace(/[-–—:|]+$/, '').trim()
        : line.replace(/[-–—:|]+$/, '').trim()
      const price = priceMatch ? Number(priceMatch[1]) : null
      return {
        id: `imp-${i}-${name}`,
        name: name || `Item ${i + 1}`,
        price: Number.isFinite(price) ? price : null,
        category: 'Burgers',
      }
    })
}

const CUISINES = [
  'Pakistani',
  'Fast Food',
  'BBQ',
  'Chinese',
  'Italian',
  'Mixed',
]

const TIMEZONES = [
  'Asia/Karachi',
  'Asia/Dubai',
  'Asia/Kolkata',
  'UTC',
]

const CURRENCIES = ['PKR', 'USD', 'AED', 'INR']

export function OnboardingWizard() {
  const router = useRouter()
  const [active, setActive] = useState<StepId>('profile')
  const [persisted, setPersisted] = useState<OnboardingPersisted>(defaultOnboarding)
  const [hydrated, setHydrated] = useState(false)

  // Profile
  const [restaurantName, setRestaurantName] = useState('')
  const [cuisine, setCuisine] = useState('')
  const [timezone, setTimezone] = useState('Asia/Karachi')
  const [currency, setCurrency] = useState('PKR')
  const [notifPhone, setNotifPhone] = useState('')
  const [loyaltyThreshold, setLoyaltyThreshold] = useState('10')
  const [loyaltyDiscount, setLoyaltyDiscount] = useState('5')
  const [profileError, setProfileError] = useState<string | null>(null)

  // Menu
  const [menuTab, setMenuTab] = useState<'manual' | 'ai'>('manual')
  const [manualName, setManualName] = useState('')
  const [manualUrdu, setManualUrdu] = useState('')
  const [manualPrice, setManualPrice] = useState('')
  const [manualCategory, setManualCategory] = useState<MenuCategory>('Burgers')
  const [manualStock, setManualStock] = useState('10')
  const [manualItems, setManualItems] = useState<
    { name: string; price: number; category: string }[]
  >([])
  const [pasteText, setPasteText] = useState('')
  const [importRows, setImportRows] = useState<ImportRow[] | null>(null)
  const [menuMsg, setMenuMsg] = useState<string | null>(null)

  // Bot
  const [chatInput, setChatInput] = useState('')
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: 'welcome',
      role: 'bot',
      text: 'Hi! I’m your AgentDine test bot. Ask me about the menu or place a fake order.',
    },
  ])

  // WhatsApp
  const [waNumber, setWaNumber] = useState('')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [phoneNumberId, setPhoneNumberId] = useState('')
  const [waToken, setWaToken] = useState('')

  useEffect(() => {
    const data = loadOnboarding()
    setPersisted(data)
    setHydrated(true)
  }, [])

  function persist(next: OnboardingPersisted) {
    setPersisted(next)
    saveOnboarding(next)
  }

  function markStep(step: StepId, extra?: Partial<OnboardingPersisted>) {
    const steps = { ...persisted.steps, [step]: true }
    const whatsappStatus = extra?.whatsappStatus ?? persisted.whatsappStatus
    const completed =
      steps.profile && steps.menu && steps.bot && steps.whatsapp
    persist({
      ...persisted,
      ...extra,
      steps,
      whatsappStatus,
      completed,
    })
  }

  const doneCount = useMemo(
    () => STEPS.filter((s) => persisted.steps[s.id]).length,
    [persisted.steps]
  )
  const progressPct = Math.round((doneCount / STEPS.length) * 100)

  const isLive =
    persisted.steps.menu && persisted.whatsappStatus === 'connected'

  function saveProfile(e: React.FormEvent) {
    e.preventDefault()
    if (!restaurantName.trim()) {
      setProfileError('Restaurant name is required.')
      return
    }
    if (!cuisine) {
      setProfileError('Please select a cuisine.')
      return
    }
    setProfileError(null)
    markStep('profile')
    setActive('menu')
  }

  function addManualItem(e: React.FormEvent) {
    e.preventDefault()
    const price = Number(manualPrice)
    if (!manualName.trim() || !Number.isFinite(price) || price < 0) return
    setManualItems((prev) => [
      ...prev,
      {
        name: manualName.trim(),
        price,
        category: manualCategory,
      },
    ])
    setManualName('')
    setManualUrdu('')
    setManualPrice('')
    setManualStock('10')
    setMenuMsg(null)
  }

  function confirmManualMenu() {
    if (manualItems.length === 0) {
      setMenuMsg('Add at least one menu item.')
      return
    }
    markStep('menu')
    setMenuMsg('Menu saved.')
    setActive('bot')
  }

  function runPreview() {
    const rows = parseMenuPaste(pasteText)
    if (rows.length === 0) {
      setMenuMsg('Paste at least one line to preview.')
      setImportRows(null)
      return
    }
    setImportRows(rows)
    setMenuMsg(null)
  }

  function confirmImport() {
    if (!importRows || importRows.length === 0) {
      setMenuMsg('Preview your menu first.')
      return
    }
    if (importRows.some((r) => r.price == null || r.price < 0)) {
      setMenuMsg('Fill in all prices highlighted in red before confirming.')
      return
    }
    markStep('menu')
    setMenuMsg(`Imported ${importRows.length} items.`)
    setActive('bot')
  }

  function sendChat(e: React.FormEvent) {
    e.preventDefault()
    const text = chatInput.trim()
    if (!text) return
    const userMsg: ChatMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    }
    const replies = [
      `Got it — “${text}”. In live mode I’d check your menu and place an order. (Test only)`,
      `Thanks! I’d suggest our top sellers for that. No order was saved.`,
      `Understood. Here’s a fake reply: we have that item available. 🧪`,
    ]
    const botMsg: ChatMsg = {
      id: `b-${Date.now()}`,
      role: 'bot',
      text: replies[messages.length % replies.length],
    }
    setMessages((prev) => [...prev, userMsg, botMsg])
    setChatInput('')
    if (!persisted.steps.bot) {
      markStep('bot')
    }
  }

  function connectMeta() {
    markStep('whatsapp', { whatsappStatus: 'connected' })
  }

  function submitWaNumber(e: React.FormEvent) {
    e.preventDefault()
    if (!waNumber.trim()) return
    markStep('whatsapp', { whatsappStatus: 'pending' })
  }

  function saveAdvanced(e: React.FormEvent) {
    e.preventDefault()
    if (!phoneNumberId.trim() || !waToken.trim()) return
    markStep('whatsapp', { whatsappStatus: 'connected' })
  }

  function finish() {
    persist({ ...persisted, completed: true })
    router.push('/dashboard')
  }

  if (!hydrated) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center p-8 text-sm text-neutral-500">
        Loading setup…
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {isLive ? (
        <div
          role="status"
          className="mb-5 rounded-2xl bg-[#16A34A] px-4 py-3 text-center text-sm font-semibold text-white shadow-lg shadow-green-500/25"
        >
          You’re live! Menu is ready and WhatsApp is connected.
        </div>
      ) : null}

      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
          Restaurant setup
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          First-run wizard — get your restaurant ready to take WhatsApp orders.
        </p>
      </div>

      {/* Progress header */}
      <div className="mb-6 rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm ring-1 ring-brand/10">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-neutral-800">
            Step {doneCount}/4 · {progressPct}%
          </p>
          <p className="text-xs text-neutral-500">Click any step to jump</p>
        </div>
        <div className="mb-4 h-2 overflow-hidden rounded-full bg-neutral-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-brand to-brand-dark transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {STEPS.map((step, i) => {
            const done = persisted.steps[step.id]
            const current = active === step.id
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setActive(step.id)}
                className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                  current
                    ? 'bg-brand text-white shadow-md shadow-brand/25'
                    : done
                      ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                      : 'bg-neutral-50 text-neutral-600 ring-1 ring-neutral-200 hover:bg-neutral-100'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${
                    current
                      ? 'bg-white/25 text-white'
                      : done
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white text-neutral-500 ring-1 ring-neutral-200'
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </span>
                {step.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Step panels */}
      <div className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-[0_8px_30px_rgb(0,0,0,0.06)] ring-1 ring-brand/10 sm:p-6">
        {active === 'profile' ? (
          <form onSubmit={saveProfile} className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-neutral-900">
                1. Restaurant profile
              </h2>
              <p className="mt-1 text-sm text-neutral-500">
                Basic details for your owner dashboard and bot.
              </p>
            </div>
            {profileError ? (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-800 ring-1 ring-red-200">
                {profileError}
              </p>
            ) : null}
            <div>
              <label className="block text-sm font-semibold text-neutral-800">
                Restaurant name
              </label>
              <input
                required
                value={restaurantName}
                onChange={(e) => setRestaurantName(e.target.value)}
                className="mt-2 w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
                placeholder="e.g. Spice Hub"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-neutral-800">
                Cuisine <span className="text-red-500">*</span>
              </label>
              <select
                value={cuisine}
                onChange={(e) => setCuisine(e.target.value)}
                className={`mt-2 w-full rounded-xl border bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none focus:ring-4 focus:ring-brand/15 ${
                  !cuisine
                    ? 'border-red-300 focus:border-red-400'
                    : 'border-neutral-200 focus:border-brand'
                }`}
              >
                <option value="" className="bg-white text-neutral-900">
                  Select cuisine…
                </option>
                {CUISINES.map((c) => (
                  <option
                    key={c}
                    value={c}
                    className="bg-white text-neutral-900"
                  >
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-neutral-800">
                  Timezone
                </label>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
                >
                  {TIMEZONES.map((t) => (
                    <option key={t} value={t} className="bg-white text-neutral-900">
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-neutral-800">
                  Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c} className="bg-white text-neutral-900">
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-semibold text-neutral-800">
                Notification phone
              </label>
              <input
                type="tel"
                value={notifPhone}
                onChange={(e) => setNotifPhone(e.target.value)}
                placeholder="+92 300 1234567"
                className="mt-2 w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-neutral-800">
                  Loyalty threshold (orders)
                </label>
                <input
                  type="number"
                  min={1}
                  value={loyaltyThreshold}
                  onChange={(e) => setLoyaltyThreshold(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-neutral-800">
                  Loyalty discount %
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={loyaltyDiscount}
                  onChange={(e) => setLoyaltyDiscount(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
                />
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-brand-dark px-5 py-2.5 text-sm font-semibold text-white shadow-md ring-2 ring-brand/25"
            >
              Save & continue
              <ChevronRight className="h-4 w-4" />
            </button>
          </form>
        ) : null}

        {active === 'menu' ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-neutral-900">2. Menu</h2>
              <p className="mt-1 text-sm text-neutral-500">
                Add dishes manually or paste a menu for AI-style import.
              </p>
            </div>

            <div className="inline-flex rounded-full bg-neutral-100 p-1">
              <button
                type="button"
                onClick={() => setMenuTab('manual')}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                  menuTab === 'manual'
                    ? 'bg-brand text-white shadow'
                    : 'text-neutral-600'
                }`}
              >
                Manual
              </button>
              <button
                type="button"
                onClick={() => setMenuTab('ai')}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                  menuTab === 'ai'
                    ? 'bg-brand text-white shadow'
                    : 'text-neutral-600'
                }`}
              >
                AI import
              </button>
            </div>

            {menuMsg ? (
              <p className="rounded-xl bg-orange-50 px-3 py-2 text-sm font-medium text-orange-900 ring-1 ring-brand/20">
                {menuMsg}
              </p>
            ) : null}

            {menuTab === 'manual' ? (
              <div className="space-y-4">
                <form
                  onSubmit={addManualItem}
                  className="grid gap-3 rounded-xl border border-neutral-100 bg-neutral-50/80 p-4 sm:grid-cols-2"
                >
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-neutral-700">
                      Name
                    </label>
                    <input
                      value={manualName}
                      onChange={(e) => setManualName(e.target.value)}
                      required
                      className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-neutral-700">
                      Urdu name
                    </label>
                    <input
                      dir="rtl"
                      value={manualUrdu}
                      onChange={(e) => setManualUrdu(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-neutral-700">
                      Price
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={manualPrice}
                      onChange={(e) => setManualPrice(e.target.value)}
                      required
                      className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-neutral-700">
                      Category
                    </label>
                    <select
                      value={manualCategory}
                      onChange={(e) =>
                        setManualCategory(e.target.value as MenuCategory)
                      }
                      className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    >
                      {MENU_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-neutral-700">
                      Stock
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={manualStock}
                      onChange={(e) => setManualStock(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    />
                  </div>
                  <div className="flex items-end sm:col-span-2">
                    <button
                      type="submit"
                      className="rounded-xl border border-brand/30 bg-white px-4 py-2 text-sm font-semibold text-brand hover:bg-orange-50"
                    >
                      Add to list
                    </button>
                  </div>
                </form>

                {manualItems.length > 0 ? (
                  <ul className="divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-100">
                    {manualItems.map((item, i) => (
                      <li
                        key={`${item.name}-${i}`}
                        className="flex justify-between gap-3 px-4 py-2.5 text-sm"
                      >
                        <span className="font-medium text-neutral-900">
                          {item.name}{' '}
                          <span className="text-neutral-500">
                            · {item.category}
                          </span>
                        </span>
                        <span className="font-semibold text-brand">
                          Rs. {item.price.toLocaleString('en-PK')}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}

                <button
                  type="button"
                  onClick={confirmManualMenu}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-brand-dark px-5 py-2.5 text-sm font-semibold text-white shadow-md"
                >
                  Confirm menu
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-neutral-800">
                    Paste menu
                  </label>
                  <textarea
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    rows={6}
                    placeholder={'Zinger Burger 350\nChicken Shawarma 280\nFries\nPepsi 80'}
                    className="mt-2 w-full rounded-xl border border-neutral-200 px-3 py-3 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
                  />
                </div>
                <button
                  type="button"
                  onClick={runPreview}
                  className="inline-flex items-center gap-2 rounded-xl border border-brand/30 bg-white px-4 py-2 text-sm font-semibold text-brand hover:bg-orange-50"
                >
                  <Sparkles className="h-4 w-4" />
                  Preview
                </button>

                {importRows ? (
                  <div className="overflow-x-auto rounded-xl border border-neutral-100">
                    <table className="min-w-full text-left text-sm">
                      <thead>
                        <tr className="border-b bg-neutral-50 text-neutral-600">
                          <th className="px-3 py-2 font-semibold">Name</th>
                          <th className="px-3 py-2 font-semibold">Category</th>
                          <th className="px-3 py-2 font-semibold">Price</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {importRows.map((row) => (
                          <tr key={row.id}>
                            <td className="px-3 py-2">
                              <input
                                value={row.name}
                                onChange={(e) =>
                                  setImportRows((prev) =>
                                    prev!.map((r) =>
                                      r.id === row.id
                                        ? { ...r, name: e.target.value }
                                        : r
                                    )
                                  )
                                }
                                className="w-full rounded-lg border border-neutral-200 px-2 py-1.5 text-sm"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <select
                                value={row.category}
                                onChange={(e) =>
                                  setImportRows((prev) =>
                                    prev!.map((r) =>
                                      r.id === row.id
                                        ? { ...r, category: e.target.value }
                                        : r
                                    )
                                  )
                                }
                                className="w-full rounded-lg border border-neutral-200 px-2 py-1.5 text-sm"
                              >
                                {MENU_CATEGORIES.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min={0}
                                value={row.price ?? ''}
                                onChange={(e) => {
                                  const v = e.target.value
                                  setImportRows((prev) =>
                                    prev!.map((r) =>
                                      r.id === row.id
                                        ? {
                                            ...r,
                                            price:
                                              v === ''
                                                ? null
                                                : Number(v),
                                          }
                                        : r
                                    )
                                  )
                                }}
                                placeholder="Required"
                                className={`w-28 rounded-lg border px-2 py-1.5 text-sm ${
                                  row.price == null
                                    ? 'border-red-400 bg-red-50 text-red-900'
                                    : 'border-neutral-200'
                                }`}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={confirmImport}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-brand-dark px-5 py-2.5 text-sm font-semibold text-white shadow-md"
                >
                  Confirm import
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        ) : null}

        {active === 'bot' ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-neutral-900">
                3. Bot test
              </h2>
              <p className="mt-1 text-sm text-neutral-500">
                Try a sandbox chat before going live on WhatsApp.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-950 ring-1 ring-amber-300/60">
              🧪 Test mode — order NOT saved
            </div>

            <div className="flex h-[340px] flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-[#FFFDF9]">
              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${
                      m.role === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm ${
                        m.role === 'user'
                          ? 'bg-brand text-white'
                          : 'bg-white text-neutral-800 shadow-sm ring-1 ring-neutral-100'
                      }`}
                    >
                      {m.role === 'bot' ? (
                        <span className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-brand">
                          <MessageCircle className="h-3 w-3" /> Bot
                        </span>
                      ) : null}
                      {m.text}
                    </div>
                  </div>
                ))}
              </div>
              <form
                onSubmit={sendChat}
                className="flex gap-2 border-t border-neutral-100 bg-white p-3"
              >
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Type a message…"
                  className="flex-1 rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark"
                >
                  <Send className="h-4 w-4" />
                  Send
                </button>
              </form>
            </div>

            {persisted.steps.bot ? (
              <button
                type="button"
                onClick={() => setActive('whatsapp')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-brand-dark px-5 py-2.5 text-sm font-semibold text-white shadow-md"
              >
                Continue to WhatsApp
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <p className="text-sm text-neutral-500">
                Send at least one message to mark this step done.
              </p>
            )}
          </div>
        ) : null}

        {active === 'whatsapp' ? (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-bold text-neutral-900">
                4. Connect WhatsApp
              </h2>
              <p className="mt-1 text-sm text-neutral-500">
                Link Meta so customers can order on WhatsApp.
              </p>
            </div>

            {persisted.whatsappStatus === 'pending' ? (
              <span className="inline-flex items-center rounded-full bg-yellow-300 px-3 py-1 text-xs font-bold text-yellow-950">
                Pending
              </span>
            ) : null}
            {persisted.whatsappStatus === 'connected' ? (
              <span className="inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 ring-1 ring-emerald-300">
                Connected
              </span>
            ) : null}

            <button
              type="button"
              onClick={connectMeta}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1877F2] px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition hover:bg-[#166FE5]"
            >
              Connect with Facebook/Meta
            </button>

            <div className="relative py-1 text-center text-xs font-semibold uppercase tracking-wide text-neutral-400">
              <span className="relative z-10 bg-white px-3">or</span>
              <span className="absolute left-0 right-0 top-1/2 h-px bg-neutral-100" />
            </div>

            <form onSubmit={submitWaNumber} className="space-y-3 rounded-xl border border-neutral-100 bg-neutral-50/80 p-4">
              <label className="block text-sm font-semibold text-neutral-800">
                Enter WhatsApp number
              </label>
              <input
                type="tel"
                value={waNumber}
                onChange={(e) => setWaNumber(e.target.value)}
                placeholder="+92 300 1234567"
                className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
              />
              <button
                type="submit"
                className="rounded-xl border border-brand/30 bg-white px-4 py-2.5 text-sm font-semibold text-brand hover:bg-orange-50"
              >
                Submit number
              </button>
              {persisted.whatsappStatus === 'pending' ? (
                <p className="text-sm text-amber-800">
                  We’ll connect within 24 hours.
                </p>
              ) : null}
            </form>

            <div className="rounded-xl border border-neutral-200">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="flex w-full items-center justify-between px-4 py-3 text-sm font-semibold text-neutral-700"
              >
                Advanced
                <ChevronDown
                  className={`h-4 w-4 transition ${
                    showAdvanced ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {showAdvanced ? (
                <form
                  onSubmit={saveAdvanced}
                  className="space-y-3 border-t border-neutral-100 px-4 py-4"
                >
                  <div>
                    <label className="text-xs font-semibold text-neutral-700">
                      phone_number_id
                    </label>
                    <input
                      value={phoneNumberId}
                      onChange={(e) => setPhoneNumberId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-neutral-700">
                      Access token
                    </label>
                    <input
                      type="password"
                      value={waToken}
                      onChange={(e) => setWaToken(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-xl bg-neutral-900 px-4 py-2 text-sm font-semibold text-white"
                  >
                    Save credentials
                  </button>
                </form>
              ) : null}
            </div>

            {persisted.steps.whatsapp ? (
              <button
                type="button"
                onClick={finish}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-brand-dark px-5 py-2.5 text-sm font-semibold text-white shadow-md"
              >
                Go to dashboard
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}
