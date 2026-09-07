import Link from 'next/link'
import { ChefHat } from 'lucide-react'

export function ComingSoonPage({
  title,
  blurb,
}: {
  title: string
  blurb?: string
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F7F7F5] font-[family-name:var(--font-geist-sans)]">
      <header className="border-b border-neutral-100 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/home" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FF4D00] text-white">
              <ChefHat className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <span className="text-xl font-bold tracking-tight text-[#FF4D00]">
              AgentDine
            </span>
          </Link>
          <Link
            href="/home"
            className="text-sm font-semibold text-neutral-600 transition hover:text-[#FF4D00]"
          >
            ← Back to home
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-lg rounded-3xl border border-neutral-200 bg-white px-8 py-14 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF0E8] text-[#FF4D00]">
            <ChefHat className="h-7 w-7" strokeWidth={1.75} />
          </div>
          <h1 className="mt-6 text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            {title}
          </h1>
          <p className="mt-3 text-base font-semibold text-[#FF4D00]">
            Coming soon
          </p>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-neutral-500">
            {blurb ??
              'This page isn’t ready yet. Check back soon — we’re building it out.'}
          </p>
          <Link
            href="/home"
            className="mt-8 inline-flex rounded-full bg-gradient-to-r from-[#FF4D00] to-[#D13500] px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-orange-500/25 transition hover:brightness-105"
          >
            Return home
          </Link>
        </div>
      </main>
    </div>
  )
}
