import { destinations } from '../../data/destinations'
import { formatCurrency } from '../../lib/format'
import { SectionHeading } from '../SectionHeading'
import { destinationStyles } from './config'

export const DestinationsSection = () => {
  return (
    <section id="destinations" className="mx-auto max-w-6xl px-6 py-16">
      <SectionHeading
        eyebrow="Top destinations"
        title="Handpicked cities with year round value"
        subtitle="Every destination is vetted by local partners for timing, pricing, and ease of travel."
      />
      <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {destinations.map((destination) => (
          <div
            key={destination.name}
            className="rounded-2xl border border-white/80 bg-white/80 p-5 shadow-soft backdrop-blur"
          >
            <div
              className={`mb-4 h-24 rounded-xl bg-gradient-to-br ${destinationStyles[destination.vibe]}`}
            />
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">{destination.name}</h3>
              <span className="text-xs text-slate-500">{destination.country}</span>
            </div>
            <p className="mt-2 text-sm text-slate-600">{destination.summary}</p>
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-slate-500">{destination.season}</span>
              <span className="font-semibold text-slate-900">
                From {formatCurrency(destination.fromPrice)}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
