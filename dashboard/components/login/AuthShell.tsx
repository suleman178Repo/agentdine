import { ChefHat } from 'lucide-react'

type AuthShellProps = {
  subtitle: string
  children: React.ReactNode
}

export function AuthShell({ subtitle, children }: AuthShellProps) {
  return (
    <div className="relative h-dvh max-h-dvh overflow-hidden bg-white font-[family-name:var(--font-geist-sans)]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `
            repeating-linear-gradient(
              118deg,
              transparent 0px,
              transparent 18px,
              rgba(255, 255, 255, 0.08) 18px,
              rgba(255, 255, 255, 0.08) 22px,
              transparent 22px,
              transparent 44px
            ),
            repeating-linear-gradient(
              -72deg,
              transparent 0px,
              transparent 32px,
              rgba(255, 255, 255, 0.05) 32px,
              rgba(255, 255, 255, 0.05) 36px,
              transparent 36px,
              transparent 64px
            ),
            linear-gradient(180deg, #FF4D00 0%, #E63E00 42%, #D13500 100%)
          `,
        }}
      />

      <div className="relative z-10 flex h-full flex-col items-center justify-center px-4 py-4 sm:px-8 sm:py-6">
        <div className="w-full max-w-md">
          <div className="mb-5 flex flex-col items-center text-center sm:mb-6">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 shadow-lg shadow-black/20 ring-2 ring-white/40 backdrop-blur-[2px] sm:h-16 sm:w-16">
              <ChefHat
                className="h-7 w-7 text-white sm:h-8 sm:w-8"
                strokeWidth={1.65}
              />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-white drop-shadow-md sm:text-3xl">
              AgentDine
            </h1>
            <p className="mt-1.5 max-w-sm text-sm text-white/90 sm:text-base">
              {subtitle}
            </p>
            <div className="mt-3 h-0.5 w-14 rounded-full bg-white/90 shadow-[0_0_12px_rgba(255,255,255,0.35)]" />
          </div>

          <div className="rounded-2xl border border-white/30 bg-white p-6 shadow-2xl shadow-black/15 sm:p-8">
            {children}
          </div>

          <p className="mt-4 text-center text-xs text-white/80 sm:text-sm">
            AgentDine · Restaurant owner control center
          </p>
        </div>
      </div>
    </div>
  )
}
