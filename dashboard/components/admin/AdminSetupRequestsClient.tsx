'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import {
  SETUP_REQUESTS,
  formatAdminDateTime,
  getAdminRestaurant,
  type SetupRequest,
} from '@/lib/admin-dummy'
import { Link2, Search } from 'lucide-react'

type ViewFilter = 'pending' | 'all'

export function AdminSetupRequestsClient() {
  const [requests] = useState<SetupRequest[]>(SETUP_REQUESTS)
  const [query, setQuery] = useState('')
  const [view, setView] = useState<ViewFilter>('pending')

  const pendingCount = requests.filter((r) => r.status === 'pending').length

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return requests
      .filter((r) => (view === 'pending' ? r.status === 'pending' : true))
      .filter((r) => {
        if (!q) return true
        return (
          r.restaurantName.toLowerCase().includes(q) ||
          r.ownerEmail.toLowerCase().includes(q) ||
          r.whatsappNumber.toLowerCase().includes(q) ||
          r.restaurantId.toLowerCase().includes(q)
        )
      })
      .sort(
        (a, b) =>
          new Date(b.requestedSince).getTime() -
          new Date(a.requestedSince).getTime()
      )
  }, [requests, query, view])

  function connectHref(req: SetupRequest) {
    const params = new URLSearchParams({
      connect: '1',
      wa: req.whatsappNumber,
      req: req.id,
    })
    return `/admin/restaurants/${req.restaurantId}?${params.toString()}`
  }

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#FF4D00]">
            Admin
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            WhatsApp setup queue
          </h1>
          <p className="mt-1.5 text-sm text-neutral-500">
            Managed onboarding — check daily. Customers are waiting on the
            founder, not the system.
          </p>
        </div>
        <div className="flex flex-col items-stretch gap-3 sm:items-end">
          {pendingCount > 0 && (
            <span className="inline-flex w-fit items-center gap-2 self-start rounded-full bg-red-600 px-3 py-1.5 text-xs font-bold text-white sm:self-end">
              {pendingCount} pending
            </span>
          )}
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
              aria-hidden
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search queue..."
              className="w-full rounded-xl border border-neutral-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-brand focus:ring-[3px] focus:ring-brand/15"
            />
          </div>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5">
        {(
          [
            { id: 'pending', label: 'Pending' },
            { id: 'all', label: 'All requests' },
          ] as const
        ).map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setView(f.id)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              view === f.id
                ? 'bg-[#FF4D00] text-white'
                : 'bg-white text-neutral-600 ring-1 ring-neutral-200 hover:bg-neutral-50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] ring-1 ring-brand/10">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-neutral-100 bg-neutral-50/80 text-[11px] uppercase tracking-wide text-neutral-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Restaurant</th>
                <th className="px-4 py-3 font-semibold">Owner email</th>
                <th className="px-4 py-3 font-semibold">WhatsApp number</th>
                <th className="px-4 py-3 font-semibold">Requested since</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {rows.map((req) => {
                const exists = Boolean(getAdminRestaurant(req.restaurantId))
                return (
                  <tr key={req.id} className="transition hover:bg-orange-50/40">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-neutral-900">
                        {req.restaurantName}
                      </p>
                      <p className="text-[11px] text-neutral-400">
                        {req.restaurantId}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-neutral-700">
                      {req.ownerEmail}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-neutral-900">
                      {req.whatsappNumber}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-xs text-neutral-600">
                      {formatAdminDateTime(req.requestedSince)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ring-1 ${
                          req.status === 'pending'
                            ? 'bg-red-50 text-red-700 ring-red-200'
                            : req.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                              : 'bg-neutral-100 text-neutral-600 ring-neutral-200'
                        }`}
                      >
                        {req.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {req.status === 'pending' && exists ? (
                        <Link
                          href={connectHref(req)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-[#1ebe57]"
                        >
                          <Link2 className="h-4 w-4" />
                          Connect
                        </Link>
                      ) : req.status === 'pending' && !exists ? (
                        <span className="text-xs text-neutral-400">
                          No tenant yet
                        </span>
                      ) : (
                        <Link
                          href={`/admin/restaurants/${req.restaurantId}`}
                          className="text-sm font-semibold text-[#FF4D00] hover:underline"
                        >
                          View
                        </Link>
                      )}
                    </td>
                  </tr>
                )
              })}
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-14 text-center text-sm text-neutral-500"
                  >
                    {view === 'pending'
                      ? 'No pending WhatsApp setups. Queue is clear.'
                      : 'No setup requests match your search.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="mt-4 text-xs text-neutral-400">
        Total in queue payload: {requests.length} · Connect opens the restaurant
        WhatsApp credentials form with the number prefilled.
      </p>
    </div>
  )
}
