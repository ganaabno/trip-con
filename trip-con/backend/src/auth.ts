import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type { Request } from 'express'
import type { AuthenticatedUser, UserRole } from './types'

type AuthTokenPayload = {
  sub: string
  email: string
  role: UserRole
  displayName: string
  exp: number
}

const TOKEN_TTL_SECONDS = 60 * 60 * 12
const tokenSecret = process.env.AUTH_TOKEN_SECRET ?? 'tripcon-dev-secret'

if (!process.env.AUTH_TOKEN_SECRET) {
  console.warn(
    '[tripcon-api] AUTH_TOKEN_SECRET is not set. Using a development fallback secret.',
  )
}

const base64UrlEncode = (value: string | Buffer) =>
  Buffer.from(value)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')

const base64UrlDecode = (value: string) => {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/')
  const normalized = padded + '='.repeat((4 - (padded.length % 4 || 4)) % 4)
  return Buffer.from(normalized, 'base64').toString('utf8')
}

const signValue = (value: string) =>
  createHmac('sha256', tokenSecret).update(value).digest('base64url')

export const normalizeEmail = (email: string) => email.trim().toLowerCase()

export const hashPassword = (password: string) => {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

export const verifyPassword = (password: string, storedHash: string) => {
  const [salt, hash] = storedHash.split(':')

  if (!salt || !hash) {
    return false
  }

  const hashedAttempt = scryptSync(password, salt, 64)
  const storedBuffer = Buffer.from(hash, 'hex')

  if (storedBuffer.length !== hashedAttempt.length) {
    return false
  }

  return timingSafeEqual(storedBuffer, hashedAttempt)
}

export const createAuthToken = (
  user: AuthenticatedUser,
  ttlSeconds = TOKEN_TTL_SECONDS,
) => {
  const payload: AuthTokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    displayName: user.displayName,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  }

  const encodedPayload = base64UrlEncode(JSON.stringify(payload))
  const signature = signValue(encodedPayload)
  return `${encodedPayload}.${signature}`
}

export const verifyAuthToken = (token: string): AuthTokenPayload | null => {
  const [encodedPayload, signature] = token.split('.')

  if (!encodedPayload || !signature) {
    return null
  }

  const expectedSignature = signValue(encodedPayload)
  const providedBuffer = Buffer.from(signature)
  const expectedBuffer = Buffer.from(expectedSignature)

  if (providedBuffer.length !== expectedBuffer.length) {
    return null
  }

  if (!timingSafeEqual(providedBuffer, expectedBuffer)) {
    return null
  }

  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload)) as AuthTokenPayload

    if (!payload.sub || !payload.email || !payload.role || !payload.exp) {
      return null
    }

    if (payload.exp <= Math.floor(Date.now() / 1000)) {
      return null
    }

    return payload
  } catch {
    return null
  }
}

export const getBearerToken = (request: Request) => {
  const header = request.header('authorization')

  if (!header?.startsWith('Bearer ')) {
    return null
  }

  return header.slice('Bearer '.length).trim() || null
}
