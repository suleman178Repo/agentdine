'use client'

import { useEffect, useMemo, useState } from 'react'
import { Bell, X } from 'lucide-react'
import {
  createSimulatedOrder,
  FAILURE_REASONS,
  failureReasonLabel,
  INITIAL_KANBAN_ORDERS,
  isActiveStatus,
  KANBAN_COLUMNS,
  nextStatuses,
  statusLabel,
  type FailureReason,
  type KanbanOrder,
  type KanbanStatus,
} from '@/lib/orders-kanban-dummy'
import { sourceLabel } from '@/lib/badges'

function formatPkRupees(amount: number) {
  return `Rs. ${amount.toLocaleString('en-PK', { maximumFractionDigits: 0 })}`
}

function formatOrderTime(iso: string) {
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function playChime() {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext
    const ctx = new Ctx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(880, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12)
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.28)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.3)
    window.setTimeout(() => void ctx.close(), 400)
  } catch {
    /* ignore audio failures */
  }
}

function columnShell(id: KanbanStatus) {
  switch (id) {
    case 'new':
      return 'bg-orange-100/80 border-orange-200'
    case 'preparing':
      return 'bg-amber-100/80 border-amber-200'
    case 'out_for_delivery':
      return 'bg-sky-100/80 border-sky-200'
    case 'delivered':
      return 'bg-emerald-100/80 border-emerald-200'
    case 'failed':
      return 'bg-red-100/80 border-red-200'
    default:
      return 'bg-[#F7F7F5] border-neutral-100'
  }
}

/** Full bright card fill + readable text for each status */
function cardTone(id: KanbanStatus) {
  switch (id) {
    case 'new':
      return {
        card: 'bg-[#FF6A00] shadow-orange-500/40 hover:brightness-110 hover:shadow-orange-500/50',
        id: 'text-white',
        phone: 'text-orange-50',
        total: 'text-white',
        meta: 'text-orange-100',
        chip: 'bg-white/25 text-white ring-white/40',
      }
    case 'preparing':
      return {
        card: 'bg-[#FACC15] shadow-yellow-500/40 hover:brightness-105 hover:shadow-yellow-500/50',
        id: 'text-yellow-950',
        phone: 'text-yellow-900/80',
        total: 'text-yellow-950',
        meta: 'text-yellow-900/70',
        chip: 'bg-yellow-950/15 text-yellow-950 ring-yellow-950/20',
      }
    case 'out_for_delivery':
      return {
        card: 'bg-[#2563EB] shadow-blue-500/40 hover:brightness-110 hover:shadow-blue-500/50',
        id: 'text-white',
        phone: 'text-blue-50',
        total: 'text-white',
        meta: 'text-blue-100',
        chip: 'bg-white/25 text-white ring-white/40',
      }
    case 'delivered':
      return {
        card: 'bg-[#16A34A] shadow-green-500/40 hover:brightness-110 hover:shadow-green-500/50',
        id: 'text-white',
        phone: 'text-emerald-50',
        total: 'text-white',
        meta: 'text-emerald-100',
        chip: 'bg-white/25 text-white ring-white/40',
      }
    case 'failed':
      return {
        card: 'bg-[#EF4444] shadow-red-500/40 hover:brightness-110 hover:shadow-red-500/50',
        id: 'text-white',
        phone: 'text-red-50',
        total: 'text-white',
        meta: 'text-red-100',
        chip: 'bg-white/25 text-white ring-white/40',
      }
    default:
      return {
        card: 'bg-white shadow-neutral-300/40',
        id: 'text-neutral-900',
        phone: 'text-neutral-600',
        total: 'text-brand',
        meta: 'text-neutral-500',
        chip: 'bg-white text-neutral-700 ring-neutral-200',
      }
  }
}

function actionLabel(status: KanbanStatus) {
  switch (status) {
    case 'preparing':
      return 'Start preparing'
    case 'out_for_delivery':
      return 'Out for delivery'
    case 'delivered':
      return 'Mark delivered'
    case 'failed':
      return 'Mark failed'
    default:
      return statusLabel(status)
  }
}

export function OrdersKanban() {
  const [orders, setOrders] = useState<KanbanOrder[]>(INITIAL_KANBAN_ORDERS)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [failReason, setFailReason] = useState<FailureReason | ''>('')
  const [failError, setFailError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const selected = useMemo(
    () => orders.find((o) => o.id === selectedId) ?? null,
    [orders, selectedId]
  )

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 2800)
    return () => window.clearTimeout(t)
  }, [toast])

  useEffect(() => {
    setFailReason('')
    setFailError(null)
  }, [selectedId])

  function moveOrder(
    id: string,
    next: KanbanStatus,
    reason: FailureReason | null = null
  ) {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === id
          ? {
              ...o,
              status: next,
              failureReason: next === 'failed' ? reason : o.failureReason,
            }
          : o
      )
    )
  }

  function handleMove(next: KanbanStatus) {
    if (!selected) return
    if (next === 'failed') {
      if (!failReason) {
        setFailError('Select a failure reason to continue.')
        return
      }
      moveOrder(selected.id, 'failed', failReason)
      setToast(`${selected.id} marked as failed`)
      setSelectedId(null)
      return
    }
    moveOrder(selected.id, next)
    setToast(`${selected.id} → ${statusLabel(next)}`)
    setSelectedId(null)
  }

  function handleCancel() {
    if (!selected || !isActiveStatus(selected.status)) return
    moveOrder(selected.id, 'cancelled')
    setToast(`${selected.id} cancelled`)
    setSelectedId(null)
  }

  function simulateNewOrder() {
    const order = createSimulatedOrder()
    setOrders((prev) => [order, ...prev])
    setToast(`New order ${order.id} received`)
    playChime()
  }

  const byColumn = useMemo(() => {
    const map: Record<string, KanbanOrder[]> = {}
    for (const col of KANBAN_COLUMNS) {
      map[col.id] = orders.filter((o) => o.status === col.id)
    }
    return map
  }, [orders])

  return (
    <div className="mt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-neutral-500">
          Kitchen board — move orders through each stage.
        </p>
        <button
          type="button"
          onClick={simulateNewOrder}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-brand-dark px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand/25 ring-2 ring-brand/25 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Bell className="h-4 w-4" strokeWidth={2} />
          Simulate new order
        </button>
      </div>

      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [-ms-overflow-style:none] [scrollbar-width:thin]">
        {KANBAN_COLUMNS.map((col) => {
          const cards = byColumn[col.id] ?? []
          const tone = cardTone(col.id)
          return (
            <section
              key={col.id}
              className={`flex w-[min(85vw,260px)] shrink-0 snap-start flex-col rounded-2xl border shadow-sm sm:w-[260px] ${columnShell(col.id)}`}
            >
              <header className="flex items-center justify-between gap-2 px-3.5 py-3">
                <div>
                  <h3 className="text-sm font-bold text-neutral-900">
                    {col.title}
                  </h3>
                  <p className="text-[11px] text-neutral-600">{col.subtitle}</p>
                </div>
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-neutral-800 shadow-sm">
                  {cards.length}
                </span>
              </header>

              <ul className="flex max-h-[calc(100vh-280px)] min-h-[180px] flex-col gap-2.5 overflow-y-auto px-2.5 pb-3">
                {cards.length === 0 ? (
                  <li className="rounded-xl border border-dashed border-black/10 bg-white/50 px-3 py-8 text-center text-xs text-neutral-500">
                    No orders
                  </li>
                ) : (
                  cards.map((order) => (
                    <li key={order.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(order.id)}
                        className={`w-full rounded-2xl p-3.5 text-left shadow-lg transition ${tone.card}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className={`text-sm font-bold ${tone.id}`}>
                            {order.id}
                          </span>
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${tone.chip}`}
                          >
                            {sourceLabel(order.source)}
                          </span>
                        </div>
                        <p className={`mt-2 text-xs font-medium ${tone.phone}`}>
                          {order.customerPhone}
                        </p>
                        <div className="mt-2.5 flex items-end justify-between gap-2">
                          <span className={`text-base font-bold ${tone.total}`}>
                            {formatPkRupees(order.total)}
                          </span>
                          <span className={`text-[11px] font-medium ${tone.meta}`}>
                            {order.itemCount} items
                          </span>
                        </div>
                        <p className={`mt-2 text-[11px] font-medium ${tone.meta}`}>
                          {formatOrderTime(order.createdAt)}
                        </p>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </section>
          )
        })}
      </div>

      {/* Detail panel */}
      {selected ? (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="Close panel"
            onClick={() => setSelectedId(null)}
          />
          <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="border-b border-neutral-100 bg-gradient-to-r from-brand to-brand-dark px-5 py-4 text-white">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-white/80">Order detail</p>
                  <h2 className="text-xl font-bold">{selected.id}</h2>
                  <p className="mt-1 text-sm text-white/90">
                    {statusLabel(selected.status)}
                    {selected.source ? ` · ${selected.source}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="rounded-lg p-1.5 transition hover:bg-white/15"
                  aria-label="Close"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
                  Customer
                </p>
                <p className="mt-1 text-sm font-medium text-neutral-900">
                  {selected.customerPhone}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-neutral-600">
                  {selected.address}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
                  Line items
                </p>
                <ul className="mt-2 divide-y divide-neutral-100 rounded-xl border border-neutral-100">
                  {selected.lineItems.map((line) => (
                    <li
                      key={`${line.name}-${line.qty}`}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
                    >
                      <span className="font-medium text-neutral-800">
                        {line.name}{' '}
                        <span className="text-neutral-500">×{line.qty}</span>
                      </span>
                      <span className="font-semibold text-neutral-900">
                        {formatPkRupees(line.price * line.qty)}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-right text-base font-bold text-brand">
                  Total {formatPkRupees(selected.total)}
                </p>
              </div>

              {selected.status === 'failed' && selected.failureReason ? (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-800">
                  <p className="font-semibold">Failure reason</p>
                  <p className="mt-0.5">
                    {failureReasonLabel(selected.failureReason)}
                  </p>
                </div>
              ) : null}

              {selected.status === 'out_for_delivery' &&
              nextStatuses(selected.status).includes('failed') ? (
                <div>
                  <label
                    htmlFor="fail-reason"
                    className="block text-xs font-semibold uppercase tracking-wide text-neutral-500"
                  >
                    Failure reason (required for Failed)
                  </label>
                  <select
                    id="fail-reason"
                    value={failReason}
                    onChange={(e) => {
                      setFailReason(e.target.value as FailureReason | '')
                      setFailError(null)
                    }}
                    className="mt-2 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                  >
                    <option value="">Select reason…</option>
                    {FAILURE_REASONS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                  {failError ? (
                    <p className="mt-1.5 text-xs font-medium text-red-600">
                      {failError}
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">
                  Actions
                </p>
                <div className="flex flex-col gap-2">
                  {nextStatuses(selected.status).map((next) => (
                    <button
                      key={next}
                      type="button"
                      onClick={() => handleMove(next)}
                      className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                        next === 'failed'
                          ? 'border border-red-200 bg-red-50 text-red-800 hover:bg-red-100'
                          : 'bg-gradient-to-r from-brand to-brand-dark text-white shadow-md shadow-brand/20 hover:from-brand-light hover:to-brand-dark'
                      }`}
                    >
                      {actionLabel(next)}
                    </button>
                  ))}
                  {isActiveStatus(selected.status) ? (
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-50"
                    >
                      Cancel order
                    </button>
                  ) : null}
                  {nextStatuses(selected.status).length === 0 &&
                  !isActiveStatus(selected.status) ? (
                    <p className="rounded-xl bg-neutral-50 px-3 py-3 text-center text-sm text-neutral-500">
                      No further status moves for this order.
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          </aside>
        </div>
      ) : null}

      {toast ? (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-[60] max-w-sm rounded-2xl bg-[#171717] px-4 py-3 text-sm font-medium text-white shadow-xl"
        >
          {toast}
        </div>
      ) : null}
    </div>
  )
}
