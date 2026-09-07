import type { Metadata } from 'next'
import { ComingSoonPage } from '@/components/home/ComingSoonPage'

export const metadata: Metadata = {
  title: 'Restaurants | AgentDine',
}

export default function RestaurantsPage() {
  return (
    <ComingSoonPage
      title="Restaurants using AgentDine"
      blurb="Stories from restaurants running on AgentDine will live here soon."
    />
  )
}
