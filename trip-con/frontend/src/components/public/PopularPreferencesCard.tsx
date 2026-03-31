import { useEffect, useMemo, useState } from 'react'
import { getStoredAuthToken, upsertAlertSubscription } from '../../lib/alerts'
import { useCompareTours } from '../../lib/compare'
import { formatDate } from '../../lib/format'
import { useI18n } from '../../lib/i18'
import { getTourImageUrl } from '../../lib/tourImages'
import type { BudgetTier } from './types'

type RecommendedTour = {
  id: string
  slug: string
  title: string
  tier: 'economy' | 'standard' | 'premium'
  country: string
  destination: string
  imageUrl: string | null
  durationDays: number
  priceMnt: number
  availableDates: {
    next: string
  }
}

type Recommendation = {
  tour: RecommendedTour
  score: number
  reasons: string[]
}

type DiscoverResponse = {
  recommendations: Recommendation[]
  usedPopularFallback: boolean
}

type PopularPreferencesCardProps = {
  selectedTags: string[]
  budget: number
  destination: string
  startDate: string
  endDate: string
  travelers: number
  tier: BudgetTier
}

const mntFormatter = new Intl.NumberFormat('en-US')
const formatMnt = (value: number) => `${mntFormatter.format(value)} MNT`

export const PopularPreferencesCard = ({
  selectedTags,
  budget,
  destination,
  startDate,
  endDate,
  travelers,
  tier,
}: PopularPreferencesCardProps) => {
  const { t } = useI18n()
  const { tourIds, toggleTourInCompare } = useCompareTours()
  const [recommendations, setRecommendations] = useState<Recommendation[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [usedPopularFallback, setUsedPopularFallback] = useState(false)
  const [actionMessage, setActionMessage] = useState('')

  const requestKey = useMemo(
    () =>
      JSON.stringify({
        selectedTags,
        budget,
        destination,
        startDate,
        endDate,
        travelers,
        tier,
      }),
    [selectedTags, budget, destination, startDate, endDate, travelers, tier],
  )

  useEffect(() => {
    const controller = new AbortController()

    const loadRecommendations = async () => {
      setIsLoading(true)
      setLoadError('')

      try {
        const response = await fetch('/api/recommendations/discover', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            limit: 3,
            context: {
              budgetMnt: budget,
              destination: destination.trim() || undefined,
              startDate,
              endDate,
              travelerCount: travelers,
              tierPreference: tier === 'any' ? undefined : tier,
              interests: selectedTags,
            },
          }),
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`)
        }

        const payload = (await response.json()) as DiscoverResponse
        setRecommendations(payload.recommendations)
        setUsedPopularFallback(payload.usedPopularFallback)
      } catch (error) {
        if (controller.signal.aborted) {
          return
        }

        setLoadError(
          error instanceof Error
            ? error.message
            : t('popularPreferencesErrorPrefix'),
        )
        setRecommendations([])
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    void loadRecommendations()

    return () => {
      controller.abort()
    }
  }, [
    requestKey,
    selectedTags,
    budget,
    destination,
    startDate,
    endDate,
    travelers,
    tier,
    t,
  ])

  const localizeTag = (value: string) => {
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

  const handleToggleCompare = (tourId: string) => {
    const result = toggleTourInCompare(tourId)

    if (result.full) {
      setActionMessage(t('compareLimitReached'))
      return
    }

    setActionMessage('')
  }

  const handleWatchTour = async (tourId: string, priceMnt: number) => {
    const token = getStoredAuthToken()

    if (!token) {
      setActionMessage(t('alertWatchLogin'))
      return
    }

    try {
      await upsertAlertSubscription(token, {
        tourId,
        channels: ['in_app'],
        targetPriceMnt: Math.max(100_000, priceMnt - 100_000),
        notifyOnAvailability: true,
      })
      setActionMessage(t('alertWatchSuccess'))
    } catch (error) {
      setActionMessage(error instanceof Error ? error.message : t('alertLoadError'))
    }
  }

  return (
    <div className="rounded-3xl border border-white/80 bg-white/80 p-6 shadow-soft backdrop-blur">
      <p className="text-sm font-semibold text-slate-900">{t('popularPreferencesTitle')}</p>
      <p className="mt-1 text-xs text-slate-500">
        {usedPopularFallback
          ? t('popularPreferencesFallback')
          : `${t('popularPreferencesBestValuePrefix')} ${
              selectedTags.map((tag) => localizeTag(tag)).join(', ') ||
              t('popularPreferencesAllStyles')
            }`}
      </p>

      {loadError ? (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {t('popularPreferencesErrorPrefix')} {loadError}
        </div>
      ) : null}

      {actionMessage ? (
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
          {actionMessage}
        </div>
      ) : null}

      <div className="mt-4 grid gap-4">
        {isLoading
          ? Array.from({ length: 3 }).map((_, index) => (
              <div
                key={`preference-skeleton-${index}`}
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 animate-pulse rounded-xl bg-slate-200" />
                  <div className="space-y-2">
                    <div className="h-3 w-24 animate-pulse rounded bg-slate-200" />
                    <div className="h-3 w-32 animate-pulse rounded bg-slate-200" />
                  </div>
                </div>
                <div className="h-3 w-16 animate-pulse rounded bg-slate-200" />
              </div>
            ))
          : recommendations.map((item) => (
              <div
                key={item.tour.id}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-3"
              >
                {(() => {
                  const isCompared = tourIds.includes(item.tour.id)

                  return (
                    <>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={getTourImageUrl(item.tour)}
                      alt={item.tour.title}
                      className="h-11 w-11 rounded-xl object-cover"
                      loading="lazy"
                    />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{item.tour.title}</p>
                      <p className="text-xs text-slate-500">
                        {item.tour.destination}, {item.tour.country} · {item.tour.durationDays}{' '}
                        {t('featuredDays')}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-slate-900">
                      {formatMnt(item.tour.priceMnt)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {t('featuredNext')} {formatDate(item.tour.availableDates.next)}
                    </p>
                  </div>
                </div>

                {item.reasons.length ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {item.reasons.slice(0, 2).map((reason) => (
                      <span
                        key={reason}
                        className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600"
                      >
                        {reason}
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleCompare(item.tour.id)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                      isCompared
                        ? 'border-transparent bg-[rgb(var(--sea-100))] text-[rgb(var(--brand-600))]'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {isCompared ? t('buttonCompared') : t('buttonCompare')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleWatchTour(item.tour.id, item.tour.priceMnt)}
                    className="rounded-full border border-slate-200 px-3 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-slate-300"
                  >
                    {t('alertWatchTour')}
                  </button>
                </div>
                    </>
                  )
                })()}
              </div>
            ))}
      </div>
    </div>
  )
}
