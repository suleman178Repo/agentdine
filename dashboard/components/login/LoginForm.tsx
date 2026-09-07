'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Lock, Mail, Shield } from 'lucide-react'

type FakeError = 'none' | 'wrong' | 'rate_limit'

const ERROR_MESSAGES: Record<Exclude<FakeError, 'none'>, string> = {
  wrong: 'Wrong email or password. Please try again.',
  rate_limit: 'Too many sign-in attempts. Please try again later.',
}

const inputClassName =
  'w-full rounded-xl border border-neutral-200 bg-white py-2.5 pl-11 pr-3 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-brand focus:ring-[3px] focus:ring-brand/15 sm:py-3 sm:pl-12 sm:text-base'

export function LoginForm() {
  const router = useRouter()
  const [fakeError, setFakeError] = useState<FakeError>('none')

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (fakeError !== 'none') return
    router.push('/dashboard/onboarding')
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit} noValidate>
      <div className="space-y-1.5">
        <label
          htmlFor="email"
          className="block text-sm font-medium text-neutral-800 sm:text-base"
        >
          Email
        </label>
        <div className="relative">
          <Mail
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400 sm:h-5 sm:w-5"
            aria-hidden
          />
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@restaurant.com"
            className={inputClassName}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="password"
          className="block text-sm font-medium text-neutral-800 sm:text-base"
        >
          Password
        </label>
        <div className="relative">
          <Lock
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400 sm:h-5 sm:w-5"
            aria-hidden
          />
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="Enter your password"
            className={inputClassName}
          />
        </div>
      </div>

      {fakeError !== 'none' && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {ERROR_MESSAGES[fakeError]}
        </p>
      )}

      <button
        type="submit"
        className="group relative w-full overflow-hidden rounded-xl bg-[#FF4D00] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-[#D13500]/40 transition hover:bg-[#D13500] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF4D00] sm:text-base"
      >
        <span className="relative z-10">Sign In</span>
        <span
          aria-hidden
          className="absolute inset-y-0 right-0 w-1/3 translate-x-full bg-gradient-to-l from-white/25 to-transparent opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100"
        />
      </button>

      <button
        type="button"
        onClick={() => router.push('/admin')}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm font-semibold text-neutral-800 shadow-sm transition hover:border-neutral-300 hover:bg-neutral-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-400 sm:text-base"
      >
        <Shield className="h-4 w-4 text-[#FF4D00]" strokeWidth={2} />
        Enter as Admin
      </button>
      <p className="text-center text-[11px] text-neutral-400">
        Temporary demo entry — no real admin roles yet
      </p>

      <p className="text-center text-sm text-neutral-600">
        Don&apos;t have an account?{' '}
        <Link
          href="/signup"
          className="font-semibold text-[#FF4D00] underline-offset-2 transition hover:text-[#D13500] hover:underline"
        >
          Sign up
        </Link>
      </p>

      <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-3">
        <p className="mb-2 text-[10px] font-medium uppercase tracking-wide text-neutral-500">
          Test fake errors
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setFakeError('none')}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              fakeError === 'none'
                ? 'bg-[#FF4D00] text-white'
                : 'bg-white text-neutral-700 ring-1 ring-neutral-200 hover:bg-neutral-100'
            }`}
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => setFakeError('wrong')}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              fakeError === 'wrong'
                ? 'bg-[#FF4D00] text-white'
                : 'bg-white text-neutral-700 ring-1 ring-neutral-200 hover:bg-neutral-100'
            }`}
          >
            Wrong credentials
          </button>
          <button
            type="button"
            onClick={() => setFakeError('rate_limit')}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              fakeError === 'rate_limit'
                ? 'bg-[#FF4D00] text-white'
                : 'bg-white text-neutral-700 ring-1 ring-neutral-200 hover:bg-neutral-100'
            }`}
          >
            Too many tries
          </button>
        </div>
      </div>
    </form>
  )
}
