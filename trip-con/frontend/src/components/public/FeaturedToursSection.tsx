import { useCallback, useEffect, useState } from 'react'
import { getStoredAuthToken, upsertAlertSubscription } from '../../lib/alerts'
import { useCompareTours } from '../../lib/compare'
import { formatDate } from '../../lib/format'
import { useI18n } from '../../lib/i18'
import { getTourImageUrl } from '../../lib/tourImages'
import { SectionHeading } from '../SectionHeading'
import { ArrowRightIcon } from '../icons'

type PopularTour = {
  id: string
  slug: string
  title: string
  country: string
  destination: string
  imageUrl: string | null
  durationDays: number
  priceMnt: number
  popularityScore: number
  availableDates: {
    from: string
    to: string
    next: string
  }
}

type PopularRecommendation = {
  tour: PopularTour
  reasons: string[]
}

type PopularToursResponse = {
  recommendations: PopularRecommendation[]
}

const mntFormatter = new Intl.NumberFormat('en-US')
const formatMnt = (value: number) => `${mntFormatter.format(value)} MNT`

export const FeaturedToursSection = () => {
  const { t } = useI18n()
  const { tourIds, toggleTourInCompare } = useCompareTours()
  const [tours, setTours] = useState<PopularRecommendation[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionMessage, setActionMessage] = useState('')

  const loadTours = useCallback(async () => {
    setLoadError('')
    setIsLoading(true)

    try {
      const response = await fetch('/api/tours/popular?limit=6')

      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`)
      }

      const payload = (await response.json()) as PopularToursResponse
      setTours(payload.recommendations)
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : t('featuredLoadErrorPrefix'))
      setTours([])
    } finally {
      setIsLoading(false)
    }
  }, [t])

  useEffect(() => {
    void loadTours()
  }, [loadTours])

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
    <section id="tours" className="mx-auto max-w-6xl px-6 py-16">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <SectionHeading
          eyebrow={t('featuredEyebrow')}
          title={t('featuredTitle')}
          subtitle={t('featuredSubtitle')}
        />
        <button
          type="button"
          onClick={() => void loadTours()}
          disabled={isLoading}
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-5 py-2 text-sm font-semibold text-slate-700 shadow-soft transition hover:border-slate-300 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? t('featuredRefreshing') : t('featuredRefresh')}
          <ArrowRightIcon size={16} />
        </button>
      </div>

      {loadError ? (
        <div className="mt-8 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {t('featuredLoadErrorPrefix')} {loadError}
        </div>
      ) : null}

      {actionMessage ? (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
          {actionMessage}
        </div>
      ) : null}

      <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {isLoading
          ? Array.from({ length: 6 }).map((_, index) => (
              <article
                key={`tour-skeleton-${index}`}
                className="overflow-hidden rounded-2xl border border-white/80 bg-white/80 shadow-soft"
              >
                <div className="h-40 animate-pulse bg-slate-200" />
                <div className="space-y-3 p-5">
                  <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
                  <div className="h-6 w-3/4 animate-pulse rounded bg-slate-200" />
                  <div className="h-4 w-1/2 animate-pulse rounded bg-slate-200" />
                </div>
              </article>
            ))
          : tours.map((item) => {
              const imageUrl = getTourImageUrl(item.tour)
              const isCompared = tourIds.includes(item.tour.id)

              return (
                <article
                  key={item.tour.id}
                  className="group overflow-hidden rounded-2xl border border-white/80 bg-white/90 shadow-soft backdrop-blur"
                >
                  <img
                    src={imageUrl}
                    alt={item.tour.title}
                    className="h-44 w-full object-cover transition duration-500 group-hover:scale-[1.02]"
                    loading="lazy"
                  />
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-3 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                      <span>{item.tour.destination}</span>
                      <span>
                        {item.tour.durationDays} {t('featuredDays')}
                      </span>
                    </div>

                    <h3 className="mt-3 text-xl font-semibold text-slate-900">
                      {item.tour.title}
                    </h3>

                    <p className="mt-2 text-sm text-slate-500">
                      {item.tour.destination}, {item.tour.country} · {t('featuredNext')}{' '}
                      {formatDate(item.tour.availableDates.next)}
                    </p>

                    {item.reasons.length ? (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {item.reasons.slice(0, 2).map((reason) => (
                          <span
                            key={reason}
                            className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-600"
                          >
                            {reason}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    <div className="mt-5 flex items-center justify-between">
                      <span className="text-xs uppercase tracking-[0.2em] text-slate-400">
                        {t('featuredFrom')}
                      </span>
                      <span className="text-lg font-semibold text-slate-900">
                        {formatMnt(item.tour.priceMnt)}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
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
                  </div>
                </article>
              )
            })}
      </div>
    </section>
  )
}
