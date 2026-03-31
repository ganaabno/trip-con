import { dbQuery } from './db'
import type {
  DestinationRow,
  Recommendation,
  RecommendedTour,
  TourRow,
  TourTier,
} from './types'

type RecommendationCriteria = {
  budgetMnt?: number
  durationDays?: number
  travelerCount?: number
  tier?: TourTier
  interests?: string[]
  destination?: string
  startDate?: string
  endDate?: string
  limit?: number
  prioritizePopular?: boolean
  prioritizeCheapest?: boolean
}

type ScoredRecommendation = {
  recommendation: Recommendation
  strictBudgetMatch: boolean
  strictDurationMatch: boolean
  relaxedBudgetMatch: boolean
  relaxedDurationMatch: boolean
  strictDateMatch: boolean
  relaxedDateMatch: boolean
  tierMatch: boolean
}

const RELAXED_BUDGET_FACTOR = 1.15
const RELAXED_DATE_WINDOW_DAYS = 21

const INTEREST_SYNONYMS: Record<string, string[]> = {
  beach: ['beach', 'coastal', 'coast', 'island', 'sea', 'seaside'],
  culture: ['culture', 'heritage', 'history', 'museum', 'temple'],
  adventure: ['adventure', 'hiking', 'hike', 'trek', 'mountain'],
  food: ['food', 'culinary', 'restaurant', 'street food', 'wine', 'seafood'],
  wellness: ['wellness', 'spa', 'relax', 'retreat'],
  nature: ['nature', 'scenic', 'waterfall', 'lake', 'wildlife'],
  shopping: ['shopping', 'market', 'mall'],
  nightlife: ['nightlife', 'party', 'night market'],
  family: ['family', 'kids', 'children'],
  city: ['city', 'urban'],
}

const synonymToCanonical = new Map<string, string>(
  Object.entries(INTEREST_SYNONYMS).flatMap(([canonical, synonyms]) =>
    synonyms.map((synonym) => [synonym, canonical] as const),
  ),
)

const normalizeInterest = (value: string) => {
  const normalized = value.toLowerCase().trim()
  if (!normalized) {
    return ''
  }

  return synonymToCanonical.get(normalized) ?? normalized
}

const normalizeInterests = (values: string[] = []) =>
  [...new Set(values.map(normalizeInterest).filter(Boolean))]

const clamp = (value: number, min = 0, max = 1) =>
  Math.max(min, Math.min(value, max))

const parseDate = (value?: string) => {
  if (!value) {
    return null
  }

  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) {
    return null
  }

  return date
}

const rangesOverlap = (
  start: Date,
  end: Date,
  availableStart: Date,
  availableEnd: Date,
) => start <= availableEnd && end >= availableStart

const getRangeDistanceDays = (
  start: Date,
  end: Date,
  availableStart: Date,
  availableEnd: Date,
) => {
  if (rangesOverlap(start, end, availableStart, availableEnd)) {
    return 0
  }

  if (end < availableStart) {
    return Math.round((availableStart.getTime() - end.getTime()) / 86_400_000)
  }

  return Math.round((start.getTime() - availableEnd.getTime()) / 86_400_000)
}

const getTravelerFit = (travelerCount: number | undefined, tier: TourTier) => {
  if (!travelerCount) {
    return 0.75
  }

  if (travelerCount >= 5) {
    return tier === 'economy' ? 0.7 : 1
  }

  if (travelerCount >= 3) {
    return tier === 'premium' ? 0.9 : 1
  }

  if (travelerCount === 1) {
    return tier === 'premium' ? 0.82 : 1
  }

  return 0.95
}

const uniqueById = (items: ScoredRecommendation[]) => {
  const map = new Map<string, ScoredRecommendation>()

  for (const item of items) {
    if (!map.has(item.recommendation.tour.id)) {
      map.set(item.recommendation.tour.id, item)
    }
  }

  return [...map.values()]
}

const sortBucket = (
  items: ScoredRecommendation[],
  criteria: RecommendationCriteria,
) => {
  const sorted = [...items]

  if (criteria.prioritizeCheapest) {
    return sorted.sort(
      (a, b) =>
        a.recommendation.tour.priceMnt - b.recommendation.tour.priceMnt ||
        b.recommendation.score - a.recommendation.score,
    )
  }

  if (criteria.prioritizePopular) {
    return sorted.sort(
      (a, b) =>
        b.recommendation.tour.popularityScore -
          a.recommendation.tour.popularityScore ||
        b.recommendation.score - a.recommendation.score,
    )
  }

  return sorted.sort((a, b) => b.recommendation.score - a.recommendation.score)
}

const mapTour = (row: TourRow): RecommendedTour => ({
  id: row.id,
  slug: row.slug,
  title: row.title,
  tier: row.tier,
  country: row.country,
  destination: row.destination,
  imageUrl: row.image_url,
  durationDays: row.duration_days,
  priceMnt: row.price_mnt,
  popularityScore: row.trend_score,
  availableDates: {
    from: row.available_from,
    to: row.available_to,
    next: row.next_available,
  },
})

const fetchTours = async (criteria: RecommendationCriteria): Promise<TourRow[]> => {
  const selectClause = `
    select
      id,
      slug,
      title,
      subtitle,
      image_url,
      country,
      destination,
      region,
      duration_days,
      price_mnt,
      popularity_score::float8 as popularity_score,
      booking_count,
      search_count,
      trend_score::float8 as trend_score,
      tier,
      interests,
      available_from::text,
      available_to::text,
      next_available::text
    from public.tours
  `

  const filters: string[] = []
  const params: unknown[] = []

  if (criteria.destination) {
    params.push(`%${criteria.destination.toLowerCase()}%`)
    const index = params.length
    filters.push(`(lower(destination) like $${index} or lower(country) like $${index})`)
  }

  if (criteria.tier) {
    params.push(criteria.tier)
    filters.push(`tier = $${params.length}`)
  }

  const whereClause = filters.length ? ` where ${filters.join(' and ')}` : ''

  return dbQuery<TourRow>(
    `${selectClause}${whereClause} order by trend_score desc, booking_count desc, search_count desc`,
    params,
  )
}

const buildScoredRecommendation = (
  tour: TourRow,
  maxPopularity: number,
  criteria: RecommendationCriteria,
): ScoredRecommendation => {
  const budget = criteria.budgetMnt
  const duration = criteria.durationDays
  const interests = normalizeInterests(criteria.interests)
  const tourInterestSet = new Set(normalizeInterests(tour.interests))
  const relaxedBudgetLimit = budget
    ? Math.round(budget * RELAXED_BUDGET_FACTOR)
    : undefined

  const requestedStart = parseDate(criteria.startDate)
  const requestedEnd = parseDate(criteria.endDate)
  const availableStart = parseDate(tour.available_from)
  const availableEnd = parseDate(tour.available_to)
  const hasDateCriteria = Boolean(
    requestedStart && requestedEnd && availableStart && availableEnd,
  )

  const strictBudgetMatch = budget ? tour.price_mnt <= budget : true
  const strictDurationMatch = duration
    ? Math.abs(tour.duration_days - duration) <= 1
    : true
  const relaxedBudgetMatch = budget
    ? tour.price_mnt <= (relaxedBudgetLimit ?? budget)
    : true
  const relaxedDurationMatch = duration
    ? Math.abs(tour.duration_days - duration) <= 2
    : true

  const strictDateMatch = hasDateCriteria
    ? rangesOverlap(requestedStart!, requestedEnd!, availableStart!, availableEnd!)
    : true

  const dateDistanceDays = hasDateCriteria
    ? getRangeDistanceDays(
        requestedStart!,
        requestedEnd!,
        availableStart!,
        availableEnd!,
      )
    : 0

  const relaxedDateMatch = hasDateCriteria
    ? strictDateMatch || dateDistanceDays <= RELAXED_DATE_WINDOW_DAYS
    : true

  const tierMatch = criteria.tier ? tour.tier === criteria.tier : true

  const budgetFit = budget
    ? clamp(1 - Math.abs(tour.price_mnt - budget) / Math.max(budget, 1))
    : 0.65
  const durationFit = duration
    ? clamp(1 - Math.abs(tour.duration_days - duration) / Math.max(duration, 1))
    : 0.65
  const dateFit = hasDateCriteria
    ? strictDateMatch
      ? 1
      : clamp(1 - dateDistanceDays / RELAXED_DATE_WINDOW_DAYS)
    : 0.7

  const interestMatches = interests.filter((interest) =>
    tourInterestSet.has(interest),
  ).length
  const interestFit = interests.length > 0 ? interestMatches / interests.length : 0.6
  const popularityFit = clamp(tour.trend_score / Math.max(maxPopularity, 0.01))
  const travelerFit = getTravelerFit(criteria.travelerCount, tour.tier)
  const tierFit = criteria.tier ? (tierMatch ? 1 : 0) : 0.7

  const score =
    budgetFit * 0.28 +
    durationFit * 0.2 +
    dateFit * 0.16 +
    interestFit * 0.18 +
    popularityFit * 0.1 +
    travelerFit * 0.04 +
    tierFit * 0.04

  const reasons: string[] = []
  if (budget) {
    if (strictBudgetMatch) {
      reasons.push('Within your budget')
    } else if (relaxedBudgetMatch) {
      reasons.push('Slightly above your budget')
    }
  }

  if (duration) {
    reasons.push(
      strictDurationMatch
        ? `Fits your ${duration}-day window`
        : `Close to your ${duration}-day window`,
    )
  }

  if (hasDateCriteria) {
    if (strictDateMatch) {
      reasons.push('Available for your selected dates')
    } else if (relaxedDateMatch) {
      reasons.push(`Closest next availability is ${tour.next_available}`)
    }
  }

  if (criteria.tier && tierMatch) {
    reasons.push(`Matches your ${criteria.tier} tier preference`)
  }

  if (interestMatches > 0) {
    reasons.push(
      `Matches ${interestMatches} travel preference${interestMatches > 1 ? 's' : ''}`,
    )
  }

  if (criteria.travelerCount && criteria.travelerCount >= 4 && tour.tier !== 'economy') {
    reasons.push('Comfortable fit for group travel')
  }

  if (popularityFit >= 0.75) {
    reasons.push('Trending among Mongolian travelers')
  }

  if (reasons.length === 0) {
    reasons.push('Balanced option for your plan')
  }

  return {
    recommendation: {
      tour: mapTour(tour),
      score,
      reasons,
    },
    strictBudgetMatch,
    strictDurationMatch,
    relaxedBudgetMatch,
    relaxedDurationMatch,
    strictDateMatch,
    relaxedDateMatch,
    tierMatch,
  }
}

export const getPopularTours = async (limit = 4): Promise<Recommendation[]> => {
  const rows = await dbQuery<TourRow>(
    `
      select
        id,
        slug,
        title,
        subtitle,
        image_url,
        country,
        destination,
        region,
        duration_days,
        price_mnt,
        popularity_score::float8 as popularity_score,
        booking_count,
        search_count,
        trend_score::float8 as trend_score,
        tier,
        interests,
        available_from::text,
        available_to::text,
        next_available::text
      from public.tours
      order by trend_score desc, booking_count desc, search_count desc
      limit $1
    `,
    [limit],
  )

  return rows.map((row) => ({
    tour: mapTour(row),
    score: row.trend_score,
    reasons: ['Most searched recently', 'Strong booking trend in Mongolia'],
  }))
}

export const getRecommendedTours = async (
  criteria: RecommendationCriteria,
): Promise<Recommendation[]> => {
  const tours = await fetchTours(criteria)
  if (!tours.length) {
    return []
  }

  const maxPopularity = Math.max(...tours.map((tour) => tour.trend_score), 1)
  const scored = tours
    .map((tour) => buildScoredRecommendation(tour, maxPopularity, criteria))
    .sort((a, b) => b.recommendation.score - a.recommendation.score)

  const limit = criteria.limit ?? 4
  const hasConstraint = Boolean(
    criteria.budgetMnt ||
      criteria.durationDays ||
      criteria.startDate ||
      criteria.endDate ||
      criteria.tier ||
      (criteria.interests && criteria.interests.length > 0) ||
      criteria.destination,
  )

  const strictMatches = scored.filter(
    (item) =>
      item.strictBudgetMatch &&
      item.strictDurationMatch &&
      item.strictDateMatch &&
      item.tierMatch,
  )

  const relaxedMatches = scored.filter(
    (item) =>
      item.relaxedBudgetMatch &&
      item.relaxedDurationMatch &&
      item.relaxedDateMatch &&
      item.tierMatch,
  )

  const merged = uniqueById([
    ...sortBucket(strictMatches, criteria),
    ...sortBucket(relaxedMatches, criteria),
    ...(hasConstraint ? [] : sortBucket(scored, criteria)),
  ])

  const fallbackPool = merged.length > 0 ? merged : sortBucket(scored, criteria)
  return fallbackPool.slice(0, limit).map((item) => item.recommendation)
}

export const getDestinationInfo = async (
  destination: string,
): Promise<DestinationRow | null> => {
  const rows = await dbQuery<DestinationRow>(
    `
      select
        id,
        slug,
        name,
        country,
        summary,
        best_season,
        highlights,
        average_budget_mnt
      from public.destinations
      where lower(name) like $1
        or lower(slug) like $1
        or lower(country) like $1
      order by case when lower(name) = $2 then 0 else 1 end
      limit 1
    `,
    [`%${destination.toLowerCase()}%`, destination.toLowerCase()],
  )

  return rows[0] ?? null
}

export const getKnownDestinations = async (): Promise<string[]> => {
  const rows = await dbQuery<{ name: string }>(
    `select distinct name from public.destinations order by name asc`,
  )

  return rows.map((row) => row.name)
}
