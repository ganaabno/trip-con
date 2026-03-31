import { authTokenStorageKey, parseApiError } from './auth'

export type AlertChannel = 'in_app' | 'email' | 'telegram'

type UpsertAlertPayload = {
  tourId: string
  channels?: AlertChannel[]
  targetPriceMnt?: number
  notifyOnAvailability?: boolean
}

export type AlertNotification = {
  id: string
  subscriptionId: string
  tourId: string
  channel: AlertChannel
  eventType: 'price_drop' | 'availability_change'
  message: string
  payload: Record<string, unknown>
  status: 'pending' | 'sent' | 'failed'
  isRead: boolean
  createdAt: string
  sentAt: string | null
  tour: {
    id: string
    title: string
    destination: string
    country: string
    imageUrl: string | null
    priceMnt: number
    nextAvailable: string
  }
}

export type AlertNotificationsResponse = {
  notifications: AlertNotification[]
  unreadCount: number
}

export const getStoredAuthToken = () => {
  if (typeof window === 'undefined') {
    return null
  }

  const token = window.localStorage.getItem(authTokenStorageKey)
  return token?.trim() ? token : null
}

export const upsertAlertSubscription = async (
  token: string,
  payload: UpsertAlertPayload,
) => {
  const response = await fetch('/api/alerts/subscriptions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }

  return response.json() as Promise<{ ok: true }>
}

export const fetchAlertNotifications = async (token: string, limit = 20) => {
  const response = await fetch(`/api/alerts/notifications?limit=${limit}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }

  return (await response.json()) as AlertNotificationsResponse
}

export const markAlertNotificationRead = async (token: string, notificationId: string) => {
  const response = await fetch(`/api/alerts/notifications/${notificationId}/read`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
}
