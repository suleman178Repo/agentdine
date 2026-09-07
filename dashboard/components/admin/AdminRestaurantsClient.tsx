'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import {
  formatAdminDate,
  formatAdminDateTime,
  formatPkr,
  getAdminRestaurantsSorted,
  type AdminRestaurant,
} from '@/lib/admin-dummy'
import { CheckCircle2, Search, XCircle } from 'lucide-react'
import { DemoLoadGate } from '@/components/ui/DemoLoadGate'

type StatusFilter = 'all' | 'active' | 'suspended' | 'wa_pending'

const FILTERS: Array<{ id: StatusFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'suspended', label: 'Suspended' },
  { id: 'wa_pending', label: 'WA pending' },
]

function subPill(status: AdminRestaurant['subscriptionStatus']) {
  if (status === 'active') {
    return 'bg-emerald-50 text-emerald-700 ring-emerald-200'
  }
  if (status === 'trial') {
    return 'bg-sky-50 text-sky-700 ring-sky-200'
  }
  return 'bg-neutral-100 text-neutral-600 ring-neutral-200'
}

export function AdminRestaurantsClient() {
  return (
    <DemoLoadGate rows={6}>
      <AdminRestaurantsInner />
    </DemoLoadGate>
  )
}

function AdminRestaurantsInner() {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<StatusFilter>('all')

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return getAdminRestaurantsSorted().filter((r) => {
      if (filter === 'active' && !r.isActive) return false
      if (filter === 'suspended' && r.isActive) return false
      if (filter === 'wa_pending' && !r.whatsappSetupPending) return false
      if (!q) return true
      return (
        r.name.toLowerCase().includes(q) ||
        r.ownerEmail.toLowerCase().includes(q) ||
        r.cuisine.toLowerCase().includes(q) ||
        r.city.toLowerCase().includes(q)
      )
    })
  }, [query, filter])

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#FF4D00]">
            Admin
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            Restaurants
          </h1>
          <p className="mt-1.5 text-sm text-neutral-500">
            One row per tenant — click a row for detail.
          </p>
        </div>
        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
            aria-hidden
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email, cuisine..."
            className="w-full rounded-xl border border-neutral-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-brand focus:ring-[3px] focus:ring-brand/15"
          />
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              filter === f.id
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
          <table className="w-full min-w-[1180px] text-left text-sm">
            <thead className="border-b border-neutral-100 bg-neutral-50/80 text-[11px] uppercase tracking-wide text-neutral-500">
              <tr>
                <th className="px-3 py-3 font-semibold">Name</th>
                <th className="px-3 py-3 font-semibold">Owner email</th>
                <th className="px-3 py-3 font-semibold">Cuisine</th>
                <th className="px-3 py-3 font-semibold">Active</th>
                <th className="px-3 py-3 font-semibold">Plan / status</th>
                <th className="px-3 py-3 font-semibold">WhatsApp</th>
                <th className="px-3 py-3 font-semibold">WA pending</th>
                <th className="px-3 py-3 font-semibold">Menu</th>
                <th className="px-3 py-3 font-semibold">Orders 30d</th>
                <th className="px-3 py-3 font-semibold">Revenue 30d</th>
                <th className="px-3 py-3 font-semibold">Last order</th>
                <th className="px-3 py-3 font-semibold">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {rows.map((r) => (
                <tr
                  key={r.id}
                  role="link"
                  tabIndex={0}
                  onClick={() => router.push(`/admin/restaurants/${r.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      router.push(`/admin/restaurants/${r.id}`)
                    }
                  }}
                  className="cursor-pointer transition hover:bg-orange-50/50"
                >
                  <td className="px-3 py-3.5">
                    <p className="font-semibold text-neutral-900">{r.name}</p>
                    <p className="text-[11px] text-neutral-400">{r.id}</p>
                  </td>
                  <td className="px-3 py-3.5 text-neutral-700">{r.ownerEmail}</td>
                  <td className="px-3 py-3.5 text-neutral-700">{r.cuisine}</td>
                  <td className="px-3 py-3.5">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${
                        r.isActive
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                          : 'bg-neutral-100 text-neutral-600 ring-neutral-200'
                      }`}
                    >
                      {r.isActive ? 'Yes' : 'No'}
                    </span>
                  </td>
                  <td className="px-3 py-3.5">
                    <p className="font-medium text-neutral-900">
                      {r.subscriptionPlan}
                    </p>
                    <span
                      className={`mt-0.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ring-1 ${subPill(r.subscriptionStatus)}`}
                    >
                      {r.subscriptionStatus}
                    </span>
                  </td>
                  <td className="px-3 py-3.5">
                    {r.whatsappConnected ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Connected
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-500">
                        <XCircle className="h-3.5 w-3.5" />
                        Off
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3.5">
                    {r.whatsappSetupPending ? (
                      <span className="inline-flex rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 ring-1 ring-red-200">
                        Pending
                      </span>
                    ) : (
                      <span className="text-xs text-neutral-400">—</span>
                    )}
                  </td>
                  <td className="px-3 py-3.5 font-medium text-neutral-900">
                    {r.menuItems}
                  </td>
                  <td className="px-3 py-3.5 font-medium text-neutral-900">
                    {r.orders30d.toLocaleString()}
                  </td>
                  <td className="px-3 py-3.5 font-medium text-neutral-900">
                    {formatPkr(r.revenue30d)}
                  </td>
                  <td className="px-3 py-3.5 whitespace-nowrap text-xs text-neutral-600">
                    {formatAdminDateTime(r.lastOrderAt)}
                  </td>
                  <td className="px-3 py-3.5 whitespace-nowrap text-xs text-neutral-600">
                    {formatAdminDate(r.createdAt)}
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={12}
                    className="px-4 py-12 text-center text-sm text-neutral-500"
                  >
                    No restaurants match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
