// TODO: replace with GET /feedback
export type Sentiment = 'positive' | 'neutral' | 'negative'

export type FeedbackReview = {
  id: string
  stars: number | null
  sentiment: Sentiment | null
  comment: string
  urdu?: boolean
  createdAt: string
  orderId: string
  customer: string
}

function hoursAgo(h: number) {
  return new Date(Date.now() - h * 60 * 60_000).toISOString()
}

function daysAgo(d: number) {
  return hoursAgo(d * 24)
}

export const DUMMY_REVIEWS: FeedbackReview[] = [
  {
    id: 'r1',
    stars: 5,
    sentiment: 'positive',
    comment: 'Zinger was perfect — delivered hot and on time. Will order again!',
    createdAt: hoursAgo(2),
    orderId: '2108',
    customer: 'Ahmed Khan',
  },
  {
    id: 'r2',
    stars: 4,
    sentiment: 'positive',
    comment: 'کھانا بہت مزیدار تھا، ڈیلیوری بھی تیز رہی۔',
    urdu: true,
    createdAt: hoursAgo(5),
    orderId: '2107',
    customer: 'Sara Malik',
  },
  {
    id: 'r3',
    stars: 3,
    sentiment: 'neutral',
    comment: 'Taste was okay. Fries were a bit cold though.',
    createdAt: hoursAgo(14),
    orderId: '2104',
    customer: '+92 321 5556677',
  },
  {
    id: 'r4',
    stars: 2,
    sentiment: 'negative',
    comment: 'Wrong item in the bag. Had to call support.',
    createdAt: daysAgo(1),
    orderId: '2100',
    customer: 'Hassan Ali',
  },
  {
    id: 'r5',
    stars: 5,
    sentiment: 'positive',
    comment: 'Best biryani in the area. AI waiter on WhatsApp was super helpful.',
    createdAt: daysAgo(1),
    orderId: '2098',
    customer: 'Bilal Hussain',
  },
  {
    id: 'r6',
    stars: null,
    sentiment: 'positive',
    comment: 'شکریہ، آرڈر بالکل صحیح تھا۔',
    urdu: true,
    createdAt: daysAgo(2),
    orderId: '2095',
    customer: 'Sara Malik',
  },
  {
    id: 'r7',
    stars: 1,
    sentiment: 'negative',
    comment: 'Rider never showed. Very disappointed.',
    createdAt: daysAgo(3),
    orderId: '2090',
    customer: '+92 300 7776655',
  },
  {
    id: 'r8',
    stars: 4,
    sentiment: null,
    comment: 'Good portions. Mint lemonade was fresh.',
    createdAt: daysAgo(3),
    orderId: '2088',
    customer: 'Ahmed Khan',
  },
  {
    id: 'r9',
    stars: 5,
    sentiment: 'positive',
    comment: 'Packaging was neat and food arrived warm. 10/10.',
    createdAt: daysAgo(4),
    orderId: '2082',
    customer: 'Hassan Ali',
  },
  {
    id: 'r10',
    stars: 3,
    sentiment: 'neutral',
    comment: 'ٹھیک ٹھاک ہے، کچھ خاص نہیں۔',
    urdu: true,
    createdAt: daysAgo(5),
    orderId: '2075',
    customer: '+92 355 4443322',
  },
]

export function computeFeedbackStats(reviews: FeedbackReview[]) {
  const rated = reviews.filter((r) => r.stars != null) as Array<
    FeedbackReview & { stars: number }
  >
  const average =
    rated.length === 0
      ? null
      : rated.reduce((s, r) => s + r.stars, 0) / rated.length

  const distribution = [1, 2, 3, 4, 5].map((star) => ({
    star,
    label: `${star}★`,
    count: rated.filter((r) => r.stars === star).length,
  }))

  const sentimentCounts = {
    positive: reviews.filter((r) => r.sentiment === 'positive').length,
    neutral: reviews.filter((r) => r.sentiment === 'neutral').length,
    negative: reviews.filter((r) => r.sentiment === 'negative').length,
  }

  const sentimentDonut = [
    { name: 'Positive', key: 'positive', value: sentimentCounts.positive, color: '#16A34A' },
    { name: 'Neutral', key: 'neutral', value: sentimentCounts.neutral, color: '#A8A29E' },
    { name: 'Negative', key: 'negative', value: sentimentCounts.negative, color: '#EF4444' },
  ].filter((s) => s.value > 0)

  return {
    average,
    ratedCount: rated.length,
    totalReviews: reviews.length,
    distribution,
    sentimentCounts,
    sentimentDonut,
  }
}
