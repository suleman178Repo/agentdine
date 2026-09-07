'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  BarChart3,
  Boxes,
  ChefHat,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Rocket,
  Settings,
  ShoppingCart,
  Star,
  Tag,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react'

type NavItem = {
  href: string
  label: string
  icon: LucideIcon
  match?: 'exact' | 'prefix'
}

const nav: NavItem[] = [
  {
    href: '/dashboard/onboarding',
    label: 'Setup',
    icon: Rocket,
    match: 'prefix',
  },
  {
    href: '/dashboard',
    label: 'Overview',
    icon: LayoutDashboard,
    match: 'exact',
  },
  {
    href: '/dashboard/orders',
    label: 'Orders',
    icon: ShoppingCart,
    match: 'prefix',
  },
  {
    href: '/dashboard/inventory',
    label: 'Inventory',
    icon: Boxes,
    match: 'prefix',
  },
  {
    href: '/dashboard/menu',
    label: 'Menu',
    icon: UtensilsCrossed,
    match: 'prefix',
  },
  {
    href: '/dashboard/customers',
    label: 'Customers',
    icon: Users,
    match: 'prefix',
  },
  {
    href: '/dashboard/sales',
    label: 'Sales & Forecasting',
    icon: BarChart3,
    match: 'prefix',
  },
  {
    href: '/dashboard/feedback',
    label: 'Feedback',
    icon: Star,
    match: 'prefix',
  },
  {
    href: '/dashboard/promotions',
    label: 'Promotions',
    icon: Tag,
    match: 'prefix',
  },
  {
    href: '/dashboard/conversations',
    label: 'Conversations',
    icon: MessageSquare,
    match: 'prefix',
  },
  {
    href: '/dashboard/settings',
    label: 'Settings',
    icon: Settings,
    match: 'prefix',
  },
]

function isActive(pathname: string, item: NavItem) {
  if (item.match === 'exact') {
    return pathname === item.href
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`)
}

function NavLinks({
  pathname,
  onNavigate,
  alwaysShowLabels,
}: {
  pathname: string
  onNavigate?: () => void
  alwaysShowLabels?: boolean
}) {
  return (
    <nav className="flex flex-1 flex-col gap-1.5 px-3 pb-6">
      {nav.map((item) => {
        const { href, label, icon: Icon } = item
        const active = isActive(pathname, item)
        return (
          <Link
            key={label}
            href={href}
            title={label}
            onClick={onNavigate}
            className={
              active
                ? `flex items-center gap-3 rounded-2xl bg-white px-3.5 py-3.5 text-[15px] font-bold text-[#FF4D00] shadow-md ${
                    alwaysShowLabels
                      ? ''
                      : 'md:justify-center md:group-hover/sidebar:justify-start md:group-hover/sidebar:px-4'
                  }`
                : `flex items-center gap-3 rounded-2xl px-3.5 py-3.5 text-[15px] font-semibold text-white/90 transition hover:bg-white/15 hover:text-white ${
                    alwaysShowLabels
                      ? ''
                      : 'md:justify-center md:group-hover/sidebar:justify-start md:group-hover/sidebar:px-4'
                  }`
            }
            aria-current={active ? 'page' : undefined}
          >
            <Icon
              className={`h-5 w-5 shrink-0 ${active ? 'text-[#FF4D00]' : 'text-white'}`}
              strokeWidth={2}
            />
            <span
              className={`flex-1 overflow-hidden whitespace-nowrap leading-snug transition-all duration-300 ${
                alwaysShowLabels
                  ? ''
                  : 'md:max-w-0 md:opacity-0 md:group-hover/sidebar:max-w-[180px] md:group-hover/sidebar:opacity-100'
              }`}
            >
              {label}
            </span>
          </Link>
        )
      })}

      <div className="mt-auto border-t border-white/25 pt-3">
        <Link
          href="/login"
          title="Log out"
          onClick={onNavigate}
          className={`flex items-center gap-3 rounded-2xl px-3.5 py-3.5 text-[15px] font-semibold text-white/90 transition hover:bg-white/15 hover:text-white ${
            alwaysShowLabels
              ? ''
              : 'md:justify-center md:group-hover/sidebar:justify-start md:group-hover/sidebar:px-4'
          }`}
        >
          <LogOut className="h-5 w-5 shrink-0 text-white" strokeWidth={2} />
          <span
            className={`overflow-hidden whitespace-nowrap transition-all duration-300 ${
              alwaysShowLabels
                ? ''
                : 'md:max-w-0 md:opacity-0 md:group-hover/sidebar:max-w-[120px] md:group-hover/sidebar:opacity-100'
            }`}
          >
            Log out
          </span>
        </Link>
      </div>
    </nav>
  )
}

export function DashboardSidebar() {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!mobileOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [mobileOpen])

  return (
    <>
      {/* Mobile top bar */}
      <div className="sticky top-0 z-40 flex items-center gap-3 bg-[#FF4D00] px-4 py-3 text-white shadow-md md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-xl p-2 transition hover:bg-white/15 disabled:opacity-50"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" strokeWidth={2} />
        </button>
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-[#FF4D00]">
            <ChefHat className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <span className="font-bold tracking-tight">AgentDine</span>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/45"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-[min(100vw-3rem,280px)] flex-col bg-[#FF4D00] shadow-2xl">
            <div className="flex items-center justify-between px-4 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-[#FF4D00] shadow-md">
                  <ChefHat className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div>
                  <p className="font-bold text-white">AgentDine</p>
                  <p className="text-xs text-white/75">Owner suite</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl p-2 text-white transition hover:bg-white/15"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <NavLinks
              pathname={pathname}
              alwaysShowLabels
              onNavigate={() => setMobileOpen(false)}
            />
          </aside>
        </div>
      ) : null}

      {/* Desktop sidebar — fire orange */}
      <aside className="group/sidebar hidden w-[76px] shrink-0 flex-col bg-[#FF4D00] transition-[width] duration-300 ease-out md:flex md:min-h-screen md:overflow-hidden md:hover:w-[280px]">
        <div className="flex items-center gap-3 px-3 py-6 md:justify-center md:group-hover/sidebar:justify-start md:group-hover/sidebar:px-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-[#FF4D00] shadow-md">
            <ChefHat className="h-6 w-6" strokeWidth={1.75} />
          </div>
          <div className="min-w-0 overflow-hidden transition-all duration-300 md:max-w-0 md:opacity-0 md:group-hover/sidebar:max-w-[160px] md:group-hover/sidebar:opacity-100">
            <p className="whitespace-nowrap text-base font-bold tracking-tight text-white">
              AgentDine
            </p>
            <p className="whitespace-nowrap text-xs text-white/75">Owner suite</p>
          </div>
        </div>
        <NavLinks pathname={pathname} />
      </aside>
    </>
  )
}
