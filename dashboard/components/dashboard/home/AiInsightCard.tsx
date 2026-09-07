import Link from 'next/link'
import { AI_INSIGHT } from '@/lib/dashboard-home-dummy'

export function AiInsightCard() {
  return (
    <section
      aria-labelledby="ai-insight-heading"
      className="rounded-xl border border-line bg-white px-6 py-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="text-[13px] text-brand" aria-hidden>
              ✦
            </span>
            <h2
              id="ai-insight-heading"
              className="text-[13px] font-semibold tracking-tight text-ink"
            >
              {AI_INSIGHT.title}
            </h2>
          </div>
          <p className="mt-3 text-[15px] leading-relaxed text-ink">
            {AI_INSIGHT.message}
          </p>
          <p className="mt-2 text-[12px] text-ink-muted">{AI_INSIGHT.footnote}</p>
        </div>
        <Link
          href={AI_INSIGHT.href}
          className="shrink-0 text-[13px] font-medium text-ink-muted transition hover:text-brand"
        >
          View insights →
        </Link>
      </div>
    </section>
  )
}
