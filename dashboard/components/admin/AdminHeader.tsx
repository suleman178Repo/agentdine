import { Bell, Search } from 'lucide-react'

export function AdminHeader() {
  return (
    <header className="border-b border-[#E7E5E4] bg-[#F7F7F5] px-4 py-3 sm:px-6 lg:px-5">
      <div className="flex w-full items-center gap-3">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373]"
            aria-hidden
          />
          <input
            type="search"
            placeholder="Search restaurants, requests..."
            className="w-full max-w-md rounded-full border border-transparent bg-white py-2.5 pl-10 pr-4 text-sm text-[#171717] outline-none transition placeholder:text-[#9CA3AF] focus:border-[#FF4D00]/30 focus:ring-2 focus:ring-[#FF4D00]/15"
            aria-label="Search admin"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="relative rounded-full border border-[#E7E5E4] bg-white p-2.5 text-[#737373] transition hover:text-[#FF4D00]"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" strokeWidth={1.75} />
            <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#FF4D00]" />
          </button>
          <div className="ml-1 flex h-9 w-9 items-center justify-center rounded-full bg-[#1a1a1a] text-[11px] font-semibold text-white">
            A
          </div>
        </div>
      </div>
    </header>
  )
}
