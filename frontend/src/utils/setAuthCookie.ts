import { ENV } from '@/constants'
import Cookies from 'js-cookie'

export const clearAuthCookies = () => {
  Cookies.remove('accessToken', { domain: ENV['VITE_DOMAIN'] })
  Cookies.remove('refreshToken', { domain: ENV['VITE_DOMAIN'] })
}

export const redirectToLogin = () => {
  const currentPath = window.location.pathname
  const targetPath = '/login'

  if (currentPath.endsWith(targetPath)) return

  clearAuthCookies()
  window.location.href = targetPath
}
