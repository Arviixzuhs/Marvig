import type { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios'
import { AUTH_ERROR_CODES } from './auth-constants'
import toast from 'react-hot-toast'
import { api, authApi, marvigIA } from './axios-instances'
import { isConcurrentRefreshError, refreshAccessToken } from '@/modules/session/services/refresh'
import { SESSION_REFRESH_ENDPOINT } from '@/modules/session/services/session.constants'

export { api, authApi, marvigIA } from './axios-instances'

declare module 'axios' {
  interface InternalAxiosRequestConfig {
    _retryAfterRefresh?: boolean
  }
}

const attachRefreshInterceptor = (client: AxiosInstance) => {
  client.interceptors.response.use(
    (response) => response,
    async (error: AxiosError<{ code?: string }>) => {
      const request = error.config as InternalAxiosRequestConfig | undefined
      const errorCode = error.response?.data?.code
      const shouldAttemptRefresh =
        errorCode === AUTH_ERROR_CODES.ACCESS_TOKEN_EXPIRED ||
        errorCode === AUTH_ERROR_CODES.NO_ACCESS_TOKEN
      if (!shouldAttemptRefresh || !request || request._retryAfterRefresh) {
        return Promise.reject(error)
      }

      request._retryAfterRefresh = true
      try {
        await refreshAccessToken()
        return client.request(request)
      } catch (refreshError) {
        if (
          errorCode === AUTH_ERROR_CODES.ACCESS_TOKEN_EXPIRED &&
          !isConcurrentRefreshError(refreshError)
        ) {
          window.location.href = '/login'
        }
        return Promise.reject(refreshError)
      }
    },
  )
}

attachRefreshInterceptor(api)
attachRefreshInterceptor(marvigIA)

// Interceptor para manejar errores y mostrarlos
const handleError = (error: any) => {
  if (isConcurrentRefreshError(error) || error.config?.url?.endsWith(SESSION_REFRESH_ENDPOINT)) {
    return
  }

  if (error.response?.data?.code === AUTH_ERROR_CODES.SESSION_REVOKED) {
    window.location.href = '/'
    return
  }

  if (error.response?.status === 403) {
    window.location.href = '/'
  }

  if (error && error.status !== 404 && error.status !== 500) {
    let errorMessage = ''

    if (error.response?.data?.message) {
      errorMessage = error.response?.data?.message
    }

    if (error?.response?.data?.errors && error?.response?.data?.errors[0]) {
      errorMessage = error.response?.data?.errors[0]?.message || error.response?.data?.errors[0]
    }

    if (errorMessage?.trim() !== '') {
      toast.error(errorMessage)
    }
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    handleError(error)
    return Promise.reject(error)
  },
)

authApi.interceptors.response.use(
  (response) => response,
  async (error) => {
    handleError(error)
    return Promise.reject(error)
  },
)
