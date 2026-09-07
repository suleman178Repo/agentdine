import type { Metadata } from 'next'
import { SettingsPageClient } from '@/components/settings/SettingsPageClient'

export const metadata: Metadata = {
  title: 'Settings | AgentDine',
  description: 'Restaurant profile, loyalty, and password settings',
}

export default function SettingsPage() {
  return <SettingsPageClient />
}
