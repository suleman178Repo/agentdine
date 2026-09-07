import type { Metadata } from 'next'
import { ComingSoonPage } from '@/components/home/ComingSoonPage'

export const metadata: Metadata = {
  title: 'How We Help | AgentDine',
}

export default function HowWeHelpPage() {
  return (
    <ComingSoonPage
      title="How We Help Your Business"
      blurb="Social proof and results from real kitchens will be published here soon."
    />
  )
}
