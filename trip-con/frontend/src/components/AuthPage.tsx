import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRightIcon, CompassIcon, ShieldIcon, UsersIcon } from './icons'
import { LanguageToggle } from './LanguageToggle'
import { authTokenStorageKey, parseApiError } from '../lib/auth'
import type { AuthUser, UserRole } from '../lib/auth'
import { useI18n } from '../lib/i18'

type FormMode = 'login' | 'signup'

type FormStatus = {
  tone: 'idle' | 'success' | 'error'
  message: string
}

const initialLoginForm = {
  email: '',
  password: '',
}

const initialSignupForm: {
  displayName: string
  email: string
  password: string
  role: UserRole
} = {
  displayName: '',
  email: '',
  password: '',
  role: 'user',
}

const createStatus = (): FormStatus => ({
  tone: 'idle',
  message: '',
})

const authRequest = async <T,>(path: string, init: RequestInit) => {
  const headers = new Headers(init.headers)

  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(path, {
    ...init,
    headers,
  })

  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }

  return (await response.json()) as T
}

const sessionRequest = async (token: string) => {
  const response = await fetch('/api/auth/session', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }

  return (await response.json()) as { user: AuthUser }
}

export const AuthPage = () => {
  const { t } = useI18n()
  const [mode, setMode] = useState<FormMode>('login')
  const [status, setStatus] = useState<FormStatus>(createStatus)
  const [isBooting, setIsBooting] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [sessionUser, setSessionUser] = useState<AuthUser | null>(null)
  const [loginForm, setLoginForm] = useState(initialLoginForm)
  const [signupForm, setSignupForm] = useState(initialSignupForm)

  const clearSession = () => {
    window.localStorage.removeItem(authTokenStorageKey)
    setSessionUser(null)
  }

  useEffect(() => {
    let cancelled = false

    const restoreSession = async (incomingToken?: string | null) => {
      if (!cancelled) {
        setIsBooting(true)
      }

      const token =
        incomingToken !== undefined
          ? incomingToken
          : window.localStorage.getItem(authTokenStorageKey)

      if (!token) {
        if (!cancelled) {
          setSessionUser(null)
          setIsBooting(false)
        }
        return
      }

      try {
        const payload = await sessionRequest(token)

        if (cancelled) {
          return
        }

        setSessionUser(payload.user)
      } catch {
        if (!cancelled) {
          clearSession()
        }
      } finally {
        if (!cancelled) {
          setIsBooting(false)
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

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setStatus(createStatus())
    setIsSaving(true)

    try {
      const payload = await authRequest<{ token: string; user: AuthUser }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify(loginForm),
        },
      )

      window.localStorage.setItem(authTokenStorageKey, payload.token)
      setSessionUser(payload.user)
      setStatus({
        tone: 'success',
        message: `${t('authStatusWelcomeBackPrefix')} ${payload.user.displayName}.`,
      })

      if (payload.user.role === 'admin') {
        window.setTimeout(() => {
          window.location.assign('/admin')
        }, 300)
      }
    } catch (error) {
      setStatus({
        tone: 'error',
        message:
          error instanceof Error ? error.message : t('authStatusSignInError'),
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleSignup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setStatus(createStatus())
    setIsSaving(true)

    try {
      const payload = await authRequest<{ token: string; user: AuthUser }>(
        '/api/auth/signup',
        {
          method: 'POST',
          body: JSON.stringify(signupForm),
        },
      )

      window.localStorage.setItem(authTokenStorageKey, payload.token)
      setSessionUser(payload.user)
      setLoginForm({ email: payload.user.email, password: '' })
      setStatus({
        tone: 'success',
        message: `${t('authStatusAccountCreatedPrefix')} ${payload.user.displayName}.`,
      })

      if (payload.user.role === 'admin') {
        window.setTimeout(() => {
          window.location.assign('/admin')
        }, 300)
      }
    } catch (error) {
      setStatus({
        tone: 'error',
        message:
          error instanceof Error
            ? error.message
            : t('authStatusSignupError'),
      })
    } finally {
      setIsSaving(false)
    }
  }

  if (isBooting) {
    return (
      <div className="min-h-screen bg-[linear-gradient(160deg,rgb(var(--ink-900)),rgb(var(--brand-600))_52%,rgb(var(--sea-100)))] px-6 py-12 text-white">
        <div className="mx-auto max-w-4xl rounded-[32px] border border-white/20 bg-white/10 p-8 backdrop-blur">
          <p className="text-sm uppercase tracking-[0.28em] text-white/65">TripCon</p>
          <h1 className="mt-3 text-4xl font-semibold">{t('authRestoringSession')}</h1>
        </div>
      </div>
    )
  }

  if (sessionUser) {
    return (
      <div className="min-h-screen bg-[radial-gradient(circle_at_15%_0%,rgb(var(--sun-500)/0.2),transparent_30%),radial-gradient(circle_at_100%_10%,rgb(var(--brand-500)/0.22),transparent_30%),linear-gradient(180deg,rgb(var(--sand-50)),white)] px-6 py-12">
        <div className="mx-auto max-w-4xl rounded-[36px] border border-slate-200 bg-white/88 p-8 shadow-soft backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[rgb(var(--ink-900))] text-white">
                {sessionUser.role === 'admin' ? <ShieldIcon size={20} /> : <UsersIcon size={20} />}
              </div>
              <div>
                <p className="text-sm uppercase tracking-[0.25em] text-slate-400">
                  {t('authSignedIn')}
                </p>
                <h1 className="text-3xl font-semibold text-slate-900">
                  {t('authWelcomePrefix')} {sessionUser.displayName}
                </h1>
              </div>
            </div>
            <span
              className={`rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] ${
                sessionUser.role === 'admin'
                  ? 'bg-[rgb(var(--ink-900))] text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {sessionUser.role}
            </span>
          </div>

          <p className="mt-6 text-slate-600">
            {sessionUser.role === 'admin'
              ? t('authAdminAccessDescription')
              : t('authUserAccessDescription')}
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            {sessionUser.role === 'admin' ? (
              <a
                href="/admin"
                className="inline-flex items-center gap-2 rounded-full bg-[rgb(var(--ink-900))] px-5 py-3 text-sm font-semibold text-white transition hover:translate-y-[-1px]"
              >
                {t('authOpenAdminPanel')}
                <ArrowRightIcon size={16} />
              </a>
            ) : (
              <a
                href="/"
                className="inline-flex items-center gap-2 rounded-full bg-[rgb(var(--brand-600))] px-5 py-3 text-sm font-semibold text-white transition hover:translate-y-[-1px]"
              >
                {t('authGoToPublicApp')}
                <CompassIcon size={16} />
              </a>
            )}

            <button
              type="button"
              onClick={clearSession}
              className="rounded-full border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700"
            >
              {t('signOut')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_15%_8%,rgb(var(--sun-500)/0.23),transparent_35%),radial-gradient(circle_at_92%_0%,rgb(var(--brand-500)/0.24),transparent_34%),linear-gradient(180deg,rgb(var(--sand-50)),white)] px-6 py-8">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <a href="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[rgb(var(--brand-500))] text-white shadow-soft">
              <CompassIcon size={20} />
            </div>
            <div>
              <p className="text-xl font-semibold text-slate-900">TripCon</p>
              <p className="text-xs text-slate-500">{t('authAccountCenter')}</p>
            </div>
          </a>
          <div className="flex items-center gap-3">
            <LanguageToggle />
            <a
              href="/"
              className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              {t('authBackHome')}
            </a>
          </div>
        </header>

        <div className="mt-10 grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          <section className="rounded-[34px] border border-slate-200 bg-white/85 p-8 shadow-soft backdrop-blur">
            <p className="text-sm uppercase tracking-[0.28em] text-slate-400">
              {t('authRoles')}
            </p>
            <h1 className="mt-3 text-4xl font-semibold text-slate-900">
              {t('authSignInCreateTitle')}
            </h1>
            <p className="mt-4 max-w-xl text-slate-600">
              {t('authRolesDescription')}
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <article className="rounded-3xl border border-slate-200 bg-white p-5">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-700">
                  <UsersIcon size={18} />
                </div>
                <p className="mt-4 text-xs uppercase tracking-[0.2em] text-slate-400">
                  {t('authUserRole')}
                </p>
                <p className="mt-2 text-lg font-semibold text-slate-900">
                  {t('authUserRoleDescription')}
                </p>
              </article>

              <article className="rounded-3xl border border-slate-200 bg-white p-5">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[rgb(var(--ink-900))] text-white">
                  <ShieldIcon size={18} />
                </div>
                <p className="mt-4 text-xs uppercase tracking-[0.2em] text-slate-400">
                  {t('authAdminRole')}
                </p>
                <p className="mt-2 text-lg font-semibold text-slate-900">
                  {t('authAdminRoleDescription')}
                </p>
              </article>
            </div>
          </section>

          <section className="rounded-[34px] border border-slate-200 bg-white p-8 shadow-soft">
            <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1 text-sm font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode('login')
                  setStatus(createStatus())
                }}
                className={`rounded-full px-4 py-2 transition ${
                  mode === 'login'
                    ? 'bg-[rgb(var(--ink-900))] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('authTabLogin')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup')
                  setStatus(createStatus())
                }}
                className={`rounded-full px-4 py-2 transition ${
                  mode === 'signup'
                    ? 'bg-[rgb(var(--ink-900))] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('authTabSignup')}
              </button>
            </div>

            {mode === 'login' ? (
              <form onSubmit={handleLogin} className="mt-6 grid gap-4">
                <h2 className="text-3xl font-semibold text-slate-900">
                  {t('authWelcomeBack')}
                </h2>
                <p className="text-sm text-slate-500">
                  {t('authLoginDescription')}
                </p>

                <label className="text-sm font-medium text-slate-700">
                  {t('authEmail')}
                  <input
                    type="email"
                    value={loginForm.email}
                    onChange={(event) =>
                      setLoginForm((current) => ({
                        ...current,
                        email: event.target.value,
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-[rgb(var(--brand-500))]"
                    placeholder="you@example.com"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  {t('authPassword')}
                  <input
                    type="password"
                    value={loginForm.password}
                    onChange={(event) =>
                      setLoginForm((current) => ({
                        ...current,
                        password: event.target.value,
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-[rgb(var(--brand-500))]"
                    placeholder={t('authPasswordPlaceholder')}
                  />
                </label>

                <button
                  type="submit"
                  disabled={isSaving}
                  className="mt-2 inline-flex items-center justify-center gap-2 rounded-2xl bg-[rgb(var(--ink-900))] px-5 py-3 text-sm font-semibold text-white transition hover:translate-y-[-1px] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {t('authSubmitContinue')}
                  <ArrowRightIcon size={16} />
                </button>
              </form>
            ) : (
              <form onSubmit={handleSignup} className="mt-6 grid gap-4">
                <h2 className="text-3xl font-semibold text-slate-900">
                  {t('authCreateAccountTitle')}
                </h2>
                <p className="text-sm text-slate-500">
                  {t('authCreateAccountDescription')}
                </p>

                <label className="text-sm font-medium text-slate-700">
                  {t('authDisplayName')}
                  <input
                    value={signupForm.displayName}
                    onChange={(event) =>
                      setSignupForm((current) => ({
                        ...current,
                        displayName: event.target.value,
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-[rgb(var(--brand-500))]"
                    placeholder={t('authDisplayNamePlaceholder')}
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  {t('authEmail')}
                  <input
                    type="email"
                    value={signupForm.email}
                    onChange={(event) =>
                      setSignupForm((current) => ({
                        ...current,
                        email: event.target.value,
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-[rgb(var(--brand-500))]"
                    placeholder="you@example.com"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  {t('authPassword')}
                  <input
                    type="password"
                    value={signupForm.password}
                    onChange={(event) =>
                      setSignupForm((current) => ({
                        ...current,
                        password: event.target.value,
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-[rgb(var(--brand-500))]"
                    placeholder={t('authSignupPasswordPlaceholder')}
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  {t('authRole')}
                  <select
                    value={signupForm.role}
                    onChange={(event) =>
                      setSignupForm((current) => ({
                        ...current,
                        role: event.target.value as UserRole,
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-[rgb(var(--brand-500))]"
                  >
                    <option value="user">{t('authRoleUser')}</option>
                    <option value="admin">{t('authRoleAdmin')}</option>
                  </select>
                </label>

                <button
                  type="submit"
                  disabled={isSaving}
                  className="mt-2 inline-flex items-center justify-center gap-2 rounded-2xl bg-[rgb(var(--brand-600))] px-5 py-3 text-sm font-semibold text-white transition hover:translate-y-[-1px] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {t('authCreateAccountButton')}
                  <ArrowRightIcon size={16} />
                </button>
              </form>
            )}

            {status.message ? (
              <div
                className={`mt-6 rounded-2xl px-4 py-3 text-sm ${
                  status.tone === 'error'
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                {status.message}
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  )
}
