'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  Building2,
  Handshake,
  HelpCircle,
  Rocket,
  Sparkles,
  Store,
} from 'lucide-react'

const MODULES: {
  title: string
  subtitle: string
  href: string
  icon: LucideIcon
}[] = [
  {
    title: 'Brand Partners',
    subtitle: 'Integrations & partners',
    href: '/partners',
    icon: Handshake,
  },
  {
    title: 'Restaurants',
    subtitle: 'Kitchens using AgentDine',
    href: '/restaurants',
    icon: Store,
  },
  {
    title: 'How it works',
    subtitle: 'Product overview',
    href: '/how-it-works',
    icon: Sparkles,
  },
  {
    title: 'How We Help',
    subtitle: 'Business results & proof',
    href: '/how-we-help',
    icon: Building2,
  },
  {
    title: 'Contact / Support',
    subtitle: 'Talk to our team',
    href: '/contact',
    icon: HelpCircle,
  },
  {
    title: 'Get Started',
    subtitle: 'Create your account',
    href: '/signup',
    icon: Rocket,
  },
]

function ModuleCard({
  title,
  subtitle,
  href,
  icon: Icon,
  hidden,
  delayMs,
}: (typeof MODULES)[number] & { hidden: boolean; delayMs: number }) {
  return (
    <Link
      href={href}
      style={{ transitionDelay: hidden ? '0ms' : `${delayMs}ms` }}
      className={`group block h-[300px] cursor-pointer overflow-hidden rounded-[20px] shadow-[0_8px_24px_rgba(229,76,28,0.25)] transition-all duration-700 ease-out hover:-translate-y-1 hover:shadow-[0_12px_32px_rgba(229,76,28,0.35)] sm:h-[320px] ${
        hidden
          ? 'translate-y-12 scale-[0.96] opacity-0'
          : 'translate-y-0 scale-100 opacity-100'
      }`}
    >
      <div className="relative flex h-full flex-col bg-gradient-to-b from-[#FF4D00] via-[#FF4D00] to-[#D13500]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-[26%] h-[45%] bg-gradient-to-b from-[#D13500]/50 to-[#D13500]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-[26%] h-px bg-white/20"
        />

        <div className="relative flex flex-1 items-end justify-center pb-6 pt-8">
          <div className="flex h-[88px] w-[88px] items-center justify-center rounded-2xl bg-white/20 shadow-[0_12px_40px_rgba(0,0,0,0.25)] ring-1 ring-white/30 backdrop-blur-[2px] transition group-hover:scale-105 group-hover:bg-white/25 sm:h-[96px] sm:w-[96px]">
            <Icon className="h-11 w-11 text-white sm:h-12 sm:w-12" strokeWidth={1.5} />
          </div>
        </div>

        <div className="relative z-10 px-4 pb-6 pt-2 text-center">
          <h3 className="text-lg font-bold tracking-tight text-white sm:text-xl">
            {title}
          </h3>
          <p className="mt-1.5 text-sm leading-snug text-white/90">{subtitle}</p>
        </div>
      </div>
    </Link>
  )
}

export function HomeExploreSection() {
  const ref = useRef<HTMLElement>(null)
  const [armed, setArmed] = useState(false)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const arm = requestAnimationFrame(() => setArmed(true))

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          observer.unobserve(el)
        }
      },
      { threshold: 0.2, rootMargin: '0px 0px -8% 0px' }
    )

    observer.observe(el)
    return () => {
      cancelAnimationFrame(arm)
      observer.disconnect()
    }
  }, [])

  const hidden = armed && !visible

  return (
    <section
      ref={ref}
      className="bg-white px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="mb-10 text-center sm:mb-12">
          <h2
            className={`text-2xl font-bold tracking-tight text-neutral-900 transition-all duration-700 ease-out sm:text-3xl ${
              hidden
                ? 'translate-y-6 opacity-0'
                : 'translate-y-0 opacity-100'
            }`}
          >
            Explore AgentDine
          </h2>
          <p
            style={{ transitionDelay: hidden ? '0ms' : '120ms' }}
            className={`mx-auto mt-3 max-w-2xl text-sm text-neutral-600 transition-all duration-700 ease-out sm:text-base ${
              hidden
                ? 'translate-y-6 opacity-0'
                : 'translate-y-0 opacity-100'
            }`}
          >
            Partners, restaurants, product story, and support — or jump
            straight into getting started.
          </p>
        </div>

        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-5 sm:gap-6 lg:grid-cols-3">
          {MODULES.map((mod, i) => (
            <ModuleCard
              key={mod.title}
              {...mod}
              hidden={hidden}
              delayMs={180 + i * 90}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
