'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Star } from 'lucide-react'
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  DUMMY_REVIEWS,
  computeFeedbackStats,
  type FeedbackReview,
  type Sentiment,
} from '@/lib/feedback-dummy'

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
  return `${Math.floor(days / 30)} mo ago`
}

function Stars({
  value,
  size = 'md',
}: {
  value: number | null
  size?: 'sm' | 'md' | 'lg'
}) {
  const px = size === 'lg' ? 'h-8 w-8' : size === 'sm' ? 'h-3.5 w-3.5' : 'h-5 w-5'
  if (value == null) {
    return (
      <span className="text-2xl font-bold text-neutral-300" aria-label="No rating">
        —
      </span>
    )
  }
  return (
    <div className="flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={`${px} ${
            i < Math.round(value)
              ? 'fill-[#FF4D00] text-[#FF4D00]'
              : 'fill-neutral-200 text-neutral-200'
          }`}
          strokeWidth={0}
        />
      ))}
    </div>
  )
}

function sentimentChip(sentiment: Sentiment | null) {
  if (!sentiment) return null
  const styles: Record<Sentiment, string> = {
    positive: 'bg-emerald-50 text-emerald-800 ring-emerald-600/25',
    neutral: 'bg-neutral-100 text-neutral-700 ring-neutral-300',
    negative: 'bg-red-50 text-red-800 ring-red-600/25',
  }
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ring-1 ${styles[sentiment]}`}
    >
      {sentiment}
    </span>
  )
}

export function FeedbackPageClient() {
  const [reviews] = useState<FeedbackReview[]>(DUMMY_REVIEWS)
  const [showEmpty, setShowEmpty] = useState(false)

  const list = showEmpty ? [] : reviews
  const stats = useMemo(() => computeFeedbackStats(list), [list])

  const avgDisplay =
    stats.average == null ? '—' : stats.average.toFixed(1)

  return (
    <div className="flex w-full flex-col gap-4 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            Feedback
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            Ratings, sentiment, and what customers are saying.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowEmpty((v) => !v)}
          className={`rounded-full px-3 py-2 text-xs font-medium transition ${
            showEmpty
              ? 'bg-neutral-900 text-white'
              : 'bg-[#FFF0E8] text-[#D13500] hover:bg-orange-100'
          }`}
        >
          {showEmpty ? 'Show reviews' : 'Empty'}
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Average rating */}
        <section className="rounded-2xl border border-neutral-100 bg-white p-6 shadow-sm ring-1 ring-[#FF4D00]/10 lg:col-span-1">
          <p className="text-sm font-medium text-neutral-500">Average rating</p>
          <p className="mt-3 text-5xl font-bold tracking-tight text-neutral-900">
            {avgDisplay}
          </p>
          <div className="mt-3">
            <Stars value={stats.average} size="lg" />
          </div>
          <p className="mt-4 text-sm text-neutral-500">
            {stats.ratedCount === 0
              ? 'No ratings yet'
              : `Based on ${stats.ratedCount} rating${stats.ratedCount === 1 ? '' : 's'}`}
          </p>
        </section>

        {/* Rating distribution */}
        <section className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm ring-1 ring-[#FF4D00]/10 lg:col-span-1">
          <h2 className="text-base font-bold text-neutral-900">
            Rating distribution
          </h2>
          <p className="text-sm text-neutral-500">1–5 star breakdown</p>
          {stats.ratedCount === 0 ? (
            <div className="mt-8 flex h-[160px] items-center justify-center text-sm text-neutral-400">
              No ratings to chart
            </div>
          ) : (
            <div className="mt-2 h-[180px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stats.distribution}
                  margin={{ top: 8, right: 4, left: -16, bottom: 0 }}
                >
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#78716C', fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#A8A29E', fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#FFF0E8' }}
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #E7E5E4',
                    }}
                    formatter={(value) => [
                      typeof value === 'number' ? value : Number(value),
                      'Reviews',
                    ]}
                  />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]} barSize={28}>
                    {stats.distribution.map((d) => (
                      <Cell
                        key={d.star}
                        fill={
                          d.star >= 4
                            ? '#16A34A'
                            : d.star === 3
                              ? '#FFB347'
                              : '#EF4444'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Sentiment donut */}
        <section className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm ring-1 ring-[#FF4D00]/10 lg:col-span-1">
          <h2 className="text-base font-bold text-neutral-900">Sentiment</h2>
          <p className="text-sm text-neutral-500">Positive / Neutral / Negative</p>
          {stats.sentimentDonut.length === 0 ? (
            <div className="mt-8 flex h-[160px] items-center justify-center text-sm text-neutral-400">
              No sentiment data yet
            </div>
          ) : (
            <div className="relative mt-1 h-[180px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.sentimentDonut}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={72}
                    paddingAngle={3}
                    stroke="#fff"
                    strokeWidth={2}
                  >
                    {stats.sentimentDonut.map((s) => (
                      <Cell key={s.key} fill={s.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #E7E5E4',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mt-1 flex flex-wrap justify-center gap-3 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
              Positive {stats.sentimentCounts.positive}
            </span>
            <span className="inline-flex items-center gap-1.5 text-neutral-600">
              <span className="h-2 w-2 rounded-full bg-[#A8A29E]" />
              Neutral {stats.sentimentCounts.neutral}
            </span>
            <span className="inline-flex items-center gap-1.5 text-red-700">
              <span className="h-2 w-2 rounded-full bg-[#EF4444]" />
              Negative {stats.sentimentCounts.negative}
            </span>
          </div>
        </section>
      </div>

      {/* Recent reviews */}
      <section className="rounded-2xl border border-neutral-100 bg-white shadow-sm ring-1 ring-[#FF4D00]/10">
        <div className="border-b border-neutral-100 px-5 py-4">
          <h2 className="text-lg font-bold text-neutral-900">Recent reviews</h2>
          <p className="text-sm text-neutral-500">
            Newest first · {list.length} total
          </p>
        </div>

        {list.length === 0 ? (
          <p className="px-5 py-14 text-center text-sm text-neutral-500">
            No reviews yet. Customer feedback will appear here.
          </p>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {[...list]
              .sort(
                (a, b) =>
                  new Date(b.createdAt).getTime() -
                  new Date(a.createdAt).getTime()
              )
              .map((r) => (
                <li key={r.id} className="px-5 py-4 transition hover:bg-[#FFFDF9]">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-neutral-900">
                        {r.customer}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <Stars value={r.stars} size="sm" />
                        {r.stars == null ? (
                          <span className="text-xs text-neutral-400">No stars</span>
                        ) : null}
                        {sentimentChip(r.sentiment)}
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-neutral-400">
                        {relativeTime(r.createdAt)}
                      </p>
                      <Link
                        href="/dashboard/orders"
                        className="mt-1 inline-block text-xs font-semibold text-[#FF4D00] hover:underline"
                      >
                        Order #{r.orderId}
                      </Link>
                    </div>
                  </div>
                  <p
                    className="mt-3 text-sm leading-relaxed text-neutral-700"
                    dir={r.urdu ? 'rtl' : 'ltr'}
                    lang={r.urdu ? 'ur' : 'en'}
                  >
                    {r.comment}
                  </p>
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  )
}
