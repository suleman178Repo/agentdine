import type { DashboardStat } from '@/lib/dashboard-home-dummy'

export function StatCards({ stats }: { stats: DashboardStat[] }) {
  return (
    <section aria-label="Key metrics">
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <article
            key={stat.id}
            className="bg-white px-6 py-5 transition-colors duration-200 hover:bg-[#FCFCFB]"
          >
            <p className="text-[13px] font-medium text-ink-muted">{stat.label}</p>
            <p className="mt-3 text-[1.75rem] font-semibold leading-none tracking-tight text-ink">
              {stat.value}
            </p>
            <p
              className={`mt-3 text-[13px] ${
                stat.tone === 'warn' ? 'text-[#B45309]' : 'text-ink-muted'
              }`}
            >
              {stat.delta}
            </p>
          </article>
        ))}
      </div>
    </section>
  )
}
