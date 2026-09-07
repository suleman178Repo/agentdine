'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  BarChart3,
  ChefHat,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react'

const STEPS = [
  'Automate customer orders through AI.',
  'Manage your restaurant from one dashboard.',
  'Understand customers and sales in real time.',
  'Predict demand and plan ahead.',
]

const INSIGHTS = [
  {
    tag: 'FORECAST',
    tagClass: 'bg-[#FF4D00] text-white',
    text: "Tomorrow's orders are forecasted to be 15% higher than your weekday average.",
  },
  {
    tag: 'SALES',
    tagClass: 'bg-[#E63E00] text-white',
    text: 'Your Zinger Burger drove 22.4% of total revenue over the last four weeks.',
  },
  {
    tag: 'CUSTOMERS',
    tagClass: 'bg-[#D13500] text-white',
    text: '12 new customers ordered via WhatsApp this week — 3 are already repeat buyers.',
  },
]

function useScrollReveal() {
  const ref = useRef<HTMLDivElement>(null)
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
      { threshold: 0.18, rootMargin: '0px 0px -12% 0px' }
    )

    observer.observe(el)
    return () => {
      cancelAnimationFrame(arm)
      observer.disconnect()
    }
  }, [])

  const hidden = armed && !visible
  return { ref, hidden }
}

function revealClass(hidden: boolean, extra = '') {
  return `transition-all duration-1000 ease-out ${extra} ${
    hidden ? 'translate-y-10 opacity-0' : 'translate-y-0 opacity-100'
  }`
}

export function HomeAiSection() {
  const { ref, hidden } = useScrollReveal()

  return (
    <section className="border-t border-neutral-100 bg-white px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
      <div ref={ref} className="mx-auto max-w-7xl">
        <div className="mb-12 text-center sm:mb-16">
          <div
            className={`mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#FF4D00]/10 ${revealClass(hidden)}`}
          >
            <Sparkles className="h-5 w-5 text-[#FF4D00]" strokeWidth={1.75} />
          </div>
          <h2
            className={`mx-auto max-w-3xl text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl lg:text-4xl ${revealClass(hidden)}`}
            style={{ transitionDelay: hidden ? '0ms' : '80ms' }}
          >
            The power of AI built into your restaurant platform
          </h2>
        </div>

        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          {/* Left — dashboard mockup */}
          <div
            className={`relative transition-all duration-1000 ease-out ${
              hidden ? '-translate-x-12 opacity-0' : 'translate-x-0 opacity-100'
            }`}
            style={{ transitionDelay: hidden ? '0ms' : '180ms' }}
          >
            <div
              aria-hidden
              className="pointer-events-none absolute -left-8 top-1/2 h-64 w-64 -translate-y-1/2 rounded-full bg-[#FF4D00]/15 blur-3xl"
            />
            <div className="relative overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-[0_20px_60px_rgba(0,0,0,0.08)] ring-1 ring-neutral-100">
              <div className="flex items-center gap-2 border-b border-neutral-100 bg-neutral-50/80 px-4 py-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FF4D00] text-white">
                  <ChefHat className="h-4 w-4" strokeWidth={1.75} />
                </div>
                <span className="text-sm font-semibold text-neutral-800">
                  AgentDine AI
                </span>
              </div>

              <div className="flex gap-1 border-b border-neutral-100 px-4 pt-3">
                {[
                  { label: 'Sales', icon: TrendingUp, active: true },
                  { label: 'Menu', icon: BarChart3, active: false },
                  { label: 'Customers', icon: Users, active: false },
                ].map(({ label, icon: Icon, active }) => (
                  <button
                    key={label}
                    type="button"
                    className={`inline-flex items-center gap-1.5 rounded-t-lg px-3 py-2 text-xs font-semibold sm:text-sm ${
                      active
                        ? 'border-b-2 border-[#FF4D00] text-neutral-900'
                        : 'text-neutral-500'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {label}
                  </button>
                ))}
              </div>

              <div className="space-y-3 p-4 sm:p-5">
                <p className="text-sm font-semibold text-neutral-800">
                  Understand my restaurant
                </p>
                {INSIGHTS.map(({ tag, tagClass, text }) => (
                  <div
                    key={tag}
                    className="rounded-xl border border-neutral-100 bg-neutral-50/50 p-4 shadow-sm"
                  >
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide sm:text-xs ${tagClass}`}
                    >
                      {tag}
                    </span>
                    <p className="mt-2 text-sm leading-relaxed text-neutral-700">
                      {text}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mx-4 mb-4 flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-4 py-2.5 shadow-sm sm:mx-5">
                <Sparkles className="h-4 w-4 shrink-0 text-[#FF4D00]" />
                <span className="flex-1 truncate text-sm text-neutral-400">
                  Ask AgentDine anything…
                </span>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FF4D00] text-white">
                  <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
                </span>
              </div>
            </div>
          </div>

          {/* Right — copy with scroll reveal */}
          <div>
            <div
              className={revealClass(hidden)}
              style={{ transitionDelay: hidden ? '0ms' : '280ms' }}
            >
              <p className="text-sm font-semibold uppercase tracking-wider text-[#FF4D00]">
                Intelligent automation
              </p>
              <h3 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-neutral-900 sm:text-4xl lg:text-[2.5rem]">
                Your Restaurant. Your Data. Your AI Agent.
              </h3>
              <p
                className={`mt-5 max-w-lg text-base leading-relaxed text-neutral-600 sm:text-lg ${revealClass(hidden)}`}
                style={{ transitionDelay: hidden ? '0ms' : '380ms' }}
              >
                AgentDine brings intelligent automation to restaurant
                management, helping you manage orders, customers, inventory, and
                business insights from one powerful platform.
              </p>

              <ol className="mt-8 space-y-5">
                {STEPS.map((step, i) => (
                  <li
                    key={step}
                    className={revealClass(hidden)}
                    style={{
                      transitionDelay: hidden ? '0ms' : `${480 + i * 140}ms`,
                    }}
                  >
                    <div className="flex gap-4">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[#FF4D00] text-sm font-bold text-[#FF4D00]">
                        {i + 1}
                      </span>
                      <span className="pt-1.5 text-base font-medium text-neutral-800 sm:text-lg">
                        {step}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>

              <Link
                href="/signup"
                className={`mt-10 inline-flex rounded-full bg-[#FF4D00] px-8 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#FF4D00]/30 hover:bg-[#D13500] ${revealClass(hidden)}`}
                style={{ transitionDelay: hidden ? '0ms' : '980ms' }}
              >
                Learn more
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
