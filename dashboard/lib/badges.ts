/** Normalize API strings for comparisons */
export function norm(s: string) {
  return s.trim().toLowerCase().replace(/\s+/g, '_').replace(/-/g, '_')
}

export function statusBadgeClass(status: string): string {
  const n = norm(status)
  const base =
    'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1'
  if (n === 'confirmed') {
    return `${base} bg-emerald-50 text-emerald-800 ring-emerald-600/25`
  }
  if (n === 'pending') {
    return `${base} bg-yellow-100 text-yellow-900 ring-yellow-500/40`
  }
  if (n === 'cancelled' || n === 'canceled') {
    return `${base} bg-red-50 text-red-800 ring-red-600/25`
  }
  return `${base} bg-neutral-100 text-neutral-800 ring-neutral-200`
}

/** Maps walk_in, walk-in, walkin → walkin for filter/badges */
export function sourceKey(source: string): string {
  const n = norm(source).replace(/-/g, '_')
  if (n === 'walk_in' || n === 'walkin') return 'walkin'
  return n
}

export function sourceBadgeClass(source: string): string {
  const key = sourceKey(source)
  const base =
    'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1'
  if (key === 'whatsapp') {
    return `${base} bg-blue-50 text-blue-800 ring-blue-600/25`
  }
  if (key === 'dashboard') {
    return `${base} bg-purple-50 text-purple-800 ring-purple-600/25`
  }
  if (key === 'walkin') {
    return `${base} bg-neutral-100 text-neutral-700 ring-neutral-300`
  }
  return `${base} bg-neutral-50 text-neutral-700 ring-neutral-200`
}

export function sourceLabel(source: string): string {
  const key = sourceKey(source)
  if (key === 'walkin') return 'Walk-in'
  if (key === 'whatsapp') return 'WhatsApp'
  if (key === 'dashboard') return 'Dashboard'
  return source.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}
