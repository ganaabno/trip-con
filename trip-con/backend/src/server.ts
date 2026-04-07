import 'dotenv/config'
import cors from 'cors'
import express from 'express'
import multer from 'multer'
import { z } from 'zod'
import { v2 as cloudinary } from 'cloudinary'
import {
  createAuthToken,
  getBearerToken,
  hashPassword,
  normalizeEmail,
  verifyAuthToken,
  verifyPassword,
} from './auth'
import { createAssistantReply } from './assistant'
import { dbQuery, pool } from './db'
import { parseUserMessage } from './intent'
import {
  getDestinationInfo,
  getKnownDestinations,
  getPopularTours,
  getRecommendedTours,
} from './recommendations'
import type {
  AppUserRow,
  AuthenticatedUser,
  ChatIntent,
  ParsedUserInput,
  Recommendation,
  ResponseLanguage,
  SessionContext,
  TourTier,
  UserRole,
} from './types'

type SessionRow = {
  id: string
  context: SessionContext | null
  title: string | null
  user_id: string | null
}

type ChatHistoryRow = {
  role: 'user' | 'assistant'
  content: string
}

type ChatMessageRow = {
  id: string
  role: 'user' | 'assistant'
  content: string
  meta: Record<string, unknown> | null
  created_at: string
}

type ChatSessionListRow = {
  id: string
  title: string | null
  last_intent: ChatIntent | null
  created_at: string
  updated_at: string
  preview: string | null
}

type CompareTourRow = {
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

type AlertSubscriptionRow = {
  id: string
  user_id: string
  tour_id: string
  channels: string[]
  target_price_mnt: number | null
  notify_on_availability: boolean
  last_notified_price_mnt: number | null
  last_notified_next_available: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

type AlertSubscriptionWithTourRow = AlertSubscriptionRow & {
  title: string
  destination: string
  country: string
  image_url: string | null
  price_mnt: number
  next_available: string
}

type AlertNotificationRow = {
  id: string
  subscription_id: string
  user_id: string
  tour_id: string
  channel: string
  event_type: 'price_drop' | 'availability_change'
  message: string
  payload: Record<string, unknown> | null
  status: 'pending' | 'sent' | 'failed'
  is_read: boolean
  created_at: string
  sent_at: string | null
  title: string
  destination: string
  country: string
  image_url: string | null
  price_mnt: number
  next_available: string
}

type AlertCountRow = {
  unread_count: string | number
}

type AlertSubscriptionTriggerRow = {
  id: string
  user_id: string
  channels: string[]
  target_price_mnt: number | null
  notify_on_availability: boolean
  last_notified_price_mnt: number | null
  last_notified_next_available: string | null
  user_email: string
}

type AdminCountsRow = {
  tours_count: string | number
  destinations_count: string | number
  users_count: string | number
}

type AdminTourListRow = {
  id: string
  slug: string
  title: string
  destination: string
  country: string
  tier: TourTier
  image_url: string | null
  updated_at: string
}

type AdminDestinationListRow = {
  id: string
  slug: string
  name: string
  country: string
  best_season: string | null
  created_at: string
}

type AdminUserListRow = {
  id: string
  email: string
  role: UserRole
  display_name: string
  created_at: string
}

const app = express()

const frontendOrigin = process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173'
app.use(
  cors({
    origin: frontendOrigin.split(',').map((origin) => origin.trim()),
  }),
)
app.use(express.json({ limit: '2mb' }))

const isProduction = process.env.NODE_ENV === 'production'

const DEFAULT_ADMIN_EMAIL = normalizeEmail(
  process.env.ADMIN_EMAIL ?? 'admin@tripcon.local',
)
const DEFAULT_USER_EMAIL = normalizeEmail(
  process.env.DEFAULT_USER_EMAIL ?? 'user@tripcon.local',
)

const adminPasswordFromEnv = process.env.ADMIN_PASSWORD?.trim()
const userPasswordFromEnv = process.env.DEFAULT_USER_PASSWORD?.trim()

if (!adminPasswordFromEnv) {
  console.warn(
    isProduction
      ? `[tripcon-api] ADMIN_PASSWORD is not set. Default admin seeding is disabled in production for ${DEFAULT_ADMIN_EMAIL}.`
      : `[tripcon-api] ADMIN_PASSWORD is not set. Using a development fallback for ${DEFAULT_ADMIN_EMAIL}.`,
  )
}

if (!userPasswordFromEnv) {
  console.warn(
    isProduction
      ? `[tripcon-api] DEFAULT_USER_PASSWORD is not set. Default user seeding is disabled in production for ${DEFAULT_USER_EMAIL}.`
      : `[tripcon-api] DEFAULT_USER_PASSWORD is not set. Using a development fallback for ${DEFAULT_USER_EMAIL}.`,
  )
}

const CHAT_RATE_LIMIT_WINDOW_MS = Number(
  process.env.CHAT_RATE_LIMIT_WINDOW_MS ?? 60_000,
)
const CHAT_RATE_LIMIT_MAX_REQUESTS = Number(
  process.env.CHAT_RATE_LIMIT_MAX_REQUESTS ?? 25,
)

const chatRateLimitStore = new Map<string, { count: number; windowStart: number }>()

const cloudinaryCloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim()
const cloudinaryApiKey = process.env.CLOUDINARY_API_KEY?.trim()
const cloudinaryApiSecret = process.env.CLOUDINARY_API_SECRET?.trim()

const isCloudinaryConfigured = Boolean(
  cloudinaryCloudName && cloudinaryApiKey && cloudinaryApiSecret,
)

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: cloudinaryCloudName,
    api_key: cloudinaryApiKey,
    api_secret: cloudinaryApiSecret,
    secure: true,
  })
} else {
  console.warn(
    '[tripcon-api] Cloudinary is not configured. Tour image uploads are disabled until CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET are set.',
  )
}

const maxTourImageUploadBytesRaw = Number(
  process.env.MAX_TOUR_IMAGE_UPLOAD_BYTES ?? 8_000_000,
)
const maxTourImageUploadBytes =
  Number.isFinite(maxTourImageUploadBytesRaw) && maxTourImageUploadBytesRaw > 0
    ? Math.floor(maxTourImageUploadBytesRaw)
    : 8_000_000

const allowedImageMimeTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/svg+xml',
])

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxTourImageUploadBytes,
  },
  fileFilter: (_request, file, callback) => {
    if (!allowedImageMimeTypes.has(file.mimetype)) {
      callback(
        new Error(
          'Unsupported image type. Use JPG, PNG, WEBP, AVIF, GIF, or SVG.',
        ),
      )
      return
    }

    callback(null, true)
  },
})

const dateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

const numberFromUnknown = (value: unknown) => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value
  }

  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value.replace(/,/g, ''))
    if (Number.isFinite(parsed)) {
      return parsed
    }
  }

  return undefined
}

const normalizeOptionalText = (value?: string | null) => {
  if (typeof value !== 'string') {
    return undefined
  }

  const trimmed = value.trim()
  return trimmed ? trimmed : undefined
}

const toSlug = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const toCleanInterests = (values: string[] = []) =>
  [...new Set(values.map((value) => value.toLowerCase().trim()).filter(Boolean))]

const toCleanLabels = (values: string[] = []) =>
  [...new Set(values.map((value) => value.trim()).filter(Boolean))]

const tourTierSchema = z.enum(['economy', 'standard', 'premium'])
const responseLanguageSchema = z.enum(['en', 'mn'])
const alertChannelSchema = z.enum(['in_app', 'email', 'telegram'])

type AlertChannel = z.infer<typeof alertChannelSchema>
type AlertEventType = 'price_drop' | 'availability_change'

const contextSchema = z.object({
  budgetMnt: z
    .any()
    .transform(numberFromUnknown)
    .pipe(z.number().int().positive().max(100_000_000).optional()),
  durationDays: z
    .any()
    .transform(numberFromUnknown)
    .pipe(z.number().int().positive().max(60).optional()),
  travelerCount: z
    .any()
    .transform(numberFromUnknown)
    .pipe(z.number().int().positive().max(20).optional()),
  tierPreference: tourTierSchema.optional(),
  interests: z.array(z.string().min(1).max(32)).max(10).optional(),
  destination: z.string().min(1).max(80).optional(),
  travelerOrigin: z.string().min(2).max(80).optional(),
  responseLanguage: responseLanguageSchema.optional(),
  startDate: dateStringSchema.optional(),
  endDate: dateStringSchema.optional(),
})

const chatRequestSchema = z.object({
  sessionId: z.string().uuid().optional(),
  message: z.string().trim().min(1).max(1200),
  context: contextSchema.optional(),
})

const discoverRequestSchema = z.object({
  context: contextSchema.default({}),
  limit: z
    .any()
    .transform(numberFromUnknown)
    .pipe(z.number().int().positive().max(10).optional()),
})

const compareToursRequestSchema = z.object({
  tourIds: z.array(z.string().uuid()).min(2).max(4),
})

const eventRequestSchema = z.object({
  type: z.enum(['search', 'booking', 'click', 'impression', 'feedback']),
  sessionId: z.string().uuid().optional(),
  tourId: z.string().uuid().optional(),
  query: z.string().trim().min(1).max(400).optional(),
  rating: z.number().int().min(-1).max(1).optional(),
})

const loginRequestSchema = z.object({
  email: z.string().trim().email().max(160).transform(normalizeEmail),
  password: z.string().min(8).max(200),
})

const signupRequestSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160).transform(normalizeEmail),
  password: z.string().min(8).max(200),
  role: z.enum(['user', 'admin']).default('user'),
})

const adminUserSchema = z.object({
  email: z.string().trim().email().max(160).transform(normalizeEmail),
  password: z.string().min(8).max(200),
  role: z.enum(['user', 'admin']),
  displayName: z.string().trim().min(2).max(80),
})

const destinationPayloadSchema = z.object({
  slug: z.string().trim().min(2).max(80).transform(toSlug),
  name: z.string().trim().min(2).max(80),
  country: z.string().trim().min(2).max(80),
  region: z.string().trim().min(2).max(80),
  summary: z.string().trim().min(10).max(500),
  bestSeason: z.string().trim().max(60).optional(),
  highlights: z.array(z.string().trim().min(1).max(80)).max(12).default([]),
  averageBudgetMnt: z
    .any()
    .transform(numberFromUnknown)
    .pipe(z.number().int().positive().max(100_000_000).optional()),
})

const tourPayloadSchema = z.object({
  slug: z.string().trim().min(2).max(80).transform(toSlug),
  title: z.string().trim().min(2).max(120),
  subtitle: z.string().trim().max(180).optional(),
  imageUrl: z.string().trim().url().max(1500).optional(),
  country: z.string().trim().min(2).max(80),
  destination: z.string().trim().min(2).max(80),
  region: z.string().trim().min(2).max(80),
  durationDays: z
    .any()
    .transform(numberFromUnknown)
    .pipe(z.number().int().positive().max(60)),
  priceMnt: z
    .any()
    .transform(numberFromUnknown)
    .pipe(z.number().int().positive().max(100_000_000)),
  popularityScore: z
    .any()
    .transform(numberFromUnknown)
    .pipe(z.number().min(0).max(1).optional()),
  bookingCount: z
    .any()
    .transform(numberFromUnknown)
    .pipe(z.number().int().min(0).max(1_000_000).optional()),
  searchCount: z
    .any()
    .transform(numberFromUnknown)
    .pipe(z.number().int().min(0).max(1_000_000).optional()),
  trendScore: z
    .any()
    .transform(numberFromUnknown)
    .pipe(z.number().min(0).max(1).optional()),
  tier: tourTierSchema,
  interests: z.array(z.string().trim().min(1).max(32)).max(12).default([]),
  availableFrom: dateStringSchema,
  availableTo: dateStringSchema,
  nextAvailable: dateStringSchema,
})

const bulkImportSchema = z
  .object({
    users: z.array(adminUserSchema).max(30).default([]),
    destinations: z.array(destinationPayloadSchema).max(100).default([]),
    tours: z.array(tourPayloadSchema).max(100).default([]),
  })
  .refine(
    (payload) =>
      payload.users.length > 0 ||
      payload.destinations.length > 0 ||
      payload.tours.length > 0,
    {
      message: 'Provide at least one user, destination, or tour to import.',
    },
  )

const claimSessionsRequestSchema = z.object({
  sessionIds: z.array(z.string().uuid()).max(50).default([]),
})

const sessionIdParamSchema = z.object({
  sessionId: z.string().uuid(),
})

const alertSubscriptionRequestSchema = z.object({
  tourId: z.string().uuid(),
  channels: z.array(alertChannelSchema).min(1).max(3).optional(),
  targetPriceMnt: z
    .any()
    .transform(numberFromUnknown)
    .pipe(z.number().int().positive().max(100_000_000).optional()),
  notifyOnAvailability: z.boolean().optional().default(true),
})

const alertSubscriptionIdParamSchema = z.object({
  subscriptionId: z.string().uuid(),
})

const alertNotificationIdParamSchema = z.object({
  notificationId: z.string().uuid(),
})

class SessionAccessError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SessionAccessError'
  }
}

const defaultSessionTitle = 'New trip plan'

const normalizeSessionTitle = (value?: string | null) => {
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

const deriveSessionTitleFromMessage = (message: string) => {
  const normalized = normalizeSessionTitle(message)
  return normalized ?? defaultSessionTitle
}

const knownAlertChannels: AlertChannel[] = ['in_app', 'email', 'telegram']

const isAlertChannel = (value: string): value is AlertChannel =>
  knownAlertChannels.includes(value as AlertChannel)

const normalizeAlertChannels = (values: string[] = []): AlertChannel[] => {
  const channels = [...new Set(values.map((value) => value.trim().toLowerCase()))]
    .filter((value): value is AlertChannel => isAlertChannel(value))

  if (channels.length === 0) {
    return ['in_app']
  }

  if (!channels.includes('in_app')) {
    return ['in_app', ...channels]
  }

  return channels
}

const defaultContext: SessionContext = {
  interests: [],
  travelerOrigin: 'Mongolia',
  responseLanguage: 'en',
}

const toOptionalDateString = (value?: string) => {
  if (!value) {
    return undefined
  }

  const normalized = value.trim()
  return /^\d{4}-\d{2}-\d{2}$/.test(normalized) ? normalized : undefined
}

const getDurationFromDateRange = (
  startDate?: string,
  endDate?: string,
): number | undefined => {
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

const mergeContext = (
  baseContext: SessionContext,
  parsedInput: ParsedUserInput,
  clientContext?: z.infer<typeof contextSchema>,
): SessionContext => {
  const baseInterests = Array.isArray(baseContext.interests)
    ? baseContext.interests
    : []
  const baseTravelerOrigin =
    typeof baseContext.travelerOrigin === 'string' &&
    baseContext.travelerOrigin.trim()
      ? baseContext.travelerOrigin
      : 'Mongolia'
  const baseResponseLanguage: ResponseLanguage =
    baseContext.responseLanguage === 'mn' ? 'mn' : 'en'

  const mergedStartDate =
    toOptionalDateString(clientContext?.startDate) ??
    toOptionalDateString(baseContext.startDate)

  const mergedEndDate =
    toOptionalDateString(clientContext?.endDate) ??
    toOptionalDateString(baseContext.endDate)

  const durationFromDates = getDurationFromDateRange(
    mergedStartDate,
    mergedEndDate,
  )

  return {
    budgetMnt:
      parsedInput.budgetMnt ?? clientContext?.budgetMnt ?? baseContext.budgetMnt,
    durationDays:
      parsedInput.durationDays ??
      clientContext?.durationDays ??
      durationFromDates ??
      baseContext.durationDays,
    travelerCount:
      parsedInput.travelerCount ??
      clientContext?.travelerCount ??
      baseContext.travelerCount,
    tierPreference:
      parsedInput.tierPreference ??
      clientContext?.tierPreference ??
      baseContext.tierPreference,
    destination:
      parsedInput.destination ?? clientContext?.destination ?? baseContext.destination,
    travelerOrigin: clientContext?.travelerOrigin ?? baseTravelerOrigin,
    responseLanguage: clientContext?.responseLanguage ?? baseResponseLanguage,
    startDate: mergedStartDate,
    endDate: mergedEndDate,
    interests: toCleanInterests([
      ...baseInterests,
      ...(clientContext?.interests ?? []),
      ...parsedInput.interests,
    ]),
  }
}

const getFollowUpQuestion = (
  intent: ChatIntent,
  context: SessionContext,
  hasDirectRecommendations: boolean,
): string | undefined => {
  const isMn = context.responseLanguage === 'mn'

  if (intent === 'small_talk' && !context.destination) {
    return isMn
      ? 'Та эхлээд аль чиглэлийг сонирхож байна вэ?'
      : 'Which destination are you thinking about first?'
  }

  if (
    (intent === 'general' || intent === 'budget_tours' || intent === 'duration_tours') &&
    !context.destination
  ) {
    return isMn
      ? 'Та зорих газраа аль хэдийн сонгосон уу, эсвэл хамгийн боломжийн хувилбаруудаас санал болгох уу?'
      : 'Do you already have a destination in mind, or should I suggest top value options?'
  }

  if ((intent === 'budget_tours' || intent === 'general') && !context.durationDays) {
    return isMn
      ? 'Та хэдэн хоног аялахаар төлөвлөж байна вэ?'
      : 'How many days are you planning to travel?'
  }

  if ((intent === 'duration_tours' || intent === 'general') && !context.budgetMnt) {
    return isMn ? 'Таны төсөв хэдэн MNT вэ?' : 'What is your budget in MNT?'
  }

  if (!hasDirectRecommendations && context.budgetMnt && context.durationDays) {
    return isMn
      ? 'Энэ төсөв, хугацаанд яг тохирох аялал олдсонгүй. Төсвөө бага зэрэг нэмэх үү, эсвэл аяллын хугацаагаа өөрчлөх үү?'
      : 'I could not find a close match for that budget and duration. Would you like to increase the budget a little or adjust the trip length?'
  }

  if (
    !hasDirectRecommendations &&
    context.startDate &&
    context.endDate &&
    context.destination
  ) {
    return isMn
      ? 'Таны сонгосон яг энэ огноонд тохирох аялал олдсонгүй. Хамгийн ойр гарах боломжтой өдрүүдийг шалгах уу?'
      : 'I could not find a tour exactly in that date window. Should I check the nearest available departure dates?'
  }

  if (!hasDirectRecommendations && context.interests.length === 0) {
    return isMn
      ? 'Та далай, соёл, адал явдал, хоол эсвэл амралтын төрлийн аялал илүү сонирхож байна уу?'
      : 'Do you prefer beach, culture, adventure, food, or wellness tours?'
  }

  if (hasDirectRecommendations && !context.tierPreference) {
    return isMn
      ? 'Та economy, standard эсвэл premium сонголт хүсэж байна уу?'
      : 'Do you want economy, standard, or premium options?'
  }

  return undefined
}

const toAuthenticatedUser = (row: AppUserRow): AuthenticatedUser => ({
  id: row.id,
  email: row.email,
  role: row.role,
  displayName: row.display_name,
})

const ensureAuthTables = async () => {
  await dbQuery<Record<string, never>>(`create extension if not exists "pgcrypto"`)
  await dbQuery<Record<string, never>>(
    `
      create table if not exists public.app_users (
        id uuid primary key default gen_random_uuid(),
        email text not null unique,
        password_hash text not null,
        role text not null check (role in ('user', 'admin')),
        display_name text not null,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      )
    `,
  )
  await dbQuery<Record<string, never>>(
    `create index if not exists app_users_role_idx on public.app_users(role)`,
  )
}

const ensureTourMediaColumns = async () => {
  await dbQuery<Record<string, never>>(
    `alter table public.tours add column if not exists image_url text`,
  )

  await dbQuery<Record<string, never>>(
    `
      update public.tours
      set image_url = concat('https://picsum.photos/seed/', slug, '/1600/1000')
      where image_url is null or btrim(image_url) = ''
    `,
  )
}

const ensureChatSessionOwnershipColumns = async () => {
  await dbQuery<Record<string, never>>(
    `alter table public.chat_sessions add column if not exists user_id uuid references public.app_users(id) on delete set null`,
  )

  await dbQuery<Record<string, never>>(
    `alter table public.chat_sessions add column if not exists title text`,
  )

  await dbQuery<Record<string, never>>(
    `create index if not exists chat_sessions_user_updated_idx on public.chat_sessions(user_id, updated_at desc)`,
  )

  await dbQuery<Record<string, never>>(
    `create index if not exists chat_messages_session_created_idx on public.chat_messages(session_id, created_at desc)`,
  )
}

const ensureAlertTables = async () => {
  await dbQuery<Record<string, never>>(
    `
      create or replace function public.set_updated_at()
      returns trigger
      language plpgsql
      as $$
      begin
        new.updated_at = now();
        return new;
      end;
      $$;
    `,
  )

  await dbQuery<Record<string, never>>(
    `
      create table if not exists public.alert_subscriptions (
        id uuid primary key default gen_random_uuid(),
        user_id uuid not null references public.app_users(id) on delete cascade,
        tour_id uuid not null references public.tours(id) on delete cascade,
        channels text[] not null default array['in_app']::text[]
          check (
            cardinality(channels) > 0
            and channels <@ array['in_app', 'email', 'telegram']::text[]
          ),
        target_price_mnt integer check (target_price_mnt > 0),
        notify_on_availability boolean not null default true,
        last_notified_price_mnt integer,
        last_notified_next_available date,
        is_active boolean not null default true,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        unique (user_id, tour_id)
      )
    `,
  )

  await dbQuery<Record<string, never>>(
    `
      create table if not exists public.alert_notifications (
        id uuid primary key default gen_random_uuid(),
        subscription_id uuid not null references public.alert_subscriptions(id) on delete cascade,
        user_id uuid not null references public.app_users(id) on delete cascade,
        tour_id uuid not null references public.tours(id) on delete cascade,
        channel text not null check (channel in ('in_app', 'email', 'telegram')),
        event_type text not null check (event_type in ('price_drop', 'availability_change')),
        message text not null,
        payload jsonb not null default '{}'::jsonb,
        status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
        is_read boolean not null default false,
        created_at timestamptz not null default now(),
        sent_at timestamptz
      )
    `,
  )

  await dbQuery<Record<string, never>>(
    `create index if not exists alert_subscriptions_user_updated_idx on public.alert_subscriptions(user_id, updated_at desc)`,
  )
  await dbQuery<Record<string, never>>(
    `create index if not exists alert_subscriptions_tour_active_idx on public.alert_subscriptions(tour_id) where is_active = true`,
  )
  await dbQuery<Record<string, never>>(
    `create index if not exists alert_notifications_user_created_idx on public.alert_notifications(user_id, created_at desc)`,
  )
  await dbQuery<Record<string, never>>(
    `create index if not exists alert_notifications_user_unread_idx on public.alert_notifications(user_id, is_read, created_at desc)`,
  )

  await dbQuery<Record<string, never>>(
    `
      do $$
      begin
        if not exists (
          select 1
          from pg_trigger
          where tgname = 'set_alert_subscriptions_updated_at'
        ) then
          create trigger set_alert_subscriptions_updated_at
          before update on public.alert_subscriptions
          for each row
          execute function public.set_updated_at();
        end if;
      end
      $$;
    `,
  )
}

const uploadTourImageToCloudinary = async (file: Express.Multer.File) => {
  if (!isCloudinaryConfigured) {
    throw new Error(
      'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.',
    )
  }

  return new Promise<{ secureUrl: string; publicId: string }>((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: 'tripcon/tours',
        resource_type: 'image',
        overwrite: false,
        unique_filename: true,
        transformation: [
          {
            width: 1600,
            height: 1000,
            crop: 'fill',
            gravity: 'auto',
            quality: 'auto',
            fetch_format: 'auto',
          },
        ],
      },
      (error, result) => {
        if (error || !result?.secure_url || !result.public_id) {
          reject(error ?? new Error('Cloudinary upload failed'))
          return
        }

        resolve({
          secureUrl: result.secure_url,
          publicId: result.public_id,
        })
      },
    )

    uploadStream.end(file.buffer)
  })
}

const createAppUser = async (input: z.infer<typeof signupRequestSchema>) => {
  const rows = await dbQuery<AppUserRow>(
    `
      insert into public.app_users (
        email,
        password_hash,
        role,
        display_name
      )
      values ($1, $2, $3, $4)
      returning id, email, password_hash, role, display_name
    `,
    [
      input.email,
      hashPassword(input.password),
      input.role,
      input.displayName.trim(),
    ],
  )

  return rows[0]
}

const upsertAppUser = async (input: z.infer<typeof adminUserSchema>) => {
  const rows = await dbQuery<AppUserRow>(
    `
      insert into public.app_users (
        email,
        password_hash,
        role,
        display_name
      )
      values ($1, $2, $3, $4)
      on conflict (email) do update
      set
        password_hash = excluded.password_hash,
        role = excluded.role,
        display_name = excluded.display_name,
        updated_at = now()
      returning id, email, password_hash, role, display_name
    `,
    [
      input.email,
      hashPassword(input.password),
      input.role,
      input.displayName.trim(),
    ],
  )

  return rows[0]
}

const upsertDestination = async (
  input: z.infer<typeof destinationPayloadSchema>,
) => {
  const rows = await dbQuery<AdminDestinationListRow>(
    `
      insert into public.destinations (
        slug,
        name,
        country,
        region,
        summary,
        best_season,
        highlights,
        average_budget_mnt
      )
      values ($1, $2, $3, $4, $5, $6, $7::text[], $8)
      on conflict (slug) do update
      set
        name = excluded.name,
        country = excluded.country,
        region = excluded.region,
        summary = excluded.summary,
        best_season = excluded.best_season,
        highlights = excluded.highlights,
        average_budget_mnt = excluded.average_budget_mnt
      returning
        id,
        slug,
        name,
        country,
        best_season,
        created_at::text
    `,
    [
      input.slug,
      input.name.trim(),
      input.country.trim(),
      input.region.trim(),
      input.summary.trim(),
      normalizeOptionalText(input.bestSeason) ?? null,
      toCleanLabels(input.highlights),
      input.averageBudgetMnt ?? null,
    ],
  )

  return rows[0]
}

const upsertTour = async (input: z.infer<typeof tourPayloadSchema>) => {
  const [existingTour] = await dbQuery<{
    id: string
    price_mnt: number
    next_available: string
  }>(
    `
      select id, price_mnt, next_available::text
      from public.tours
      where slug = $1
      limit 1
    `,
    [input.slug],
  )

  const rows = await dbQuery<AdminTourListRow>(
    `
      insert into public.tours (
        slug,
        title,
        subtitle,
        image_url,
        country,
        destination,
        region,
        duration_days,
        price_mnt,
        popularity_score,
        booking_count,
        search_count,
        trend_score,
        tier,
        interests,
        available_from,
        available_to,
        next_available
      )
      values (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11, $12, $13,
        $14, $15::text[], $16, $17, $18
      )
      on conflict (slug) do update
      set
        title = excluded.title,
        subtitle = excluded.subtitle,
        image_url = excluded.image_url,
        country = excluded.country,
        destination = excluded.destination,
        region = excluded.region,
        duration_days = excluded.duration_days,
        price_mnt = excluded.price_mnt,
        popularity_score = excluded.popularity_score,
        booking_count = excluded.booking_count,
        search_count = excluded.search_count,
        trend_score = excluded.trend_score,
        tier = excluded.tier,
        interests = excluded.interests,
        available_from = excluded.available_from,
        available_to = excluded.available_to,
        next_available = excluded.next_available,
        updated_at = now()
      returning
        id,
        slug,
        title,
        destination,
        country,
        tier,
        image_url,
        updated_at::text
    `,
    [
      input.slug,
      input.title.trim(),
      normalizeOptionalText(input.subtitle) ?? null,
      normalizeOptionalText(input.imageUrl) ?? null,
      input.country.trim(),
      input.destination.trim(),
      input.region.trim(),
      input.durationDays,
      input.priceMnt,
      input.popularityScore ?? 0,
      input.bookingCount ?? 0,
      input.searchCount ?? 0,
      input.trendScore ?? 0,
      input.tier,
      toCleanInterests(input.interests),
      input.availableFrom,
      input.availableTo,
      input.nextAvailable,
    ],
  )

  if (rows[0]) {
    await createAlertNotificationsForTourUpdate(
      rows[0].id,
      existingTour?.price_mnt ?? null,
      existingTour?.next_available ?? null,
    )
  }

  return rows[0]
}

const ensureDefaultUsers = async () => {
  await ensureAuthTables()

  const defaultAdminPassword =
    adminPasswordFromEnv ?? (isProduction ? undefined : 'TripConAdmin123!')
  const defaultUserPassword =
    userPasswordFromEnv ?? (isProduction ? undefined : 'TripConUser123!')

  if (!defaultAdminPassword || !defaultUserPassword) {
    console.warn(
      '[tripcon-api] Skipping default account seeding because required passwords are not configured.',
    )
    return
  }

  await upsertAppUser({
    email: DEFAULT_ADMIN_EMAIL,
    password: defaultAdminPassword,
    role: 'admin',
    displayName: 'TripCon Admin',
  })

  await upsertAppUser({
    email: DEFAULT_USER_EMAIL,
    password: defaultUserPassword,
    role: 'user',
    displayName: 'TripCon User',
  })
}

const getAuthenticatedUser = async (
  request: express.Request,
): Promise<AuthenticatedUser | null> => {
  const token = getBearerToken(request)

  if (!token) {
    return null
  }

  const payload = verifyAuthToken(token)

  if (!payload) {
    return null
  }

  const rows = await dbQuery<AppUserRow>(
    `
      select id, email, password_hash, role, display_name
      from public.app_users
      where id = $1
      limit 1
    `,
    [payload.sub],
  )

  if (!rows[0]) {
    return null
  }

  return toAuthenticatedUser(rows[0])
}

const requireAuthenticatedUser = async (
  request: express.Request,
  response: express.Response,
) => {
  const user = await getAuthenticatedUser(request)

  if (!user) {
    response.status(401).json({ error: 'Authentication required' })
    return null
  }

  return user
}

const requireAdminUser = async (
  request: express.Request,
  response: express.Response,
) => {
  const user = await requireAuthenticatedUser(request, response)

  if (!user) {
    return null
  }

  if (user.role !== 'admin') {
    response.status(403).json({ error: 'Admin role required' })
    return null
  }

  return user
}

const getOrCreateSession = async (
  sessionId: string | undefined,
  user: AuthenticatedUser | null,
) => {
  const userId = user?.id ?? null

  if (sessionId) {
    await dbQuery(
      `
        insert into public.chat_sessions (id, user_id)
        values ($1, $2)
        on conflict (id) do nothing
      `,
      [sessionId, userId],
    )

    const existingRows = await dbQuery<SessionRow>(
      `
        select id, context, title, user_id
        from public.chat_sessions
        where id = $1
        limit 1
      `,
      [sessionId],
    )

    const existing = existingRows[0]

    if (!existing) {
      throw new Error('Failed to create or load chat session')
    }

    if (existing.user_id && existing.user_id !== userId) {
      throw new SessionAccessError('You do not have access to this chat session')
    }

    if (userId && !existing.user_id) {
      const claimedRows = await dbQuery<SessionRow>(
        `
          update public.chat_sessions
          set
            user_id = $2,
            updated_at = now()
          where id = $1
            and user_id is null
          returning id, context, title, user_id
        `,
        [sessionId, userId],
      )

      const claimed = claimedRows[0]
      if (claimed) {
        return {
          id: claimed.id,
          title: claimed.title,
          context: claimed.context ?? defaultContext,
          userId: claimed.user_id,
        }
      }
    }

    return {
      id: existing.id,
      title: existing.title,
      context: existing.context ?? defaultContext,
      userId: existing.user_id,
    }
  }

  const createdRows = await dbQuery<SessionRow>(
    `
      insert into public.chat_sessions (user_id)
      values ($1)
      returning id, context, title, user_id
    `,
    [userId],
  )

  return {
    id: createdRows[0].id,
    title: createdRows[0].title,
    context: createdRows[0].context ?? defaultContext,
    userId: createdRows[0].user_id,
  }
}

const getOwnedSession = async (sessionId: string, userId: string) => {
  const rows = await dbQuery<SessionRow>(
    `
      select id, context, title, user_id
      from public.chat_sessions
      where id = $1
        and user_id = $2
      limit 1
    `,
    [sessionId, userId],
  )

  return rows[0] ?? null
}

const persistSessionState = async (
  sessionId: string,
  context: SessionContext,
  lastIntent: ChatIntent,
  titleCandidate?: string,
) => {
  const normalizedTitle = normalizeSessionTitle(titleCandidate)

  await dbQuery(
    `
      update public.chat_sessions
      set
        context = $2::jsonb,
        last_intent = $3,
        title = case
          when (title is null or btrim(title) = '') and $4::text is not null then $4::text
          else title
        end,
        updated_at = now()
      where id = $1
    `,
    [sessionId, JSON.stringify(context), lastIntent, normalizedTitle ?? null],
  )
}

const insertChatMessage = async (
  sessionId: string,
  role: 'user' | 'assistant',
  content: string,
  meta: Record<string, unknown> = {},
) => {
  await dbQuery(
    `
      insert into public.chat_messages (session_id, role, content, meta)
      values ($1, $2, $3, $4::jsonb)
    `,
    [sessionId, role, content, JSON.stringify(meta)],
  )
}

const getRecentChatHistory = async (sessionId: string, limit = 8) => {
  const rows = await dbQuery<ChatHistoryRow>(
    `
      select role, content
      from public.chat_messages
      where session_id = $1
      order by created_at desc
      limit $2
    `,
    [sessionId, limit],
  )

  return rows
    .reverse()
    .filter((row) => row.role === 'user' || row.role === 'assistant')
}

const getChatSessionsForUser = async (userId: string, limit = 40) => {
  const rows = await dbQuery<ChatSessionListRow>(
    `
      select
        sessions.id,
        sessions.title,
        sessions.last_intent,
        sessions.created_at::text,
        sessions.updated_at::text,
        latest_message.content as preview
      from public.chat_sessions as sessions
      left join lateral (
        select content
        from public.chat_messages
        where session_id = sessions.id
        order by created_at desc
        limit 1
      ) as latest_message on true
      where sessions.user_id = $1
      order by sessions.updated_at desc
      limit $2
    `,
    [userId, limit],
  )

  return rows.map((row) => ({
    id: row.id,
    title: normalizeSessionTitle(row.title) ?? defaultSessionTitle,
    lastIntent: row.last_intent,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    preview: normalizeSessionTitle(row.preview) ?? null,
  }))
}

const getChatMessagesForSession = async (sessionId: string, limit = 250) => {
  const rows = await dbQuery<ChatMessageRow>(
    `
      select id, role, content, meta, created_at::text
      from public.chat_messages
      where session_id = $1
      order by created_at asc
      limit $2
    `,
    [sessionId, limit],
  )

  return rows
    .filter((row) => row.role === 'user' || row.role === 'assistant')
    .map((row) => ({
      id: row.id,
      role: row.role,
      content: row.content,
      meta: row.meta ?? {},
      createdAt: row.created_at,
    }))
}

const mapCompareTour = (row: CompareTourRow) => ({
  id: row.id,
  slug: row.slug,
  title: row.title,
  subtitle: row.subtitle,
  imageUrl: row.image_url,
  country: row.country,
  destination: row.destination,
  region: row.region,
  durationDays: row.duration_days,
  priceMnt: row.price_mnt,
  popularityScore: row.popularity_score,
  bookingCount: row.booking_count,
  searchCount: row.search_count,
  trendScore: row.trend_score,
  tier: row.tier,
  interests: row.interests,
  availableDates: {
    from: row.available_from,
    to: row.available_to,
    next: row.next_available,
  },
})

const getCompareToursByIds = async (tourIds: string[]) => {
  const uniqueIds = [...new Set(tourIds)].slice(0, 4)

  if (uniqueIds.length === 0) {
    return {
      tours: [],
      missingTourIds: [],
    }
  }

  const rows = await dbQuery<CompareTourRow>(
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
      where id = any($1::uuid[])
    `,
    [uniqueIds],
  )

  const byId = new Map(rows.map((row) => [row.id, row]))
  const tours = uniqueIds
    .map((tourId) => byId.get(tourId))
    .filter((row): row is CompareTourRow => Boolean(row))
    .map((row) => mapCompareTour(row))

  const missingTourIds = uniqueIds.filter((tourId) => !byId.has(tourId))

  return {
    tours,
    missingTourIds,
  }
}

const getAlertSubscriptionsForUser = async (userId: string) => {
  const rows = await dbQuery<AlertSubscriptionWithTourRow>(
    `
      select
        subscriptions.id,
        subscriptions.user_id,
        subscriptions.tour_id,
        subscriptions.channels,
        subscriptions.target_price_mnt,
        subscriptions.notify_on_availability,
        subscriptions.last_notified_price_mnt,
        subscriptions.last_notified_next_available::text,
        subscriptions.is_active,
        subscriptions.created_at::text,
        subscriptions.updated_at::text,
        tours.title,
        tours.destination,
        tours.country,
        tours.image_url,
        tours.price_mnt,
        tours.next_available::text
      from public.alert_subscriptions as subscriptions
      join public.tours as tours on tours.id = subscriptions.tour_id
      where subscriptions.user_id = $1
      order by subscriptions.updated_at desc
    `,
    [userId],
  )

  return rows.map((row) => ({
    id: row.id,
    tourId: row.tour_id,
    channels: normalizeAlertChannels(row.channels),
    targetPriceMnt: row.target_price_mnt,
    notifyOnAvailability: row.notify_on_availability,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    tour: {
      id: row.tour_id,
      title: row.title,
      destination: row.destination,
      country: row.country,
      imageUrl: row.image_url,
      priceMnt: row.price_mnt,
      nextAvailable: row.next_available,
    },
  }))
}

const getAlertNotificationsForUser = async (userId: string, limit = 40) => {
  const rows = await dbQuery<AlertNotificationRow>(
    `
      select
        notifications.id,
        notifications.subscription_id,
        notifications.user_id,
        notifications.tour_id,
        notifications.channel,
        notifications.event_type,
        notifications.message,
        notifications.payload,
        notifications.status,
        notifications.is_read,
        notifications.created_at::text,
        notifications.sent_at::text,
        tours.title,
        tours.destination,
        tours.country,
        tours.image_url,
        tours.price_mnt,
        tours.next_available::text
      from public.alert_notifications as notifications
      join public.tours as tours on tours.id = notifications.tour_id
      where notifications.user_id = $1
      order by notifications.created_at desc
      limit $2
    `,
    [userId, limit],
  )

  const [countRow] = await dbQuery<AlertCountRow>(
    `
      select count(*) as unread_count
      from public.alert_notifications
      where user_id = $1
        and is_read = false
    `,
    [userId],
  )

  return {
    notifications: rows.map((row) => ({
      id: row.id,
      subscriptionId: row.subscription_id,
      tourId: row.tour_id,
      channel: row.channel,
      eventType: row.event_type,
      message: row.message,
      payload: row.payload ?? {},
      status: row.status,
      isRead: row.is_read,
      createdAt: row.created_at,
      sentAt: row.sent_at,
      tour: {
        id: row.tour_id,
        title: row.title,
        destination: row.destination,
        country: row.country,
        imageUrl: row.image_url,
        priceMnt: row.price_mnt,
        nextAvailable: row.next_available,
      },
    })),
    unreadCount: Number(countRow?.unread_count ?? 0),
  }
}

const createAlertNotificationsForTourUpdate = async (
  tourId: string,
  previousPriceMnt: number | null,
  previousNextAvailable: string | null,
) => {
  const [tour] = await dbQuery<CompareTourRow>(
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
      where id = $1
      limit 1
    `,
    [tourId],
  )

  if (!tour) {
    return
  }

  const subscriptions = await dbQuery<AlertSubscriptionTriggerRow>(
    `
      select
        subscriptions.id,
        subscriptions.user_id,
        subscriptions.channels,
        subscriptions.target_price_mnt,
        subscriptions.notify_on_availability,
        subscriptions.last_notified_price_mnt,
        subscriptions.last_notified_next_available::text,
        users.email as user_email
      from public.alert_subscriptions as subscriptions
      join public.app_users as users on users.id = subscriptions.user_id
      where subscriptions.tour_id = $1
        and subscriptions.is_active = true
    `,
    [tourId],
  )

  if (subscriptions.length === 0) {
    return
  }

  for (const subscription of subscriptions) {
    const channels = normalizeAlertChannels(subscription.channels)
    const events: Array<{
      eventType: AlertEventType
      message: string
      payload: Record<string, unknown>
      markPrice: boolean
      markNext: boolean
    }> = []

    if (subscription.target_price_mnt && subscription.target_price_mnt > 0) {
      const isWithinTarget = tour.price_mnt <= subscription.target_price_mnt
      const wasWithinTarget =
        previousPriceMnt !== null
          ? previousPriceMnt <= subscription.target_price_mnt
          : subscription.last_notified_price_mnt !== null &&
            subscription.last_notified_price_mnt <= subscription.target_price_mnt
      const improvedSinceLastNotification =
        subscription.last_notified_price_mnt === null ||
        tour.price_mnt < subscription.last_notified_price_mnt

      if (isWithinTarget && (!wasWithinTarget || improvedSinceLastNotification)) {
        events.push({
          eventType: 'price_drop',
          message: `Price alert: ${tour.title} is now ${tour.price_mnt.toLocaleString('en-US')} MNT (${tour.destination}).`,
          payload: {
            previousPriceMnt,
            currentPriceMnt: tour.price_mnt,
            targetPriceMnt: subscription.target_price_mnt,
          },
          markPrice: true,
          markNext: false,
        })
      }
    }

    if (subscription.notify_on_availability) {
      const availabilityChanged =
        previousNextAvailable !== null && previousNextAvailable !== tour.next_available
      const alreadyNotifiedForCurrentDate =
        subscription.last_notified_next_available === tour.next_available

      if (availabilityChanged && !alreadyNotifiedForCurrentDate) {
        events.push({
          eventType: 'availability_change',
          message: `Availability alert: ${tour.title} next departure updated to ${tour.next_available}.`,
          payload: {
            previousNextAvailable,
            currentNextAvailable: tour.next_available,
          },
          markPrice: false,
          markNext: true,
        })
      }
    }

    if (events.length === 0) {
      continue
    }

    let nextLastNotifiedPrice = subscription.last_notified_price_mnt
    let nextLastNotifiedDate = subscription.last_notified_next_available

    for (const event of events) {
      if (event.markPrice) {
        nextLastNotifiedPrice = tour.price_mnt
      }

      if (event.markNext) {
        nextLastNotifiedDate = tour.next_available
      }

      for (const channel of channels) {
        const status: 'pending' | 'sent' | 'failed' =
          channel === 'in_app' ? 'sent' : 'pending'
        const sentAt = channel === 'in_app' ? new Date().toISOString() : null

        await dbQuery(
          `
            insert into public.alert_notifications (
              subscription_id,
              user_id,
              tour_id,
              channel,
              event_type,
              message,
              payload,
              status,
              sent_at
            )
            values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)
          `,
          [
            subscription.id,
            subscription.user_id,
            tour.id,
            channel,
            event.eventType,
            event.message,
            JSON.stringify({
              ...event.payload,
              tourTitle: tour.title,
              tourDestination: tour.destination,
              userEmail: subscription.user_email,
            }),
            status,
            sentAt,
          ],
        )
      }
    }

    await dbQuery(
      `
        update public.alert_subscriptions
        set
          last_notified_price_mnt = $2,
          last_notified_next_available = $3,
          updated_at = now()
        where id = $1
      `,
      [subscription.id, nextLastNotifiedPrice, nextLastNotifiedDate],
    )
  }
}

const logSearchEvent = async (
  sessionId: string,
  message: string,
  intent: ChatIntent,
  context: SessionContext,
  recommendations: Recommendation[],
) => {
  const returnedTourIds = recommendations.map((item) => item.tour.id)

  await dbQuery(
    `
      insert into public.search_events (
        session_id,
        traveler_origin,
        query,
        parsed_intent,
        budget_mnt,
        duration_days,
        requested_destination,
        interests,
        returned_tour_ids
      )
      values ($1, $2, $3, $4, $5, $6, $7, $8::text[], $9::uuid[])
    `,
    [
      sessionId,
      context.travelerOrigin,
      message,
      intent,
      context.budgetMnt ?? null,
      context.durationDays ?? null,
      context.destination ?? null,
      context.interests,
      returnedTourIds,
    ],
  )

  if (returnedTourIds.length > 0) {
    await dbQuery(
      'update public.tours set search_count = search_count + 1 where id = any($1::uuid[])',
      [returnedTourIds],
    )
  }
}

const getClientIdentifier = (request: express.Request) => {
  const forwarded = request.header('x-forwarded-for')
  const forwardedIp = forwarded?.split(',')[0]?.trim()
  return forwardedIp || request.ip || 'unknown-client'
}

const getChatRateLimitStatus = (request: express.Request) => {
  if (
    !Number.isFinite(CHAT_RATE_LIMIT_MAX_REQUESTS) ||
    CHAT_RATE_LIMIT_MAX_REQUESTS <= 0 ||
    !Number.isFinite(CHAT_RATE_LIMIT_WINDOW_MS) ||
    CHAT_RATE_LIMIT_WINDOW_MS <= 0
  ) {
    return { allowed: true, retryAfterSeconds: 0 }
  }

  if (chatRateLimitStore.size > 5_000) {
    const now = Date.now()
    for (const [key, value] of chatRateLimitStore.entries()) {
      if (now - value.windowStart > CHAT_RATE_LIMIT_WINDOW_MS) {
        chatRateLimitStore.delete(key)
      }
    }
  }

  const clientId = getClientIdentifier(request)
  const now = Date.now()
  const existing = chatRateLimitStore.get(clientId)

  if (!existing || now - existing.windowStart > CHAT_RATE_LIMIT_WINDOW_MS) {
    chatRateLimitStore.set(clientId, {
      count: 1,
      windowStart: now,
    })

    return {
      allowed: true,
      retryAfterSeconds: 0,
    }
  }

  if (existing.count >= CHAT_RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((CHAT_RATE_LIMIT_WINDOW_MS - (now - existing.windowStart)) / 1000),
    )

    return {
      allowed: false,
      retryAfterSeconds,
    }
  }

  existing.count += 1
  chatRateLimitStore.set(clientId, existing)

  return {
    allowed: true,
    retryAfterSeconds: 0,
  }
}

const buildSuggestedReplies = (
  intent: ChatIntent,
  context: SessionContext,
  recommendations: Recommendation[],
) => {
  const isMn = context.responseLanguage === 'mn'
  const suggestions: string[] = []

  if (intent === 'small_talk') {
    suggestions.push(
      isMn
        ? 'Энэ сарын хамгийн алдартай аяллуудыг харуул'
        : 'Show me popular tours this month',
    )
  }

  if (!context.destination) {
    suggestions.push(
      isMn
        ? 'Төсөвт таарсан шилдэг чиглэлүүд санал болго'
        : 'Suggest top budget-friendly destinations',
    )
  }

  if (!context.budgetMnt) {
    suggestions.push(
      isMn ? 'Миний төсөв 3,000,000 MNT орчим' : 'My budget is around 3,000,000 MNT',
    )
  }

  if (!context.durationDays) {
    suggestions.push(isMn ? 'Би 5 хоног аялж чадна' : 'I can travel for 5 days')
  }

  if (!context.tierPreference) {
    suggestions.push(
      isMn ? 'Зөвхөн economy аяллуудыг харуул' : 'Show only economy tours',
    )
  }

  if (context.interests.length === 0) {
    suggestions.push(
      isMn ? 'Би далай, хоолны аялал илүү сонирхоно' : 'I prefer beach and food trips',
    )
  }

  if (context.destination && recommendations.length > 0) {
    suggestions.push(
      isMn
        ? `${context.destination}-д үүнээс хямд хувилбар байна уу?`
        : `Any cheaper options for ${context.destination}?`,
    )
    suggestions.push(
      isMn
        ? `${context.destination}-д аялах хамгийн тохиромжтой улирал хэд вэ?`
        : `What is the best season for ${context.destination}?`,
    )
  }

  if (recommendations.length > 0) {
    suggestions.push(
      isMn ? 'Шилдэг 2 сонголтыг харьцуулж өгөөч' : 'Compare the top two options',
    )
  }

  const uniqueSuggestions = [...new Set(suggestions.map((item) => item.trim()))]
  return uniqueSuggestions.filter(Boolean).slice(0, 4)
}

app.get('/api/health', async (_request, response) => {
  try {
    await dbQuery<{ ping: number }>('select 1 as ping')
    response.json({ status: 'ok', database: 'connected' })
  } catch (error) {
    response.status(503).json({ status: 'error', message: String(error) })
  }
})

app.post('/api/auth/login', async (request, response) => {
  const parsed = loginRequestSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.flatten() })
    return
  }

  try {
    const rows = await dbQuery<AppUserRow>(
      `
        select id, email, password_hash, role, display_name
        from public.app_users
        where email = $1
        limit 1
      `,
      [parsed.data.email],
    )

    const userRow = rows[0]

    if (!userRow || !verifyPassword(parsed.data.password, userRow.password_hash)) {
      response.status(401).json({ error: 'Invalid email or password' })
      return
    }

    const user = toAuthenticatedUser(userRow)
    const token = createAuthToken(user)

    response.json({
      token,
      user,
    })
  } catch (error) {
    console.error('[tripcon-api] Login failed:', error)
    response.status(500).json({ error: 'Failed to log in' })
  }
})

app.post('/api/auth/signup', async (request, response) => {
  const parsed = signupRequestSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.flatten() })
    return
  }

  try {
    await ensureAuthTables()

    const userRow = await createAppUser(parsed.data)
    const user = toAuthenticatedUser(userRow)
    const token = createAuthToken(user)

    response.status(201).json({
      token,
      user,
    })
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: string }).code === '23505'
    ) {
      response.status(409).json({ error: 'An account with this email already exists' })
      return
    }

    console.error('[tripcon-api] Signup failed:', error)
    response.status(500).json({ error: 'Failed to create account' })
  }
})

app.get('/api/auth/session', async (request, response) => {
  try {
    const user = await getAuthenticatedUser(request)

    if (!user) {
      response.status(401).json({ user: null })
      return
    }

    response.json({ user })
  } catch (error) {
    console.error('[tripcon-api] Session lookup failed:', error)
    response.status(500).json({ error: 'Failed to verify session' })
  }
})

app.get('/api/alerts/subscriptions', async (request, response) => {
  const user = await requireAuthenticatedUser(request, response)
  if (!user) {
    return
  }

  try {
    const subscriptions = await getAlertSubscriptionsForUser(user.id)
    response.json({ subscriptions })
  } catch (error) {
    console.error('[tripcon-api] Failed to load alert subscriptions:', error)
    response.status(500).json({ error: 'Failed to load alert subscriptions' })
  }
})

app.post('/api/alerts/subscriptions', async (request, response) => {
  const user = await requireAuthenticatedUser(request, response)
  if (!user) {
    return
  }

  const parsed = alertSubscriptionRequestSchema.safeParse(request.body ?? {})
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.flatten() })
    return
  }

  const channels = normalizeAlertChannels(parsed.data.channels ?? ['in_app'])

  try {
    const [tour] = await dbQuery<{ id: string }>(
      `select id from public.tours where id = $1 limit 1`,
      [parsed.data.tourId],
    )

    if (!tour) {
      response.status(404).json({ error: 'Tour not found' })
      return
    }

    const rows = await dbQuery<AlertSubscriptionRow>(
      `
        insert into public.alert_subscriptions (
          user_id,
          tour_id,
          channels,
          target_price_mnt,
          notify_on_availability,
          is_active
        )
        values ($1, $2, $3::text[], $4, $5, true)
        on conflict (user_id, tour_id) do update
        set
          channels = excluded.channels,
          target_price_mnt = excluded.target_price_mnt,
          notify_on_availability = excluded.notify_on_availability,
          is_active = true,
          updated_at = now()
        returning
          id,
          user_id,
          tour_id,
          channels,
          target_price_mnt,
          notify_on_availability,
          last_notified_price_mnt,
          last_notified_next_available::text,
          is_active,
          created_at::text,
          updated_at::text
      `,
      [
        user.id,
        parsed.data.tourId,
        channels,
        parsed.data.targetPriceMnt ?? null,
        parsed.data.notifyOnAvailability,
      ],
    )

    const subscriptions = await getAlertSubscriptionsForUser(user.id)
    const subscription = subscriptions.find((item) => item.id === rows[0]?.id)

    response.status(201).json({
      ok: true,
      subscription: subscription ?? null,
    })
  } catch (error) {
    console.error('[tripcon-api] Failed to save alert subscription:', error)
    response.status(500).json({ error: 'Failed to save alert subscription' })
  }
})

app.delete('/api/alerts/subscriptions/:subscriptionId', async (request, response) => {
  const user = await requireAuthenticatedUser(request, response)
  if (!user) {
    return
  }

  const paramsParsed = alertSubscriptionIdParamSchema.safeParse(request.params)
  if (!paramsParsed.success) {
    response.status(400).json({ error: paramsParsed.error.flatten() })
    return
  }

  try {
    const deletedRows = await dbQuery<{ id: string }>(
      `
        delete from public.alert_subscriptions
        where id = $1
          and user_id = $2
        returning id
      `,
      [paramsParsed.data.subscriptionId, user.id],
    )

    if (!deletedRows[0]) {
      response.status(404).json({ error: 'Alert subscription not found' })
      return
    }

    response.json({ ok: true, subscriptionId: deletedRows[0].id })
  } catch (error) {
    console.error('[tripcon-api] Failed to delete alert subscription:', error)
    response.status(500).json({ error: 'Failed to delete alert subscription' })
  }
})

app.get('/api/alerts/notifications', async (request, response) => {
  const user = await requireAuthenticatedUser(request, response)
  if (!user) {
    return
  }

  const limitRaw = Number(request.query.limit ?? 40)
  const limit = Number.isFinite(limitRaw)
    ? Math.max(1, Math.min(100, Math.floor(limitRaw)))
    : 40

  try {
    const payload = await getAlertNotificationsForUser(user.id, limit)
    response.json(payload)
  } catch (error) {
    console.error('[tripcon-api] Failed to load alert notifications:', error)
    response.status(500).json({ error: 'Failed to load alert notifications' })
  }
})

app.post('/api/alerts/notifications/:notificationId/read', async (request, response) => {
  const user = await requireAuthenticatedUser(request, response)
  if (!user) {
    return
  }

  const paramsParsed = alertNotificationIdParamSchema.safeParse(request.params)
  if (!paramsParsed.success) {
    response.status(400).json({ error: paramsParsed.error.flatten() })
    return
  }

  try {
    const updatedRows = await dbQuery<{ id: string }>(
      `
        update public.alert_notifications
        set is_read = true
        where id = $1
          and user_id = $2
        returning id
      `,
      [paramsParsed.data.notificationId, user.id],
    )

    if (!updatedRows[0]) {
      response.status(404).json({ error: 'Alert notification not found' })
      return
    }

    response.json({ ok: true, notificationId: updatedRows[0].id })
  } catch (error) {
    console.error('[tripcon-api] Failed to mark alert notification as read:', error)
    response.status(500).json({ error: 'Failed to update alert notification' })
  }
})

app.get('/api/tours/popular', async (request, response) => {
  try {
    const limitRaw = Number(request.query.limit ?? 4)
    const limit = Number.isFinite(limitRaw)
      ? Math.max(1, Math.min(10, Math.floor(limitRaw)))
      : 4

    const recommendations = await getPopularTours(limit)
    response.json({ recommendations })
  } catch (error) {
    console.error('[tripcon-api] Failed to load popular tours:', error)
    response.status(500).json({ error: 'Failed to load popular tours' })
  }
})

app.post('/api/recommendations/discover', async (request, response) => {
  const parsed = discoverRequestSchema.safeParse(request.body ?? {})
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.flatten() })
    return
  }

  try {
    const context = parsed.data.context
    const limit = parsed.data.limit ?? 4
    const durationFromDates = getDurationFromDateRange(
      context.startDate,
      context.endDate,
    )

    let recommendations = await getRecommendedTours({
      budgetMnt: context.budgetMnt,
      durationDays: context.durationDays ?? durationFromDates,
      travelerCount: context.travelerCount,
      tier: context.tierPreference,
      interests: toCleanInterests(context.interests ?? []),
      destination: context.destination,
      startDate: context.startDate,
      endDate: context.endDate,
      limit,
    })

    const usedPopularFallback = recommendations.length === 0

    if (usedPopularFallback) {
      recommendations = await getPopularTours(limit)
    }

    response.json({
      recommendations,
      usedPopularFallback,
    })
  } catch (error) {
    console.error('[tripcon-api] Failed to discover recommendations:', error)
    response.status(500).json({ error: 'Failed to discover recommendations' })
  }
})

app.post('/api/tours/compare', async (request, response) => {
  const parsed = compareToursRequestSchema.safeParse(request.body ?? {})
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.flatten() })
    return
  }

  try {
    const result = await getCompareToursByIds(parsed.data.tourIds)
    response.json(result)
  } catch (error) {
    console.error('[tripcon-api] Failed to compare tours:', error)
    response.status(500).json({ error: 'Failed to compare tours' })
  }
})

app.get('/api/admin/overview', async (request, response) => {
  const adminUser = await requireAdminUser(request, response)
  if (!adminUser) {
    return
  }

  try {
    const [counts] = await dbQuery<AdminCountsRow>(
      `
        select
          (select count(*) from public.tours) as tours_count,
          (select count(*) from public.destinations) as destinations_count,
          (select count(*) from public.app_users) as users_count
      `,
    )

    const latestTours = await dbQuery<AdminTourListRow>(
      `
        select
          id,
          slug,
          title,
          destination,
          country,
          tier,
          image_url,
          updated_at::text
        from public.tours
        order by updated_at desc
        limit 10
      `,
    )

    const latestDestinations = await dbQuery<AdminDestinationListRow>(
      `
        select
          id,
          slug,
          name,
          country,
          best_season,
          created_at::text
        from public.destinations
        order by created_at desc
        limit 10
      `,
    )

    const users = await dbQuery<AdminUserListRow>(
      `
        select
          id,
          email,
          role,
          display_name,
          created_at::text
        from public.app_users
        order by created_at desc
        limit 20
      `,
    )

    response.json({
      currentUser: adminUser,
      summary: {
        tours: Number(counts?.tours_count ?? 0),
        destinations: Number(counts?.destinations_count ?? 0),
        users: Number(counts?.users_count ?? 0),
      },
      latestTours,
      latestDestinations,
      users,
    })
  } catch (error) {
    console.error('[tripcon-api] Failed to load admin overview:', error)
    response.status(500).json({ error: 'Failed to load admin overview' })
  }
})

app.post('/api/admin/users', async (request, response) => {
  const adminUser = await requireAdminUser(request, response)
  if (!adminUser) {
    return
  }

  const parsed = adminUserSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.flatten() })
    return
  }

  try {
    const saved = await upsertAppUser(parsed.data)

    response.json({
      ok: true,
      message: `Saved ${saved.role} account for ${saved.email}`,
      user: toAuthenticatedUser(saved),
    })
  } catch (error) {
    console.error('[tripcon-api] Failed to save user:', error)
    response.status(500).json({ error: 'Failed to save user' })
  }
})

app.post('/api/admin/destinations', async (request, response) => {
  const adminUser = await requireAdminUser(request, response)
  if (!adminUser) {
    return
  }

  const parsed = destinationPayloadSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.flatten() })
    return
  }

  try {
    const destination = await upsertDestination(parsed.data)

    response.json({
      ok: true,
      message: `Saved destination ${destination.name}`,
      destination,
    })
  } catch (error) {
    console.error('[tripcon-api] Failed to save destination:', error)
    response.status(500).json({ error: 'Failed to save destination' })
  }
})

app.post('/api/admin/tours', async (request, response) => {
  const adminUser = await requireAdminUser(request, response)
  if (!adminUser) {
    return
  }

  const parsed = tourPayloadSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.flatten() })
    return
  }

  try {
    const tour = await upsertTour(parsed.data)

    response.json({
      ok: true,
      message: `Saved tour ${tour.title}`,
      tour,
    })
  } catch (error) {
    console.error('[tripcon-api] Failed to save tour:', error)
    response.status(500).json({ error: 'Failed to save tour' })
  }
})

app.post('/api/admin/uploads/tour-image', async (request, response) => {
  const adminUser = await requireAdminUser(request, response)
  if (!adminUser) {
    return
  }

  upload.single('file')(request, response, async (uploadError) => {
    if (uploadError) {
      if (
        uploadError instanceof multer.MulterError &&
        uploadError.code === 'LIMIT_FILE_SIZE'
      ) {
        response.status(413).json({
          error: `Image is too large. Maximum size is ${Math.round(maxTourImageUploadBytes / 1_000_000)}MB.`,
        })
        return
      }

      response.status(400).json({
        error:
          uploadError instanceof Error
            ? uploadError.message
            : 'Could not process uploaded image',
      })
      return
    }

    const file = request.file

    if (!file) {
      response.status(400).json({ error: 'Please select an image file' })
      return
    }

    try {
      const uploadedImage = await uploadTourImageToCloudinary(file)

      response.json({
        ok: true,
        message: `Uploaded image for ${adminUser.displayName}`,
        imageUrl: uploadedImage.secureUrl,
        publicId: uploadedImage.publicId,
      })
    } catch (error) {
      console.error('[tripcon-api] Tour image upload failed:', error)

      const detailedMessage =
        typeof error === 'object' &&
        error !== null &&
        'message' in error &&
        typeof (error as { message?: unknown }).message === 'string'
          ? (error as { message: string }).message
          : null

      response.status(500).json({
        error: detailedMessage ?? 'Failed to upload image to Cloudinary',
      })
    }
  })
})

app.post('/api/admin/import', async (request, response) => {
  const adminUser = await requireAdminUser(request, response)
  if (!adminUser) {
    return
  }

  const parsed = bulkImportSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.flatten() })
    return
  }

  try {
    const savedUsers = await Promise.all(parsed.data.users.map(upsertAppUser))
    const savedDestinations = await Promise.all(
      parsed.data.destinations.map(upsertDestination),
    )
    const savedTours = await Promise.all(parsed.data.tours.map(upsertTour))

    response.json({
      ok: true,
      message: 'Bulk import completed',
      imported: {
        users: savedUsers.length,
        destinations: savedDestinations.length,
        tours: savedTours.length,
      },
    })
  } catch (error) {
    console.error('[tripcon-api] Bulk import failed:', error)
    response.status(500).json({ error: 'Failed to import admin data' })
  }
})

app.post('/api/events', async (request, response) => {
  const parsed = eventRequestSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.flatten() })
    return
  }

  const payload = parsed.data

  try {
    if (payload.type === 'booking') {
      if (!payload.tourId) {
        response.status(400).json({ error: 'tourId is required for booking events' })
        return
      }

      await dbQuery(
        `
          insert into public.booking_events (session_id, tour_id)
          values ($1, $2)
        `,
        [payload.sessionId ?? null, payload.tourId],
      )

      await dbQuery(
        `
          update public.tours
          set
            booking_count = booking_count + 1,
            trend_score = trend_score + 0.02
          where id = $1
        `,
        [payload.tourId],
      )
    }

    if (payload.type === 'click' || payload.type === 'impression') {
      if (!payload.tourId) {
        response
          .status(400)
          .json({ error: `tourId is required for ${payload.type} events` })
        return
      }

      await dbQuery(
        `
          insert into public.tour_click_events (session_id, tour_id)
          values ($1, $2)
        `,
        [payload.sessionId ?? null, payload.tourId],
      )

      await dbQuery(
        `
          update public.tours
          set trend_score = greatest(0, trend_score + $2)
          where id = $1
        `,
        [payload.tourId, payload.type === 'click' ? 0.005 : 0.001],
      )
    }

    if (payload.type === 'feedback') {
      if (!payload.tourId) {
        response.status(400).json({ error: 'tourId is required for feedback events' })
        return
      }

      if (payload.rating !== 1 && payload.rating !== -1) {
        response
          .status(400)
          .json({ error: 'rating must be 1 (helpful) or -1 (not relevant)' })
        return
      }

      await dbQuery(
        `
          insert into public.search_events (
            session_id,
            traveler_origin,
            query,
            parsed_intent,
            interests,
            returned_tour_ids
          )
          values ($1, 'Mongolia', $2, 'feedback', '{}'::text[], array[$3::uuid])
        `,
        [
          payload.sessionId ?? null,
          payload.rating === 1 ? 'feedback_helpful' : 'feedback_not_relevant',
          payload.tourId,
        ],
      )

      await dbQuery(
        `
          update public.tours
          set trend_score = greatest(0, trend_score + $2)
          where id = $1
        `,
        [payload.tourId, payload.rating === 1 ? 0.01 : -0.005],
      )
    }

    if (payload.type === 'search') {
      await dbQuery(
        `
          insert into public.search_events (
            session_id,
            traveler_origin,
            query,
            parsed_intent,
            interests,
            returned_tour_ids
          )
          values ($1, 'Mongolia', $2, 'manual_search', '{}'::text[], '{}'::uuid[])
        `,
        [payload.sessionId ?? null, payload.query ?? 'manual_search'],
      )
    }

    response.json({ ok: true })
  } catch (error) {
    console.error('[tripcon-api] Failed to record event:', error)
    response.status(500).json({ error: 'Failed to record event' })
  }
})

app.get('/api/chat/sessions', async (request, response) => {
  const user = await requireAuthenticatedUser(request, response)
  if (!user) {
    return
  }

  const limitRaw = Number(request.query.limit ?? 40)
  const limit = Number.isFinite(limitRaw)
    ? Math.max(1, Math.min(100, Math.floor(limitRaw)))
    : 40

  try {
    const sessions = await getChatSessionsForUser(user.id, limit)
    response.json({ sessions })
  } catch (error) {
    console.error('[tripcon-api] Failed to load chat sessions:', error)
    response.status(500).json({ error: 'Failed to load chat sessions' })
  }
})

app.post('/api/chat/sessions/claim', async (request, response) => {
  const user = await requireAuthenticatedUser(request, response)
  if (!user) {
    return
  }

  const parsed = claimSessionsRequestSchema.safeParse(request.body ?? {})
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.flatten() })
    return
  }

  const sessionIds = [...new Set(parsed.data.sessionIds)]

  if (sessionIds.length === 0) {
    response.json({ claimedSessionIds: [] })
    return
  }

  try {
    const claimedRows = await dbQuery<{ id: string }>(
      `
        update public.chat_sessions
        set
          user_id = $1,
          updated_at = now()
        where id = any($2::uuid[])
          and user_id is null
        returning id
      `,
      [user.id, sessionIds],
    )

    response.json({
      claimedSessionIds: claimedRows.map((row) => row.id),
    })
  } catch (error) {
    console.error('[tripcon-api] Failed to claim chat sessions:', error)
    response.status(500).json({ error: 'Failed to claim chat sessions' })
  }
})

app.get('/api/chat/sessions/:sessionId/messages', async (request, response) => {
  const user = await requireAuthenticatedUser(request, response)
  if (!user) {
    return
  }

  const paramsParsed = sessionIdParamSchema.safeParse(request.params)
  if (!paramsParsed.success) {
    response.status(400).json({ error: paramsParsed.error.flatten() })
    return
  }

  const sessionId = paramsParsed.data.sessionId

  try {
    const session = await getOwnedSession(sessionId, user.id)

    if (!session) {
      response.status(404).json({ error: 'Chat session not found' })
      return
    }

    const messages = await getChatMessagesForSession(sessionId)

    response.json({
      sessionId: session.id,
      title: normalizeSessionTitle(session.title) ?? defaultSessionTitle,
      messages,
    })
  } catch (error) {
    console.error('[tripcon-api] Failed to load chat messages:', error)
    response.status(500).json({ error: 'Failed to load chat messages' })
  }
})

app.delete('/api/chat/sessions/:sessionId', async (request, response) => {
  const user = await requireAuthenticatedUser(request, response)
  if (!user) {
    return
  }

  const paramsParsed = sessionIdParamSchema.safeParse(request.params)
  if (!paramsParsed.success) {
    response.status(400).json({ error: paramsParsed.error.flatten() })
    return
  }

  try {
    const deletedRows = await dbQuery<{ id: string }>(
      `
        delete from public.chat_sessions
        where id = $1
          and user_id = $2
        returning id
      `,
      [paramsParsed.data.sessionId, user.id],
    )

    if (!deletedRows[0]) {
      response.status(404).json({ error: 'Chat session not found' })
      return
    }

    response.json({ ok: true, sessionId: deletedRows[0].id })
  } catch (error) {
    console.error('[tripcon-api] Failed to delete chat session:', error)
    response.status(500).json({ error: 'Failed to delete chat session' })
  }
})

app.post('/api/chat', async (request, response) => {
  const rateLimit = getChatRateLimitStatus(request)
  if (!rateLimit.allowed) {
    response.setHeader('Retry-After', String(rateLimit.retryAfterSeconds))
    response.status(429).json({
      error: `Too many chat requests. Please wait about ${rateLimit.retryAfterSeconds} seconds and try again.`,
    })
    return
  }

  const parsed = chatRequestSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.flatten() })
    return
  }

  const { message, context: clientContext, sessionId } = parsed.data

  try {
    const requestingUser = await getAuthenticatedUser(request)
    const session = await getOrCreateSession(sessionId, requestingUser)
    const sessionTitle =
      normalizeSessionTitle(session.title) ?? deriveSessionTitleFromMessage(message)

    const knownDestinations = await getKnownDestinations()
    const parsedInput = parseUserMessage(message, knownDestinations)
    const mergedContext = mergeContext(session.context, parsedInput, clientContext)

    await insertChatMessage(session.id, 'user', message, {
      intent: parsedInput.intent,
      extractedBudgetMnt: parsedInput.budgetMnt,
      extractedDurationDays: parsedInput.durationDays,
      extractedTravelerCount: parsedInput.travelerCount,
      extractedTierPreference: parsedInput.tierPreference,
      extractedInterests: parsedInput.interests,
      extractedDestination: parsedInput.destination,
    })

    const recentMessages = await getRecentChatHistory(session.id, 10)

    const destinationInfo = mergedContext.destination
      ? await getDestinationInfo(mergedContext.destination)
      : null

    let recommendations: Recommendation[] = []

    if (parsedInput.intent === 'popular_tours') {
      recommendations = await getPopularTours(4)
    } else if (
      parsedInput.intent === 'small_talk' &&
      !mergedContext.destination &&
      !mergedContext.budgetMnt &&
      !mergedContext.durationDays &&
      mergedContext.interests.length === 0
    ) {
      recommendations = []
    } else {
      recommendations = await getRecommendedTours({
        budgetMnt: mergedContext.budgetMnt,
        durationDays: mergedContext.durationDays,
        travelerCount: mergedContext.travelerCount,
        tier: mergedContext.tierPreference,
        interests: mergedContext.interests,
        destination: mergedContext.destination,
        startDate: mergedContext.startDate,
        endDate: mergedContext.endDate,
        limit: 4,
        prioritizePopular: parsedInput.asksPopular,
        prioritizeCheapest: parsedInput.asksCheapest,
      })
    }

    const hasDirectRecommendations = recommendations.length > 0
    const usedPopularFallback =
      !hasDirectRecommendations && parsedInput.intent !== 'destination_question'

    if (usedPopularFallback) {
      recommendations = await getPopularTours(4)
    }

    const followUpQuestion = getFollowUpQuestion(
      parsedInput.intent,
      mergedContext,
      hasDirectRecommendations,
    )

    const suggestedReplies = buildSuggestedReplies(
      parsedInput.intent,
      mergedContext,
      recommendations,
    )

    const assistantMessage = await createAssistantReply({
      userMessage: message,
      intent: parsedInput.intent,
      context: mergedContext,
      recommendations,
      destinationInfo,
      followUpQuestion,
      usedPopularFallback,
      recentMessages,
    })

    await insertChatMessage(session.id, 'assistant', assistantMessage, {
      followUpQuestion,
      suggestedReplies,
      recommendationCount: recommendations.length,
      topTourIds: recommendations.map((item) => item.tour.id),
      recommendations,
    })

    await persistSessionState(
      session.id,
      mergedContext,
      parsedInput.intent,
      sessionTitle,
    )
    await logSearchEvent(
      session.id,
      message,
      parsedInput.intent,
      mergedContext,
      recommendations,
    )

    response.json({
      sessionId: session.id,
      sessionTitle,
      intent: parsedInput.intent,
      assistantMessage,
      followUpQuestion,
      suggestedReplies,
      recommendations,
      context: mergedContext,
    })
  } catch (error) {
    if (error instanceof SessionAccessError) {
      response.status(403).json({ error: error.message })
      return
    }

    console.error('[tripcon-api] Chat request failed:', error)
    response.status(500).json({ error: 'Failed to process chat request' })
  }
})

const port = Number(process.env.PORT ?? 8787)

const startServer = async () => {
  if (process.env.DATABASE_URL) {
    try {
      await ensureAuthTables()
      await ensureChatSessionOwnershipColumns()
      await ensureTourMediaColumns()
      await ensureAlertTables()
      await ensureDefaultUsers()
    } catch (error) {
      console.error('[tripcon-api] Failed to bootstrap database defaults:', error)
    }
  }

  app.listen(port, () => {
    console.log(`[tripcon-api] Server running at http://localhost:${port}`)
  })
}

void startServer()

const shutdown = async () => {
  try {
    await pool.end()
  } finally {
    process.exit(0)
  }
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
