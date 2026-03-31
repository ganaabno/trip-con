import { useEffect, useMemo, useState } from 'react'
import { AlertBell } from './AlertBell'
import { LanguageToggle } from './LanguageToggle'
import { CompassIcon } from './icons'
import { getComparedTourIds, removeTourFromCompare, useCompareTours } from '../lib/compare'
import { getStoredAuthToken, upsertAlertSubscription } from '../lib/alerts'
import { useI18n } from '../lib/i18'

type ComparedTour = {
  id: string
  slug: string
  title: string
  subtitle: string | null
  imageUrl: string | null
  country: string
  destination: string
  region: string
  durationDays: number
  priceMnt: number
  popularityScore: number
  bookingCount: number
  searchCount: number
  trendScore: number
  tier: 'economy' | 'standard' | 'premium'
  interests: string[]
  availableDates: {
    from: string
    to: string
    next: string
  }
}

type CompareResponse = {
  tours: ComparedTour[]
  missingTourIds: string[]
}

const mntFormatter = new Intl.NumberFormat('en-US')
const formatMnt = (value: number) => `${mntFormatter.format(value)} MNT`

export const ComparePage = () => {
  const { t } = useI18n()
  const { tourIds } = useCompareTours()
  const [tours, setTours] = useState<ComparedTour[]>([])
  const [missingTourIds, setMissingTourIds] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')

  useEffect(() => {
    const ids = getComparedTourIds()
    if (ids.length < 2) {
      setTours([])
      setMissingTourIds([])
      return
    }

    let cancelled = false

    const loadComparedTours = async () => {
      setIsLoading(true)
      setStatusMessage('')

      try {
        const response = await fetch('/api/tours/compare', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ tourIds: ids }),
        })

        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`)
        }

        const payload = (await response.json()) as CompareResponse
        if (cancelled) {
          return
        }

        setTours(payload.tours)
        setMissingTourIds(payload.missingTourIds)
      } catch (error) {
        if (cancelled) {
          return
        }

        setStatusMessage(
          error instanceof Error ? error.message : t('compareLoadError'),
        )
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    void loadComparedTours()

    return () => {
      cancelled = true
    }
  }, [tourIds, t])

  const canCompare = tourIds.length >= 2

  const bestPriceTourId = useMemo(() => {
    if (tours.length === 0) {
      return null
    }

    return [...tours].sort((a, b) => a.priceMnt - b.priceMnt)[0]?.id ?? null
  }, [tours])

  const handleWatchTour = async (tour: ComparedTour) => {
    const token = getStoredAuthToken()
    if (!token) {
      setStatusMessage(t('alertWatchLogin'))
      return
    }

    const targetPriceMnt = Math.max(100_000, tour.priceMnt - 100_000)

    try {
      await upsertAlertSubscription(token, {
        tourId: tour.id,
        channels: ['in_app'],
        targetPriceMnt,
        notifyOnAvailability: true,
      })

      setStatusMessage(t('alertWatchSuccess'))
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : t('compareLoadError'))
    }
  }

  const removeTour = (tourId: string) => {
    removeTourFromCompare(tourId)
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_15%_8%,rgb(var(--sun-500)/0.2),transparent_38%),radial-gradient(circle_at_90%_0%,rgb(var(--brand-500)/0.2),transparent_35%),linear-gradient(180deg,rgb(var(--sand-50)),white)] px-6 py-8">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <a href="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[rgb(var(--brand-500))] text-white shadow-soft">
              <CompassIcon size={20} />
            </div>
            <div>
              <p className="text-xl font-semibold text-slate-900">TripCon</p>
              <p className="text-xs text-slate-500">{t('comparePageTitle')}</p>
            </div>
          </a>

          <div className="flex items-center gap-3">
            <AlertBell />
            <LanguageToggle />
            <a
              href="/"
              className="rounded-full border border-slate-300 bg-white/85 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400"
            >
              {t('chatPageBackHome')}
            </a>
          </div>
        </header>

        <main className="mt-8">
          <div className="rounded-3xl border border-white/80 bg-white/90 p-6 shadow-soft backdrop-blur">
            <h1 className="text-2xl font-semibold text-slate-900">{t('comparePageTitle')}</h1>
            <p className="mt-2 text-sm text-slate-600">{t('comparePageSubtitle')}</p>

            {statusMessage ? (
              <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                {statusMessage}
              </p>
            ) : null}

            {!canCompare ? (
              <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-700">
                <p>{t('compareNeedMore')}</p>
                <a
                  href="/"
                  className="mt-3 inline-flex rounded-full bg-[rgb(var(--ink-900))] px-4 py-2 text-xs font-semibold text-white"
                >
                  {t('compareBrowseTours')}
                </a>
              </div>
            ) : null}

            {missingTourIds.length > 0 ? (
              <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
                {t('compareMissingTours')}
              </p>
            ) : null}

            {isLoading ? (
              <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div
                    key={`compare-skeleton-${index}`}
                    className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-slate-100"
                  />
                ))}
              </div>
            ) : null}

            {!isLoading && tours.length > 0 ? (
              <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {tours.map((tour) => {
                  const pricePerDay = Math.round(tour.priceMnt / Math.max(tour.durationDays, 1))

                  return (
                    <article
                      key={tour.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4"
                    >
                      <img
                        src={tour.imageUrl ?? `https://picsum.photos/seed/${tour.slug}/900/600`}
                        alt={tour.title}
                        className="h-36 w-full rounded-xl object-cover"
                        loading="lazy"
                      />

                      <div className="mt-3 flex items-start justify-between gap-2">
                        <h2 className="text-sm font-semibold text-slate-900">{tour.title}</h2>
                        {bestPriceTourId === tour.id ? (
                          <span className="rounded-full bg-[rgb(var(--sea-100))] px-2 py-0.5 text-[10px] font-semibold text-[rgb(var(--brand-600))]">
                            {t('compareBestPrice')}
                          </span>
                        ) : null}
                      </div>

                      <p className="mt-1 text-xs text-slate-500">
                        {tour.destination}, {tour.country}
                      </p>

                      <div className="mt-3 space-y-1.5 text-xs text-slate-700">
                        <p>
                          <span className="font-semibold text-slate-900">{t('featuredFrom')}:</span>{' '}
                          {formatMnt(tour.priceMnt)}
                        </p>
                        <p>
                          <span className="font-semibold text-slate-900">{t('comparePricePerDay')}:</span>{' '}
                          {formatMnt(pricePerDay)}
                        </p>
                        <p>
                          <span className="font-semibold text-slate-900">{t('compareDuration')}:</span>{' '}
                          {tour.durationDays} {t('featuredDays')}
                        </p>
                        <p>
                          <span className="font-semibold text-slate-900">{t('compareNextDeparture')}:</span>{' '}
                          {tour.availableDates.next}
                        </p>
                        <p>
                          <span className="font-semibold text-slate-900">{t('fieldTier')}:</span>{' '}
                          {tour.tier}
                        </p>
                        <p>
                          <span className="font-semibold text-slate-900">{t('compareTrendScore')}:</span>{' '}
                          {Math.round(tour.trendScore * 100)}%
                        </p>
                      </div>

                      {tour.interests.length > 0 ? (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {tour.interests.slice(0, 4).map((interest) => (
                            <span
                              key={`${tour.id}-${interest}`}
                              className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                            >
                              {interest}
                            </span>
                          ))}
                        </div>
                      ) : null}

                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => removeTour(tour.id)}
                          className="rounded-full border border-slate-200 px-3 py-1 text-[11px] font-semibold text-slate-600"
                        >
                          {t('compareRemove')}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleWatchTour(tour)}
                          className="rounded-full bg-[rgb(var(--brand-500))] px-3 py-1 text-[11px] font-semibold text-white"
                        >
                          {t('alertWatchTour')}
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            ) : null}
          </div>
        </main>
      </div>
    </div>
  )
}
