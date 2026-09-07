import { DashboardHeader } from '@/components/dashboard/DashboardHeader'
import { DashboardSidebar } from '@/components/dashboard/DashboardSidebar'
import { OnboardingGate } from '@/components/onboarding/OnboardingGate'

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen w-full bg-[#F7F7F5] font-[family-name:var(--font-geist-sans)]">
      <div className="flex w-full flex-col md:flex-row md:items-stretch">
        <DashboardSidebar />
        <div className="flex min-w-0 flex-1 flex-col bg-[#F7F7F5]">
          <DashboardHeader />
          <div className="flex-1">
            <OnboardingGate>{children}</OnboardingGate>
          </div>
        </div>
      </div>
    </div>
  )
}
