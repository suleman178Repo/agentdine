import type { Metadata } from 'next'
import { AdminRestaurantsClient } from '@/components/admin/AdminRestaurantsClient'

export const metadata: Metadata = {
  title: 'Restaurants | Admin | AgentDine',
}

export default function AdminRestaurantsPage() {
  return <AdminRestaurantsClient />
}
