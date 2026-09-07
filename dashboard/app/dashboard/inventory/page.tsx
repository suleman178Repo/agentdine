import type { Metadata } from 'next'
import { InventoryPageClient } from '@/components/inventory/InventoryPageClient'

export const metadata: Metadata = {
  title: 'Inventory | AgentDine',
  description: 'Stock management for menu inventory',
}

export default function InventoryPage() {
  return <InventoryPageClient />
}
