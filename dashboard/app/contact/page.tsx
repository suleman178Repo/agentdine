import type { Metadata } from 'next'
import { ComingSoonPage } from '@/components/home/ComingSoonPage'

export const metadata: Metadata = {
  title: 'Contact & Support | AgentDine',
}

export default function ContactPage() {
  return (
    <ComingSoonPage
      title="Contact / Support"
      blurb="Support channels and contact options are coming soon."
    />
  )
}
