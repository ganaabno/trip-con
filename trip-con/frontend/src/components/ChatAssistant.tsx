import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRightIcon, ChatIcon } from './icons'
import { upsertAlertSubscription } from '../lib/alerts'
import { authTokenStorageKey } from '../lib/auth'
import { useCompareTours } from '../lib/compare'
import {
  buildAskWhyPrompt,
  getChatQuickPrompts,
  getWelcomeAssistantMessage,
  getWelcomeSuggestions,
  useI18n,
} from '../lib/i18'
import type { SupportedLanguage } from '../lib/i18'
import { getTourImageUrl } from '../lib/tourImages'

type TierPreference = 'economy' | 'standard' | 'premium'

type ChatContext = {
  budgetMnt?: number
  startDate?: string
  endDate?: string
  durationDays?: number
  destination?: string
  travelerCount?: number
  tierPreference?: TierPreference
  interests?: string[]
}

type RecommendedTour = {
  id: string
  slug: string
  title: string
  tier: TierPreference
  country: string
  destination: string
  imageUrl: string | null
  durationDays: number
  priceMnt: number
  availableDates: {
    from: string
    to: string
    next: string
  }
}

type Recommendation = {
  tour: RecommendedTour
  score: number
  reasons: string[]
}

type ChatResponse = {
  sessionId: string
  sessionTitle?: string
  assistantMessage: string
  followUpQuestion?: string
  suggestedReplies?: string[]
  recommendations: Recommendation[]
}

type ChatSessionSummary = {
  id: string
  title: string
  createdAt: string
  updatedAt: string
  preview?: string | null
}

type ChatSessionListResponse = {
  sessions: ChatSessionSummary[]
}

type ChatSessionHistoryMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  meta?: Record<string, unknown> | null
}

type ChatSessionMessagesResponse = {
  sessionId: string
  title: string
  messages: ChatSessionHistoryMessage[]
}

type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  text: string
  timestamp: number
  recommendations?: Recommendation[]
  suggestions?: string[]
}

type ChatConversation = {
  id: string
  sessionId?: string
  title: string
  createdAt: number
  updatedAt: number
  preview?: string
  messages: ChatMessage[]
  isHydrated: boolean
}

type StoredGuestChatState = {
  conversations: ChatConversation[]
  activeConversationId?: string
  updatedAt: number
}

type LegacyStoredChatState = {
  sessionId?: string
  messages: ChatMessage[]
  updatedAt: number
}

type ChatAssistantProps = {
  context: ChatContext
  prefilledMessage?: string
  prefilledMessageKey?: number
  variant?: 'compact' | 'page'
}

type EventPayload = {
  type: 'search' | 'click' | 'booking' | 'impression' | 'feedback'
  tourId?: string
  query?: string
  rating?: 1 | -1
}

const guestChatStorageKey = 'tripcon-chat-conversations-v3'
const legacyChatStorageKey = 'tripcon-chat-assistant-v2'
const shortlistStorageKey = 'tripcon-chat-shortlist-v1'
const storageTtlMs = 1000 * 60 * 60 * 24 * 14
const defaultConversationTitle = 'New trip plan'
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const mntFormatter = new Intl.NumberFormat('en-US')
const formatMnt = (value: number) => `${mntFormatter.format(value)} MNT`

const timeFormatter = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
})

const conversationTimeFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

const formatMessageTime = (value: number) => timeFormatter.format(new Date(value))
const formatConversationTime = (value: number) =>
  conversationTimeFormatter.format(new Date(value))

const clamp = (value: number, min = 0, max = 1) =>
  Math.max(min, Math.min(value, max))

const calculateDuration = (startDate?: string, endDate?: string): number | undefined => {
  if (!startDate || !endDate) {
    return undefined
  }

  const start = new Date(`${startDate}T00:00:00`)
  const end = new Date(`${endDate}T00:00:00`)

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return undefined
  }

  const diff = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1
  return diff > 0 ? diff : undefined
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isTierPreference = (value: unknown): value is TierPreference =>
  value === 'economy' || value === 'standard' || value === 'premium'

const readStringArray = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : []

const sanitizeConversationTitle = (value?: string | null) => {
  if (typeof value !== 'string') {
    return undefined
  }

  const normalized = value.replace(/\s+/g, ' ').trim()
  if (!normalized) {
    return undefined
  }

  if (normalized.length <= 80) {
    return normalized
  }

  return `${normalized.slice(0, 77)}...`
}

const createTitleFromMessage = (value: string) =>
  sanitizeConversationTitle(value) ?? defaultConversationTitle

const createWelcomeMessage = (language: SupportedLanguage = 'en'): ChatMessage => ({
  id: 'assistant-welcome',
  role: 'assistant',
  text: getWelcomeAssistantMessage(language),
  timestamp: Date.now(),
  suggestions: getWelcomeSuggestions(language),
})

const createConversation = (title = defaultConversationTitle): ChatConversation => ({
  id: crypto.randomUUID(),
  title,
  createdAt: Date.now(),
  updatedAt: Date.now(),
  messages: [createWelcomeMessage()],
  preview: undefined,
  isHydrated: true,
})

const toTimestamp = (value: string) => {
  const parsed = new Date(value).getTime()
  return Number.isFinite(parsed) ? parsed : Date.now()
}

const toRecommendation = (value: unknown): Recommendation | null => {
  if (!isRecord(value) || !isRecord(value.tour)) {
    return null
  }

  const tour = value.tour
  if (
    typeof tour.id !== 'string' ||
    typeof tour.slug !== 'string' ||
    typeof tour.title !== 'string' ||
    !isTierPreference(tour.tier) ||
    typeof tour.country !== 'string' ||
    typeof tour.destination !== 'string' ||
    typeof tour.durationDays !== 'number' ||
    typeof tour.priceMnt !== 'number' ||
    !isRecord(tour.availableDates) ||
    typeof tour.availableDates.from !== 'string' ||
    typeof tour.availableDates.to !== 'string' ||
    typeof tour.availableDates.next !== 'string'
  ) {
    return null
  }

  const score =
    typeof value.score === 'number' && Number.isFinite(value.score) ? value.score : 0

  return {
    tour: {
      id: tour.id,
      slug: tour.slug,
      title: tour.title,
      tier: tour.tier,
      country: tour.country,
      destination: tour.destination,
      imageUrl: typeof tour.imageUrl === 'string' ? tour.imageUrl : null,
      durationDays: tour.durationDays,
      priceMnt: tour.priceMnt,
      availableDates: {
        from: tour.availableDates.from,
        to: tour.availableDates.to,
        next: tour.availableDates.next,
      },
    },
    score,
    reasons: readStringArray(value.reasons),
  }
}

const sanitizeStoredMessage = (value: unknown): ChatMessage | null => {
  if (!isRecord(value)) {
    return null
  }

  const role = value.role
  if (role !== 'user' && role !== 'assistant') {
    return null
  }

  const text = typeof value.text === 'string' ? value.text : ''
  if (!text.trim()) {
    return null
  }

  const recommendations = Array.isArray(value.recommendations)
    ? value.recommendations
        .map((item) => toRecommendation(item))
        .filter((item): item is Recommendation => item !== null)
    : []

  const suggestions = readStringArray(value.suggestions)

  return {
    id: typeof value.id === 'string' && value.id ? value.id : crypto.randomUUID(),
    role,
    text,
    timestamp: typeof value.timestamp === 'number' ? value.timestamp : Date.now(),
    recommendations: recommendations.length ? recommendations : undefined,
    suggestions: suggestions.length ? suggestions : undefined,
  }
}

const sanitizeStoredConversation = (value: unknown): ChatConversation | null => {
  if (!isRecord(value) || typeof value.id !== 'string') {
    return null
  }

  const messages = Array.isArray(value.messages)
    ? value.messages
        .map((item) => sanitizeStoredMessage(item))
        .filter((item): item is ChatMessage => item !== null)
        .slice(-80)
    : []

  if (!messages.length) {
    messages.push(createWelcomeMessage())
  }

  const firstUserMessage = messages.find((item) => item.role === 'user')
  const title =
    sanitizeConversationTitle(
      typeof value.title === 'string' ? value.title : undefined,
    ) ?? createTitleFromMessage(firstUserMessage?.text ?? '')

  const createdAt =
    typeof value.createdAt === 'number' ? value.createdAt : messages[0].timestamp
  const updatedAt =
    typeof value.updatedAt === 'number'
      ? value.updatedAt
      : messages[messages.length - 1]?.timestamp ?? createdAt

  const sessionId =
    typeof value.sessionId === 'string' && uuidPattern.test(value.sessionId)
      ? value.sessionId
      : undefined

  const preview =
    typeof value.preview === 'string'
      ? value.preview
      : messages[messages.length - 1]?.text

  return {
    id: value.id,
    sessionId,
    title,
    createdAt,
    updatedAt,
    preview,
    messages,
    isHydrated: true,
  }
}

const sortConversationsByUpdated = (items: ChatConversation[]) =>
  [...items].sort((a, b) => b.updatedAt - a.updatedAt)

const getStoredAuthToken = () => {
  if (typeof window === 'undefined') {
    return null
  }

  const token = window.localStorage.getItem(authTokenStorageKey)
  return token?.trim() ? token : null
}

const getInitialShortlist = (): string[] => {
  if (typeof window === 'undefined') {
    return []
  }

  try {
    const raw = window.localStorage.getItem(shortlistStorageKey)
    if (!raw) {
      return []
    }

    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === 'string')
      : []
  } catch {
    window.localStorage.removeItem(shortlistStorageKey)
    return []
  }
}

const migrateLegacyConversation = (): ChatConversation | null => {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    const raw = window.localStorage.getItem(legacyChatStorageKey)
    if (!raw) {
      return null
    }

    const parsed = JSON.parse(raw) as Partial<LegacyStoredChatState>

    if (
      typeof parsed.updatedAt !== 'number' ||
      Date.now() - parsed.updatedAt > storageTtlMs ||
      !Array.isArray(parsed.messages)
    ) {
      window.localStorage.removeItem(legacyChatStorageKey)
      return null
    }

    const messages = parsed.messages
      .map((item) => sanitizeStoredMessage(item))
      .filter((item): item is ChatMessage => item !== null)
      .slice(-80)

    if (!messages.length) {
      window.localStorage.removeItem(legacyChatStorageKey)
      return null
    }

    const firstUserMessage = messages.find((item) => item.role === 'user')
    const sessionId =
      typeof parsed.sessionId === 'string' && uuidPattern.test(parsed.sessionId)
        ? parsed.sessionId
        : undefined

    window.localStorage.removeItem(legacyChatStorageKey)

    return {
      id: sessionId ?? crypto.randomUUID(),
      sessionId,
      title: createTitleFromMessage(firstUserMessage?.text ?? ''),
      createdAt: messages[0].timestamp,
      updatedAt: parsed.updatedAt,
      preview: messages[messages.length - 1]?.text,
      messages,
      isHydrated: true,
    }
  } catch {
    window.localStorage.removeItem(legacyChatStorageKey)
    return null
  }
}

const restoreGuestChatState = () => {
  if (typeof window === 'undefined') {
    const fallback = createConversation()
    return {
      conversations: [fallback],
      activeConversationId: fallback.id,
    }
  }

  let conversations: ChatConversation[] = []
  let activeConversationId: string | undefined

  try {
    const raw = window.localStorage.getItem(guestChatStorageKey)

    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredGuestChatState>

      if (
        typeof parsed.updatedAt !== 'number' ||
        Date.now() - parsed.updatedAt > storageTtlMs
      ) {
        window.localStorage.removeItem(guestChatStorageKey)
      } else {
        conversations = Array.isArray(parsed.conversations)
          ? parsed.conversations
              .map((item) => sanitizeStoredConversation(item))
              .filter((item): item is ChatConversation => item !== null)
              .slice(0, 30)
          : []

        if (typeof parsed.activeConversationId === 'string') {
          activeConversationId = parsed.activeConversationId
        }
      }
    }
  } catch {
    window.localStorage.removeItem(guestChatStorageKey)
  }

  if (!conversations.length) {
    const legacyConversation = migrateLegacyConversation()
    if (legacyConversation) {
      conversations = [legacyConversation]
      activeConversationId = legacyConversation.id
    }
  }

  if (!conversations.length) {
    const fallback = createConversation()
    conversations = [fallback]
    activeConversationId = fallback.id
  }

  const sorted = sortConversationsByUpdated(conversations)

  if (!activeConversationId || !sorted.some((item) => item.id === activeConversationId)) {
    activeConversationId = sorted[0]?.id
  }

  return {
    conversations: sorted,
    activeConversationId,
  }
}

const mapSessionSummaryToConversation = (
  session: ChatSessionSummary,
): ChatConversation => ({
  id: session.id,
  sessionId: session.id,
  title: sanitizeConversationTitle(session.title) ?? defaultConversationTitle,
  createdAt: toTimestamp(session.createdAt),
  updatedAt: toTimestamp(session.updatedAt),
  preview: typeof session.preview === 'string' ? session.preview : undefined,
  messages: [],
  isHydrated: false,
})

const mapHistoryMessageToChatMessage = (
  message: ChatSessionHistoryMessage,
): ChatMessage | null => {
  if (message.role !== 'user' && message.role !== 'assistant') {
    return null
  }

  const meta = isRecord(message.meta) ? message.meta : {}
  const recommendations = Array.isArray(meta.recommendations)
    ? meta.recommendations
        .map((item) => toRecommendation(item))
        .filter((item): item is Recommendation => item !== null)
    : []
  const suggestions = readStringArray(meta.suggestedReplies)

  return {
    id: message.id,
    role: message.role,
    text: message.content,
    timestamp: toTimestamp(message.createdAt),
    recommendations: recommendations.length ? recommendations : undefined,
    suggestions: suggestions.length ? suggestions : undefined,
  }
}

const localizeReasonForUi = (reason: string, language: SupportedLanguage) => {
  if (language === 'en') {
    return reason
  }

  if (reason === 'Within your budget') {
    return 'Таны төсөвт багтсан'
  }

  if (reason === 'Slightly above your budget') {
    return 'Төсвөөс бага зэрэг өндөр'
  }

  const fitsWindowMatch = reason.match(/^Fits your (\d+)-day window$/)
  if (fitsWindowMatch?.[1]) {
    return `Таны ${fitsWindowMatch[1]} хоногийн хугацаанд таарна`
  }

  const closeWindowMatch = reason.match(/^Close to your (\d+)-day window$/)
  if (closeWindowMatch?.[1]) {
    return `Таны ${closeWindowMatch[1]} хоногийн хугацаанд ойролцоо`
  }

  if (reason === 'Available for your selected dates') {
    return 'Таны сонгосон огноонд боломжтой'
  }

  if (reason === 'Comfortable fit for group travel') {
    return 'Олуулаа аялахад тохиромжтой'
  }

  if (reason === 'Trending among Mongolian travelers') {
    return 'Монгол аялагчдын дунд тренд'
  }

  if (reason === 'Most searched recently') {
    return 'Сүүлийн үед хамгийн их хайсан'
  }

  if (reason === 'Strong booking trend in Mongolia') {
    return 'Монголд захиалгын өсөлт өндөр'
  }

  const nextAvailabilityMatch = reason.match(/^Closest next availability is (.+)$/)
  if (nextAvailabilityMatch?.[1]) {
    return `Хамгийн ойр гарах өдөр: ${nextAvailabilityMatch[1]}`
  }

  const tierMatch = reason.match(
    /^Matches your (economy|standard|premium) tier preference$/,
  )
  if (tierMatch?.[1]) {
    return `Таны ${tierMatch[1]} түвшинтэй таарч байна`
  }

  const preferenceMatch = reason.match(/^Matches (\d+) travel preferences?$/)
  if (preferenceMatch?.[1]) {
    return `Таны ${preferenceMatch[1]} сонирхолд нийцсэн`
  }

  return reason
}

export const ChatAssistant = ({
  context,
  prefilledMessage,
  prefilledMessageKey,
  variant = 'compact',
}: ChatAssistantProps) => {
  const { language, t } = useI18n()
  const { tourIds: comparedTourIds, toggleTourInCompare } = useCompareTours()
  const [authToken, setAuthToken] = useState<string | null>(() => getStoredAuthToken())
  const [conversations, setConversations] = useState<ChatConversation[]>([])
  const [activeConversationId, setActiveConversationId] = useState<string>()
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isBootingConversations, setIsBootingConversations] = useState(true)
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const [supportsRemoteHistory, setSupportsRemoteHistory] = useState(true)
  const [syncError, setSyncError] = useState('')
  const [actionMessage, setActionMessage] = useState('')
  const [shortlistedTourIds, setShortlistedTourIds] =
    useState<string[]>(getInitialShortlist)

  const messageListRef = useRef<HTMLDivElement>(null)
  const trackedImpressionsRef = useRef<Set<string>>(new Set())
  const prefilledMessageKeyRef = useRef<number | undefined>(undefined)
  const claimedTokenRef = useRef<string | null>(null)
  const conversationsRef = useRef<ChatConversation[]>([])
  const activeConversationIdRef = useRef<string | undefined>(undefined)
  const supportsRemoteHistoryRef = useRef(true)

  const quickPrompts = useMemo(() => getChatQuickPrompts(language), [language])
  const localizedWelcomeText = useMemo(
    () => getWelcomeAssistantMessage(language),
    [language],
  )
  const localizedWelcomeSuggestions = useMemo(
    () => getWelcomeSuggestions(language),
    [language],
  )

  useEffect(() => {
    conversationsRef.current = conversations
  }, [conversations])

  useEffect(() => {
    activeConversationIdRef.current = activeConversationId
  }, [activeConversationId])

  useEffect(() => {
    supportsRemoteHistoryRef.current = supportsRemoteHistory
  }, [supportsRemoteHistory])

  useEffect(() => {
    claimedTokenRef.current = null
    setSupportsRemoteHistory(true)
  }, [authToken])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    const syncTokenFromStorage = () => {
      const next = getStoredAuthToken()
      setAuthToken((current) => (current === next ? current : next))
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage) {
        return
      }

      if (event.key !== null && event.key !== authTokenStorageKey) {
        return
      }

      syncTokenFromStorage()
    }

    syncTokenFromStorage()
    window.addEventListener('storage', handleStorage)
    const interval = window.setInterval(syncTokenFromStorage, 1200)

    return () => {
      window.removeEventListener('storage', handleStorage)
      window.clearInterval(interval)
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined' || authToken) {
      return
    }

    const payload: StoredGuestChatState = {
      conversations: sortConversationsByUpdated(conversations)
        .slice(0, 30)
        .map((conversation) => ({
          ...conversation,
          messages: conversation.messages.slice(-80),
        })),
      activeConversationId,
      updatedAt: Date.now(),
    }

    window.localStorage.setItem(guestChatStorageKey, JSON.stringify(payload))
  }, [authToken, conversations, activeConversationId])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    window.localStorage.setItem(shortlistStorageKey, JSON.stringify(shortlistedTourIds))
  }, [shortlistedTourIds])

  const activeConversation = useMemo(
    () =>
      conversations.find((conversation) => conversation.id === activeConversationId) ??
      conversations[0] ??
      null,
    [conversations, activeConversationId],
  )

  const orderedConversations = useMemo(
    () => sortConversationsByUpdated(conversations),
    [conversations],
  )

  useEffect(() => {
    if (!conversations.length) {
      return
    }

    if (!activeConversationId || !conversations.some((item) => item.id === activeConversationId)) {
      setActiveConversationId(conversations[0].id)
    }
  }, [conversations, activeConversationId])

  useEffect(() => {
    const listNode = messageListRef.current
    if (!listNode) {
      return
    }

    listNode.scrollTo({
      top: listNode.scrollHeight,
      behavior: 'smooth',
    })
  }, [
    activeConversation?.id,
    activeConversation?.messages.length,
    isLoading,
    isLoadingHistory,
    isBootingConversations,
  ])

  const trackEvent = useCallback(
    async (
      { type, tourId, query, rating }: EventPayload,
      sessionIdOverride?: string,
    ) => {
      try {
        await fetch('/api/events', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            type,
            tourId,
            query,
            rating,
            sessionId: sessionIdOverride ?? activeConversation?.sessionId,
          }),
        })
      } catch (error) {
        console.error('[TripCon] Event tracking failed:', error)
      }
    },
    [activeConversation?.sessionId],
  )

  const hydrateConversation = useCallback(
    async (conversationId: string, token: string) => {
      if (!supportsRemoteHistoryRef.current) {
        return
      }

      const targetConversation = conversationsRef.current.find(
        (conversation) => conversation.id === conversationId,
      )

      if (
        !targetConversation ||
        !targetConversation.sessionId ||
        targetConversation.isHydrated
      ) {
        return
      }

      setIsLoadingHistory(true)

      try {
        const response = await fetch(
          `/api/chat/sessions/${targetConversation.sessionId}/messages`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        )

        if (response.status === 401) {
          window.localStorage.removeItem(authTokenStorageKey)
          setAuthToken(null)
          return
        }

        if (response.status === 404) {
          setSupportsRemoteHistory(false)
          setSyncError(t('chatSyncUnavailable'))
          return
        }

        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`)
        }

        const payload = (await response.json()) as ChatSessionMessagesResponse
        const messages = payload.messages
          .map((item) => mapHistoryMessageToChatMessage(item))
          .filter((item): item is ChatMessage => item !== null)
          .slice(-80)

        const hydratedMessages = messages.length ? messages : [createWelcomeMessage()]
        const latestTimestamp = hydratedMessages[hydratedMessages.length - 1]?.timestamp

        setConversations((current) =>
          current.map((conversation) =>
            conversation.id === conversationId
              ? {
                  ...conversation,
                  title:
                    sanitizeConversationTitle(payload.title) ?? conversation.title,
                  messages: hydratedMessages,
                  preview: hydratedMessages[hydratedMessages.length - 1]?.text,
                  updatedAt:
                    typeof latestTimestamp === 'number'
                      ? latestTimestamp
                      : conversation.updatedAt,
                  isHydrated: true,
                }
              : conversation,
          ),
        )
      } catch (error) {
        console.error('[TripCon] Failed to load chat history:', error)
        setSyncError(t('chatErrorLoadThread'))
      } finally {
        setIsLoadingHistory(false)
      }
    },
    [t],
  )

  const claimGuestSessions = useCallback(async (token: string) => {
    const guestState = restoreGuestChatState()
    const sessionIds = [...
      new Set(
        guestState.conversations
          .map((conversation) => conversation.sessionId)
          .filter(
            (sessionId): sessionId is string =>
              typeof sessionId === 'string' && uuidPattern.test(sessionId),
          ),
      ),
    ]

    if (!sessionIds.length) {
      return true
    }

    const response = await fetch('/api/chat/sessions/claim', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ sessionIds }),
    })

    if (response.status === 404) {
      return false
    }

    if (!response.ok && response.status !== 401) {
      throw new Error(`Request failed with status ${response.status}`)
    }

    return true
  }, [])

  useEffect(() => {
    let cancelled = false

    const loadConversations = async () => {
      setIsBootingConversations(true)
      setSyncError('')

      if (!authToken) {
        const guestState = restoreGuestChatState()

        if (cancelled) {
          return
        }

        setConversations(guestState.conversations)
        setActiveConversationId(guestState.activeConversationId)
        setIsBootingConversations(false)
        return
      }

      if (!supportsRemoteHistoryRef.current) {
        const guestState = restoreGuestChatState()

        if (cancelled) {
          return
        }

        setConversations(guestState.conversations)
        setActiveConversationId(guestState.activeConversationId)
        setSyncError(t('chatSyncUnavailable'))
        setIsBootingConversations(false)
        return
      }

      try {
        if (claimedTokenRef.current !== authToken) {
          const isSupported = await claimGuestSessions(authToken)

          if (!isSupported) {
            if (!cancelled) {
              const guestState = restoreGuestChatState()
              setSupportsRemoteHistory(false)
              setConversations(guestState.conversations)
              setActiveConversationId(guestState.activeConversationId)
              setSyncError(t('chatSyncUnavailable'))
              setIsBootingConversations(false)
            }
            return
          }

          claimedTokenRef.current = authToken
        }

        const response = await fetch('/api/chat/sessions?limit=60', {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        })

        if (response.status === 401) {
          window.localStorage.removeItem(authTokenStorageKey)
          if (!cancelled) {
            setAuthToken(null)
          }
          return
        }

        if (response.status === 404) {
          if (!cancelled) {
            const guestState = restoreGuestChatState()
            setSupportsRemoteHistory(false)
            setConversations(guestState.conversations)
            setActiveConversationId(guestState.activeConversationId)
            setSyncError(t('chatSyncUnavailable'))
            setIsBootingConversations(false)
          }
          return
        }

        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`)
        }

        const payload = (await response.json()) as ChatSessionListResponse
        const remoteConversations = payload.sessions
          .map((session) => mapSessionSummaryToConversation(session))
          .slice(0, 60)

        const nextConversations = remoteConversations.length
          ? sortConversationsByUpdated(remoteConversations)
          : [createConversation(defaultConversationTitle)]

        if (cancelled) {
          return
        }

        setConversations(nextConversations)

        const preferredConversationId = nextConversations.some(
          (conversation) => conversation.id === activeConversationIdRef.current,
        )
          ? activeConversationIdRef.current
          : nextConversations[0]?.id

        setActiveConversationId(preferredConversationId)

        const selectedConversation = nextConversations.find(
          (conversation) => conversation.id === preferredConversationId,
        )

        if (selectedConversation?.sessionId) {
          await hydrateConversation(selectedConversation.id, authToken)
        }
      } catch (error) {
        console.error('[TripCon] Failed to sync account conversations:', error)

        if (cancelled) {
          return
        }

        const guestState = restoreGuestChatState()
        setConversations(guestState.conversations)
        setActiveConversationId(guestState.activeConversationId)
        setSyncError(t('chatErrorSyncFallback'))
      } finally {
        if (!cancelled) {
          setIsBootingConversations(false)
        }
      }
    }

    void loadConversations()

    return () => {
      cancelled = true
    }
  }, [authToken, claimGuestSessions, hydrateConversation, t])

  const startNewConversation = useCallback(() => {
    const draftConversation = createConversation(defaultConversationTitle)

    setConversations((current) =>
      sortConversationsByUpdated([draftConversation, ...current]),
    )
    setActiveConversationId(draftConversation.id)
    setInput('')
  }, [])

  const selectConversation = useCallback(
    (conversationId: string) => {
      setActiveConversationId(conversationId)
      setInput('')

      const selected = conversationsRef.current.find(
        (conversation) => conversation.id === conversationId,
      )

      if (
        authToken &&
        supportsRemoteHistoryRef.current &&
        selected?.sessionId &&
        !selected.isHydrated
      ) {
        void hydrateConversation(conversationId, authToken)
      }
    },
    [authToken, hydrateConversation],
  )

  const deleteConversation = useCallback(
    async (conversationId: string) => {
      const target = conversationsRef.current.find(
        (conversation) => conversation.id === conversationId,
      )

      if (!target) {
        return
      }

      if (authToken && supportsRemoteHistoryRef.current && target.sessionId) {
        try {
          const response = await fetch(`/api/chat/sessions/${target.sessionId}`, {
            method: 'DELETE',
            headers: {
              Authorization: `Bearer ${authToken}`,
            },
          })

          if (response.status === 404) {
            setSupportsRemoteHistory(false)
            setSyncError(t('chatSyncUnavailable'))
          }
        } catch (error) {
          console.error('[TripCon] Failed to delete conversation remotely:', error)
        }
      }

      const remainingConversations = conversationsRef.current.filter(
        (conversation) => conversation.id !== conversationId,
      )
      const nextConversations = remainingConversations.length
        ? sortConversationsByUpdated(remainingConversations)
        : [createConversation(defaultConversationTitle)]

      setConversations(nextConversations)

      if (activeConversationIdRef.current === conversationId) {
        setActiveConversationId(nextConversations[0]?.id)
      }
    },
    [authToken, t],
  )

  const sendMessage = useCallback(
    async (rawMessage: string, conversationIdOverride?: string) => {
      const message = rawMessage.trim()
      if (!message || isLoading || isLoadingHistory) {
        return
      }

      let targetConversationId =
        conversationIdOverride ?? activeConversationIdRef.current

      let targetConversation = conversationsRef.current.find(
        (conversation) => conversation.id === targetConversationId,
      )

      if (!targetConversation) {
        const draftConversation = createConversation(defaultConversationTitle)
        targetConversationId = draftConversation.id
        targetConversation = draftConversation

        setConversations((current) =>
          sortConversationsByUpdated([draftConversation, ...current]),
        )
        setActiveConversationId(draftConversation.id)
      }

      if (!targetConversationId || !targetConversation) {
        return
      }

      const now = Date.now()
      const userMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        text: message,
        timestamp: now,
      }

      setInput('')
      setIsLoading(true)

      setConversations((current) =>
        sortConversationsByUpdated(
          current.map((conversation) => {
            if (conversation.id !== targetConversationId) {
              return conversation
            }

            const hasUserMessage = conversation.messages.some(
              (item) => item.role === 'user',
            )

            return {
              ...conversation,
              title:
                !hasUserMessage &&
                conversation.title === defaultConversationTitle
                  ? createTitleFromMessage(message)
                  : conversation.title,
              preview: message,
              updatedAt: now,
              messages: [...conversation.messages, userMessage],
              isHydrated: true,
            }
          }),
        ),
      )

      void trackEvent({ type: 'search', query: message }, targetConversation.sessionId)

      try {
        const headers: HeadersInit = {
          'Content-Type': 'application/json',
        }

        const normalizedInterests = (context.interests ?? [])
          .map((item) => item.trim())
          .filter((item) => item.length > 0)
          .slice(0, 10)

        if (authToken) {
          headers.Authorization = `Bearer ${authToken}`
        }

        const response = await fetch('/api/chat', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            sessionId: targetConversation.sessionId,
            message,
            context: {
              budgetMnt:
                typeof context.budgetMnt === 'number' && context.budgetMnt > 0
                  ? Math.round(context.budgetMnt)
                  : undefined,
              durationDays:
                context.durationDays ??
                calculateDuration(context.startDate, context.endDate),
              travelerCount:
                typeof context.travelerCount === 'number' && context.travelerCount > 0
                  ? Math.round(context.travelerCount)
                  : undefined,
              tierPreference: context.tierPreference,
              destination: context.destination?.trim() || undefined,
              interests: normalizedInterests.length ? normalizedInterests : undefined,
              responseLanguage: language,
              startDate: context.startDate?.trim() || undefined,
              endDate: context.endDate?.trim() || undefined,
            },
          }),
        })

        if (response.status === 401 && authToken) {
          window.localStorage.removeItem(authTokenStorageKey)
          setAuthToken(null)
          throw new Error(t('chatErrorSessionExpired'))
        }

        if (response.status === 403) {
          throw new Error(t('chatErrorThreadUnavailable'))
        }

        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`)
        }

        const payload = (await response.json()) as ChatResponse

        const assistantText =
          payload.followUpQuestion &&
          !payload.assistantMessage
            .toLowerCase()
            .includes(payload.followUpQuestion.toLowerCase())
            ? `${payload.assistantMessage}\n${payload.followUpQuestion}`
            : payload.assistantMessage

        const assistantMessage: ChatMessage = {
          id: crypto.randomUUID(),
          role: 'assistant',
          text: assistantText,
          timestamp: Date.now(),
          recommendations: payload.recommendations,
          suggestions: payload.suggestedReplies ?? [],
        }

        const resolvedTitle =
          sanitizeConversationTitle(payload.sessionTitle) ??
          createTitleFromMessage(message)

        setConversations((current) =>
          sortConversationsByUpdated(
            current.map((conversation) =>
              conversation.id === targetConversationId
                ? {
                    ...conversation,
                    sessionId: payload.sessionId,
                    title: resolvedTitle,
                    preview: assistantText,
                    updatedAt: Date.now(),
                    messages: [...conversation.messages, assistantMessage],
                    isHydrated: true,
                  }
                : conversation,
            ),
          ),
        )
      } catch (error) {
        console.error('[TripCon] Chat request failed:', error)

        const fallbackText =
          error instanceof Error
            ? error.message
            : t('chatErrorServiceUnavailable')

        setConversations((current) =>
          sortConversationsByUpdated(
            current.map((conversation) =>
              conversation.id === targetConversationId
                ? {
                    ...conversation,
                    preview: fallbackText,
                    updatedAt: Date.now(),
                    messages: [
                      ...conversation.messages,
                      {
                        id: crypto.randomUUID(),
                        role: 'assistant',
                        text: fallbackText,
                        timestamp: Date.now(),
                      },
                    ],
                  }
                : conversation,
            ),
          ),
        )
      } finally {
        setIsLoading(false)
      }
    },
    [authToken, context, isLoading, isLoadingHistory, language, t, trackEvent],
  )

  useEffect(() => {
    if (prefilledMessageKey === undefined) {
      return
    }

    if (prefilledMessageKeyRef.current === prefilledMessageKey) {
      return
    }

    prefilledMessageKeyRef.current = prefilledMessageKey

    if (prefilledMessage?.trim()) {
      void sendMessage(prefilledMessage, activeConversation?.id)
    }
  }, [prefilledMessage, prefilledMessageKey, sendMessage, activeConversation?.id])

  useEffect(() => {
    const impressions = conversations.flatMap((conversation) =>
      conversation.messages.flatMap((message) =>
        message.role === 'assistant' && message.recommendations?.length
          ? message.recommendations.map((item) => ({
              key: `${conversation.id}:${message.id}:${item.tour.id}`,
              tourId: item.tour.id,
              sessionId: conversation.sessionId,
            }))
          : [],
      ),
    )

    impressions.forEach(({ key, tourId, sessionId }) => {
      if (trackedImpressionsRef.current.has(key)) {
        return
      }

      trackedImpressionsRef.current.add(key)
      void trackEvent({ type: 'impression', tourId }, sessionId)
    })
  }, [conversations, trackEvent])

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    await sendMessage(input, activeConversation?.id)
  }

  const toggleShortlist = (tourId: string) => {
    setShortlistedTourIds((current) =>
      current.includes(tourId)
        ? current.filter((id) => id !== tourId)
        : [...current, tourId],
    )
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
    if (!authToken) {
      setActionMessage(t('alertWatchLogin'))
      return
    }

    try {
      await upsertAlertSubscription(authToken, {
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

  const modeLabel = authToken ? t('chatModeCloudSync') : t('chatModeGuest')
  const hasSession = Boolean(activeConversation?.sessionId)
  const isPage = variant === 'page'
  const rootClassName = isPage
    ? 'h-full rounded-3xl border border-white/80 bg-white/90 p-6 shadow-soft backdrop-blur lg:p-8'
    : 'rounded-3xl border border-white/80 bg-white/85 p-6 shadow-soft backdrop-blur'
  const layoutClassName = isPage
    ? 'mt-5 grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]'
    : 'mt-5 grid gap-4 lg:grid-cols-[13rem_minmax(0,1fr)]'
  const historyListClassName = isPage
    ? 'mt-3 max-h-[68vh] space-y-2 overflow-y-auto pr-1'
    : 'mt-3 max-h-[25rem] space-y-2 overflow-y-auto pr-1'
  const messageListClassName = isPage
    ? 'mt-5 max-h-[68vh] space-y-4 overflow-y-auto pr-1 text-sm'
    : 'mt-5 max-h-[26rem] space-y-4 overflow-y-auto pr-1 text-sm'

  return (
    <div className={rootClassName}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[rgb(var(--brand-500))] text-white">
            <ChatIcon size={20} />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">{t('chatTitle')}</p>
            <p className="text-xs text-slate-500">
              {isLoading
                ? t('chatThinking')
                : t('chatSubtitle')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!isPage ? (
            <a
              href="/chat"
              className="rounded-full bg-[rgb(var(--brand-500))] px-3 py-1 text-[11px] font-semibold text-white shadow-soft ring-2 ring-[rgb(var(--sun-500)/0.45)] transition hover:-translate-y-px hover:bg-[rgb(var(--brand-600))]"
            >
              {t('buttonGoToChat')}
            </a>
          ) : null}
          <span
            className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
              authToken
                ? 'bg-[rgb(var(--sea-100))] text-[rgb(var(--brand-600))]'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {modeLabel}
          </span>
          <span
            className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
              hasSession
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {hasSession ? t('chatStatusThreadConnected') : t('chatStatusDraftThread')}
          </span>
        </div>
      </div>

      <div className={layoutClassName}>
        <aside className="rounded-2xl border border-slate-200 bg-white/85 p-3">
          <button
            type="button"
            onClick={startNewConversation}
            disabled={isLoading}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {t('chatButtonNewChat')}
          </button>

          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
            {t('chatRecentChats')}
          </p>

          <div className={historyListClassName}>
            {orderedConversations.map((conversation) => {
              const isActive = conversation.id === activeConversation?.id
              const preview =
                conversation.preview ??
                conversation.messages[conversation.messages.length - 1]?.text ??
                t('chatPreviewFallback')

              return (
                <div
                  key={conversation.id}
                  className={`rounded-xl border px-2 py-2 ${
                    isActive
                      ? 'border-[rgb(var(--brand-500))/0.4] bg-[rgb(var(--sea-50))]'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectConversation(conversation.id)}
                    className="w-full text-left"
                  >
                    <p className="truncate text-xs font-semibold text-slate-800">
                      {conversation.title}
                    </p>
                    <p className="mt-1 truncate text-[11px] text-slate-500">{preview}</p>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {formatConversationTime(conversation.updatedAt)}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteConversation(conversation.id)}
                    className="mt-2 w-full rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-500 transition hover:border-slate-300"
                  >
                    {t('chatButtonDelete')}
                  </button>
                </div>
              )
            })}
          </div>
        </aside>

        <div>
          {syncError ? (
            <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
              {syncError}
            </div>
          ) : null}

          {actionMessage ? (
            <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
              {actionMessage}
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void sendMessage(prompt, activeConversation?.id)}
                disabled={isLoading || isLoadingHistory || isBootingConversations}
                className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {prompt}
              </button>
            ))}
          </div>

          <div
            ref={messageListRef}
            className={messageListClassName}
          >
            {isBootingConversations ? (
              <div className="rounded-2xl bg-[rgb(var(--sea-50))] px-4 py-3 text-slate-700">
                {t('chatSyncingConversations')}
              </div>
            ) : null}

            {!isBootingConversations && activeConversation
              ? activeConversation.messages.map((message) => (
                  <div
                    key={message.id}
                    className="space-y-3 animate-[chat-pop_220ms_ease-out]"
                  >
                    {(() => {
                      const displayText =
                        message.id === 'assistant-welcome'
                          ? localizedWelcomeText
                          : message.text
                      const displaySuggestions =
                        message.id === 'assistant-welcome'
                          ? localizedWelcomeSuggestions
                          : message.suggestions

                      return (
                        <>
                    <div
                      className={`rounded-2xl px-4 py-3 ${
                        message.role === 'assistant'
                          ? 'bg-[rgb(var(--sea-50))] text-slate-700'
                          : 'ml-auto max-w-[92%] bg-[rgb(var(--ink-900))] text-white'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{displayText}</p>
                      <p
                        className={`mt-2 text-[11px] ${
                          message.role === 'assistant'
                            ? 'text-slate-500'
                            : 'text-white/70'
                        }`}
                      >
                        {formatMessageTime(message.timestamp)}
                      </p>
                    </div>

                    {message.role === 'assistant' && message.recommendations?.length ? (
                      <div className="grid gap-3">
                        {message.recommendations.map((item) => {
                          const isShortlisted = shortlistedTourIds.includes(item.tour.id)
                          const isCompared = comparedTourIds.includes(item.tour.id)
                          const matchScore = Math.round(clamp(item.score) * 100)

                          return (
                            <article
                              key={`${message.id}-${item.tour.id}`}
                              className="rounded-2xl border border-slate-200 bg-white px-4 py-3"
                            >
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                  <img
                                    src={getTourImageUrl(item.tour)}
                                    alt={item.tour.title}
                                    className="h-12 w-12 rounded-xl object-cover"
                                    loading="lazy"
                                  />
                                  <div>
                                    <p className="text-sm font-semibold text-slate-900">
                                      {item.tour.title}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                      {item.tour.destination}, {item.tour.country} ·{' '}
                                      {item.tour.durationDays} days · {item.tour.tier}
                                    </p>
                                  </div>
                                </div>
                                <p className="text-sm font-semibold text-slate-900">
                                  {formatMnt(item.tour.priceMnt)}
                                </p>
                              </div>

                              <div className="mt-3">
                                <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
                                  <span>{t('chatMatchScore')}</span>
                                  <span>{matchScore}%</span>
                                </div>
                                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                                  <div
                                    className="h-full rounded-full bg-[rgb(var(--brand-500))] transition-all duration-500"
                                    style={{ width: `${matchScore}%` }}
                                  />
                                </div>
                              </div>

                              {item.reasons.length ? (
                                <div className="mt-3 flex flex-wrap gap-2">
                                  {item.reasons.slice(0, 3).map((reason) => (
                                    <span
                                      key={reason}
                                      className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600"
                                    >
                                      {localizeReasonForUi(reason, language)}
                                    </span>
                                  ))}
                                </div>
                              ) : null}

                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void trackEvent(
                                      { type: 'click', tourId: item.tour.id },
                                      activeConversation.sessionId,
                                    )
                                  }
                                  className="rounded-full border border-slate-200 px-3 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-slate-300"
                                >
                                  {t('chatInterested')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void trackEvent(
                                      { type: 'booking', tourId: item.tour.id },
                                      activeConversation.sessionId,
                                    )
                                  }
                                  className="rounded-full bg-[rgb(var(--brand-500))] px-3 py-1 text-[11px] font-semibold text-white transition hover:translate-y-[-1px]"
                                >
                                  {t('chatBookTour')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleShortlist(item.tour.id)}
                                  className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                                    isShortlisted
                                      ? 'border-transparent bg-[rgb(var(--sea-100))] text-[rgb(var(--brand-600))]'
                                      : 'border-slate-200 text-slate-600 hover:border-slate-300'
                                  }`}
                                >
                                  {isShortlisted ? t('chatSaved') : t('chatSave')}
                                </button>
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
                                <button
                                  type="button"
                                  onClick={() =>
                                    void trackEvent(
                                      {
                                        type: 'feedback',
                                        tourId: item.tour.id,
                                        rating: 1,
                                      },
                                      activeConversation.sessionId,
                                    )
                                  }
                                  className="rounded-full border border-slate-200 px-3 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-slate-300"
                                >
                                  {t('chatHelpful')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void trackEvent(
                                      {
                                        type: 'feedback',
                                        tourId: item.tour.id,
                                        rating: -1,
                                      },
                                      activeConversation.sessionId,
                                    )
                                  }
                                  className="rounded-full border border-slate-200 px-3 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-slate-300"
                                >
                                  {t('chatNotRelevant')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void sendMessage(
                                      buildAskWhyPrompt(language, item.tour.title),
                                      activeConversation.id,
                                    )
                                  }
                                  disabled={isLoading}
                                  className="rounded-full border border-slate-200 px-3 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-slate-300 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  {t('chatAskWhy')}
                                </button>
                              </div>
                            </article>
                          )
                        })}
                      </div>
                    ) : null}

                    {message.role === 'assistant' && displaySuggestions?.length ? (
                      <div className="flex flex-wrap gap-2">
                        {displaySuggestions.map((suggestion) => (
                          <button
                            key={`${message.id}-${suggestion}`}
                            type="button"
                              disabled={isLoading}
                              onClick={() =>
                                void sendMessage(suggestion, activeConversation.id)
                              }
                            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    ) : null}
                        </>
                      )
                    })()}
                  </div>
                ))
              : null}

            {isLoadingHistory ? (
              <div className="rounded-2xl bg-[rgb(var(--sea-50))] px-4 py-3 text-slate-700">
                {t('chatLoadingHistory')}
              </div>
            ) : null}

            {isLoading ? (
              <div className="rounded-2xl bg-[rgb(var(--sea-50))] px-4 py-3 text-slate-700">
                <div className="flex items-center gap-2">
                  <span>{t('chatLoadingRecommendations')}</span>
                  <span className="typing-dots" aria-hidden="true">
                    <span className="typing-dot" />
                    <span className="typing-dot" />
                    <span className="typing-dot" />
                  </span>
                </div>
              </div>
            ) : null}
          </div>

          <form onSubmit={onSubmit} className="mt-5 flex items-center gap-2">
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={t('chatInputPlaceholder')}
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-[rgb(var(--brand-500))]"
            />
            <button
              type="submit"
              disabled={
                isLoading || isLoadingHistory || isBootingConversations || !input.trim()
              }
              className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[rgb(var(--ink-900))] text-white transition hover:translate-y-[-1px] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <ArrowRightIcon size={16} />
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
