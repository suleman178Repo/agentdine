import type { Metadata } from 'next'
import { PromotionsPageClient } from '@/components/promotions/PromotionsPageClient'

export const metadata: Metadata = {
  title: 'Promotions | AgentDine',
  description: 'End-of-day discounts and broadcast messages',
}

export default function PromotionsPage() {
  return <PromotionsPageClient />
}
