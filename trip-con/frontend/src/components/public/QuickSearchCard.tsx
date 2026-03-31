import {
  ArrowRightIcon,
  CalendarIcon,
  MapPinIcon,
  SparkIcon,
  UsersIcon,
} from '../icons'
import {
  formatTierForQuickSearch,
  formatTravelerCount,
  useI18n,
} from '../../lib/i18'
import { tierOptions, travelerOptions } from './config'
import type { BudgetTier } from './types'

type QuickSearchCardProps = {
  destination: string
  startDate: string
  endDate: string
  travelers: number
  tier: BudgetTier
  onDestinationChange: (value: string) => void
  onStartDateChange: (value: string) => void
  onEndDateChange: (value: string) => void
  onTravelersChange: (value: number) => void
  onTierChange: (value: BudgetTier) => void
  onSearch: () => void
}

export const QuickSearchCard = ({
  destination,
  startDate,
  endDate,
  travelers,
  tier,
  onDestinationChange,
  onStartDateChange,
  onEndDateChange,
  onTravelersChange,
  onTierChange,
  onSearch,
}: QuickSearchCardProps) => {
  const { language, t } = useI18n()

  return (
    <div className="rounded-3xl border border-white/80 bg-white/80 p-6 shadow-soft backdrop-blur">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-slate-900">{t('quickSearchTitle')}</h3>
        <span className="rounded-full bg-[rgb(var(--brand-500)/0.16)] px-3 py-1 text-xs font-semibold text-[rgb(var(--brand-600))]">
          {t('quickSearchLiveAvailability')}
        </span>
      </div>
      <div className="mt-6 grid gap-4">
        <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-sm text-slate-600">
          <MapPinIcon size={18} className="text-slate-400" />
            <input
              className="w-full bg-transparent outline-none"
              placeholder={t('quickSearchWhereTo')}
              value={destination}
              onChange={(event) => onDestinationChange(event.target.value)}
            />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-sm text-slate-600">
            <CalendarIcon size={18} className="text-slate-400" />
            <input
              type="date"
              className="w-full bg-transparent outline-none"
              value={startDate}
              onChange={(event) => onStartDateChange(event.target.value)}
            />
          </label>
          <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-sm text-slate-600">
            <CalendarIcon size={18} className="text-slate-400" />
            <input
              type="date"
              className="w-full bg-transparent outline-none"
              value={endDate}
              onChange={(event) => onEndDateChange(event.target.value)}
            />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-sm text-slate-600">
            <UsersIcon size={18} className="text-slate-400" />
            <select
              className="w-full bg-transparent outline-none"
              value={travelers}
              onChange={(event) => onTravelersChange(Number(event.target.value))}
            >
              {travelerOptions.map((count) => (
                <option key={count} value={count}>
                  {formatTravelerCount(language, count)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-sm text-slate-600">
            <SparkIcon size={18} className="text-slate-400" />
            <select
              className="w-full bg-transparent outline-none"
              value={tier}
              onChange={(event) => onTierChange(event.target.value as BudgetTier)}
            >
              {tierOptions.map((value) => (
                <option key={value} value={value}>
                  {formatTierForQuickSearch(language, value)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          type="button"
          onClick={onSearch}
          className="mt-2 inline-flex items-center justify-center gap-2 rounded-2xl bg-[rgb(var(--ink-900))] px-5 py-3 text-sm font-semibold text-white shadow-soft transition hover:translate-y-[-1px]"
        >
          {t('quickSearchButton')}
          <ArrowRightIcon size={16} />
        </button>
      </div>
    </div>
  )
}
