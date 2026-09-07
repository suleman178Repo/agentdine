'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  Store,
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
    href: '/admin',
    label: 'Overview',
    icon: LayoutDashboard,
    match: 'exact',
  },
  {
    href: '/admin/restaurants',
    label: 'Restaurants',
    icon: Store,
    match: 'prefix',
  },
  {
    href: '/admin/setup-requests',
    label: 'Setup Queue',
    icon: ClipboardList,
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
                  ? `flex items-center gap-3 rounded-2xl bg-[#FF4D00] px-3.5 py-3.5 text-[15px] font-bold text-white shadow-md ${
                      alwaysShowLabels
                        ? ''
                        : 'md:justify-center md:group-hover/sidebar:justify-start md:group-hover/sidebar:px-4'
                    }`
                  : `flex items-center gap-3 rounded-2xl px-3.5 py-3.5 text-[15px] font-semibold text-white/75 transition hover:bg-white/10 hover:text-white ${
                      alwaysShowLabels
                        ? ''
                        : 'md:justify-center md:group-hover/sidebar:justify-start md:group-hover/sidebar:px-4'
                    }`
              }
              aria-current={active ? 'page' : undefined}
            >
              <Icon className="h-5 w-5 shrink-0 text-white" strokeWidth={2} />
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

      <div className="mt-auto border-t border-white/15 pt-3">
        <Link
          href="/login"
          title="Log out"
          onClick={onNavigate}
          className={`flex items-center gap-3 rounded-2xl px-3.5 py-3.5 text-[15px] font-semibold text-white/75 transition hover:bg-white/10 hover:text-white ${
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

export function AdminSidebar() {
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
      <div className="sticky top-0 z-40 flex items-center gap-3 bg-[#1a1a1a] px-4 py-3 text-white shadow-md md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-xl p-2 transition hover:bg-white/10 disabled:opacity-50"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" strokeWidth={2} />
        </button>
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FF4D00] text-white">
            <Shield className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <span className="font-bold tracking-tight">Admin</span>
        </div>
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/45"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-[min(100vw-3rem,280px)] flex-col bg-[#1a1a1a] shadow-2xl">
            <div className="flex items-center justify-between px-4 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FF4D00] text-white shadow-md">
                  <Shield className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div>
                  <p className="font-bold text-white">AgentDine</p>
                  <p className="text-xs text-white/60">Admin suite</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl p-2 text-white transition hover:bg-white/10"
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

      <aside className="group/sidebar hidden w-[76px] shrink-0 flex-col bg-[#1a1a1a] transition-[width] duration-300 ease-out md:flex md:min-h-screen md:overflow-hidden md:hover:w-[280px]">
        <div className="flex items-center gap-3 px-3 py-6 md:justify-center md:group-hover/sidebar:justify-start md:group-hover/sidebar:px-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FF4D00] text-white shadow-md">
            <Shield className="h-6 w-6" strokeWidth={1.75} />
          </div>
          <div className="min-w-0 overflow-hidden transition-all duration-300 md:max-w-0 md:opacity-0 md:group-hover/sidebar:max-w-[180px] md:group-hover/sidebar:opacity-100">
            <p className="whitespace-nowrap text-base font-bold tracking-tight text-white">
              AgentDine
            </p>
            <p className="whitespace-nowrap text-xs text-white/60">Admin suite</p>
          </div>
        </div>
        <NavLinks pathname={pathname} />
      </aside>
    </>
  )
}
