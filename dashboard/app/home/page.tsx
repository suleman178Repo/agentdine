import type { Metadata } from 'next'
import Link from 'next/link'
import { HomeAiSection } from '@/components/home/HomeAiSection'
import { HomeCtaSection } from '@/components/home/HomeCtaSection'
import { HomeExploreSection } from '@/components/home/HomeExploreSection'
import { HomeFooter } from '@/components/home/HomeFooter'
import { HomeIndustriesSection } from '@/components/home/HomeIndustriesSection'
import {
  ChefHat,
  ChevronDown,
  Clock,
  Package,
  Play,
  TrendingUp,
  Users,
} from 'lucide-react'

const HERO_STATS = [
  { value: '98.6%', label: 'Order Accuracy', icon: TrendingUp },
  { value: '2.4 min', label: 'Avg. Response Time', icon: Clock },
  { value: '99.2%', label: 'Inventory Accuracy', icon: Package },
  { value: '10K+', label: 'Restaurants Trust Us', icon: Users },
]

export const metadata: Metadata = {
  title: 'AgentDine — Built for busy restaurants',
  description: 'The owner dashboard for WhatsApp orders, menu, inventory, and analytics',
}

const HERO_IMAGE =
  'https://www.meiko.cn/fileadmin/_processed_/2/c/csm_iStock-825866890_1920x1280_294ded64e3.jpg'

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] font-[family-name:var(--font-geist-sans)]">
      {/* White top bar (Toast-style) */}
      <header className="relative z-30 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/home" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FF4D00] text-white">
              <ChefHat className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <span className="text-xl font-bold tracking-tight text-[#FF4D00]">
              AgentDine
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-neutral-800 md:flex">
            <button
              type="button"
              className="inline-flex items-center gap-1 transition hover:text-[#FF4D00]"
            >
              Restaurants
              <ChevronDown className="h-3.5 w-3.5 opacity-70" />
            </button>
            <button
              type="button"
              className="inline-flex items-center gap-1 transition hover:text-[#FF4D00]"
            >
              Products
              <ChevronDown className="h-3.5 w-3.5 opacity-70" />
            </button>
            <span className="cursor-pointer transition hover:text-[#FF4D00]">
              Pricing
            </span>
            <span className="cursor-pointer transition hover:text-[#FF4D00]">
              Resources
            </span>
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              href="/login"
              className="rounded-full border border-neutral-300 px-4 py-2 text-sm font-semibold text-neutral-800 transition hover:border-neutral-400 hover:bg-neutral-50"
            >
              Login
            </Link>
            <Link
              href="/signup"
              className="rounded-full bg-[#FF4D00] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#D13500]"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* ── Hero ── */}
      <section className="relative min-h-[calc(95vh-4.5rem)] overflow-hidden">
        {/* Background photo */}
        <div
          className="absolute inset-0 scale-105 bg-cover bg-[center_30%] bg-no-repeat"
          style={{ backgroundImage: `url('${HERO_IMAGE}')` }}
          aria-hidden
        />
        {/* Soft cinematic wash */}
        <div
          className="absolute inset-0 bg-[#0a0a0a]/30"
          aria-hidden
        />
        {/* Left-heavy readable gradient */}
        <div
          className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-transparent"
          aria-hidden
        />
        {/* Soft bottom fade into page */}
        <div
          className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#0a0a0a] to-transparent"
          aria-hidden
        />
        {/* Light side vignette */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 85% 80% at 50% 45%, transparent 50%, rgba(0,0,0,0.28) 100%)',
          }}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-[12%] bg-gradient-to-r from-black/40 to-transparent"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-[14%] bg-gradient-to-l from-black/35 to-transparent"
          aria-hidden
        />

        {/* Hero copy + overlays */}
        <div className="relative z-10 mx-auto flex min-h-[calc(95vh-4.5rem)] max-w-7xl flex-col px-4 pb-8 pt-6 sm:px-6 lg:px-8">
          <div className="relative flex flex-1 flex-col justify-center lg:max-w-[52%]">
            <button
              type="button"
              className="mb-8 inline-flex w-fit items-center gap-2.5 rounded-full border border-white/10 bg-black/45 px-4 py-2.5 text-sm font-medium text-white/95 shadow-lg backdrop-blur-md transition hover:bg-black/60"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FF4D00]">
                <Play className="h-3.5 w-3.5 fill-white text-white" />
              </span>
              How AgentDine works for busy kitchens
            </button>

            <h1 className="text-[2.6rem] font-black leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-6xl xl:text-[4.25rem]">
              Built for{' '}
              <span className="text-[#FF4D00]">Busy Kitchens</span>
            </h1>

            <p className="mt-6 max-w-xl text-base font-medium leading-relaxed text-white/80 sm:text-lg">
              The owner dashboard built for peak volume, slim margins, and
              complexity at scale — WhatsApp orders, live inventory, and customer
              insights in one place.
            </p>

            <div className="mt-9 flex w-full max-w-lg flex-col gap-3 sm:flex-row sm:items-stretch">
              <div className="flex flex-1 overflow-hidden rounded-full border border-white/15 bg-black/50 shadow-2xl backdrop-blur-md">
                <input
                  type="email"
                  placeholder="Enter your email address"
                  className="min-w-0 flex-1 bg-transparent px-5 py-3.5 text-sm text-white outline-none placeholder:text-white/40 sm:text-base"
                  aria-label="Email address"
                />
              </div>
              <Link
                href="/signup"
                className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#FF4D00] px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-orange-500/30 transition hover:bg-[#D13500] sm:text-base"
              >
                Get Started
              </Link>
            </div>

            <Link
              href="/login"
              className="mt-5 inline-flex w-fit text-sm font-semibold text-[#FF4D00] underline-offset-4 transition hover:underline"
            >
              Already set up? Sign in →
            </Link>
          </div>

          {/* Floating KPI card */}
          <div className="pointer-events-none absolute right-4 top-[28%] hidden w-[220px] lg:right-8 lg:block xl:right-12 xl:w-[240px]">
            <div className="rounded-2xl border border-white/15 bg-black/45 p-4 shadow-2xl backdrop-blur-xl">
              <div className="flex items-center gap-2 text-[#FF4D00]">
                <TrendingUp className="h-4 w-4" strokeWidth={2} />
                <span className="text-xs font-medium text-white/70">
                  Today&apos;s Orders
                </span>
              </div>
              <p className="mt-2 text-3xl font-bold tracking-tight text-white">
                1,248
              </p>
              <p className="mt-1 text-xs font-semibold text-emerald-400">
                ↑ 18.5% vs yesterday
              </p>
            </div>
          </div>

          {/* Glass metrics bar */}
          <div className="relative z-10 mt-10 w-full lg:mt-auto">
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-black/40 p-4 shadow-2xl backdrop-blur-xl sm:gap-0 sm:p-5 md:grid-cols-4">
              {HERO_STATS.map(({ value, label, icon: Icon }, i) => (
                <div
                  key={label}
                  className={`flex items-start gap-3 px-2 sm:px-4 ${
                    i > 0 ? 'md:border-l md:border-white/10' : ''
                  }`}
                >
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FF4D00]/15 text-[#FF4D00]">
                    <Icon className="h-4 w-4" strokeWidth={2} />
                  </span>
                  <div>
                    <p className="text-lg font-bold tracking-tight text-white sm:text-xl">
                      {value}
                    </p>
                    <p className="text-xs text-white/55 sm:text-sm">{label}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>


      <HomeExploreSection />

      <HomeAiSection />

      <HomeIndustriesSection />

      <HomeCtaSection />

      <HomeFooter />
    </div>
  )
}
