import { preferenceOptions, formatMnt, tierOptions, travelerOptions } from './config'
import {
  formatTierForTravelerProfile,
  formatTravelerCount,
  useI18n,
} from '../../lib/i18'
import type { BudgetTier } from './types'

type TravelerProfileCardProps = {
  budget: number
  destination: string
  startDate: string
  endDate: string
  travelers: number
  tier: BudgetTier
  selectedTags: string[]
  onBudgetChange: (value: number) => void
  onDestinationChange: (value: string) => void
  onStartDateChange: (value: string) => void
  onEndDateChange: (value: string) => void
  onTravelersChange: (value: number) => void
  onTierChange: (value: BudgetTier) => void
  onToggleTag: (tag: string) => void
}

export const TravelerProfileCard = ({
  budget,
  destination,
  startDate,
  endDate,
  travelers,
  tier,
  selectedTags,
  onBudgetChange,
  onDestinationChange,
  onStartDateChange,
  onEndDateChange,
  onTravelersChange,
  onTierChange,
  onToggleTag,
}: TravelerProfileCardProps) => {
  const { language, t } = useI18n()

  const getPreferenceLabel = (value: string) => {
    if (value === 'culture') {
      return t('interestCulture')
    }

    if (value === 'coastal') {
      return t('interestCoastal')
    }

    if (value === 'adventure') {
      return t('interestAdventure')
    }

    if (value === 'food') {
      return t('interestFood')
    }

    if (value === 'wellness') {
      return t('interestWellness')
    }

    if (value === 'nature') {
      return t('interestNature')
    }

    if (value === 'family') {
      return t('interestFamily')
    }

    return value
  }

  return (
    <div className="rounded-3xl border border-white/80 bg-white/80 p-6 shadow-soft backdrop-blur">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-slate-700">
          {t('travelerProfileTitle')}
        </p>
        <span className="rounded-full bg-[rgb(var(--brand-500)/0.16)] px-3 py-1 text-xs font-semibold text-[rgb(var(--brand-600))]">
          {t('travelerProfileSmartMatch')}
        </span>
      </div>
      <div className="mt-5 space-y-5">
        <div>
          <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
            {t('travelerBudgetPerPerson')}
          </label>
          <div className="mt-3 flex items-center gap-4">
            <input
              type="range"
              min={1_000_000}
              max={7_000_000}
              step={100_000}
              value={budget}
              onChange={(event) => onBudgetChange(Number(event.target.value))}
              className="w-full accent-[rgb(var(--brand-500))]"
            />
            <input
              type="number"
              min={1_000_000}
              max={7_000_000}
              step={100_000}
              value={budget}
              onChange={(event) => {
                const nextBudget = Number(event.target.value)
                if (Number.isFinite(nextBudget)) {
                  onBudgetChange(nextBudget)
                }
              }}
              className="w-36 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700"
            />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {t('travelerCurrentBudget')} {formatMnt(budget)} {t('travelerPerTraveler')}
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs uppercase tracking-[0.2em] text-slate-400 sm:col-span-2">
            {t('travelerPreferredDestination')}
            <input
              type="text"
              value={destination}
              onChange={(event) => onDestinationChange(event.target.value)}
              placeholder={t('travelerDestinationPlaceholder')}
              className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700"
            />
          </label>
          <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
            {t('travelerStartDate')}
            <input
              type="date"
              value={startDate}
              onChange={(event) => onStartDateChange(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700"
            />
          </label>
          <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
            {t('travelerEndDate')}
            <input
              type="date"
              value={endDate}
              onChange={(event) => onEndDateChange(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700"
            />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
            {t('travelerTravelers')}
            <select
              value={travelers}
              onChange={(event) => onTravelersChange(Number(event.target.value))}
              className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700"
            >
              {travelerOptions.map((count) => (
                <option key={count} value={count}>
                  {formatTravelerCount(language, count)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
            {t('travelerBudgetTier')}
            <select
              value={tier}
              onChange={(event) => onTierChange(event.target.value as BudgetTier)}
              className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700"
            >
              {tierOptions.map((value) => (
                <option key={value} value={value}>
                  {formatTierForTravelerProfile(language, value)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-400">
            {t('travelerPreferences')}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {preferenceOptions.map((option) => {
              const active = selectedTags.includes(option.value)
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => onToggleTag(option.value)}
                  className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${
                    active
                      ? 'border-transparent bg-[rgb(var(--brand-500))] text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {getPreferenceLabel(option.value)}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
