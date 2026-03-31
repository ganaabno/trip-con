import { useCallback, useEffect, useState } from 'react'
import { useI18n } from '../lib/i18'
import {
  fetchAlertNotifications,
  getStoredAuthToken,
  markAlertNotificationRead,
  type AlertNotification,
} from '../lib/alerts'
import { authTokenStorageKey } from '../lib/auth'

export const AlertBell = () => {
  const { t } = useI18n()
  const [authToken, setAuthToken] = useState<string | null>(() => getStoredAuthToken())
  const [notifications, setNotifications] = useState<AlertNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [isOpen, setIsOpen] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const loadNotifications = useCallback(async () => {
    if (!authToken) {
      setNotifications([])
      setUnreadCount(0)
      return
    }

    try {
      setErrorMessage('')
      const payload = await fetchAlertNotifications(authToken, 15)
      setNotifications(payload.notifications)
      setUnreadCount(payload.unreadCount)
    } catch (error) {
      if (error instanceof Error && error.message.includes('404')) {
        return
      }

      setErrorMessage(t('alertLoadError'))
    }
  }, [authToken, t])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    const syncToken = () => {
      setAuthToken((current) => {
        const next = getStoredAuthToken()
        return current === next ? current : next
      })
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage) {
        return
      }

      if (event.key !== null && event.key !== authTokenStorageKey) {
        return
      }

      syncToken()
    }

    syncToken()
    window.addEventListener('storage', handleStorage)
    const interval = window.setInterval(syncToken, 1500)

    return () => {
      window.removeEventListener('storage', handleStorage)
      window.clearInterval(interval)
    }
  }, [])

  useEffect(() => {
    const initialLoad = window.setTimeout(() => {
      void loadNotifications()
    }, 0)

    if (!authToken) {
      return () => {
        window.clearTimeout(initialLoad)
      }
    }

    const poll = window.setInterval(() => {
      void loadNotifications()
    }, 20_000)

    return () => {
      window.clearTimeout(initialLoad)
      window.clearInterval(poll)
    }
  }, [authToken, loadNotifications])

  const handleMarkRead = async (notificationId: string) => {
    if (!authToken) {
      return
    }

    try {
      await markAlertNotificationRead(authToken, notificationId)
      setNotifications((current) =>
        current.map((item) =>
          item.id === notificationId
            ? {
                ...item,
                isRead: true,
              }
            : item,
        ),
      )
      setUnreadCount((current) => Math.max(0, current - 1))
    } catch {
      setErrorMessage(t('alertLoadError'))
    }
  }

  if (!authToken) {
    return null
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        className="relative rounded-full border border-slate-200 bg-white/90 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300"
      >
        {t('alertNotifications')}
        {unreadCount > 0 ? (
          <span className="ml-2 rounded-full bg-[rgb(var(--brand-500))] px-2 py-0.5 text-[10px] font-semibold text-white">
            {unreadCount}
          </span>
        ) : null}
      </button>

      {isOpen ? (
        <div className="absolute right-0 z-50 mt-2 w-[22rem] rounded-2xl border border-slate-200 bg-white p-3 shadow-soft">
          <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
            {errorMessage ? (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {errorMessage}
              </p>
            ) : null}

            {notifications.length === 0 ? (
              <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                {t('alertNoItems')}
              </p>
            ) : null}

            {notifications.map((notification) => (
              <div
                key={notification.id}
                className={`rounded-xl border px-3 py-2 ${
                  notification.isRead
                    ? 'border-slate-200 bg-white'
                    : 'border-[rgb(var(--brand-500)/0.3)] bg-[rgb(var(--sea-50))]'
                }`}
              >
                <p className="text-xs font-medium text-slate-700">{notification.message}</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {new Date(notification.createdAt).toLocaleString()}
                </p>

                {!notification.isRead ? (
                  <button
                    type="button"
                    onClick={() => void handleMarkRead(notification.id)}
                    className="mt-2 rounded-full border border-slate-200 px-2.5 py-1 text-[10px] font-semibold text-slate-600"
                  >
                    {t('alertMarkRead')}
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
