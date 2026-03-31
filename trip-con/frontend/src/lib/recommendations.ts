import type { Tour, TourTier } from '../data/tours'

export type RecommendationPreferences = {
  budget: number
  startDate: string
  endDate: string
  tier: TourTier | 'any'
  tags: string[]
}

export type Recommendation = {
  tour: Tour
  score: number
  reasons: string[]
}

const parseDate = (value: string) => new Date(`${value}T00:00:00`)

const rangesOverlap = (
  start: Date,
  end: Date,
  availableStart: Date,
  availableEnd: Date,
) => start <= availableEnd && end >= availableStart

const tagMatches = (tour: Tour, tags: string[]) =>
  tags.filter((tag) => tour.tags.includes(tag)).length

const buildRecommendation = (
  tour: Tour,
  prefs: RecommendationPreferences,
  options: {
    withinBudget: boolean
    withinDates: boolean
  },
): Recommendation => {
  const matches = tagMatches(tour, prefs.tags)
  const priceDelta = Math.abs(tour.price - prefs.budget)
  const priceScore = 1 - Math.min(priceDelta / Math.max(prefs.budget, 1), 1)
  const tagScore = matches * 1.5
  const tierScore = prefs.tier === tour.tier ? 0.4 : 0
  const ratingScore = tour.rating / 5
  const score = priceScore + tagScore + tierScore + ratingScore

  const reasons: string[] = []
  reasons.push(options.withinBudget ? 'Within your budget' : 'Close to your budget')
  reasons.push(options.withinDates ? 'Available for your dates' : 'Closest seasonal match')
  if (matches > 0) {
    reasons.push(`Matches ${matches} preference${matches > 1 ? 's' : ''}`)
  }
  if (tour.rating >= 4.8) {
    reasons.push('Top rated by recent travelers')
  }

  return { tour, score, reasons }
}

export const getRecommendations = (
  tours: Tour[],
  prefs: RecommendationPreferences,
): Recommendation[] => {
  const start = parseDate(prefs.startDate)
  const end = parseDate(prefs.endDate)

  const withAvailability = tours.map((tour) => {
    const availableStart = parseDate(tour.availability.start)
    const availableEnd = parseDate(tour.availability.end)
    const withinDates = rangesOverlap(start, end, availableStart, availableEnd)
    const withinBudget = tour.price <= prefs.budget
    const tierMatch = prefs.tier === 'any' || prefs.tier === tour.tier
    return { tour, withinDates, withinBudget, tierMatch }
  })

  const primary = withAvailability.filter(
    (item) => item.withinDates && item.withinBudget && item.tierMatch,
  )

  const relaxedBudget = withAvailability.filter(
    (item) =>
      item.withinDates &&
      item.tierMatch &&
      item.tour.price <= prefs.budget * 1.15,
  )

  const relaxedDates = withAvailability.filter(
    (item) => item.tierMatch && item.tour.price <= prefs.budget * 1.15,
  )

  const selected =
    primary.length >= 3
      ? primary
      : relaxedBudget.length >= 3
        ? relaxedBudget
        : primary.length > 0
          ? [...primary, ...relaxedBudget]
          : relaxedDates

  return selected
    .map((item) =>
      buildRecommendation(item.tour, prefs, {
        withinBudget: item.withinBudget,
        withinDates: item.withinDates,
      }),
    )
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
}
