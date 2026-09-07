import type { Metadata } from 'next'
import { MenuManagementClient } from '@/components/menu/MenuManagementClient'

export const metadata: Metadata = {
  title: 'Menu | AgentDine',
  description: 'Manage menu items, prices, and availability',
}

export default function MenuPage() {
  return <MenuManagementClient />
}
