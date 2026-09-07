'use client'

import { useEffect, useState } from 'react'
import {
  Bell,
  CheckCircle2,
  ChefHat,
  Clock,
  Coins,
  Gift,
  Globe2,
  HelpCircle,
  KeyRound,
  Lock,
  Percent,
  Phone,
  Save,
  Store,
  UtensilsCrossed,
} from 'lucide-react'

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

const FAKE_CURRENT_PASSWORD = 'owner123'

type SectionId = 'profile' | 'notifications' | 'loyalty' | 'security'

const NAV: {
  id: SectionId
  title: string
  subtitle: string
  icon: typeof Store
}[] = [
  {
    id: 'profile',
    title: 'Profile',
    subtitle: 'Restaurant name & cuisine',
    icon: Store,
  },
  {
    id: 'notifications',
    title: 'Notifications',
    subtitle: 'Owner alert phone number',
    icon: Bell,
  },
  {
    id: 'loyalty',
    title: 'Loyalty',
    subtitle: 'Threshold & discount %',
    icon: Gift,
  },
  {
    id: 'security',
    title: 'Security',
    subtitle: 'Change your password',
    icon: Lock,
  },
]

export function SettingsPageClient() {
  const [section, setSection] = useState<SectionId>('profile')
  const [editingProfile, setEditingProfile] = useState(false)

  const [restaurantName, setRestaurantName] = useState('Spice Hub')
  const [cuisine, setCuisine] = useState('Pakistani')
  const [timezone, setTimezone] = useState('Asia/Karachi')
  const [currency, setCurrency] = useState('PKR')
  const [phone, setPhone] = useState('+92 300 1234567')
  const [threshold, setThreshold] = useState('10')
  const [discount, setDiscount] = useState('5')

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 2600)
    return () => window.clearTimeout(t)
  }, [toast])

  function showToast(msg: string) {
    setToast(msg)
  }

  function saveProfile() {
    if (!restaurantName.trim() || !cuisine) return
    setEditingProfile(false)
    showToast('Restaurant profile saved')
  }

  function saveNotifications() {
    if (!phone.trim()) return
    showToast('Notification phone saved')
  }

  function saveLoyalty() {
    const th = Number(threshold)
    const disc = Number(discount)
    if (!Number.isFinite(th) || th < 1) return
    if (!Number.isFinite(disc) || disc < 0 || disc > 100) return
    showToast('Loyalty settings saved')
  }

  function savePassword(e: React.FormEvent) {
    e.preventDefault()
    setPasswordError(null)
    if (!currentPassword || !newPassword) {
      setPasswordError('Fill in both current and new password.')
      return
    }
    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.')
      return
    }
    if (currentPassword !== FAKE_CURRENT_PASSWORD) {
      setPasswordError('Wrong current password.')
      return
    }
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    showToast('Password updated')
  }

  const selectClass =
    'min-w-[140px] rounded-xl border border-neutral-200 bg-[#F7F7F5] px-3 py-2.5 text-sm font-semibold text-neutral-900 outline-none transition focus:border-[#FF4D00] focus:ring-2 focus:ring-[#FF4D00]/20'
  const inputClass =
    'w-full rounded-xl border border-neutral-200 bg-[#F7F7F5] px-3 py-2.5 text-sm font-medium text-neutral-900 outline-none transition focus:border-[#FF4D00] focus:bg-white focus:ring-2 focus:ring-[#FF4D00]/20'
  const saveBtn =
    'inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#FF4D00] to-[#D13500] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-orange-500/25 transition hover:brightness-105'

  return (
    <div className="w-full px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-neutral-900">
          Settings
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          Manage your restaurant preferences and account security.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)]">
        {/* Settings sub-nav */}
        <aside className="flex h-fit flex-col gap-1.5 rounded-2xl border border-neutral-200/80 bg-white p-3 shadow-sm lg:sticky lg:top-4">
          {NAV.map((item) => {
            const Icon = item.icon
            const active = section === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left transition ${
                  active
                    ? 'bg-[#FFF0E8] shadow-sm ring-1 ring-[#FF4D00]/35'
                    : 'hover:bg-neutral-50'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    active
                      ? 'bg-[#FF4D00] text-white shadow-md shadow-orange-500/30'
                      : 'bg-neutral-100 text-[#FF4D00]'
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={2} />
                </span>
                <span className="min-w-0">
                  <span
                    className={`block text-sm font-bold ${
                      active ? 'text-[#D13500]' : 'text-neutral-900'
                    }`}
                  >
                    {item.title}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-neutral-500">
                    {item.subtitle}
                  </span>
                </span>
              </button>
            )
          })}

          <div className="mt-3 rounded-xl border border-[#FF4D00]/20 bg-gradient-to-br from-[#FFF7ED] to-[#FFF0E8] p-3.5">
            <div className="flex items-start gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FF4D00] text-white">
                <HelpCircle className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-bold text-neutral-900">Need help?</p>
                <p className="mt-0.5 text-[11px] leading-snug text-neutral-600">
                  Setup tips live under the Setup wizard.
                </p>
              </div>
            </div>
          </div>
        </aside>

        {/* Main panels */}
        <div className="min-w-0 space-y-5">
          {section === 'profile' ? (
            <>
              {/* Profile hero card */}
              <section className="overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-100 px-5 py-4 sm:px-6">
                  <div>
                    <h2 className="text-base font-bold text-neutral-900">
                      Restaurant profile
                    </h2>
                    <p className="text-xs text-neutral-500">
                      How your restaurant appears across AgentDine
                    </p>
                  </div>
                  {!editingProfile ? (
                    <button
                      type="button"
                      onClick={() => setEditingProfile(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-700 transition hover:border-[#FF4D00]/40 hover:bg-[#FFF7ED] hover:text-[#D13500]"
                    >
                      Edit profile
                    </button>
                  ) : (
                    <button type="button" onClick={saveProfile} className={saveBtn}>
                      <Save className="h-4 w-4" />
                      Save profile
                    </button>
                  )}
                </div>

                <div className="flex flex-col gap-6 p-5 sm:flex-row sm:items-start sm:p-6">
                  <div className="relative mx-auto shrink-0 sm:mx-0">
                    <div className="flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-[#FF4D00] to-[#D13500] text-white shadow-[0_0_0_4px_#FFF0E8,0_8px_24px_rgba(255,109,0,0.35)]">
                      <ChefHat className="h-12 w-12" strokeWidth={1.5} />
                    </div>
                    <span className="absolute bottom-1 right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#FF4D00] text-white shadow-md">
                      <UtensilsCrossed className="h-3.5 w-3.5" />
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    {editingProfile ? (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <label className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                            Restaurant name
                          </label>
                          <input
                            value={restaurantName}
                            onChange={(e) => setRestaurantName(e.target.value)}
                            className={`mt-1.5 ${inputClass}`}
                          />
                        </div>
                        <div>
                          <label className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                            Cuisine
                          </label>
                          <select
                            value={cuisine}
                            onChange={(e) => setCuisine(e.target.value)}
                            className={`mt-1.5 ${selectClass} w-full`}
                          >
                            {CUISINES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                            Timezone
                          </label>
                          <select
                            value={timezone}
                            onChange={(e) => setTimezone(e.target.value)}
                            className={`mt-1.5 ${selectClass} w-full`}
                          >
                            {TIMEZONES.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                            Currency
                          </label>
                          <select
                            value={currency}
                            onChange={(e) => setCurrency(e.target.value)}
                            className={`mt-1.5 ${selectClass} w-full`}
                          >
                            {CURRENCIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ) : (
                      <div className="grid gap-5 sm:grid-cols-2">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                            Restaurant name
                          </p>
                          <p className="mt-1 text-base font-bold text-neutral-900">
                            {restaurantName}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                            Cuisine
                          </p>
                          <p className="mt-1 text-base font-semibold text-neutral-900">
                            {cuisine}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                            Timezone
                          </p>
                          <p className="mt-1 text-base font-semibold text-neutral-900">
                            {timezone}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                            Currency
                          </p>
                          <p className="mt-1 text-base font-semibold text-neutral-900">
                            {currency}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                            Role
                          </p>
                          <span className="mt-1.5 inline-flex rounded-full bg-[#FF4D00] px-2.5 py-0.5 text-xs font-bold text-white">
                            Owner
                          </span>
                        </div>
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                            Status
                          </p>
                          <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-900">
                            <span className="h-2 w-2 rounded-full bg-emerald-500" />
                            Active
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Preferences rows */}
              <section className="overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-sm">
                <div className="border-b border-neutral-100 px-5 py-4 sm:px-6">
                  <h2 className="text-base font-bold text-neutral-900">
                    Preferences
                  </h2>
                  <p className="text-xs text-neutral-500">
                    Quick controls for cuisine, timezone, and currency
                  </p>
                </div>
                <ul className="divide-y divide-neutral-100">
                  {(
                    [
                      {
                        icon: Globe2,
                        title: 'Cuisine',
                        desc: 'Primary food style for your menu',
                        control: (
                          <select
                            value={cuisine}
                            onChange={(e) => setCuisine(e.target.value)}
                            className={selectClass}
                          >
                            {CUISINES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        ),
                      },
                      {
                        icon: Clock,
                        title: 'Timezone',
                        desc: 'Used for peak hours and reports',
                        control: (
                          <select
                            value={timezone}
                            onChange={(e) => setTimezone(e.target.value)}
                            className={selectClass}
                          >
                            {TIMEZONES.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        ),
                      },
                      {
                        icon: Coins,
                        title: 'Currency',
                        desc: 'Prices shown as Rs. / USD / etc.',
                        control: (
                          <select
                            value={currency}
                            onChange={(e) => setCurrency(e.target.value)}
                            className={selectClass}
                          >
                            {CURRENCIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        ),
                      },
                    ] as const
                  ).map((row) => (
                    <li
                      key={row.title}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF0E8] text-[#FF4D00]">
                          <row.icon className="h-4.5 w-4.5 h-5 w-5" />
                        </span>
                        <div>
                          <p className="text-sm font-bold text-neutral-900">
                            {row.title}
                          </p>
                          <p className="text-xs text-neutral-500">{row.desc}</p>
                        </div>
                      </div>
                      {row.control}
                    </li>
                  ))}
                </ul>
                <div className="border-t border-neutral-100 px-5 py-4 sm:px-6">
                  <button type="button" onClick={saveProfile} className={saveBtn}>
                    <Save className="h-4 w-4" />
                    Save preferences
                  </button>
                </div>
              </section>
            </>
          ) : null}

          {section === 'notifications' ? (
            <section className="overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-sm">
              <div className="border-b border-neutral-100 px-5 py-4 sm:px-6">
                <h2 className="text-base font-bold text-neutral-900">
                  Notification phone
                </h2>
                <p className="text-xs text-neutral-500">
                  Where owner alerts and order pings are sent
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-6">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF0E8] text-[#FF4D00]">
                    <Phone className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-neutral-900">
                      Phone number
                    </p>
                    <p className="text-xs text-neutral-500">
                      WhatsApp-ready format recommended
                    </p>
                  </div>
                </div>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={`${inputClass} max-w-xs`}
                  placeholder="+92 300 1234567"
                />
              </div>
              <div className="border-t border-neutral-100 px-5 py-4 sm:px-6">
                <button
                  type="button"
                  onClick={saveNotifications}
                  className={saveBtn}
                >
                  <Save className="h-4 w-4" />
                  Save phone
                </button>
              </div>
            </section>
          ) : null}

          {section === 'loyalty' ? (
            <section className="overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-sm">
              <div className="border-b border-neutral-100 px-5 py-4 sm:px-6">
                <h2 className="text-base font-bold text-neutral-900">
                  Loyalty settings
                </h2>
                <p className="text-xs text-neutral-500">
                  Reward repeat customers after a set order count
                </p>
              </div>
              <ul className="divide-y divide-neutral-100">
                <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF0E8] text-[#FF4D00]">
                      <Gift className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-neutral-900">
                        Threshold
                      </p>
                      <p className="text-xs text-neutral-500">
                        Orders before loyalty reward unlocks
                      </p>
                    </div>
                  </div>
                  <input
                    type="number"
                    min={1}
                    value={threshold}
                    onChange={(e) => setThreshold(e.target.value)}
                    className={`${inputClass} max-w-[140px] text-center`}
                  />
                </li>
                <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF0E8] text-[#FF4D00]">
                      <Percent className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-neutral-900">
                        Discount %
                      </p>
                      <p className="text-xs text-neutral-500">
                        Percent off when threshold is reached
                      </p>
                    </div>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className={`${inputClass} max-w-[140px] text-center`}
                  />
                </li>
              </ul>
              <div className="border-t border-neutral-100 px-5 py-4 sm:px-6">
                <button type="button" onClick={saveLoyalty} className={saveBtn}>
                  <Save className="h-4 w-4" />
                  Save loyalty
                </button>
              </div>
            </section>
          ) : null}

          {section === 'security' ? (
            <section className="overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-sm">
              <div className="border-b border-neutral-100 px-5 py-4 sm:px-6">
                <h2 className="text-base font-bold text-neutral-900">
                  Change password
                </h2>
                <p className="text-xs text-neutral-500">
                  Demo current password:{' '}
                  <code className="rounded-md bg-neutral-100 px-1.5 py-0.5 font-semibold text-neutral-800">
                    {FAKE_CURRENT_PASSWORD}
                  </code>
                </p>
              </div>
              <form onSubmit={savePassword} className="space-y-4 p-5 sm:p-6">
                {passwordError ? (
                  <p
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-800"
                  >
                    {passwordError}
                  </p>
                ) : null}
                {(
                  [
                    {
                      id: 'cur',
                      label: 'Current password',
                      value: currentPassword,
                      set: setCurrentPassword,
                      auto: 'current-password' as const,
                      icon: KeyRound,
                    },
                    {
                      id: 'new',
                      label: 'New password',
                      value: newPassword,
                      set: setNewPassword,
                      auto: 'new-password' as const,
                      icon: Lock,
                    },
                    {
                      id: 'confirm',
                      label: 'Confirm new password',
                      value: confirmPassword,
                      set: setConfirmPassword,
                      auto: 'new-password' as const,
                      icon: Lock,
                    },
                  ] as const
                ).map((field) => (
                  <div key={field.id}>
                    <label
                      htmlFor={`pw-${field.id}`}
                      className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-neutral-800"
                    >
                      <field.icon className="h-4 w-4 text-[#FF4D00]" />
                      {field.label}
                    </label>
                    <input
                      id={`pw-${field.id}`}
                      type="password"
                      autoComplete={field.auto}
                      value={field.value}
                      onChange={(e) => {
                        field.set(e.target.value)
                        setPasswordError(null)
                      }}
                      className={inputClass}
                    />
                  </div>
                ))}
                <button type="submit" className={saveBtn}>
                  <Save className="h-4 w-4" />
                  Update password
                </button>
              </form>
            </section>
          ) : null}
        </div>
      </div>

      {toast ? (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-[60] flex max-w-sm items-center gap-2 rounded-2xl bg-[#171717] px-4 py-3.5 text-sm font-medium text-white shadow-2xl"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          {toast}
        </div>
      ) : null}
    </div>
  )
}
