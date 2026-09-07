import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { AdminRestaurantDetailClient } from '@/components/admin/AdminRestaurantDetailClient'
import { getAdminRestaurantDetail } from '@/lib/admin-dummy'

type Props = {
  params: { id: string }
  searchParams?: { connect?: string; wa?: string; req?: string }
}

export function generateMetadata({ params }: Props): Metadata {
  const restaurant = getAdminRestaurantDetail(params.id)
  return {
    title: restaurant
      ? `${restaurant.name} | Admin | AgentDine`
      : 'Restaurant | Admin | AgentDine',
  }
}

export default function AdminRestaurantDetailPage({
  params,
  searchParams,
}: Props) {
  const restaurant = getAdminRestaurantDetail(params.id)
  if (!restaurant) notFound()

  return (
    <AdminRestaurantDetailClient
      initial={restaurant}
      connectMode={searchParams?.connect === '1'}
      prefillWhatsappNumber={searchParams?.wa ?? null}
      setupRequestId={searchParams?.req ?? null}
    />
  )
}
