import { AdminHeader } from '@/components/admin/AdminHeader'
import { AdminSidebar } from '@/components/admin/AdminSidebar'

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen w-full bg-[#F7F7F5] font-[family-name:var(--font-geist-sans)]">
      <div className="flex w-full flex-col md:flex-row md:items-stretch">
        <AdminSidebar />
        <div className="flex min-w-0 flex-1 flex-col bg-[#F7F7F5]">
          <AdminHeader />
          <div className="flex-1">{children}</div>
        </div>
      </div>
    </div>
  )
}
