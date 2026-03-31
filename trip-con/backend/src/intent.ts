import type { ChatIntent, ParsedUserInput, TourTier } from './types'

const INTEREST_KEYWORDS: Record<string, string[]> = {
  beach: ['beach', 'coast', 'coastal', 'island', 'sea', 'seaside'],
  culture: ['culture', 'heritage', 'history', 'museum', 'temple', 'old town'],
  adventure: ['adventure', 'hiking', 'hike', 'trek', 'mountain', 'trail'],
  food: ['food', 'culinary', 'restaurant', 'wine', 'street food', 'seafood'],
  wellness: ['wellness', 'spa', 'relax', 'retreat', 'massage'],
  nature: ['nature', 'scenic', 'waterfall', 'lake', 'wildlife', 'forest'],
  shopping: ['shopping', 'market', 'mall', 'outlet'],
  nightlife: ['nightlife', 'party', 'night market', 'club'],
  family: ['family', 'kids', 'children', 'kid friendly'],
}

const DESTINATION_ALIASES: Record<string, string[]> = {
  Hainan: ['hainan'],
  Phuket: ['phuket'],
  Seoul: ['seoul'],
  Tokyo: ['tokyo'],
  Beijing: ['beijing'],
  Bali: ['bali'],
  Singapore: ['singapore'],
  Dubai: ['dubai'],
  Vladivostok: ['vladivostok'],
  'Hong Kong': ['hong kong', 'hongkong'],
}

const POPULAR_KEYWORDS = ['popular', 'trending', 'trend', 'hot', 'most booked']
const CHEAP_KEYWORDS = [
  'cheap',
  'cheapest',
  'budget',
  'affordable',
  'lowest price',
  'least expensive',
  'low budget',
  'low cost',
  'small budget',
  'economy',
]
const DESTINATION_QUESTION_KEYWORDS = [
  'tell me about',
  'information about',
  'what is',
  'about',
  'weather in',
  'when to go',
  'best time',
]

const SMALL_TALK_KEYWORDS = [
  'hello',
  'hi',
  'hey',
  'yo',
  'how are you',
  'good morning',
  'good evening',
  'thanks',
  'thank you',
  'awesome',
  'cool',
]

const TRAVEL_SIGNAL_KEYWORDS = [
  'tour',
  'trip',
  'travel',
  'vacation',
  'holiday',
  'itinerary',
  'destination',
  'budget',
  'book',
  'booking',
  'flight',
  'hotel',
  'days',
  'nights',
  'weeks',
  'travelers',
  'travellers',
  'people',
  'adults',
]

const PLAN_ADJUSTMENT_KEYWORDS = [
  'change',
  'switch',
  'instead',
  'update',
  'increase',
  'decrease',
  'raise',
  'lower',
  'more',
  'less',
]

const extractBudgetMnt = (message: string): number | undefined => {
  const normalized = message.toLowerCase()
  const hasBudgetSignal = /(budget|price|cost|cheap|affordable|mnt|₮|төгрөг)/.test(
    normalized,
  )

  const millionMatch = normalized.match(
    /(\d+(?:[.,]\d+)?)\s*(million|m|сая)\b/,
  )
  if (millionMatch?.[1]) {
    return Math.round(Number(millionMatch[1].replace(',', '.')) * 1_000_000)
  }

  const explicitMntMatch = normalized.match(
    /(\d[\d,\s]{2,})\s*(mnt|₮|tugrik|tugriks|төгрөг)/,
  )
  if (explicitMntMatch?.[1]) {
    return Number(explicitMntMatch[1].replace(/[\s,]/g, ''))
  }

  const thousandMatch = normalized.match(/(\d+(?:[.,]\d+)?)\s*k\b/)
  if (thousandMatch?.[1] && hasBudgetSignal) {
    return Math.round(Number(thousandMatch[1].replace(',', '.')) * 1_000)
  }

  const plainLargeMatch = normalized.match(/\b(\d{5,})\b/)
  if (plainLargeMatch?.[1] && hasBudgetSignal) {
    return Number(plainLargeMatch[1])
  }

  return undefined
}

const extractDurationDays = (message: string): number | undefined => {
  const normalized = message.toLowerCase()

  const dayMatch = normalized.match(/\b(\d{1,2})\s*(day|days|өдөр|night|nights)\b/)
  if (dayMatch?.[1]) {
    return Number(dayMatch[1])
  }

  if (normalized.includes('weekend')) {
    return 3
  }

  const weekMatch = normalized.match(/\b(\d{1,2})\s*(week|weeks)\b/)
  if (weekMatch?.[1]) {
    return Number(weekMatch[1]) * 7
  }

  if (/\b(a|one)\s+week\b/.test(normalized)) {
    return 7
  }

  return undefined
}

const extractTravelerCount = (message: string): number | undefined => {
  const normalized = message.toLowerCase()

  if (normalized.includes('solo')) {
    return 1
  }

  if (normalized.includes('couple') || normalized.includes('honeymoon')) {
    return 2
  }

  const explicitMatch = normalized.match(
    /\b(\d{1,2})\s*(people|persons|traveler|travelers|traveller|travellers|adults|kids|children)\b/,
  )
  if (explicitMatch?.[1]) {
    const value = Number(explicitMatch[1])
    if (value >= 1 && value <= 20) {
      return value
    }
  }

  const groupMatch = normalized.match(/\b(group|family)\s+of\s+(\d{1,2})\b/)
  if (groupMatch?.[2]) {
    const value = Number(groupMatch[2])
    if (value >= 1 && value <= 20) {
      return value
    }
  }

  const forUsMatch = normalized.match(
    /\bfor\s+(\d{1,2})\s+(people|persons|travelers|travellers|adults|of\s+us)\b/,
  )
  if (forUsMatch?.[1]) {
    const value = Number(forUsMatch[1])
    if (value >= 1 && value <= 20) {
      return value
    }
  }

  return undefined
}

const extractTierPreference = (message: string): TourTier | undefined => {
  const normalized = message.toLowerCase()

  if (
    /(premium|luxury|high end|high-end|vip|five star|5 star|business class)/.test(
      normalized,
    )
  ) {
    return 'premium'
  }

  if (/(standard|midrange|mid-range|balanced|regular)/.test(normalized)) {
    return 'standard'
  }

  if (
    /(economy|budget|cheap|affordable|backpacker|low cost|low-cost)/.test(
      normalized,
    )
  ) {
    return 'economy'
  }

  return undefined
}

const extractInterests = (message: string): string[] => {
  const normalized = message.toLowerCase()
  const interests = Object.entries(INTEREST_KEYWORDS)
    .filter(([, keywords]) => keywords.some((keyword) => normalized.includes(keyword)))
    .map(([interest]) => interest)

  return [...new Set(interests)]
}

const extractDestination = (
  message: string,
  knownDestinations: string[],
): string | undefined => {
  const normalized = message.toLowerCase()

  const knownDestination = knownDestinations.find((destination) =>
    normalized.includes(destination.toLowerCase()),
  )
  if (knownDestination) {
    return knownDestination
  }

  const aliasDestination = Object.entries(DESTINATION_ALIASES).find(([, aliases]) =>
    aliases.some((alias) => normalized.includes(alias)),
  )

  if (aliasDestination) {
    return aliasDestination[0]
  }

  return undefined
}

const detectIntent = (
  message: string,
  destination: string | undefined,
  budgetMnt: number | undefined,
  durationDays: number | undefined,
  interests: string[],
): ChatIntent => {
  const normalized = message.toLowerCase()
  const asksPopular = POPULAR_KEYWORDS.some((keyword) => normalized.includes(keyword))
  const asksDestinationQuestion = DESTINATION_QUESTION_KEYWORDS.some((keyword) =>
    normalized.includes(keyword),
  )
  const asksBudget =
    CHEAP_KEYWORDS.some((keyword) => normalized.includes(keyword)) ||
    budgetMnt !== undefined
  const asksPlanAdjustment = PLAN_ADJUSTMENT_KEYWORDS.some((keyword) =>
    normalized.includes(keyword),
  )
  const mentionsTravelSignal = TRAVEL_SIGNAL_KEYWORDS.some((keyword) =>
    normalized.includes(keyword),
  )
  const isSmallTalk = SMALL_TALK_KEYWORDS.some((keyword) =>
    normalized.includes(keyword),
  )

  const hasTravelSignals =
    mentionsTravelSignal ||
    asksPopular ||
    asksBudget ||
    destination !== undefined ||
    durationDays !== undefined ||
    interests.length > 0

  if (isSmallTalk && !hasTravelSignals) {
    return 'small_talk'
  }

  if (asksPopular) {
    return 'popular_tours'
  }

  if (asksDestinationQuestion && destination) {
    return 'destination_question'
  }

  if (asksBudget) {
    return 'budget_tours'
  }

  if (asksPlanAdjustment && hasTravelSignals) {
    return 'general'
  }

  if (durationDays !== undefined) {
    return 'duration_tours'
  }

  return 'general'
}

export const parseUserMessage = (
  message: string,
  knownDestinations: string[] = [],
): ParsedUserInput => {
  const budgetMnt = extractBudgetMnt(message)
  const durationDays = extractDurationDays(message)
  const travelerCount = extractTravelerCount(message)
  const tierPreference = extractTierPreference(message)
  const interests = extractInterests(message)
  const destination = extractDestination(message, knownDestinations)
  const normalized = message.toLowerCase()

  return {
    intent: detectIntent(message, destination, budgetMnt, durationDays, interests),
    budgetMnt,
    durationDays,
    travelerCount,
    tierPreference,
    interests,
    destination,
    asksCheapest:
      normalized.includes('cheapest') ||
      normalized.includes('lowest price') ||
      normalized.includes('least expensive') ||
      normalized.includes('low budget') ||
      normalized.includes('small budget') ||
      normalized.includes('economy'),
    asksPopular: POPULAR_KEYWORDS.some((keyword) => normalized.includes(keyword)),
  }
}
