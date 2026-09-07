import type { Metadata } from 'next'
import { AdminSetupRequestsClient } from '@/components/admin/AdminSetupRequestsClient'

export const metadata: Metadata = {
  title: 'WhatsApp Setup Queue | Admin | AgentDine',
}

export default function AdminSetupRequestsPage() {
  return <AdminSetupRequestsClient />
}
