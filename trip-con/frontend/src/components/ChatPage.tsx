import { useState } from 'react'
import { AlertBell } from './AlertBell'
import { ChatAssistant } from './ChatAssistant'
import { CompareBar } from './CompareBar'
import { LanguageToggle } from './LanguageToggle'
import { CompassIcon } from './icons'
import { buildPlannerContextPrompt, useI18n } from '../lib/i18'

type BudgetTier = 'any' | 'economy' | 'standard' | 'premium'

const preferenceTags = [
  { value: 'coastal', key: 'interestCoastal' },
  { value: 'culture', key: 'interestCulture' },
  { value: 'adventure', key: 'interestAdventure' },
  { value: 'food', key: 'interestFood' },
  { value: 'wellness', key: 'interestWellness' },
  { value: 'nature', key: 'interestNature' },
] as const

export const ChatPage = () => {
  const { language, t } = useI18n()
  const [budget, setBudget] = useState(3_000_000)
  const [destination, setDestination] = useState('')
  const [startDate, setStartDate] = useState('2026-06-12')
  const [endDate, setEndDate] = useState('2026-06-18')
  const [travelers, setTravelers] = useState(2)
  const [tier, setTier] = useState<BudgetTier>('any')
  const [selectedTags, setSelectedTags] = useState<string[]>(['coastal', 'food'])
  const [prefilledMessage, setPrefilledMessage] = useState<string>()
  const [prefilledMessageKey, setPrefilledMessageKey] = useState(0)

  const toggleTag = (tag: string) => {
    setSelectedTags((current) =>
      current.includes(tag)
        ? current.filter((item) => item !== tag)
        : [...current, tag],
    )
  }

  const triggerPlannerPrompt = () => {
    const message = buildPlannerContextPrompt(language, {
      destination,
      tier,
      travelers,
      budgetMnt: budget,
      startDate,
      endDate,
      interests: selectedTags,
    })

    setPrefilledMessage(message)
    setPrefilledMessageKey((current) => current + 1)
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_15%_8%,rgb(var(--sun-500)/0.24),transparent_38%),radial-gradient(circle_at_90%_0%,rgb(var(--brand-500)/0.22),transparent_35%),linear-gradient(180deg,rgb(var(--sand-50)),white)] px-6 py-8">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <a href="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[rgb(var(--brand-500))] text-white shadow-soft">
              <CompassIcon size={20} />
            </div>
            <div>
              <p className="text-xl font-semibold text-slate-900">TripCon</p>
              <p className="text-xs text-slate-500">{t('chatPageWorkspaceLabel')}</p>
            </div>
          </a>

          <div className="flex items-center gap-3">
            <AlertBell />
            <a
              href="/compare"
              className="rounded-full border border-slate-300 bg-white/85 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400"
            >
              {t('compareBarOpen')}
            </a>
            <LanguageToggle />
            <a
              href="/"
              className="rounded-full border border-slate-300 bg-white/85 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400"
            >
              {t('chatPageBackHome')}
            </a>
          </div>
        </header>

        <main className="mt-8 grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <section className="rounded-3xl border border-white/80 bg-white/88 p-5 shadow-soft backdrop-blur">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              {t('chatPageTripContext')}
            </p>
            <h1 className="mt-2 text-2xl font-semibold text-slate-900">
              {t('chatPagePlanSettings')}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {t('chatPagePlanSettingsDescription')}
            </p>

            <div className="mt-5 space-y-4">
              <label className="block text-sm font-medium text-slate-700">
                {t('fieldDestination')}
                <input
                  value={destination}
                  onChange={(event) => setDestination(event.target.value)}
                  placeholder={t('fieldDestinationPlaceholder')}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-[rgb(var(--brand-500))]"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700">
                {t('fieldBudgetMnt')}
                <input
                  type="number"
                  min={300000}
                  max={10000000}
                  step={100000}
                  value={budget}
                  onChange={(event) => setBudget(Number(event.target.value) || 0)}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-[rgb(var(--brand-500))]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm font-medium text-slate-700">
                  {t('fieldStart')}
                  <input
                    type="date"
                    value={startDate}
                    onChange={(event) => setStartDate(event.target.value)}
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-[rgb(var(--brand-500))]"
                  />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  {t('fieldEnd')}
                  <input
                    type="date"
                    value={endDate}
                    onChange={(event) => setEndDate(event.target.value)}
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-[rgb(var(--brand-500))]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm font-medium text-slate-700">
                  {t('fieldTravelers')}
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={travelers}
                    onChange={(event) =>
                      setTravelers(Math.max(1, Math.min(20, Number(event.target.value) || 1)))
                    }
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-[rgb(var(--brand-500))]"
                  />
                </label>

                <label className="block text-sm font-medium text-slate-700">
                  {t('fieldTier')}
                  <select
                    value={tier}
                    onChange={(event) => setTier(event.target.value as BudgetTier)}
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-[rgb(var(--brand-500))]"
                  >
                    <option value="any">{t('tierAny')}</option>
                    <option value="economy">{t('tierEconomy')}</option>
                    <option value="standard">{t('tierStandard')}</option>
                    <option value="premium">{t('tierPremium')}</option>
                  </select>
                </label>
              </div>

              <div>
                <p className="text-sm font-medium text-slate-700">{t('fieldInterests')}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {preferenceTags.map((tag) => {
                    const isActive = selectedTags.includes(tag.value)

                    return (
                      <button
                        key={tag.value}
                        type="button"
                        onClick={() => toggleTag(tag.value)}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                          isActive
                            ? 'border-transparent bg-[rgb(var(--sea-100))] text-[rgb(var(--brand-600))]'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        {t(tag.key)}
                      </button>
                    )
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={triggerPlannerPrompt}
                className="w-full rounded-xl bg-[rgb(var(--ink-900))] px-4 py-3 text-sm font-semibold text-white transition hover:translate-y-[-1px]"
              >
                {t('chatPageSendContextToChat')}
              </button>
            </div>
          </section>

          <section className="min-w-0">
            <ChatAssistant
              variant="page"
              context={{
                budgetMnt: budget,
                destination,
                startDate,
                endDate,
                travelerCount: travelers,
                tierPreference: tier === 'any' ? undefined : tier,
                interests: selectedTags,
              }}
              prefilledMessage={prefilledMessage}
              prefilledMessageKey={prefilledMessageKey}
            />
          </section>
        </main>
      </div>
      <CompareBar />
    </div>
  )
}
