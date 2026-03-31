import 'dotenv/config'
import { Pool } from 'pg'

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  console.warn(
    '[tripcon-api] DATABASE_URL is missing. PostgreSQL-backed routes will fail until it is set.',
  )
}

const useSsl = process.env.PGSSLMODE !== 'disable'

export const pool = new Pool(
  connectionString
    ? {
        connectionString,
        ssl: useSsl ? { rejectUnauthorized: false } : false,
      }
    : undefined,
)

export const dbQuery = async <T extends Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> => {
  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured')
  }

  const result = await pool.query(text, params)
  return result.rows as T[]
}
