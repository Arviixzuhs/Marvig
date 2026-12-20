import type { CookieOptions, Response } from 'express'
import type { SessionTokenPairDto } from '@/modules/session/application/dto/session-token-pair.dto'
import {
  ACCESS_TOKEN_COOKIE_TTL_MS,
  REFRESH_TOKEN_TTL_MS,
} from '@/modules/session/application/constants/session.constants'

const getAccessCookieOptions = (): CookieOptions => {
  const isProduction = process.env.SERVER_MODE === 'PRODUCTION'

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    domain: isProduction ? process.env.DOMAIN : undefined,
    path: '/',
    maxAge: ACCESS_TOKEN_COOKIE_TTL_MS,
  }
}

const getRefreshCookieOptions = (expiresAt?: Date): CookieOptions => {
  const isProduction = process.env.SERVER_MODE === 'PRODUCTION'

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    domain: isProduction ? process.env.DOMAIN : undefined,
    path: '/sessions',
    maxAge: expiresAt ? Math.max(expiresAt.getTime() - Date.now(), 0) : REFRESH_TOKEN_TTL_MS,
  }
}

export const setSessionCookies = (res: Response, tokens: SessionTokenPairDto): void => {
  res.cookie('accessToken', tokens.accessToken, getAccessCookieOptions())
  res.cookie(
    'refreshToken',
    tokens.refreshToken,
    getRefreshCookieOptions(tokens.refreshTokenExpiresAt),
  )
}

export const clearSessionCookies = (res: Response): void => {
  const accessOptions = getAccessCookieOptions()
  const refreshOptions = getRefreshCookieOptions()
  delete accessOptions.maxAge
  delete refreshOptions.maxAge

  res.clearCookie('accessToken', accessOptions)
  res.clearCookie('refreshToken', refreshOptions)
}
