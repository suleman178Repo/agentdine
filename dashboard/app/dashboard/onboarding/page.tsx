import type { Metadata } from 'next'
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard'

export const metadata: Metadata = {
  title: 'Setup | AgentDine',
  description: 'First-run restaurant onboarding wizard',
}

export default function OnboardingPage() {
  return <OnboardingWizard />
}
