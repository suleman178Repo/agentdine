import type { Metadata } from 'next'
import { OverviewPageClient } from '@/components/dashboard/overview/OverviewPageClient'

export const metadata: Metadata = {
  title: 'Overview | AgentDine',
  description: 'Restaurant owner overview — sales, prep, and stock',
}

export default function DashboardPage() {
  return <OverviewPageClient />
}
