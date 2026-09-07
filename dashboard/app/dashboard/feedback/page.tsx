import type { Metadata } from 'next'
import { FeedbackPageClient } from '@/components/feedback/FeedbackPageClient'

export const metadata: Metadata = {
  title: 'Feedback | AgentDine',
  description: 'Ratings, sentiment, and recent customer reviews',
}

export default function FeedbackPage() {
  return <FeedbackPageClient />
}
