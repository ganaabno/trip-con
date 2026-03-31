export type ChatIntent =
  | 'popular_tours'
  | 'budget_tours'
  | 'duration_tours'
  | 'destination_question'
  | 'small_talk'
  | 'general'

export type ResponseLanguage = 'en' | 'mn'

export type UserRole = 'user' | 'admin'

export type TourTier = 'economy' | 'standard' | 'premium'

export type ParsedUserInput = {
  intent: ChatIntent
  budgetMnt?: number
  durationDays?: number
  travelerCount?: number
  tierPreference?: TourTier
  interests: string[]
  destination?: string
  asksCheapest: boolean
  asksPopular: boolean
}

export type SessionContext = {
  budgetMnt?: number
  durationDays?: number
  travelerCount?: number
  tierPreference?: TourTier
  interests: string[]
  destination?: string
  startDate?: string
  endDate?: string
  travelerOrigin: string
  responseLanguage?: ResponseLanguage
}

export type TourRow = {
  id: string
  slug: string
  title: string
  subtitle: string | null
  image_url: string | null
  country: string
  destination: string
  region: string
  duration_days: number
  price_mnt: number
  popularity_score: number
  booking_count: number
  search_count: number
  trend_score: number
  tier: TourTier
  interests: string[]
  available_from: string
  available_to: string
  next_available: string
}

export type DestinationRow = {
  id: string
  slug: string
  name: string
  country: string
  summary: string
  best_season: string | null
  highlights: string[]
  average_budget_mnt: number | null
}

export type RecommendedTour = {
  id: string
  slug: string
  title: string
  tier: TourTier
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

export type Recommendation = {
  tour: RecommendedTour
  score: number
  reasons: string[]
}

export type AppUserRow = {
  id: string
  email: string
  password_hash: string
  role: UserRole
  display_name: string
}

export type AuthenticatedUser = {
  id: string
  email: string
  role: UserRole
  displayName: string
}
