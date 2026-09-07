const ROWS = [
  [
    'Full Service',
    'Bar & Lounge',
    'Pizzeria',
    'Fine Dining',
    'Enterprise',
    'Hotel',
  ],
  [
    'Food Truck',
    'Cafe & Bakery',
    'Quick Service',
    'Fast Casual',
    'Drive-Thru',
  ],
  ['Bottle Shop', 'Convenience', 'Grocery', 'Butcher Shop', 'Hybrid'],
]

function Pill({ label }: { label: string }) {
  return (
    <button
      type="button"
      className="rounded-full bg-[#F3F3F3] px-6 py-3 text-[15px] font-medium text-[#171717] transition-colors duration-200 hover:bg-[#FF4D00] hover:text-white sm:px-7 sm:py-3.5"
    >
      {label}
    </button>
  )
}

export function HomeIndustriesSection() {
  return (
    <section className="bg-white px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-14 text-center sm:mb-16">
          <h2 className="mx-auto max-w-5xl text-5xl font-black tracking-tight text-[#171717] sm:text-6xl lg:text-[4.5rem] lg:leading-[1.08]">
            We help build businesses that last
          </h2>
          <p className="mx-auto mt-6 max-w-4xl text-2xl font-semibold leading-snug text-[#525252] sm:text-3xl">
            Thousands of specific features for however you serve or sell.
          </p>
        </div>

        <div className="hidden space-y-4 md:block">
          {ROWS.map((row) => (
            <div
              key={row.join('-')}
              className="flex flex-wrap items-center justify-center gap-3"
            >
              {row.map((label) => (
                <Pill key={label} label={label} />
              ))}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 md:hidden">
          {ROWS.flat().map((label) => (
            <Pill key={label} label={label} />
          ))}
        </div>
      </div>
    </section>
  )
}
