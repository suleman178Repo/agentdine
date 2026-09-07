'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { useMemo, useState } from 'react'
import { LayoutGrid, List, Plus, Search, X } from 'lucide-react'
import { createOrder } from '@/lib/api'
import {
  sourceBadgeClass,
  sourceLabel,
  statusBadgeClass,
  norm,
} from '@/lib/badges'
import type { ApiMenuItem, ApiOrder } from '@/lib/types'
import { OrdersKanban } from '@/components/orders/OrdersKanban'

type StatusFilter = 'all' | 'confirmed' | 'pending' | 'cancelled'
type SourceFilter = 'all' | 'whatsapp' | 'dashboard' | 'walkin'
type ViewMode = 'list' | 'board'

function formatOrderTime(iso: string) {
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatPkRupees(amount: number) {
  return `Rs. ${amount.toLocaleString('en-PK', { maximumFractionDigits: 0 })}`
}

type Line = {
  menu_item_id: number
  name: string
  price: number
  quantity: number
  customization: string
}

export function OrdersPageClient({
  initialOrders,
  menu,
  loadError,
}: {
  initialOrders: ApiOrder[]
  menu: ApiMenuItem[]
  loadError: string | null
}) {
  const [orders] = useState(initialOrders)
  const [viewMode, setViewMode] = useState<ViewMode>('board')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all')
  const [phoneQuery, setPhoneQuery] = useState('')
  const [modalOpen, setModalOpen] = useState(false)

  const [customerPhone, setCustomerPhone] = useState('')
  const [lines, setLines] = useState<Line[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = phoneQuery.trim().toLowerCase().replace(/\s+/g, '')
    return [...orders]
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )
      .filter((o) => {
        if (statusFilter !== 'all') {
          const s = norm(o.status)
          if (statusFilter === 'cancelled') {
            if (s !== 'cancelled' && s !== 'canceled') return false
          } else if (s !== statusFilter) return false
        }
        if (sourceFilter !== 'all') {
          const src = norm(o.order_source).replace(/-/g, '_')
          const want = sourceFilter
          const match =
            want === 'walkin'
              ? src === 'walk_in' || src === 'walkin'
              : src === want
          if (!match) return false
        }
        if (q) {
          const phone = o.customer_phone.replace(/\s+/g, '').toLowerCase()
          if (!phone.includes(q)) return false
        }
        return true
      })
  }, [orders, statusFilter, sourceFilter, phoneQuery])

  function openModal() {
    setFormError(null)
    setCustomerPhone('')
    setLines([])
    setModalOpen(true)
  }

  function addMenuLine(item: ApiMenuItem) {
    const existing = lines.find((l) => l.menu_item_id === item.id)
    if (existing) {
      setLines((prev) =>
        prev.map((l) =>
          l.menu_item_id === item.id
            ? { ...l, quantity: l.quantity + 1 }
            : l
        )
      )
      return
    }
    setLines((prev) => [
      ...prev,
      {
        menu_item_id: item.id,
        name: item.name,
        price: item.price,
        quantity: 1,
        customization: '',
      },
    ])
  }

  function updateLine(id: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((l) => (l.menu_item_id === id ? { ...l, ...patch } : l)))
  }

  function removeLine(id: number) {
    setLines((prev) => prev.filter((l) => l.menu_item_id !== id))
  }

  async function handleSubmitOrder(e: React.FormEvent) {
    e.preventDefault()
    setFormError(null)
    const phone = customerPhone.trim()
    if (!phone) {
      setFormError('Enter customer phone number.')
      return
    }
    const items = lines
      .filter((l) => l.quantity > 0)
      .map((l) => ({
        menu_item_id: l.menu_item_id,
        quantity: l.quantity,
        customization:
          l.customization.trim() === '' ? null : l.customization.trim(),
      }))
    if (items.length === 0) {
      setFormError('Add at least one menu item.')
      return
    }

    setSubmitting(true)
    try {
      await createOrder({
        customer_phone: phone,
        order_source: 'dashboard',
        items,
      })
      setModalOpen(false)
      window.location.reload()
    } catch {
      setFormError('Could not create order. Check stock and API connection.')
    } finally {
      setSubmitting(false)
    }
  }

  const pillBtn =
    'rounded-full border px-3 py-1.5 text-sm font-semibold transition'

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {loadError ? (
        <div
          className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 shadow-sm"
          role="alert"
        >
          {loadError}
        </div>
      ) : null}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <nav
            className="mb-2 flex flex-wrap gap-1 text-xs font-medium text-neutral-500"
            aria-label="Breadcrumb"
          >
            <span className="text-neutral-500">Orders</span>
          </nav>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            Orders
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            Manage and filter all orders from WhatsApp and dashboard.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <div className="inline-flex rounded-full bg-white p-1 shadow-sm ring-1 ring-neutral-200">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                viewMode === 'list'
                  ? 'bg-brand text-white shadow-md'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <List className="h-4 w-4" strokeWidth={2} />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                viewMode === 'board'
                  ? 'bg-brand text-white shadow-md'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <LayoutGrid className="h-4 w-4" strokeWidth={2} />
              Board
            </button>
          </div>

          {viewMode === 'list' ? (
        <Dialog.Root open={modalOpen} onOpenChange={setModalOpen}>
          <button
            type="button"
            onClick={openModal}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand to-brand-dark px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand/25 ring-2 ring-brand/25 transition hover:from-brand-light hover:to-brand-dark"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            New Order
          </button>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
            <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[min(100vw-2rem,540px)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-brand/20 bg-white shadow-2xl ring-2 ring-brand/20 focus:outline-none">
              <div className="border-b border-neutral-100 bg-gradient-to-r from-brand to-brand-dark px-6 py-4 text-white">
                <div className="flex items-start justify-between gap-2">
                  <Dialog.Title className="text-lg font-bold">
                    New manual order
                  </Dialog.Title>
                  <Dialog.Close
                    className="rounded-lg p-1 transition hover:bg-white/15"
                    aria-label="Close"
                  >
                    <X className="h-5 w-5" />
                  </Dialog.Close>
                </div>
                <Dialog.Description className="mt-1 text-sm text-white/90">
                  Items from menu · Submitted as dashboard order
                </Dialog.Description>
              </div>

              <form
                onSubmit={handleSubmitOrder}
                className="flex max-h-[calc(90vh-5rem)] flex-col"
              >
                <div className="space-y-4 overflow-y-auto px-6 py-5">
                  {formError ? (
                    <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-800 ring-1 ring-red-200">
                      {formError}
                    </p>
                  ) : null}

                  <div>
                    <label
                      htmlFor="order-phone"
                      className="block text-sm font-semibold text-neutral-800"
                    >
                      Customer phone
                    </label>
                    <input
                      id="order-phone"
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+923001234567"
                      className="mt-2 w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none ring-brand/0 transition focus:border-brand focus:ring-4 focus:ring-brand/15"
                      autoComplete="tel"
                    />
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-neutral-800">
                      Add items
                    </p>
                    <div className="mt-2 max-h-36 overflow-y-auto rounded-xl border border-neutral-100 bg-neutral-50/80 p-2">
                      <ul className="divide-y divide-neutral-100">
                        {menu.map((item) => (
                          <li
                            key={item.id}
                            className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                          >
                            <span className="font-medium text-neutral-800">
                              {item.name}
                              <span className="ml-2 font-normal text-neutral-500">
                                ({formatPkRupees(item.price)})
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => addMenuLine(item)}
                              className="rounded-lg bg-brand px-3 py-1 text-xs font-bold text-white shadow-sm ring-1 ring-brand/50 hover:bg-brand-dark"
                            >
                              Add
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {lines.length > 0 ? (
                    <div className="space-y-3">
                      <p className="text-sm font-semibold text-neutral-800">
                        Cart
                      </p>
                      {lines.map((line) => (
                        <div
                          key={line.menu_item_id}
                          className="rounded-xl border border-orange-200 bg-orange-50/40 p-3 ring-1 ring-brand/20"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-neutral-900">
                              {line.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeLine(line.menu_item_id)}
                              className="text-xs font-semibold text-brand hover:underline"
                            >
                              Remove
                            </button>
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <label className="text-xs font-medium text-neutral-600">
                              Qty
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={line.quantity}
                              onChange={(e) =>
                                updateLine(line.menu_item_id, {
                                  quantity: Math.max(
                                    1,
                                    parseInt(e.target.value, 10) || 1
                                  ),
                                })
                              }
                              className="w-16 rounded-lg border border-neutral-200 px-2 py-1 text-sm"
                            />
                          </div>
                          <input
                            type="text"
                            value={line.customization}
                            onChange={(e) =>
                              updateLine(line.menu_item_id, {
                                customization: e.target.value,
                              })
                            }
                            placeholder="Customization (optional)"
                            className="mt-2 w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
                          />
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="border-t border-neutral-100 bg-neutral-50 px-6 py-4">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-xl bg-gradient-to-r from-brand to-brand-dark py-3 text-sm font-semibold text-white shadow-md ring-2 ring-brand/25 transition hover:from-brand-light hover:to-brand-dark disabled:opacity-60"
                  >
                    {submitting ? 'Submitting…' : 'Submit order'}
                  </button>
                </div>
              </form>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
          ) : null}
        </div>
      </div>

      {viewMode === 'board' ? (
        <OrdersKanban />
      ) : (
        <>
      <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="relative min-w-[200px] flex-1 lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            value={phoneQuery}
            onChange={(e) => setPhoneQuery(e.target.value)}
            placeholder="Search by phone…"
            className="w-full rounded-full border border-neutral-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
            aria-label="Search by customer phone"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
            Status
          </span>
          {(
            [
              ['all', 'All'],
              ['confirmed', 'Confirmed'],
              ['pending', 'Pending'],
              ['cancelled', 'Cancelled'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={
                statusFilter === key
                  ? `${pillBtn} border-brand bg-brand text-white shadow-md`
                  : `${pillBtn} border-neutral-200 bg-white text-neutral-700 hover:border-brand/30 hover:bg-orange-50`
              }
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
            Source
          </span>
          {(
            [
              ['all', 'All'],
              ['whatsapp', 'WhatsApp'],
              ['dashboard', 'Dashboard'],
              ['walkin', 'Walk-in'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSourceFilter(key)}
              className={
                sourceFilter === key
                  ? `${pillBtn} border-brand bg-brand text-white shadow-md`
                  : `${pillBtn} border-neutral-200 bg-white text-neutral-700 hover:border-brand/30 hover:bg-orange-50`
              }
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.06)] ring-1 ring-brand/15">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-brand/20 bg-gradient-to-r from-brand via-brand to-brand-dark text-white">
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  ID
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Phone
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Items
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Total
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Source
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Status
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Time
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-14 text-center text-neutral-500"
                  >
                    No orders match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((o) => (
                  <tr
                    key={o.id}
                    className="bg-white hover:bg-orange-50/40"
                  >
                    <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-neutral-900">
                      #{o.id}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-neutral-700">
                      {o.customer_phone}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-neutral-700">
                      {o.items_count}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-neutral-900">
                      {formatPkRupees(o.total_amount)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className={sourceBadgeClass(o.order_source)}>
                        {sourceLabel(o.order_source)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className={statusBadgeClass(o.status)}>
                        {o.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-neutral-600">
                      {formatOrderTime(o.created_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}
    </div>
  )
}
