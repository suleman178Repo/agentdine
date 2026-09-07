'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import {
  formatAdminDate,
  formatAdminDateTime,
  formatPkr,
  type AdminRestaurantDetail,
  type SubscriptionPlan,
  type SubscriptionStatus,
} from '@/lib/admin-dummy'
import {
  ArrowLeft,
  CheckCircle2,
  Mail,
  MapPin,
  Phone,
  ShieldAlert,
  Users,
  XCircle,
} from 'lucide-react'

const PLANS: SubscriptionPlan[] = ['Starter', 'Growth', 'Scale']
const STATUSES: SubscriptionStatus[] = ['trial', 'active', 'suspended']

const inputClass =
  'w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-brand focus:ring-[3px] focus:ring-brand/15'

export function AdminRestaurantDetailClient({
  initial,
  connectMode = false,
  prefillWhatsappNumber = null,
  setupRequestId = null,
}: {
  initial: AdminRestaurantDetail
  connectMode?: boolean
  prefillWhatsappNumber?: string | null
  setupRequestId?: string | null
}) {
  const router = useRouter()
  const whatsappSectionRef = useRef<HTMLElement>(null)
  const phoneIdInputRef = useRef<HTMLInputElement>(null)

  const [restaurant, setRestaurant] = useState(initial)
  const [plan, setPlan] = useState<SubscriptionPlan>(initial.subscriptionPlan)
  const [subStatus, setSubStatus] = useState<SubscriptionStatus>(
    initial.subscriptionStatus
  )
  const [phoneNumberId, setPhoneNumberId] = useState(
    initial.phoneNumberId ?? ''
  )
  const [whatsappToken, setWhatsappToken] = useState('')
  const [suspendOpen, setSuspendOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [highlightWa, setHighlightWa] = useState(connectMode)

  useEffect(() => {
    if (!connectMode) return
    const t = window.setTimeout(() => {
      whatsappSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
      phoneIdInputRef.current?.focus()
    }, 120)
    return () => window.clearTimeout(t)
  }, [connectMode])

  function flash(message: string) {
    setToast(message)
    window.setTimeout(() => setToast(null), 2400)
  }

  function handleSuspendConfirm() {
    setRestaurant((r) => ({
      ...r,
      isActive: false,
      subscriptionStatus:
        r.subscriptionStatus === 'trial' ? 'trial' : 'suspended',
    }))
    setSubStatus((s) => (s === 'trial' ? 'trial' : 'suspended'))
    setSuspendOpen(false)
    flash('Restaurant suspended — owner APIs & WhatsApp routing stopped (demo).')
  }

  function handleReactivate() {
    setRestaurant((r) => ({
      ...r,
      isActive: true,
      subscriptionStatus:
        r.subscriptionStatus === 'suspended' ? 'active' : r.subscriptionStatus,
    }))
    setSubStatus((s) => (s === 'suspended' ? 'active' : s))
    flash('Restaurant reactivated (demo).')
  }

  function handleSaveSubscription(e: React.FormEvent) {
    e.preventDefault()
    setRestaurant((r) => ({
      ...r,
      subscriptionPlan: plan,
      subscriptionStatus: subStatus,
      isActive: subStatus === 'suspended' ? false : true,
    }))
    flash('Subscription updated (demo).')
  }

  function handleSaveWhatsApp(e: React.FormEvent) {
    e.preventDefault()
    if (!phoneNumberId.trim() || !whatsappToken.trim()) {
      flash('Phone number ID and WhatsApp token are required.')
      return
    }
    setRestaurant((r) => ({
      ...r,
      phoneNumberId: phoneNumberId.trim(),
      whatsappTokenSet: true,
      whatsappConnected: true,
      whatsappSetupPending: false,
    }))
    setWhatsappToken('')
    setHighlightWa(false)
    flash('WhatsApp credentials saved — pending request cleared (demo).')
    if (connectMode || setupRequestId) {
      window.setTimeout(() => {
        router.push('/admin/setup-requests')
      }, 900)
    }
  }

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8">
      <Link
        href={connectMode ? '/admin/setup-requests' : '/admin/restaurants'}
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-600 transition hover:text-[#FF4D00]"
      >
        <ArrowLeft className="h-4 w-4" />
        {connectMode ? 'Back to setup queue' : 'Back to restaurants'}
      </Link>

      {connectMode && (
        <div className="mb-5 rounded-2xl border border-[#25D366]/30 bg-[#E8F8EF] px-4 py-3 text-sm text-[#0d5c2e]">
          <p className="font-semibold">Connect from setup queue</p>
          <p className="mt-1 text-[#0d5c2e]/80">
            Paste the Meta{' '}
            <code className="rounded bg-white/70 px-1 text-xs">
              phone_number_id
            </code>{' '}
            below
            {prefillWhatsappNumber ? ` for ${prefillWhatsappNumber}` : ''}.
            Saving clears this tenant&apos;s pending WhatsApp request.
          </p>
        </div>
      )}

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#FF4D00]">
            Restaurant detail
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            {restaurant.name}
          </h1>
          <p className="mt-1.5 text-sm text-neutral-500">
            {restaurant.id} · {restaurant.cuisine}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span
            className={`inline-flex w-fit rounded-full px-3 py-1 text-xs font-semibold ring-1 ${
              restaurant.isActive
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                : 'bg-neutral-100 text-neutral-600 ring-neutral-200'
            }`}
          >
            {restaurant.isActive ? 'Active' : 'Suspended'}
          </span>
          {restaurant.whatsappSetupPending && (
            <span className="inline-flex w-fit rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 ring-1 ring-red-200">
              WhatsApp setup pending
            </span>
          )}
        </div>
      </div>

      <section
        aria-label="Stats"
        className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        {[
          {
            label: 'Orders (30d)',
            value: restaurant.orders30d.toLocaleString(),
          },
          {
            label: 'Revenue (30d)',
            value: formatPkr(restaurant.revenue30d),
          },
          { label: 'Menu items', value: String(restaurant.menuItems) },
          {
            label: 'WhatsApp',
            value: restaurant.whatsappConnected ? 'Connected' : 'Off',
          },
        ].map((stat) => (
          <article
            key={stat.label}
            className="rounded-2xl border border-neutral-100 bg-white px-4 py-4 shadow-[0_8px_30px_rgb(0,0,0,0.04)] ring-1 ring-brand/10"
          >
            <p className="text-xs font-medium text-neutral-500">{stat.label}</p>
            <p className="mt-2 text-xl font-bold tracking-tight text-neutral-900">
              {stat.value}
            </p>
          </article>
        ))}
      </section>

      <div className="grid gap-5 xl:grid-cols-3">
        <section className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] ring-1 ring-brand/10 xl:col-span-2">
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-neutral-500">
            Profile
          </h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-neutral-400">Owner</dt>
              <dd className="mt-0.5 font-semibold text-neutral-900">
                {restaurant.ownerName}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-400">Cuisine</dt>
              <dd className="mt-0.5 font-semibold text-neutral-900">
                {restaurant.cuisine}
              </dd>
            </div>
            <div className="flex items-start gap-2">
              <Mail className="mt-0.5 h-4 w-4 text-neutral-400" />
              <div>
                <dt className="text-xs text-neutral-400">Email</dt>
                <dd className="mt-0.5 text-sm text-neutral-800">
                  {restaurant.ownerEmail}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Phone className="mt-0.5 h-4 w-4 text-neutral-400" />
              <div>
                <dt className="text-xs text-neutral-400">Phone</dt>
                <dd className="mt-0.5 text-sm text-neutral-800">
                  {restaurant.phone}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 text-neutral-400" />
              <div>
                <dt className="text-xs text-neutral-400">City</dt>
                <dd className="mt-0.5 text-sm text-neutral-800">
                  {restaurant.city}
                </dd>
              </div>
            </div>
            <div>
              <dt className="text-xs text-neutral-400">Created</dt>
              <dd className="mt-0.5 text-sm text-neutral-800">
                {formatAdminDate(restaurant.createdAt)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-400">Bot tested</dt>
              <dd className="mt-0.5 text-sm text-neutral-800">
                {formatAdminDateTime(restaurant.botTestedAt)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-400">Last order</dt>
              <dd className="mt-0.5 text-sm text-neutral-800">
                {formatAdminDateTime(restaurant.lastOrderAt)}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] ring-1 ring-brand/10">
          <div className="mb-3 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#FF4D00]" />
            <h2 className="text-sm font-bold uppercase tracking-wide text-neutral-500">
              Access control
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-neutral-600">
            Suspend locks the owner out of all tenant APIs and stops WhatsApp
            routing instantly. Reactivate restores access.
          </p>
          <div className="mt-4 space-y-2">
            {restaurant.isActive ? (
              <button
                type="button"
                onClick={() => setSuspendOpen(true)}
                className="w-full rounded-xl bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-neutral-800"
              >
                Suspend restaurant
              </button>
            ) : (
              <button
                type="button"
                onClick={handleReactivate}
                className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
              >
                Reactivate restaurant
              </button>
            )}
            <Link
              href="/admin/setup-requests"
              className="flex w-full items-center justify-center rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-50"
            >
              WhatsApp setup queue
            </Link>
          </div>
        </section>

        <section className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] ring-1 ring-brand/10 xl:col-span-3">
          <div className="mb-4 flex items-center gap-2">
            <Users className="h-4 w-4 text-[#FF4D00]" />
            <h2 className="text-sm font-bold uppercase tracking-wide text-neutral-500">
              Users
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead className="border-b border-neutral-100 text-[11px] uppercase tracking-wide text-neutral-500">
                <tr>
                  <th className="pb-2 pr-3 font-semibold">Name</th>
                  <th className="pb-2 pr-3 font-semibold">Email</th>
                  <th className="pb-2 font-semibold">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {restaurant.users.map((user) => (
                  <tr key={user.id}>
                    <td className="py-3 pr-3 font-medium text-neutral-900">
                      {user.name}
                    </td>
                    <td className="py-3 pr-3 text-neutral-600">{user.email}</td>
                    <td className="py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ring-1 ${
                          user.role === 'owner'
                            ? 'bg-orange-50 text-[#D13500] ring-orange-200'
                            : 'bg-neutral-100 text-neutral-600 ring-neutral-200'
                        }`}
                      >
                        {user.role}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] ring-1 ring-brand/10 xl:col-span-1">
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-neutral-500">
            Subscription
          </h2>
          <form onSubmit={handleSaveSubscription} className="space-y-3">
            <div>
              <label
                htmlFor="sub-plan"
                className="mb-1.5 block text-xs font-medium text-neutral-600"
              >
                Plan
              </label>
              <select
                id="sub-plan"
                value={plan}
                onChange={(e) => setPlan(e.target.value as SubscriptionPlan)}
                className={inputClass}
              >
                {PLANS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="sub-status"
                className="mb-1.5 block text-xs font-medium text-neutral-600"
              >
                Status
              </label>
              <select
                id="sub-status"
                value={subStatus}
                onChange={(e) =>
                  setSubStatus(e.target.value as SubscriptionStatus)
                }
                className={inputClass}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#FF4D00] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#D13500]"
            >
              Save subscription
            </button>
          </form>
        </section>

        <section
          ref={whatsappSectionRef}
          id="whatsapp-credentials"
          className={`rounded-2xl border bg-white p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] xl:col-span-2 ${
            highlightWa
              ? 'border-[#25D366] ring-2 ring-[#25D366]/35'
              : 'border-neutral-100 ring-1 ring-brand/10'
          }`}
        >
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wide text-neutral-500">
              WhatsApp credentials
            </h2>
            {restaurant.whatsappConnected ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Connected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-500">
                <XCircle className="h-3.5 w-3.5" />
                Not connected
              </span>
            )}
          </div>
          <p className="mb-4 text-sm text-neutral-500">
            Paste the Meta{' '}
            <code className="rounded bg-neutral-100 px-1 text-xs">
              phone_number_id
            </code>{' '}
            and token to finish a managed setup for this tenant.
          </p>

          {prefillWhatsappNumber && (
            <div className="mb-4 rounded-xl border border-neutral-100 bg-neutral-50 px-3 py-2.5 text-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">
                WhatsApp number (from queue)
              </p>
              <p className="mt-0.5 font-semibold text-neutral-900">
                {prefillWhatsappNumber}
              </p>
              {setupRequestId && (
                <p className="mt-0.5 text-[11px] text-neutral-400">
                  Request {setupRequestId}
                </p>
              )}
            </div>
          )}

          <form
            onSubmit={handleSaveWhatsApp}
            className="grid gap-3 sm:grid-cols-2"
          >
            <div>
              <label
                htmlFor="phone-number-id"
                className="mb-1.5 block text-xs font-medium text-neutral-600"
              >
                Phone number ID
              </label>
              <input
                ref={phoneIdInputRef}
                id="phone-number-id"
                value={phoneNumberId}
                onChange={(e) => setPhoneNumberId(e.target.value)}
                placeholder="e.g. 109876543210987"
                className={inputClass}
                autoComplete="off"
              />
            </div>
            <div>
              <label
                htmlFor="whatsapp-token"
                className="mb-1.5 block text-xs font-medium text-neutral-600"
              >
                WhatsApp token
              </label>
              <input
                id="whatsapp-token"
                type="password"
                value={whatsappToken}
                onChange={(e) => setWhatsappToken(e.target.value)}
                placeholder={
                  restaurant.whatsappTokenSet
                    ? '••••••••  (enter new to rotate)'
                    : 'Paste access token'
                }
                className={inputClass}
                autoComplete="off"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="rounded-xl bg-[#25D366] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1ebe57]"
              >
                Save WhatsApp credentials
              </button>
            </div>
          </form>
        </section>
      </div>

      <Dialog.Root open={suspendOpen} onOpenChange={setSuspendOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/40" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[70] w-[min(100vw-2rem,420px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl focus:outline-none">
            <Dialog.Title className="text-lg font-bold text-neutral-900">
              Suspend {restaurant.name}?
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-sm leading-relaxed text-neutral-600">
              This takes a live restaurant offline. The owner will be locked out
              of all tenant APIs and WhatsApp routing will stop immediately.
            </Dialog.Description>
            <div className="mt-5 flex justify-end gap-2">
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="rounded-xl border border-neutral-200 px-4 py-2 text-sm font-semibold text-neutral-700 hover:bg-neutral-50"
                >
                  Cancel
                </button>
              </Dialog.Close>
              <button
                type="button"
                onClick={handleSuspendConfirm}
                className="rounded-xl bg-neutral-900 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800"
              >
                Confirm suspend
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm rounded-xl bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  )
}
