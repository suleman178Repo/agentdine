'use client'

import { useEffect, useState } from 'react'
import { PageLoadingSkeleton } from '@/components/ui/PageStates'

/** Brief fake load so demo pages show a loading state without a backend. */
export function DemoLoadGate({
  children,
  ms = 450,
  rows = 5,
}: {
  children: React.ReactNode
  ms?: number
  rows?: number
}) {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), ms)
    return () => window.clearTimeout(t)
  }, [ms])

  if (!ready) {
    return (
      <div className="px-4 py-6 sm:px-6 lg:px-8">
        <PageLoadingSkeleton rows={rows} />
      </div>
    )
  }

  return <>{children}</>
}
