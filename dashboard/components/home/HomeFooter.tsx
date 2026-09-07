import Link from 'next/link'
import { ChefHat, Globe } from 'lucide-react'

const FOOTER_COLS: { title: string; links: { label: string; href: string }[] }[] =
  [
    {
      title: 'Customers',
      links: [
        { label: 'Sign In', href: '/login' },
        { label: 'Get Started', href: '/signup' },
        { label: 'Owner Dashboard', href: '/login' },
        { label: 'System Status', href: '/contact' },
      ],
    },
    {
      title: 'Product',
      links: [
        { label: 'How it works', href: '/how-it-works' },
        { label: 'Restaurants', href: '/restaurants' },
        { label: 'Brand Partners', href: '/partners' },
        { label: 'How We Help', href: '/how-we-help' },
        { label: 'WhatsApp Ordering', href: '/how-it-works' },
      ],
    },
    {
      title: 'Resources',
      links: [
        { label: 'Contact / Support', href: '/contact' },
        { label: 'Pricing', href: '/home' },
        { label: 'Setup Guide', href: '/how-it-works' },
        { label: 'Help Center', href: '/contact' },
      ],
    },
    {
      title: 'Company',
      links: [
        { label: 'About AgentDine', href: '/how-we-help' },
        { label: 'Careers', href: '/contact' },
        { label: 'News', href: '/home' },
        { label: 'Partners', href: '/partners' },
      ],
    },
  ]

const LEGAL_LINKS = [
  'Privacy Statement',
  'Terms of Service',
  'Cookie Preferences',
  'Merchant Agreement',
]

function SocialIcon({
  label,
  path,
}: {
  label: string
  path: string
}) {
  return (
    <a
      href="#social"
      aria-label={label}
      className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-800 text-white transition hover:bg-[#FF4D00]"
    >
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden>
        <path d={path} />
      </svg>
    </a>
  )
}

const SOCIALS = [
  {
    label: 'TikTok',
    path: 'M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 00-.79-.05A6.34 6.34 0 003.15 15.2a6.34 6.34 0 0010.86 4.43V13.1a8.27 8.27 0 005.58 2.17V11.8a4.85 4.85 0 01-2.99-1.07 4.83 4.83 0 002.99-4.04z',
  },
  {
    label: 'Instagram',
    path: 'M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 01-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 017.8 2zm-.2 2A3.6 3.6 0 004 7.6v8.8A3.6 3.6 0 007.6 20h8.8a3.6 3.6 0 003.6-3.6V7.6A3.6 3.6 0 0016.4 4H7.6zm9.65 1.5a1.25 1.25 0 110 2.5 1.25 1.25 0 010-2.5zM12 7a5 5 0 110 10 5 5 0 010-10zm0 2a3 3 0 100 6 3 3 0 000-6z',
  },
  {
    label: 'Facebook',
    path: 'M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z',
  },
  {
    label: 'LinkedIn',
    path: 'M6.94 5a2 2 0 11-4-.002 2 2 0 014 .002zM7 8.48H3V21h4V8.48zm6.32 0H9.34V21h3.94v-6.57c0-3.66 4.77-4 4.77 0V21H22v-7.93c0-6.17-7.06-5.94-8.72-2.91l.04-1.68z',
  },
  {
    label: 'YouTube',
    path: 'M23.5 6.2a3 3 0 00-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 00.5 6.2 31.5 31.5 0 000 12a31.5 31.5 0 00.5 5.8 3 3 0 002.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 002.1-2.1A31.5 31.5 0 0024 12a31.5 31.5 0 00-.5-5.8zM9.75 15.02V8.98L15.5 12l-5.75 3.02z',
  },
]

export function HomeFooter() {
  return (
    <footer className="relative overflow-hidden bg-[#FF4D00] px-4 pb-10 pt-14 sm:px-6 sm:pb-12 sm:pt-16 lg:px-8">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 90% 70% at 50% 40%, #FF5400 0%, #FF4D00 45%, #D13500 100%)',
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.14]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' stroke='%23ffffff' stroke-width='1'%3E%3Cpath d='M10 40 V20 h12 v8 h8 v12z'/%3E%3Cpath d='M36 38 V22 h14 v16z'/%3E%3Ccircle cx='18' cy='14' r='3'/%3E%3C/g%3E%3C/svg%3E")`,
          backgroundSize: '60px 60px',
        }}
      />

      <div className="relative mx-auto max-w-6xl">
        <div className="rounded-[1.75rem] bg-white px-6 py-8 shadow-[0_24px_60px_rgba(0,0,0,0.18)] sm:px-8 sm:py-10 lg:px-10 lg:py-12">
          <div className="flex flex-col gap-10 lg:flex-row lg:gap-14">
            <Link
              href="/home"
              className="flex shrink-0 items-center gap-2.5 self-start"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FF4D00] text-white shadow-md shadow-orange-500/30">
                <ChefHat className="h-6 w-6" strokeWidth={1.75} />
              </div>
              <span className="text-2xl font-bold tracking-tight text-[#FF4D00]">
                AgentDine
              </span>
            </Link>

            <div className="grid flex-1 grid-cols-2 gap-8 sm:grid-cols-4">
              {FOOTER_COLS.map((col) => (
                <div key={col.title}>
                  <p className="text-sm font-bold text-neutral-900">
                    {col.title}
                  </p>
                  <ul className="mt-3 space-y-2.5">
                    {col.links.map((link) => (
                      <li key={link.label}>
                        <Link
                          href={link.href}
                          className="text-sm text-neutral-600 transition hover:text-[#FF4D00]"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-5 border-t border-neutral-100 pt-8 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-lg font-semibold text-neutral-900 sm:text-xl">
              How can we help?{' '}
              <Link href="/contact" className="text-[#FF4D00] hover:underline">
                Contact us.
              </Link>
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <a
                href="tel:+923001112233"
                className="inline-flex items-center justify-center rounded-full border border-[#FF4D00]/40 bg-white px-5 py-2.5 text-sm font-semibold text-[#FF4D00] transition hover:bg-[#FFF0E8]"
              >
                Sales: +92 300 1112233
              </a>
              <a
                href="tel:+923214455667"
                className="inline-flex items-center justify-center rounded-full border border-[#FF4D00]/40 bg-white px-5 py-2.5 text-sm font-semibold text-[#FF4D00] transition hover:bg-[#FFF0E8]"
              >
                Support: +92 321 4455667
              </a>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              className="inline-flex w-fit items-center gap-2 rounded-full bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-600 transition hover:bg-neutral-200"
            >
              <Globe className="h-4 w-4" strokeWidth={1.75} />
              Region: Pakistan
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              {SOCIALS.map((s) => (
                <SocialIcon key={s.label} label={s.label} path={s.path} />
              ))}
            </div>
          </div>

          <div className="mt-8 border-t border-neutral-100 pt-6">
            <p className="max-w-4xl text-[11px] leading-relaxed text-neutral-400">
              AgentDine is a restaurant operations platform for WhatsApp
              ordering, inventory, and owner analytics. Features shown in this
              demo may use placeholder data. Product availability and pricing
              can vary by region and plan.
            </p>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-neutral-500">
                © {new Date().getFullYear()} AgentDine
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {LEGAL_LINKS.map((label) => (
                  <Link
                    key={label}
                    href="/contact"
                    className="text-xs text-neutral-500 transition hover:text-[#FF4D00]"
                  >
                    {label}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
