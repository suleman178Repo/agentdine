'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { useMemo, useState } from 'react'
import { Ban, CheckCircle2, X } from 'lucide-react'
import type { CustomerTag, DummyCustomer } from '@/lib/customers-dummy'
import { DUMMY_CUSTOMERS } from '@/lib/customers-dummy'
import { useToast } from '@/components/ui/Toast'
import { DemoLoadGate } from '@/components/ui/DemoLoadGate'

function formatPkRupees(amount: number) {
  return `Rs. ${amount.toLocaleString('en-PK', { maximumFractionDigits: 0 })}`
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function relativeTime(iso: string) {
  const then = new Date(iso).getTime()
  const now = Date.now()
  const diffMs = Math.max(0, now - then)
  const mins = Math.floor(diffMs / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'yesterday'
  if (days < 30) return `${days} days ago`
  const months = Math.floor(days / 30)
  if (months < 12) return `${months} mo ago`
  return `${Math.floor(months / 12)}y ago`
}

function tagBadgeClass(tag: CustomerTag) {
  const base =
    'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1'
  switch (tag) {
    case 'new':
      return `${base} bg-blue-50 text-blue-800 ring-blue-600/25`
    case 'active':
      return `${base} bg-emerald-50 text-emerald-800 ring-emerald-600/25`
    case 'vip':
      return `${base} bg-yellow-100 text-yellow-900 ring-yellow-500/45`
    case 'inactive':
      return `${base} bg-neutral-100 text-neutral-700 ring-neutral-300`
    default:
      return `${base} bg-neutral-50 text-neutral-700 ring-neutral-200`
  }
}

type TagFilter = 'all' | CustomerTag
type SortKey = 'recent' | 'orders' | 'spent'

export function CustomersPageClient() {
  return (
    <DemoLoadGate rows={5}>
      <CustomersInner />
    </DemoLoadGate>
  )
}

function CustomersInner() {
  const [customers, setCustomers] = useState<DummyCustomer[]>(DUMMY_CUSTOMERS)
  const [tagFilter, setTagFilter] = useState<TagFilter>('all')
  const [sortKey, setSortKey] = useState<SortKey>('recent')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [confirmBlock, setConfirmBlock] = useState(false)
  const { success } = useToast()

  const selected = useMemo(
    () => customers.find((c) => c.id === selectedId) ?? null,
    [customers, selectedId]
  )

  const filtered = useMemo(() => {
    const list = customers.filter((c) =>
      tagFilter === 'all' ? true : c.tag === tagFilter
    )
    return [...list].sort((a, b) => {
      if (sortKey === 'orders') return b.totalOrders - a.totalOrders
      if (sortKey === 'spent') return b.totalSpent - a.totalSpent
      return (
        new Date(b.lastOrderAt).getTime() - new Date(a.lastOrderAt).getTime()
      )
    })
  }, [customers, tagFilter, sortKey])

  function setBlacklisted(id: string, blacklisted: boolean) {
    setCustomers((prev) =>
      prev.map((c) => (c.id === id ? { ...c, blacklisted } : c))
    )
  }

  function handleBlockConfirm() {
    if (!selected) return
    setBlacklisted(selected.id, true)
    setConfirmBlock(false)
    success(`${selected.name ?? selected.phone} blocked`)
  }

  function handleUnblock() {
    if (!selected) return
    setBlacklisted(selected.id, false)
    success(`${selected.name ?? selected.phone} unblocked`)
  }

  const pillBtn =
    'rounded-full border px-3 py-1.5 text-sm font-semibold transition'

  const last10 = selected
    ? [...selected.orders]
        .sort(
          (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
        )
        .slice(0, 10)
    : []

  return (
    <div className="relative px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
          Customers
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          Profiles, delivery strikes, and blacklist controls (dummy data).
        </p>
      </div>

      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
            Tag
          </span>
          {(
            [
              ['all', 'All'],
              ['new', 'New'],
              ['active', 'Active'],
              ['vip', 'VIP'],
              ['inactive', 'Inactive'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTagFilter(key)}
              className={
                tagFilter === key
                  ? `${pillBtn} border-brand bg-brand text-white shadow-md`
                  : `${pillBtn} border-neutral-200 bg-white text-neutral-700 hover:border-brand/30 hover:bg-orange-50`
              }
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="customer-sort"
            className="text-xs font-semibold uppercase tracking-wide text-neutral-500"
          >
            Sort
          </label>
          <select
            id="customer-sort"
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as SortKey)}
            className="rounded-full border border-neutral-200 bg-white px-3 py-2 text-sm font-semibold text-neutral-900 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          >
            <option value="recent">Recent</option>
            <option value="orders">Orders</option>
            <option value="spent">Spent</option>
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.06)] ring-1 ring-brand/15">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-brand/20 bg-gradient-to-r from-brand via-brand to-brand-dark text-white">
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Customer
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Orders
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Spent
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Last order
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Failed
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Tag
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-14 text-center text-neutral-500"
                  >
                    No customers match this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr
                    key={c.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedId(c.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setSelectedId(c.id)
                      }
                    }}
                    className={`cursor-pointer transition hover:bg-orange-50/50 ${
                      c.blacklisted ? 'bg-red-50/70' : 'bg-white'
                    }`}
                  >
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-neutral-900">
                        {c.name ?? c.phone}
                      </p>
                      {c.name ? (
                        <p className="mt-0.5 text-xs text-neutral-500">
                          {c.phone}
                        </p>
                      ) : null}
                      {c.blacklisted ? (
                        <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#171717] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                          <Ban className="h-3 w-3" />
                          Blacklisted
                        </span>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-neutral-700">
                      {c.totalOrders}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-neutral-900">
                      {formatPkRupees(c.totalSpent)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-neutral-600">
                      {relativeTime(c.lastOrderAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      {c.failedDeliveries > 0 ? (
                        <span className="inline-flex rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-800 ring-1 ring-red-300">
                          {c.failedDeliveries} strike
                          {c.failedDeliveries === 1 ? '' : 's'}
                        </span>
                      ) : (
                        <span className="text-xs text-neutral-400">0</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className={tagBadgeClass(c.tag)}>{c.tag}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected ? (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px]"
            aria-label="Close panel"
            onClick={() => {
              setSelectedId(null)
              setConfirmBlock(false)
            }}
          />
          <aside
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-brand/20 bg-white shadow-2xl shadow-brand-dark/10"
            aria-label="Customer detail"
          >
            <div className="border-b border-neutral-100 bg-gradient-to-r from-brand to-brand-dark px-5 py-4 text-white">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-white/90">Customer</p>
                  <p className="mt-1 text-lg font-bold">
                    {selected.name ?? selected.phone}
                  </p>
                  {selected.name ? (
                    <p className="mt-0.5 text-sm text-white/85">
                      {selected.phone}
                    </p>
                  ) : null}
                  <p className="mt-2 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-full bg-white/15 px-2 py-0.5">
                      {selected.totalOrders} orders
                    </span>
                    <span className="rounded-full bg-white/90 px-2 py-0.5 font-semibold text-brand-dark">
                      {formatPkRupees(selected.totalSpent)} lifetime
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(null)
                    setConfirmBlock(false)
                  }}
                  className="rounded-lg p-2 transition hover:bg-white/15"
                  aria-label="Close"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className={tagBadgeClass(selected.tag)}>
                  {selected.tag}
                </span>
                {selected.blacklisted ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#171717] px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                    <Ban className="h-3 w-3" />
                    Blacklisted
                  </span>
                ) : null}
                {selected.failedDeliveries > 0 ? (
                  <span className="rounded-full bg-red-500 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                    {selected.failedDeliveries} failed
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
                  Address
                </p>
                <p className="mt-1 text-sm leading-relaxed text-neutral-800">
                  {selected.address}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-orange-50 px-3 py-3 ring-1 ring-brand/15">
                  <p className="text-xs text-neutral-500">Total orders</p>
                  <p className="mt-1 text-xl font-bold text-neutral-900">
                    {selected.totalOrders}
                  </p>
                </div>
                <div className="rounded-xl bg-orange-50 px-3 py-3 ring-1 ring-brand/15">
                  <p className="text-xs text-neutral-500">Total spent</p>
                  <p className="mt-1 text-xl font-bold text-brand">
                    {formatPkRupees(selected.totalSpent)}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
                  Blacklist
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {selected.blacklisted ? (
                    <button
                      type="button"
                      onClick={handleUnblock}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Unblock
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmBlock(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#171717] px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800"
                    >
                      <Ban className="h-4 w-4" />
                      Block
                    </button>
                  )}
                </div>
              </div>

              <div>
                <h2 className="text-sm font-bold text-neutral-900">
                  Last 10 orders
                </h2>
                <p className="mt-1 text-xs text-neutral-500">Newest first</p>
                <ul className="mt-4 space-y-3">
                  {last10.length === 0 ? (
                    <li className="rounded-xl bg-neutral-50 px-3 py-6 text-center text-sm text-neutral-500">
                      No orders yet.
                    </li>
                  ) : (
                    last10.map((o) => (
                      <li
                        key={o.id}
                        className="rounded-xl border border-neutral-100 bg-orange-50/30 p-3 ring-1 ring-brand/15"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-neutral-900">
                            #{o.id}
                          </span>
                          <span className="text-xs font-medium capitalize text-brand">
                            {o.status}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-neutral-500">
                          {relativeTime(o.date)} · {formatDateTime(o.date)}
                        </p>
                        <div className="mt-2 flex items-center justify-between text-sm">
                          <span className="text-neutral-600">
                            {o.itemsCount} items
                          </span>
                          <span className="font-bold text-brand">
                            {formatPkRupees(o.total)}
                          </span>
                        </div>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>
          </aside>
        </>
      ) : null}

      <Dialog.Root open={confirmBlock} onOpenChange={setConfirmBlock}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/40" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[70] w-[min(100vw-2rem,400px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl focus:outline-none">
            <Dialog.Title className="text-lg font-bold text-neutral-900">
              Block this customer?
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-neutral-600">
              {selected
                ? `${selected.name ?? selected.phone} will be blacklisted and marked in the list. You can unblock later.`
                : 'This customer will be blacklisted.'}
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
                onClick={handleBlockConfirm}
                className="rounded-xl bg-[#171717] px-4 py-2 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-40"
              >
                Confirm block
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
