import OpenAI from 'openai'
import type {
  ChatIntent,
  DestinationRow,
  Recommendation,
  ResponseLanguage,
  SessionContext,
} from './types'

type AssistantHistoryItem = {
  role: 'user' | 'assistant'
  content: string
}

type AssistantReplyInput = {
  userMessage: string
  intent: ChatIntent
  context: SessionContext
  recommendations: Recommendation[]
  destinationInfo: DestinationRow | null
  followUpQuestion?: string
  usedPopularFallback?: boolean
  recentMessages?: AssistantHistoryItem[]
}

const model = process.env.OPENAI_MODEL ?? 'gpt-4.1-mini'
const openaiClient = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null

const mntFormatter = new Intl.NumberFormat('en-US')
const formatMnt = (value: number) => `${mntFormatter.format(value)} MNT`

const formatShortDate = (value: string) => {
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(date)
}

const getResponseLanguage = (context: SessionContext): ResponseLanguage =>
  context.responseLanguage === 'mn' ? 'mn' : 'en'

const formatDuration = (days: number, language: ResponseLanguage) =>
  language === 'mn' ? `${days} хоног` : `${days} days`

const localizeReason = (reason: string, language: ResponseLanguage) => {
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

  const nextAvailabilityMatch = reason.match(/^Closest next availability is (.+)$/)
  if (nextAvailabilityMatch?.[1]) {
    return `Хамгийн ойр боломжит гарах өдөр: ${nextAvailabilityMatch[1]}`
  }

  const tierMatch = reason.match(
    /^Matches your (economy|standard|premium) tier preference$/,
  )
  if (tierMatch?.[1]) {
    return `Таны ${tierMatch[1]} түвшний сонголттой таарч байна`
  }

  const preferenceMatch = reason.match(/^Matches (\d+) travel preferences?$/)
  if (preferenceMatch?.[1]) {
    return `Таны ${preferenceMatch[1]} аяллын сонирхолд нийцэж байна`
  }

  if (reason === 'Comfortable fit for group travel') {
    return 'Олуулаа аялахад тохиромжтой'
  }

  if (reason === 'Trending among Mongolian travelers') {
    return 'Монгол аялагчдын дунд тренд болж байна'
  }

  if (reason === 'Balanced option for your plan') {
    return 'Таны төлөвлөгөөнд тэнцвэртэй сонголт'
  }

  if (reason === 'Most searched recently') {
    return 'Сүүлийн үед хамгийн их хайсан'
  }

  if (reason === 'Strong booking trend in Mongolia') {
    return 'Монголд захиалгын өсөлт өндөр'
  }

  return reason
}

const buildPlanningContextLine = (
  context: SessionContext,
  language: ResponseLanguage,
) => {
  const isMn = language === 'mn'
  const chunks: string[] = []

  if (context.destination) {
    chunks.push(`${isMn ? 'чиглэл' : 'destination'}: ${context.destination}`)
  }

  if (context.budgetMnt) {
    chunks.push(`${isMn ? 'төсөв' : 'budget'}: ${formatMnt(context.budgetMnt)}`)
  }

  if (context.durationDays) {
    chunks.push(
      `${isMn ? 'хугацаа' : 'duration'}: ${formatDuration(context.durationDays, language)}`,
    )
  }

  if (context.travelerCount) {
    chunks.push(`${isMn ? 'аялагчид' : 'travelers'}: ${context.travelerCount}`)
  }

  if (context.tierPreference) {
    chunks.push(`${isMn ? 'түвшин' : 'tier'}: ${context.tierPreference}`)
  }

  if (context.startDate && context.endDate) {
    chunks.push(
      `${isMn ? 'огноо' : 'dates'}: ${context.startDate}${
        isMn ? ' - ' : ' to '
      }${context.endDate}`,
    )
  }

  if (context.interests.length > 0) {
    chunks.push(`${isMn ? 'сонирхол' : 'interests'}: ${context.interests.join(', ')}`)
  }

  if (chunks.length === 0) {
    return undefined
  }

  return language === 'mn'
    ? `Төлөвлөгөөний төлөв: ${chunks.join(' | ')}`
    : `Plan snapshot: ${chunks.join(' | ')}`
}

const buildRecommendationLine = (
  item: Recommendation,
  index: number,
  language: ResponseLanguage,
) => {
  const reasons = item.reasons
    .slice(0, 2)
    .map((reason) => localizeReason(reason, language))
    .join('; ')
  const reasonText = reasons
    ? language === 'mn'
      ? ` | Яагаад: ${reasons}`
      : ` | Why: ${reasons}`
    : ''
  const nextLabel = language === 'mn' ? 'Дараагийн гаралт' : 'Next'

  return `${index + 1}. ${item.tour.title} - ${formatDuration(item.tour.durationDays, language)} - ${formatMnt(item.tour.priceMnt)} | ${nextLabel} ${formatShortDate(item.tour.availableDates.next)}${reasonText}`
}

const buildSmallTalkReply = ({
  userMessage,
  context,
  recommendations,
  followUpQuestion,
}: AssistantReplyInput): string => {
  const responseLanguage = getResponseLanguage(context)
  const normalized = userMessage.toLowerCase()
  const lines: string[] = []

  if (normalized.includes('thank')) {
    lines.push(
      responseLanguage === 'mn'
        ? 'Зүгээр ээ. Таны аяллын төлөвлөгөөнд туслахад баяртай байна.'
        : 'You are welcome. I am happy to help with your trip planning.',
    )
  } else if (/(hello|hi|hey|yo|good morning|good evening)/.test(normalized)) {
    lines.push(
      responseLanguage === 'mn'
        ? 'Сайн байна уу, тавтай морил. Богино асуулт ч, бүтэн аяллын төлөвлөгөө ч хамт хийж чадна.'
        : 'Hey, great to see you. I can help with both quick travel chats and full tour planning.',
    )
  } else if (normalized.includes('how are you')) {
    lines.push(
      responseLanguage === 'mn'
        ? 'Сайн байна, дараагийн аяллыг тань төлөвлөхөд бэлэн байна.'
        : 'Doing great, and ready to plan your next trip.',
    )
  } else {
    lines.push(
      responseLanguage === 'mn'
        ? 'Мэдээж. Чатлаад, танд тохирох аяллыг хамт олъё.'
        : 'Absolutely. I can chat and help you find a solid tour match.',
    )
  }

  if (recommendations.length > 0) {
    lines.push(
      responseLanguage === 'mn'
        ? 'Шууд үзэж болох хэдэн сонголт:'
        : 'Here are a few options you can check right away:',
    )
    recommendations.slice(0, 3).forEach((item, index) => {
      lines.push(
        `${index + 1}. ${item.tour.title} (${formatDuration(item.tour.durationDays, responseLanguage)}) - ${formatMnt(item.tour.priceMnt)}`,
      )
    })
  }

  if (followUpQuestion) {
    lines.push(followUpQuestion)
  } else if (!context.destination) {
    lines.push(
      responseLanguage === 'mn'
        ? 'Та эхлээд хаашаа явахыг хүсэж байна вэ?'
        : 'Where do you want to go first?',
    )
  } else if (!context.budgetMnt) {
    lines.push(
      responseLanguage === 'mn'
        ? 'Таны төсөв хэдэн MNT орчим вэ?'
        : 'What budget do you want to keep in MNT?',
    )
  } else if (!context.durationDays) {
    lines.push(
      responseLanguage === 'mn'
        ? 'Та хэдэн хоног аялахаар төлөвлөж байна вэ?'
        : 'How many days are you planning to travel?',
    )
  }

  return lines.join('\n')
}

const buildFallbackReply = (input: AssistantReplyInput): string => {
  if (input.intent === 'small_talk') {
    return buildSmallTalkReply(input)
  }

  const {
    intent,
    context,
    recommendations,
    destinationInfo,
    followUpQuestion,
    usedPopularFallback,
  } = input
  const responseLanguage = getResponseLanguage(context)
  const lines: string[] = []
  const planningContextLine = buildPlanningContextLine(context, responseLanguage)

  if (intent === 'destination_question' && destinationInfo) {
    lines.push(
      `${destinationInfo.name}, ${destinationInfo.country}: ${destinationInfo.summary}`,
    )

    if (destinationInfo.best_season) {
      lines.push(
        responseLanguage === 'mn'
          ? `Хамгийн тохиромжтой улирал: ${destinationInfo.best_season}.`
          : `Best season: ${destinationInfo.best_season}.`,
      )
    }

    if (destinationInfo.average_budget_mnt) {
      lines.push(
        responseLanguage === 'mn'
          ? `Ерөнхий багцын үнэ ойролцоогоор ${formatMnt(destinationInfo.average_budget_mnt)}-аас эхэлдэг.`
          : `Typical package range starts around ${formatMnt(destinationInfo.average_budget_mnt)}.`,
      )
    }

    if (followUpQuestion) {
      lines.push(followUpQuestion)
    }

    return lines.join('\n')
  } else if (intent === 'popular_tours') {
    lines.push(
      responseLanguage === 'mn'
        ? 'Одоогоор Монгол аялагчдын дунд тренд болж буй аяллууд:'
        : 'These tours are currently trending among Mongolian travelers:',
    )
  } else if (usedPopularFallback && recommendations.length > 0) {
    lines.push(
      responseLanguage === 'mn'
        ? 'Таны шүүлтүүрт яг тохирох үр дүн цөөн байсан тул дараах түгээмэл сонголтуудыг санал болгож байна:'
        : 'I could not find exact matches for your filters, but these popular alternatives could work for your trip:',
    )
  } else if (recommendations.length > 0) {
    const focus: string[] = []
    if (context.budgetMnt) {
      focus.push(
        responseLanguage === 'mn'
          ? `төсөв ${formatMnt(context.budgetMnt)}`
          : `budget ${formatMnt(context.budgetMnt)}`,
      )
    }
    if (context.durationDays) {
      focus.push(formatDuration(context.durationDays, responseLanguage))
    }
    if (context.tierPreference) {
      focus.push(
        responseLanguage === 'mn'
          ? `${context.tierPreference} түвшин`
          : `${context.tierPreference} tier`,
      )
    }

    const focusText = focus.length
      ? responseLanguage === 'mn'
        ? ` (${focus.join(', ')})`
        : ` for your ${focus.join(' and ')}`
      : ''

    lines.push(
      responseLanguage === 'mn'
        ? `Танд хамгийн тохирох аяллын сонголтууд${focusText}:`
        : `Here are the best tour matches${focusText}:`,
    )
  } else {
    lines.push(
      responseLanguage === 'mn'
        ? 'Яг тохирох аялал одоогоор олдсонгүй. Илүү нарийвчилбал илүү оновчтой санал өгье.'
        : 'I could not find exact matches yet, but I can refine the search with a little more detail.',
    )
  }

  if (planningContextLine) {
    lines.push(planningContextLine)
  }

  if (recommendations.length > 0) {
    lines.push(
      responseLanguage === 'mn'
        ? 'Дараагийн алхамд тохирох шилдэг сонголтууд:'
        : 'Top options for your next step:',
    )
    recommendations.slice(0, 4).forEach((item, index) => {
      lines.push(buildRecommendationLine(item, index, responseLanguage))
    })
  }

  if (followUpQuestion) {
    lines.push(followUpQuestion)
  }

  return lines.join('\n')
}

const toRecentHistorySummary = (messages: AssistantHistoryItem[] = []) =>
  messages
    .slice(-8)
    .map((message) => `${message.role}: ${message.content}`)
    .join('\n')

const tryGenerateOpenAiReply = async (
  input: AssistantReplyInput,
  fallbackReply: string,
): Promise<string | null> => {
  if (!openaiClient) {
    return null
  }

  const responseLanguage = getResponseLanguage(input.context)
  const languageInstruction =
    responseLanguage === 'mn'
      ? 'Respond in Mongolian using Cyrillic script. Keep destination and tour names unchanged where needed.'
      : 'Respond in English.'

  const recommendationSummary = input.recommendations
    .slice(0, 5)
    .map(
      (item) =>
        `${item.tour.title} | ${item.tour.destination}, ${item.tour.country} | ${formatDuration(item.tour.durationDays, responseLanguage)} | ${item.tour.priceMnt} MNT | reasons: ${item.reasons.map((reason) => localizeReason(reason, responseLanguage)).join(', ')}`,
    )
    .join('\n')

  const recentHistory = toRecentHistorySummary(input.recentMessages)

  try {
    const response = await openaiClient.responses.create({
      model,
      temperature: 0.45,
      max_output_tokens: 360,
      input: [
        {
          role: 'system',
          content:
            `You are TripCon, an AI travel concierge for Mongolian travelers. ${languageInstruction} Handle both casual conversation and practical trip planning. Keep answers concise and concrete. For planning requests: (1) confirm the current plan context in one short line, (2) list the best 2-4 options with duration + MNT price + one reason each, and (3) ask exactly one follow-up question that moves the plan forward.`,
        },
        {
          role: 'user',
          content: `Recent conversation:\n${recentHistory || 'None'}\n\nUser message: ${input.userMessage}\nIntent: ${input.intent}\nContext: ${JSON.stringify(input.context)}\nDestination info: ${JSON.stringify(input.destinationInfo)}\nRecommendations:\n${recommendationSummary || 'None'}\n\nFallback draft:\n${fallbackReply}`,
        },
      ],
    })

    const text = response.output_text?.trim()
    return text || null
  } catch (error) {
    console.error('[tripcon-api] OpenAI generation failed:', error)
    return null
  }
}

export const createAssistantReply = async (
  input: AssistantReplyInput,
): Promise<string> => {
  const fallbackReply = buildFallbackReply(input)
  const aiReply = await tryGenerateOpenAiReply(input, fallbackReply)
  return aiReply ?? fallbackReply
}
