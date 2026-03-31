import { ArrowRightIcon } from '../icons'
import { getHeroStats, useI18n } from '../../lib/i18'
import { QuickSearchCard } from './QuickSearchCard'
import type { BudgetTier } from './types'

type HeroSectionProps = {
  startDate: string
  endDate: string
  destination: string
  travelers: number
  tier: BudgetTier
  onDestinationChange: (value: string) => void
  onStartDateChange: (value: string) => void
  onEndDateChange: (value: string) => void
  onTravelersChange: (value: number) => void
  onTierChange: (value: BudgetTier) => void
  onSearch: () => void
}

export const HeroSection = ({
  startDate,
  endDate,
  destination,
  travelers,
  tier,
  onDestinationChange,
  onStartDateChange,
  onEndDateChange,
  onTravelersChange,
  onTierChange,
  onSearch,
}: HeroSectionProps) => {
  const { language, t } = useI18n()
  const stats = getHeroStats(language)

  const jumpToSection = (id: string) => {
    if (typeof document === 'undefined') {
      return
    }

    const section = document.getElementById(id)
    section?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section className="mx-auto grid max-w-6xl gap-12 px-6 pb-16 pt-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
      <div className="space-y-6 animate-[rise_0.8s_ease-out]">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.3em] text-slate-500">
          <span className="h-2 w-2 rounded-full bg-[rgb(var(--coral-500))]" />
          {t('heroEyebrow')}
        </p>
        <h1 className="text-4xl font-semibold text-slate-900 md:text-5xl lg:text-6xl">
          {t('heroTitle')}
        </h1>
        <p className="max-w-xl text-base text-slate-600 md:text-lg">
          {t('heroSubtitle')}
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onSearch}
            className="inline-flex items-center gap-2 rounded-full bg-[rgb(var(--brand-500))] px-6 py-3 text-sm font-semibold text-white shadow-soft transition hover:translate-y-[-1px]"
          >
            {t('heroButtonStartPlanning')}
            <ArrowRightIcon size={16} />
          </button>
          <button
            type="button"
            onClick={() => jumpToSection('tours')}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-6 py-3 text-sm font-semibold text-slate-700 backdrop-blur transition hover:border-slate-300"
          >
            {t('heroButtonExploreDeals')}
          </button>
        </div>
        <div className="grid gap-4 pt-4 sm:grid-cols-3">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-white/80 bg-white/70 px-4 py-4 text-left shadow-soft backdrop-blur"
            >
              <p className="text-2xl font-semibold text-slate-900">{stat.value}</p>
              <p className="text-xs text-slate-500">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-6 animate-[rise_1s_ease-out]">
        <QuickSearchCard
          destination={destination}
          startDate={startDate}
          endDate={endDate}
          travelers={travelers}
          tier={tier}
          onDestinationChange={onDestinationChange}
          onStartDateChange={onStartDateChange}
          onEndDateChange={onEndDateChange}
          onTravelersChange={onTravelersChange}
          onTierChange={onTierChange}
          onSearch={onSearch}
        />
        <div className="rounded-3xl border border-white/80 bg-[rgb(var(--ink-900))] p-6 text-white shadow-soft">
          <div className="flex items-center justify-between">
            <p className="text-sm text-white/70">{t('heroResponseTimeLabel')}</p>
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60">
              {t('heroLiveAgents')}
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold">{t('heroUnderFourMinutes')}</p>
          <p className="mt-2 text-sm text-white/70">
            {t('heroResponseTimeNote')}
          </p>
        </div>
      </div>
    </section>
  )
}
