import axios from 'axios'
import { authApi } from '@/api/axios-instances'
import { AUTH_ERROR_CODES } from '@/api/auth-constants'
import {
  SESSION_REFRESH_ENDPOINT,
  SESSION_REFRESH_LOCK_NAME,
} from '@/modules/session/services/session.constants'

export const isConcurrentRefreshError = (error: unknown): boolean =>
  axios.isAxiosError<{ code?: string }>(error) &&
  error.response?.data?.code === AUTH_ERROR_CODES.REFRESH_TOKEN_ROTATED

let refreshPromise: Promise<void> | null = null

const requestRefresh = () => authApi.post(SESSION_REFRESH_ENDPOINT).then(() => undefined)

export const refreshAccessToken = (): Promise<void> => {
  if (!refreshPromise) {
    const request = () =>
      typeof navigator !== 'undefined' && navigator.locks
        ? navigator.locks.request(SESSION_REFRESH_LOCK_NAME, requestRefresh)
        : requestRefresh()

    refreshPromise = request().finally(() => {
      refreshPromise = null
    })
  }

  return refreshPromise
}
