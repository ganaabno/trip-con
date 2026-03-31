import { useEffect, useState } from 'react'
import { AlertBell } from '../AlertBell'
import type { AuthUser } from '../../lib/auth'
import { authTokenStorageKey } from '../../lib/auth'
import { useI18n } from '../../lib/i18'
import { LanguageToggle } from '../LanguageToggle'
import { CompassIcon, ShieldIcon, UsersIcon } from '../icons'

const fetchSessionUser = async (token: string): Promise<AuthUser | null> => {
  const response = await fetch('/api/auth/session', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    return null
  }

  const payload = (await response.json()) as { user?: AuthUser | null }
  return payload.user ?? null
}

export const PublicHeader = () => {
  const { t } = useI18n()
  const [sessionUser, setSessionUser] = useState<AuthUser | null>(null)
  const [isCheckingSession, setIsCheckingSession] = useState(true)

  useEffect(() => {
    let cancelled = false

    const restoreSession = async (incomingToken?: string | null) => {
      if (!cancelled) {
        setIsCheckingSession(true)
      }

      const token =
        incomingToken !== undefined
          ? incomingToken
          : window.localStorage.getItem(authTokenStorageKey)

      if (!token) {
        if (!cancelled) {
          setSessionUser(null)
          setIsCheckingSession(false)
        }
        return
      }

      try {
        const user = await fetchSessionUser(token)

        if (cancelled) {
          return
        }

        if (!user) {
          window.localStorage.removeItem(authTokenStorageKey)
          setSessionUser(null)
        } else {
          setSessionUser(user)
        }
      } catch {
        if (!cancelled) {
          window.localStorage.removeItem(authTokenStorageKey)
          setSessionUser(null)
        }
      } finally {
        if (!cancelled) {
          setIsCheckingSession(false)
        }
      }
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage) {
        return
      }

      if (event.key !== null && event.key !== authTokenStorageKey) {
        return
      }

      void restoreSession(event.newValue)
    }

    void restoreSession()
    window.addEventListener('storage', handleStorage)

    return () => {
      cancelled = true
      window.removeEventListener('storage', handleStorage)
    }
  }, [])

  const handleSignOut = () => {
    window.localStorage.removeItem(authTokenStorageKey)
    setSessionUser(null)
  }

  return (
    <header className="relative z-10">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[rgb(var(--brand-500))] text-white shadow-soft">
            <CompassIcon size={20} />
          </div>
          <div>
            <p className="text-xl font-semibold text-slate-900">TripCon</p>
            <p className="text-xs text-slate-500">{t('brandTagline')}</p>
          </div>
        </div>
        <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 lg:flex">
          <a className="hover:text-slate-900" href="#tours">
            {t('navTours')}
          </a>
          <a className="hover:text-slate-900" href="#concierge">
            {t('navConcierge')}
          </a>
          <a className="hover:text-slate-900" href="#support">
            {t('navSupport')}
          </a>
        </nav>
        <div className="flex items-center gap-3">
          <AlertBell />
          <LanguageToggle />

          {sessionUser ? (
            <>
              <span className="inline-flex max-w-45 items-center gap-2 rounded-full border border-slate-200 bg-white/85 px-3 py-2 text-xs font-semibold text-slate-700">
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full ${
                    sessionUser.role === 'admin'
                      ? 'bg-[rgb(var(--ink-900))] text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {sessionUser.role === 'admin' ? (
                    <ShieldIcon size={12} />
                  ) : (
                    <UsersIcon size={12} />
                  )}
                </span>
                <span className="truncate">
                  {sessionUser.displayName} · {sessionUser.role}
                </span>
              </span>

              {sessionUser.role === 'admin' ? (
                <a
                  href="/admin"
                  className="rounded-full border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:text-slate-900 sm:px-4 sm:text-sm"
                >
                  {t('adminPanel')}
                </a>
              ) : null}

              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
              >
                {t('signOut')}
              </button>
            </>
          ) : (
            <a
              href="/auth"
              className="inline-flex rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
            >
              {isCheckingSession ? t('checking') : t('logIn')}
            </a>
          )}

          <a
            href="/compare"
            className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:text-slate-900"
          >
            {t('compareBarOpen')}
          </a>

          <a
            href="/chat"
            className="rounded-full bg-[rgb(var(--brand-500))] px-4 py-2 text-sm font-semibold text-white shadow-soft ring-2 ring-[rgb(var(--sun-500)/0.45)] transition hover:-translate-y-px hover:bg-[rgb(var(--brand-600))]"
          >
            {t('buttonGoToChat')}
          </a>

          <a
            href="#concierge"
            className="rounded-full bg-teal-100 px-5 py-2 text-sm font-semibold shadow-soft transition hover:-translate-y-px"
          >
            {t('buttonPlanTrip')}
          </a>
        </div>
      </div>
    </header>
  )
}
