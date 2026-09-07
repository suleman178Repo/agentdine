'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { useMemo, useState } from 'react'
import { Minus, PencilLine, Plus, X } from 'lucide-react'
import {
  INVENTORY_SEED,
  stockStatus,
  type InventoryItem,
  type PrepAdvice,
} from '@/lib/inventory-dummy'
import { useToast } from '@/components/ui/Toast'
import { EmptyState } from '@/components/ui/PageStates'
import { DemoLoadGate } from '@/components/ui/DemoLoadGate'

function formatPkRupees(amount: number) {
  return `Rs. ${amount.toLocaleString('en-PK', { maximumFractionDigits: 0 })}`
}

function prepStyle(advice: PrepAdvice) {
  if (advice === 'prepare_more') {
    return {
      label: 'Prepare more',
      cls: 'inline-flex items-center rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-semibold text-orange-900 ring-1 ring-orange-500/40',
      row: 'bg-orange-50/50',
    }
  }
  if (advice === 'enough') {
    return {
      label: 'Enough',
      cls: 'inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-600/25',
      row: '',
    }
  }
  return {
    label: 'No forecast yet',
    cls: 'inline-flex items-center rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-semibold text-neutral-600 ring-1 ring-neutral-300',
    row: 'bg-neutral-50/80',
  }
}

export function InventoryPageClient() {
  return (
    <DemoLoadGate rows={6}>
      <InventoryInner />
    </DemoLoadGate>
  )
}

function InventoryInner() {
  const [rows, setRows] = useState<InventoryItem[]>(INVENTORY_SEED)
  const [restockItem, setRestockItem] = useState<InventoryItem | null>(null)
  const [mode, setMode] = useState<'absolute' | 'delta'>('absolute')
  const [absoluteStock, setAbsoluteStock] = useState('')
  const [delta, setDelta] = useState('0')
  const [threshold, setThreshold] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const { success, error } = useToast()

  const summary = useMemo(() => {
    let ok = 0
    let low = 0
    let out = 0
    for (const row of rows) {
      const s = stockStatus(row.stock, row.threshold)
      if (s === 'ok') ok += 1
      if (s === 'low') low += 1
      if (s === 'out') out += 1
    }
    return { ok, low, out }
  }, [rows])

  const lowStockList = useMemo(() => {
    return rows
      .filter((r) => stockStatus(r.stock, r.threshold) !== 'ok')
      .sort((a, b) => {
        const ao = a.stock === 0 ? 0 : 1
        const bo = b.stock === 0 ? 0 : 1
        if (ao !== bo) return ao - bo
        return a.stock - b.stock
      })
  }, [rows])

  function openRestock(item: InventoryItem) {
    setRestockItem(item)
    setMode('absolute')
    setAbsoluteStock(String(item.stock))
    setDelta('0')
    setThreshold(String(item.threshold))
    setFormError(null)
  }

  function closeRestock() {
    setRestockItem(null)
    setFormError(null)
  }

  function saveRestock(e: React.FormEvent) {
    e.preventDefault()
    if (!restockItem) return

    let nextStock = restockItem.stock
    if (mode === 'absolute') {
      const val = Number(absoluteStock)
      if (!Number.isFinite(val) || val < 0) {
        setFormError('Enter a valid stock quantity (0 or more).')
        error('Invalid stock quantity')
        return
      }
      nextStock = Math.floor(val)
    } else {
      const d = Number(delta)
      if (!Number.isFinite(d)) {
        setFormError('Enter a valid +/- change.')
        error('Invalid stock change')
        return
      }
      nextStock = Math.max(0, Math.floor(restockItem.stock + d))
    }

    let nextThreshold = restockItem.threshold
    if (threshold.trim() !== '') {
      const t = Number(threshold)
      if (!Number.isFinite(t) || t < 0) {
        setFormError('Threshold must be 0 or more.')
        error('Invalid threshold')
        return
      }
      nextThreshold = Math.floor(t)
    }

    setRows((prev) =>
      prev.map((row) =>
        row.id === restockItem.id
          ? {
              ...row,
              stock: nextStock,
              threshold: nextThreshold,
              available: nextStock > 0 ? row.available || true : false,
            }
          : row
      )
    )
    closeRestock()
    success(`Restocked ${restockItem.name}`)
  }

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
          Inventory
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          Monitor stock, prep advice, and restock without a backend.
        </p>
      </div>

      <section
        className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3"
        aria-label="Inventory summary"
      >
        <div className="rounded-2xl bg-[#16A34A] p-4 shadow-lg shadow-green-500/25">
          <p className="text-sm font-medium text-emerald-100">Well stocked</p>
          <p className="mt-2 text-3xl font-bold text-white">{summary.ok}</p>
          <p className="text-sm text-emerald-100">items</p>
        </div>
        <div className="rounded-2xl bg-[#FACC15] p-4 shadow-lg shadow-yellow-500/30">
          <p className="text-sm font-medium text-yellow-900/70">Low stock</p>
          <p className="mt-2 text-3xl font-bold text-yellow-950">{summary.low}</p>
          <p className="text-sm text-yellow-900/70">items</p>
        </div>
        <div className="rounded-2xl bg-[#EF4444] p-4 shadow-lg shadow-red-500/30">
          <p className="text-sm font-medium text-red-100">Out of stock</p>
          <p className="mt-2 text-3xl font-bold text-white">{summary.out}</p>
          <p className="text-sm text-red-100">items</p>
        </div>
      </section>

      {/* Low stock section */}
      <section className="mb-6 rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm ring-1 ring-brand/10">
        <h2 className="text-lg font-semibold text-neutral-900">Low stock</h2>
        <p className="mt-0.5 text-sm text-neutral-500">
          Out-of-stock items listed first
        </p>
        {lowStockList.length === 0 ? (
          <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-6 text-center text-sm font-medium text-emerald-800">
            All items well stocked.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-100">
            {lowStockList.map((item) => {
              const out = item.stock === 0
              return (
                <li
                  key={item.id}
                  className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 ${
                    out
                      ? 'bg-[#EF4444] text-white'
                      : 'bg-[#FACC15] text-yellow-950'
                  }`}
                >
                  <div>
                    <p className="font-semibold">{item.name}</p>
                    <p
                      className={`text-xs ${
                        out ? 'text-red-100' : 'text-yellow-900/75'
                      }`}
                    >
                      Stock {item.stock} · threshold {item.threshold}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {out ? (
                      <span className="inline-flex rounded-full bg-white/25 px-2.5 py-0.5 text-xs font-semibold text-white ring-1 ring-white/40">
                        Out of stock
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full bg-yellow-950/15 px-2.5 py-0.5 text-xs font-semibold text-yellow-950 ring-1 ring-yellow-950/20">
                        Low stock
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => openRestock(item)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold shadow-sm ${
                        out
                          ? 'bg-white text-red-700 hover:bg-red-50'
                          : 'bg-white text-yellow-950 hover:bg-yellow-50'
                      }`}
                    >
                      Restock
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* Main inventory table */}
      {rows.length === 0 ? (
        <EmptyState
          title="No inventory items"
          description="Add ingredients and stock levels to track prep and low stock."
        />
      ) : (
      <div className="overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.06)] ring-1 ring-brand/15">
        <div className="border-b border-neutral-100 px-4 py-3">
          <h2 className="text-base font-semibold text-neutral-900">
            All inventory
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-brand/20 bg-gradient-to-r from-brand via-brand to-brand-dark text-white">
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Name
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Category
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Price
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Stock
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Availability
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Restock
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {rows.map((row) => {
                const status = stockStatus(row.stock, row.threshold)
                return (
                  <tr
                    key={row.id}
                    className={
                      status === 'out'
                        ? 'bg-[#EF4444] text-white'
                        : status === 'low'
                          ? 'bg-[#FACC15] text-yellow-950'
                          : 'bg-[#16A34A] text-white'
                    }
                  >
                    <td className="px-4 py-3.5">
                      <p className="font-semibold">{row.name}</p>
                      {row.nameUrdu ? (
                        <p
                          className={`mt-0.5 text-xs ${
                            status === 'out'
                              ? 'text-red-100'
                              : status === 'low'
                                ? 'text-yellow-900/70'
                                : 'text-emerald-100'
                          }`}
                          dir="rtl"
                        >
                          {row.nameUrdu}
                        </p>
                      ) : null}
                      {status === 'out' ? (
                        <span className="mt-1.5 inline-flex rounded-full bg-white/25 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white ring-1 ring-white/40">
                          Out of stock
                        </span>
                      ) : null}
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-3.5 ${
                        status === 'out'
                          ? 'text-red-50'
                          : status === 'low'
                            ? 'text-yellow-900/80'
                            : 'text-emerald-50'
                      }`}
                    >
                      {row.category}
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-3.5 ${
                        status === 'out'
                          ? 'text-red-50'
                          : status === 'low'
                            ? 'text-yellow-900/80'
                            : 'text-emerald-50'
                      }`}
                    >
                      {formatPkRupees(row.price)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-semibold">
                      {row.stock}
                      <span
                        className={`ml-1 text-xs font-normal ${
                          status === 'out'
                            ? 'text-red-100'
                            : status === 'low'
                              ? 'text-yellow-900/60'
                              : 'text-emerald-100'
                        }`}
                      >
                        / {row.threshold}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      {row.available && row.stock > 0 ? (
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
                            status === 'low'
                              ? 'bg-yellow-950/15 text-yellow-950 ring-yellow-950/20'
                              : 'bg-white/25 text-white ring-white/40'
                          }`}
                        >
                          Available
                        </span>
                      ) : (
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
                            status === 'out'
                              ? 'bg-white/25 text-white ring-white/40'
                              : 'bg-neutral-100 text-neutral-600 ring-neutral-300'
                          }`}
                        >
                          Unavailable
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => openRestock(row)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold shadow-sm transition ${
                          status === 'out'
                            ? 'bg-white text-red-700 hover:bg-red-50'
                            : status === 'low'
                              ? 'bg-white text-yellow-950 hover:bg-yellow-50'
                              : 'bg-white text-emerald-800 hover:bg-emerald-50'
                        }`}
                      >
                        <PencilLine className="h-3.5 w-3.5" />
                        Restock
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Prep recommendations */}
      <section className="mt-6 overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-sm ring-1 ring-brand/10">
        <div className="border-b border-neutral-100 px-4 py-3">
          <h2 className="text-base font-semibold text-neutral-900">
            Prep recommendations
          </h2>
          <p className="text-sm text-neutral-500">
            Kitchen guidance from forecast / dummy signals
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-100 bg-neutral-50 text-neutral-600">
                <th className="px-4 py-3 font-semibold">Item</th>
                <th className="px-4 py-3 font-semibold">Recommendation</th>
                <th className="px-4 py-3 font-semibold">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {rows.map((row) => {
                const prep = prepStyle(row.prepAdvice)
                return (
                  <tr key={row.id} className={prep.row}>
                    <td className="px-4 py-3 font-medium text-neutral-900">
                      {row.name}
                    </td>
                    <td className="px-4 py-3">
                      <span className={prep.cls}>{prep.label}</span>
                    </td>
                    <td className="px-4 py-3 text-neutral-600">{row.prepNote}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Restock modal */}
      <Dialog.Root
        open={!!restockItem}
        onOpenChange={(open) => {
          if (!open) closeRestock()
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(100vw-2rem,440px)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-brand/20 bg-white shadow-2xl ring-2 ring-brand/20 focus:outline-none">
            <div className="border-b border-neutral-100 bg-gradient-to-r from-brand to-brand-dark px-5 py-4 text-white">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Dialog.Title className="text-lg font-bold">
                    Restock
                  </Dialog.Title>
                  <Dialog.Description className="mt-1 text-sm text-white/90">
                    {restockItem?.name ?? 'Item'}
                  </Dialog.Description>
                </div>
                <Dialog.Close
                  className="rounded-lg p-1 hover:bg-white/15"
                  aria-label="Close"
                >
                  <X className="h-5 w-5" />
                </Dialog.Close>
              </div>
            </div>

            <form onSubmit={saveRestock} className="space-y-4 px-5 py-5">
              {formError ? (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-800 ring-1 ring-red-200">
                  {formError}
                </p>
              ) : null}

              <div className="inline-flex rounded-full bg-neutral-100 p-1">
                <button
                  type="button"
                  onClick={() => setMode('absolute')}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    mode === 'absolute'
                      ? 'bg-brand text-white shadow'
                      : 'text-neutral-600'
                  }`}
                >
                  Set absolute
                </button>
                <button
                  type="button"
                  onClick={() => setMode('delta')}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    mode === 'delta'
                      ? 'bg-brand text-white shadow'
                      : 'text-neutral-600'
                  }`}
                >
                  +/- delta
                </button>
              </div>

              {mode === 'absolute' ? (
                <div>
                  <label
                    htmlFor="abs-stock"
                    className="block text-sm font-semibold text-neutral-800"
                  >
                    New stock quantity
                  </label>
                  <input
                    id="abs-stock"
                    type="number"
                    min={0}
                    value={absoluteStock}
                    onChange={(e) => setAbsoluteStock(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-semibold text-neutral-800">
                    Change stock (current: {restockItem?.stock ?? 0})
                  </label>
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDelta(String((Number(delta) || 0) - 1))
                      }
                      className="rounded-xl border border-neutral-200 p-2.5 hover:bg-neutral-50"
                      aria-label="Decrease"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <input
                      type="number"
                      value={delta}
                      onChange={(e) => setDelta(e.target.value)}
                      className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-center text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDelta(String((Number(delta) || 0) + 1))
                      }
                      className="rounded-xl border border-neutral-200 p-2.5 hover:bg-neutral-50"
                      aria-label="Increase"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs text-neutral-500">
                    Result:{' '}
                    {Math.max(
                      0,
                      Math.floor((restockItem?.stock ?? 0) + (Number(delta) || 0))
                    )}
                  </p>
                </div>
              )}

              <div>
                <label
                  htmlFor="threshold"
                  className="block text-sm font-semibold text-neutral-800"
                >
                  Low-stock threshold (optional)
                </label>
                <input
                  id="threshold"
                  type="number"
                  min={0}
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-gradient-to-r from-brand to-brand-dark py-3 text-sm font-semibold text-white shadow-md ring-2 ring-brand/25 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Save
              </button>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
