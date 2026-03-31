export type UserRole = 'user' | 'admin'

export type AuthUser = {
  id: string
  email: string
  role: UserRole
  displayName: string
}

export const authTokenStorageKey = 'tripcon-auth-token'

export const parseApiError = async (response: Response) => {
  try {
    const payload = (await response.json()) as {
      error?: string | { formErrors?: string[] }
    }

    if (typeof payload.error === 'string') {
      return payload.error
    }

    if (payload.error && typeof payload.error === 'object') {
      return payload.error.formErrors?.[0] ?? 'Request failed'
    }
  } catch {
    return `Request failed with status ${response.status}`
  }

  return `Request failed with status ${response.status}`
}
