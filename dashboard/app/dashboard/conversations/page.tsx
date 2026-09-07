import type { Metadata } from 'next'
import { ConversationsPageClient } from '@/components/conversations/ConversationsPageClient'

export const metadata: Metadata = {
  title: 'Conversations | AgentDine',
  description: 'WhatsApp inbox and chat transcripts',
}

export default function ConversationsPage() {
  return <ConversationsPageClient />
}
