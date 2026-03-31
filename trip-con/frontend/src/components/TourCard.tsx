import type { Tour, TourVibe } from "../data/tours";
import { formatCurrency, formatDate, formatDateRange } from "../lib/format";
import { MapPinIcon, SparkIcon } from "./icons";

const vibeStyles: Record<TourVibe, string> = {
  coastal: "from-sky-200 via-cyan-100 to-amber-100",
  city: "from-rose-200 via-orange-100 to-stone-100",
  heritage: "from-amber-200 via-orange-100 to-rose-100",
  desert: "from-orange-200 via-amber-100 to-yellow-100",
  island: "from-cyan-200 via-sky-100 to-amber-100",
  mountain: "from-emerald-200 via-lime-100 to-stone-100",
  tropical: "from-teal-200 via-emerald-100 to-amber-100",
  scenic: "from-slate-200 via-sky-100 to-blue-100",
};

const tierStyles = {
  economy: "bg-[rgb(var(--sea-100))] text-[rgb(var(--brand-600))]",
  standard: "bg-[rgb(var(--sand-100))] text-[rgb(var(--coral-500))]",
  premium: "bg-[rgb(var(--brand-500))] text-white",
};

type TourCardProps = {
  tour: Tour;
};

export const TourCard = ({ tour }: TourCardProps) => {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/80 bg-white/80 p-5 shadow-soft backdrop-blur">
      <div
        className={`mb-4 h-32 w-full rounded-xl bg-linear-to-br ${vibeStyles[tour.vibe]} transition duration-500 group-hover:scale-[1.02]`}
      >
        <div className="flex h-full flex-col justify-between p-3">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span className="rounded-full bg-white/70 px-2 py-1">
              {tour.region}
            </span>
            <span className={`rounded-full px-2 py-1 ${tierStyles[tour.tier]}`}>
              {tour.tier}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-700">
            <SparkIcon size={14} className="text-[rgb(var(--sun-500))]" />
            <span>{tour.rating.toFixed(1)}</span>
            <span className="text-slate-500">({tour.reviews} reviews)</span>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <MapPinIcon size={14} className="text-slate-400" />
        <span>
          {tour.location}, {tour.country}
        </span>
      </div>
      <h3 className="mt-3 text-xl font-semibold text-slate-900">
        {tour.title}
      </h3>
      <p className="mt-2 text-sm text-slate-600">{tour.subtitle}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {tour.tags.slice(0, 3).map((tag) => (
          <span
            key={tag}
            className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600"
          >
            {tag}
          </span>
        ))}
      </div>
      <div className="mt-auto flex items-end justify-between pt-5">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-400">
            From
          </p>
          <p className="text-xl font-semibold text-slate-900">
            {formatCurrency(tour.price)}
          </p>
        </div>
        <div className="text-right text-xs text-slate-500">
          <p>{tour.durationDays} days</p>
          <p>Next {formatDate(tour.availability.next)}</p>
        </div>
      </div>
    </article>
  );
};

type TourCompactCardProps = {
  tour: Tour;
  reasons?: string[];
};

export const TourCompactCard = ({ tour, reasons }: TourCompactCardProps) => {
  return (
    <article className="rounded-2xl border border-white/80 bg-white/90 p-4 shadow-soft backdrop-blur">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4 className="text-base font-semibold text-slate-900">
            {tour.title}
          </h4>
          <p className="text-xs text-slate-500">
            {tour.location}, {tour.country}
          </p>
        </div>
        <span
          className={`rounded-full px-2 py-1 text-xs ${tierStyles[tour.tier]}`}
        >
          {tour.tier}
        </span>
      </div>
      <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
        <span>{tour.durationDays} days</span>
        <span>
          {formatDateRange(tour.availability.start, tour.availability.end)}
        </span>
      </div>
      {reasons?.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {reasons.slice(0, 2).map((reason) => (
            <span
              key={reason}
              className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600"
            >
              {reason}
            </span>
          ))}
        </div>
      ) : null}
      <div className="mt-4 flex items-center justify-between">
        <span className="text-xs uppercase tracking-[0.2em] text-slate-400">
          From
        </span>
        <span className="text-base font-semibold text-slate-900">
          {formatCurrency(tour.price)}
        </span>
      </div>
    </article>
  );
};
