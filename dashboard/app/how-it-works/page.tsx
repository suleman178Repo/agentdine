import type { Metadata } from 'next'
import { ComingSoonPage } from '@/components/home/ComingSoonPage'

export const metadata: Metadata = {
  title: 'How it works | AgentDine',
}

export default function HowItWorksPage() {
  return (
    <ComingSoonPage
      title="How it works"
      blurb="A full product overview is on the way — WhatsApp orders to kitchen ops."
    />
  )
}
