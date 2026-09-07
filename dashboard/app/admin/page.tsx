import type { Metadata } from 'next'
import Link from 'next/link'
import {
  formatPkr,
  getAdminOverview,
  getAdminRestaurantsSorted,
  SETUP_REQUESTS,
} from '@/lib/admin-dummy'
import {
  ArrowRight,
  ClipboardList,
  MessageCircle,
  Store,
  TrendingUp,
} from 'lucide-react'

export const metadata: Metadata = {
  title: 'Admin Overview | AgentDine',
}

export default function AdminOverviewPage() {
  const overview = getAdminOverview()
  const recentRestaurants = getAdminRestaurantsSorted().slice(0, 4)
  const pendingRequests = SETUP_REQUESTS.filter((r) => r.status === 'pending')

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#FF4D00]">
            Admin
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            Platform overview
          </h1>
          <p className="mt-1.5 text-sm text-neutral-500">
            Investor-ready snapshot of tenants, WhatsApp, and GMV.
          </p>
        </div>

        {overview.pendingWhatsappSetup > 0 && (
          <Link
            href="/admin/setup-requests"
            className="inline-flex items-center gap-2 self-start rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-red-600/25 transition hover:bg-red-700"
          >
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white/20 px-1.5 text-xs font-bold">
              {overview.pendingWhatsappSetup}
            </span>
            Pending WhatsApp setups
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>

      {/* KPI row */}
      <section aria-label="Key metrics" className="mb-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-2xl border border-neutral-100 bg-white px-5 py-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] ring-1 ring-brand/10">
            <div className="flex items-center gap-2 text-ink-muted">
              <Store className="h-4 w-4 text-[#FF4D00]" />
              <p className="text-[13px] font-medium">Restaurants</p>
            </div>
            <p className="mt-3 text-[1.75rem] font-semibold leading-none tracking-tight text-ink">
              {overview.restaurantsTotal}
              <span className="text-base font-medium text-neutral-400">
                {' '}
                / {overview.restaurantsActive} active
              </span>
            </p>
            <p className="mt-3 text-[13px] text-ink-muted">
              Total tenants on the platform
            </p>
          </article>

          <article className="rounded-2xl border border-neutral-100 bg-white px-5 py-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] ring-1 ring-brand/10">
            <div className="flex items-center gap-2 text-ink-muted">
              <MessageCircle className="h-4 w-4 text-[#25D366]" />
              <p className="text-[13px] font-medium">WhatsApp connected</p>
            </div>
            <p className="mt-3 text-[1.75rem] font-semibold leading-none tracking-tight text-ink">
              {overview.whatsappConnected}
            </p>
            <p className="mt-3 text-[13px] text-ink-muted">
              Live bot integrations
            </p>
          </article>

          <article className="rounded-2xl border border-neutral-100 bg-white px-5 py-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] ring-1 ring-brand/10">
            <div className="flex items-center gap-2 text-ink-muted">
              <TrendingUp className="h-4 w-4 text-[#FF4D00]" />
              <p className="text-[13px] font-medium">Signups this week</p>
            </div>
            <p className="mt-3 text-[1.75rem] font-semibold leading-none tracking-tight text-ink">
              {overview.signups7d}
            </p>
            <p className="mt-3 text-[13px] text-ink-muted">
              New restaurants (7d)
            </p>
          </article>

          <article className="rounded-2xl border border-neutral-100 bg-white px-5 py-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] ring-1 ring-brand/10">
            <p className="text-[13px] font-medium text-ink-muted">
              Orders 24h / 7d / 30d
            </p>
            <p className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[1.35rem] font-semibold leading-none tracking-tight text-ink">
              <span>{overview.orders24h.toLocaleString()}</span>
              <span className="text-neutral-300">/</span>
              <span>{overview.orders7d.toLocaleString()}</span>
              <span className="text-neutral-300">/</span>
              <span>{overview.orders30d.toLocaleString()}</span>
            </p>
            <p className="mt-3 text-[13px] text-ink-muted">
              Platform order volume
            </p>
          </article>
        </div>
      </section>

      {/* GMV — investor highlight */}
      <section aria-label="GMV" className="mb-8">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1a1a1a] via-[#2a1508] to-[#FF4D00] px-6 py-7 text-white shadow-xl shadow-orange-500/20 sm:px-8 sm:py-8">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/10 blur-2xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute bottom-0 left-1/3 h-32 w-64 rounded-full bg-[#FF4D00]/40 blur-3xl"
          />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-200/90">
                Investor metric
              </p>
              <h2 className="mt-2 text-sm font-medium text-white/75 sm:text-base">
                GMV · last 30 days
              </h2>
              <p className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">
                {formatPkr(overview.gmv30d)}
              </p>
              <p className="mt-3 max-w-md text-sm text-white/65">
                Gross merchandise value across all active kitchens on AgentDine.
              </p>
            </div>
            <div className="rounded-xl border border-white/15 bg-black/25 px-4 py-3 backdrop-blur-sm">
              <p className="text-[11px] uppercase tracking-wide text-white/50">
                Avg / active kitchen
              </p>
              <p className="mt-1 text-lg font-bold">
                {formatPkr(
                  overview.restaurantsActive
                    ? Math.round(overview.gmv30d / overview.restaurantsActive)
                    : 0
                )}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] ring-1 ring-brand/10">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Store className="h-4 w-4 text-[#FF4D00]" />
              <h2 className="text-base font-bold text-neutral-900">
                Newest restaurants
              </h2>
            </div>
            <Link
              href="/admin/restaurants"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#FF4D00] hover:underline"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <ul className="divide-y divide-neutral-100">
            {recentRestaurants.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/admin/restaurants/${r.id}`}
                  className="flex items-center justify-between gap-3 py-3 transition hover:bg-neutral-50/80"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-neutral-900">
                      {r.name}
                    </p>
                    <p className="truncate text-xs text-neutral-500">
                      {r.cuisine} · {r.ownerEmail}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                      r.isActive
                        ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                        : 'bg-neutral-100 text-neutral-600 ring-neutral-200'
                    }`}
                  >
                    {r.isActive ? 'Active' : 'Suspended'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] ring-1 ring-brand/10">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-[#FF4D00]" />
              <h2 className="text-base font-bold text-neutral-900">
                WhatsApp setup queue
              </h2>
            </div>
            <Link
              href="/admin/setup-requests"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#FF4D00] hover:underline"
            >
              Review
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {pendingRequests.length === 0 ? (
            <p className="py-8 text-center text-sm text-neutral-500">
              No pending WhatsApp setups.
            </p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {pendingRequests.map((req) => (
                <li key={req.id} className="py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-neutral-900">
                        {req.restaurantName}
                      </p>
                      <p className="truncate text-xs text-neutral-500">
                        {req.ownerEmail} · {req.whatsappNumber}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-700 ring-1 ring-red-200">
                      Pending
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
