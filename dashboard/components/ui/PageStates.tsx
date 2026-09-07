/** Shared empty / loading UI for data pages (Phase 14 polish). */

export function PageLoadingSkeleton({
  rows = 5,
  label = 'Loading…',
}: {
  rows?: number
  label?: string
}) {
  return (
    <div className="animate-pulse space-y-3" aria-busy="true" aria-label={label}>
      <div className="h-8 w-48 rounded-lg bg-neutral-200/80" />
      <div className="h-4 w-72 max-w-full rounded bg-neutral-200/60" />
      <div className="mt-6 space-y-2 rounded-2xl border border-neutral-100 bg-white p-4">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="h-12 rounded-xl bg-neutral-100"
            style={{ opacity: 1 - i * 0.08 }}
          />
        ))}
      </div>
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="rounded-2xl border border-dashed border-neutral-200 bg-white px-6 py-14 text-center">
      <p className="text-base font-semibold text-neutral-900">{title}</p>
      {description ? (
        <p className="mx-auto mt-2 max-w-sm text-sm text-neutral-500">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  )
}
