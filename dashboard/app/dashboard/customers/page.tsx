import type { Metadata } from 'next'
import { CustomersPageClient } from '@/components/customers/CustomersPageClient'

export const metadata: Metadata = {
  title: 'Customers | AgentDine',
  description: 'Customer profiles and order history',
}

export default function CustomersPage() {
  return <CustomersPageClient />
}
