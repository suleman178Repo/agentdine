import Link from 'next/link'
import { Check } from 'lucide-react'

const BULLETS = [
  'Sharp and detailed where it matters most.',
  'A community of the best operators.',
  'Real innovation. No hype, all follow-through.',
]

const BADGES = [
  { label: 'Grid', sub: 'Leader' },
  { label: 'Fastest', sub: 'Implementation' },
  { label: 'Momentum', sub: 'Leader' },
]

function AwardBadge({ label, sub }: { label: string; sub: string }) {
  return (
    <div className="flex w-[76px] flex-col items-center sm:w-[84px]">
      <svg
        viewBox="0 0 84 96"
        className="h-[88px] w-full drop-shadow-md sm:h-[96px]"
        aria-hidden
      >
        <path
          d="M42 4 L78 18 V46 C78 68 62 84 42 92 C22 84 6 68 6 46 V18 Z"
          fill="white"
        />
        <path
          d="M42 10 L72 22 V46 C72 64 58 78 42 85 C26 78 12 64 12 46 V22 Z"
          fill="#fff7f3"
        />
      </svg>
      <div className="-mt-[72px] flex flex-col items-center px-2 text-center sm:-mt-[78px]">
        <span className="text-[9px] font-bold uppercase leading-tight tracking-wide text-[#FF4D00] sm:text-[10px]">
          {label}
        </span>
        <span className="mt-0.5 text-[8px] font-semibold uppercase leading-tight text-neutral-600 sm:text-[9px]">
          {sub}
        </span>
        <div className="mt-1.5 flex gap-0.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className="h-1.5 w-1.5 rounded-full bg-[#FF4D00]"
              aria-hidden
            />
          ))}
        </div>
      </div>
    </div>
  )
}

export function HomeCtaSection() {
  return (
    <section className="bg-white px-4 pb-20 pt-4 sm:px-6 sm:pb-24 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="overflow-hidden rounded-[2rem] bg-gradient-to-r from-[#FF4D00] via-[#E63E00] to-[#D13500] p-8 shadow-[0_24px_60px_rgba(229,76,28,0.35)] sm:p-10 lg:p-14">
          <div className="grid items-end gap-10 lg:grid-cols-2 lg:gap-12">
            {/* Left */}
            <div>
              <h2 className="max-w-md text-3xl font-bold leading-[1.15] tracking-tight text-white sm:text-4xl lg:text-[2.75rem]">
                You&apos;ve got options. We think we&apos;re the best one.
              </h2>
              <div className="mt-10 flex gap-3 sm:mt-12 sm:gap-4">
                {BADGES.map((badge) => (
                  <AwardBadge key={badge.label} {...badge} />
                ))}
              </div>
            </div>

            {/* Right */}
            <div className="lg:pb-1">
              <ul className="space-y-5 sm:space-y-6">
                {BULLETS.map((item) => (
                  <li key={item} className="flex items-start gap-4">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-white/90">
                      <Check
                        className="h-3.5 w-3.5 text-white"
                        strokeWidth={2.5}
                      />
                    </span>
                    <span className="text-base font-medium leading-snug text-white sm:text-lg">
                      {item}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-8 flex flex-col gap-3 sm:mt-10 sm:flex-row sm:items-center">
                <Link
                  href="/signup"
                  className="inline-flex items-center justify-center rounded-full bg-white px-8 py-3.5 text-sm font-bold text-[#FF4D00] transition hover:bg-white/95 sm:text-base"
                >
                  Start for $0
                </Link>
                <button
                  type="button"
                  className="inline-flex items-center justify-center rounded-full border-2 border-white px-8 py-3.5 text-sm font-bold text-white transition hover:bg-white/10 sm:text-base"
                >
                  Compare Plans
                </button>
              </div>
            </div>
          </div>
        </div>

        <p className="mx-auto mt-5 max-w-3xl text-center text-[10px] leading-relaxed text-neutral-400 sm:text-xs">
          Free to get started on the Pay-As-You-Go plan. WhatsApp and processing
          fees may apply. Additional terms apply. Built for independent
          restaurants and busy kitchens.
        </p>
      </div>
    </section>
  )
}
