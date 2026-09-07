import type { Metadata } from 'next'
import { ComingSoonPage } from '@/components/home/ComingSoonPage'

export const metadata: Metadata = {
  title: 'Brand Partners | AgentDine',
}

export default function BrandPartnersPage() {
  return (
    <ComingSoonPage
      title="Brand Partners"
      blurb="We’re lining up integrations and partner brands. This showcase is coming soon."
    />
  )
}
