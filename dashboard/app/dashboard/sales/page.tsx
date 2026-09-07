import type { Metadata } from 'next'
import { SalesForecastPageClient } from '@/components/sales/SalesForecastPageClient'

export const metadata: Metadata = {
  title: 'Sales & Forecasting | AgentDine',
  description: 'Top items, peak hours, and demand forecasts',
}

export default function SalesPage() {
  return <SalesForecastPageClient />
}
