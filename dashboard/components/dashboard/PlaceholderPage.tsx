type PlaceholderPageProps = {
  title: string
  description: string
}

export function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-[#171717] sm:text-3xl">
          {title}
        </h1>
        <p className="mt-1 text-sm text-[#737373]">{description}</p>
      </div>
      <div className="rounded-2xl border border-dashed border-[#E7E5E4] bg-white px-6 py-16 text-center">
        <p className="text-sm font-medium text-[#171717]">Coming soon</p>
        <p className="mt-2 text-sm text-[#737373]">
          This page is wired in the sidebar. UI will be built next.
        </p>
      </div>
    </div>
  )
}
