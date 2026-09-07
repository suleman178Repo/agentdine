'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Copy,
  Megaphone,
  Send,
  X,
} from 'lucide-react'
import {
  BROADCAST_CUSTOMER_COUNT,
  CLEARANCE_ITEMS,
  buildBroadcastMessage,
  clampDiscount,
  discountTier,
  discountedPrice,
} from '@/lib/promotions-dummy'

function formatPkRupees(amount: number) {
  return `Rs. ${amount.toLocaleString('en-PK', { maximumFractionDigits: 0 })}`
}

function tierBadge(pct: number) {
  const tier = discountTier(pct)
  const cls =
    tier === 'high'
      ? 'bg-red-100 text-red-800 ring-red-300'
      : tier === 'mid'
        ? 'bg-amber-100 text-amber-900 ring-amber-300'
        : 'bg-emerald-50 text-emerald-800 ring-emerald-200'
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${cls}`}
    >
      {pct}%
    </span>
  )
}

/** Renders *bold* WhatsApp-style markers as strong tags */
function WhatsAppPreview({ text }: { text: string }) {
  const parts = text.split(/(\*[^*]+\*)/g)
  return (
    <p className="whitespace-pre-wrap text-sm leading-relaxed text-neutral-800">
      {parts.map((part, i) => {
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          return (
            <strong key={i} className="font-bold text-neutral-900">
              {part.slice(1, -1)}
            </strong>
          )
        }
        return <span key={i}>{part}</span>
      })}
    </p>
  )
}

export function PromotionsPageClient() {
  const [enabled, setEnabled] = useState(true)
  const [maxDiscount, setMaxDiscount] = useState(30)
  const [forceEmpty, setForceEmpty] = useState(false)
  const [dryRunOpen, setDryRunOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const plan = useMemo(() => {
    if (forceEmpty) return []
    return CLEARANCE_ITEMS.map((item) => {
      const discountPct = clampDiscount(item.suggestedDiscount, maxDiscount)
      return {
        ...item,
        discountPct,
        newPrice: discountedPrice(item.originalPrice, discountPct),
      }
    }).filter((i) => i.stock > 0 && i.daysOfCover < 2)
  }, [maxDiscount, forceEmpty])

  const message = useMemo(
    () =>
      buildBroadcastMessage(
        plan.map((p) => ({
          name: p.name,
          discountPct: p.discountPct,
          newPrice: p.newPrice,
        })),
        maxDiscount
      ),
    [plan, maxDiscount]
  )

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(t)
  }, [toast])

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setToast('Could not copy — select the text manually')
    }
  }

  function startSend() {
    if (!enabled || plan.length === 0) return
    setDryRunOpen(true)
  }

  function goToConfirm() {
    setDryRunOpen(false)
    setConfirmOpen(true)
  }

  function confirmSend() {
    setConfirmOpen(false)
    const sent = Math.max(1, BROADCAST_CUSTOMER_COUNT - 3)
    const failed = BROADCAST_CUSTOMER_COUNT - sent
    setToast(`Broadcast sent — ${sent} delivered, ${failed} failed`)
  }

  return (
    <div className="flex w-full flex-col gap-4 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            Promotions
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            End-of-day clearance discounts and WhatsApp broadcast.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setForceEmpty((v) => !v)}
          className={`rounded-full px-3 py-2 text-xs font-medium transition ${
            forceEmpty
              ? 'bg-neutral-900 text-white'
              : 'bg-[#FFF0E8] text-[#D13500] hover:bg-orange-100'
          }`}
        >
          {forceEmpty ? 'Show plan' : 'Empty'}
        </button>
      </div>

      {/* Settings panel */}
      <section className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm ring-1 ring-[#FF4D00]/10 sm:p-6">
        <h2 className="text-base font-bold text-neutral-900">Settings</h2>
        <p className="text-sm text-neutral-500">
          Control end-of-day discount automation
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#F7F7F5] px-4 py-4">
          <div>
            <p className="text-sm font-bold text-neutral-900">
              End-of-day discounts
            </p>
            <p className="text-xs text-neutral-500">
              Suggest clearance prices for items with low days of cover
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            onClick={() => setEnabled((v) => !v)}
            className={`relative h-8 w-14 shrink-0 rounded-full transition ${
              enabled
                ? 'bg-gradient-to-r from-[#FF4D00] to-[#D13500] shadow-md shadow-orange-500/30'
                : 'bg-neutral-300'
            }`}
          >
            <span
              className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition ${
                enabled ? 'left-7' : 'left-1'
              }`}
            />
          </button>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="max-discount"
              className="text-sm font-bold text-neutral-900"
            >
              Max discount %
            </label>
            <span className="rounded-full bg-[#FFF0E8] px-3 py-1 text-sm font-bold text-[#D13500]">
              {maxDiscount}%
            </span>
          </div>
          <input
            id="max-discount"
            type="range"
            min={0}
            max={100}
            value={maxDiscount}
            disabled={!enabled}
            onChange={(e) => setMaxDiscount(Number(e.target.value))}
            className="mt-3 w-full accent-[#FF4D00] disabled:opacity-40"
          />
          <div className="mt-1 flex justify-between text-[11px] text-neutral-400">
            <span>0%</span>
            <span>100%</span>
          </div>
        </div>
      </section>

      {!enabled ? (
        <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 px-6 py-14 text-center">
          <Megaphone className="mx-auto h-8 w-8 text-neutral-300" />
          <p className="mt-3 text-sm font-semibold text-neutral-800">
            End-of-day discounts are turned off
          </p>
          <p className="mt-1 text-sm text-neutral-500">
            Turn them on above to build a clearance plan and broadcast.
          </p>
        </div>
      ) : forceEmpty || plan.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/50 px-6 py-14 text-center">
          <p className="text-sm font-semibold text-emerald-900">
            No clearance needed today…
          </p>
          <p className="mt-1 text-sm text-emerald-800/80">
            Stock cover looks healthy — nothing to discount right now.
          </p>
        </div>
      ) : (
        <>
          {/* Discount plan table */}
          <section className="overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-sm ring-1 ring-[#FF4D00]/10">
            <div className="border-b border-neutral-100 px-5 py-4">
              <h2 className="text-base font-bold text-neutral-900">
                Discount plan
              </h2>
              <p className="text-sm text-neutral-500">
                Items with low days of cover · capped at {maxDiscount}%
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#FF4D00]/20 bg-gradient-to-r from-[#FF4D00] to-[#D13500] text-white">
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">
                      Item
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">
                      Stock
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">
                      Days of cover
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">
                      Price
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">
                      Discount
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {plan.map((row) => (
                    <tr key={row.id} className="hover:bg-[#FFFDF9]">
                      <td className="px-4 py-3.5 font-semibold text-neutral-900">
                        {row.name}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-neutral-700">
                        {row.stock}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-neutral-700">
                        {row.daysOfCover.toFixed(1)}d
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className="text-neutral-400 line-through">
                          {formatPkRupees(row.originalPrice)}
                        </span>
                        <span className="mx-1.5 text-neutral-300">→</span>
                        <span className="font-bold text-[#D13500]">
                          {formatPkRupees(row.newPrice)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        {tierBadge(row.discountPct)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Broadcast preview */}
          <section className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm ring-1 ring-[#FF4D00]/10 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-neutral-900">
                  Broadcast preview
                </h2>
                <p className="text-sm text-neutral-500">
                  WhatsApp-style message · *bold* shown in bold
                </p>
              </div>
              <button
                type="button"
                onClick={copyMessage}
                className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-700 transition hover:border-[#FF4D00]/40 hover:bg-[#FFF7ED] hover:text-[#D13500]"
              >
                <Copy className="h-3.5 w-3.5" />
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>

            <div className="rounded-2xl border border-neutral-100 bg-[#ECE5DD] p-4">
              <div className="ml-auto max-w-lg rounded-2xl rounded-tr-sm bg-[#DCF8C6] px-4 py-3 shadow-sm">
                <WhatsAppPreview text={message} />
                <p className="mt-2 text-right text-[10px] text-neutral-500">
                  Preview
                </p>
              </div>
            </div>

            <div className="mt-5">
              <button
                type="button"
                onClick={startSend}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#FF4D00] to-[#D13500] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-orange-500/25 transition hover:brightness-105"
              >
                <Send className="h-4 w-4" />
                Send broadcast
              </button>
            </div>
          </section>
        </>
      )}

      {/* Dry-run preview */}
      <Dialog.Root open={dryRunOpen} onOpenChange={setDryRunOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(100vw-2rem,420px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl focus:outline-none">
            <div className="flex items-start justify-between gap-2">
              <Dialog.Title className="text-lg font-bold text-neutral-900">
                Dry-run preview
              </Dialog.Title>
              <Dialog.Close className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700">
                <X className="h-5 w-5" />
              </Dialog.Close>
            </div>
            <Dialog.Description className="mt-3 text-sm leading-relaxed text-neutral-600">
              This will message{' '}
              <strong className="text-neutral-900">
                {BROADCAST_CUSTOMER_COUNT} customers
              </strong>{' '}
              with today’s clearance offer. No messages are sent until you
              confirm.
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
                onClick={goToConfirm}
                className="rounded-xl bg-[#FF4D00] px-4 py-2 text-sm font-semibold text-white hover:bg-[#D13500]"
              >
                Continue
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Confirm modal */}
      <Dialog.Root open={confirmOpen} onOpenChange={setConfirmOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(100vw-2rem,420px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl focus:outline-none">
            <Dialog.Title className="text-lg font-bold text-neutral-900">
              Confirm broadcast
            </Dialog.Title>
            <Dialog.Description className="mt-3 text-sm text-neutral-600">
              You’re about to send the clearance message to{' '}
              <strong>{BROADCAST_CUSTOMER_COUNT}</strong> customers. This
              cannot be undone in the demo.
            </Dialog.Description>
            <div className="mt-5 flex justify-end gap-2">
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="rounded-xl border border-neutral-200 px-4 py-2 text-sm font-semibold text-neutral-700 hover:bg-neutral-50"
                >
                  Go back
                </button>
              </Dialog.Close>
              <button
                type="button"
                onClick={confirmSend}
                className="rounded-xl bg-[#171717] px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800"
              >
                Confirm
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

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
