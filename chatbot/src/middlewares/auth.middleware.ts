import { Injectable, NestMiddleware } from '@nestjs/common'
import { Request, Response, NextFunction } from 'express'
import { AUTH_ERROR_CODES } from '@/common/constants/auth-error-codes'

@Injectable()
export class AuthMiddleware implements NestMiddleware {
  async use(req: Request, res: Response, next: NextFunction) {
    let token = req.cookies?.accessToken

    if (!token) {
      const authHeader = req.headers.authorization
      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.slice('Bearer '.length)
      }
    }

    if (!token) {
      return res.status(401).json({
        code: AUTH_ERROR_CODES.NO_ACCESS_TOKEN,
        message: 'No token provided',
      })
    }

    const backendUrl = process.env.API_URL
    if (!backendUrl) {
      return next(new Error('API_URL no está configurada.'))
    }

    try {
      const response = await fetch(`${backendUrl}/auth/validate`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (response.status === 401) {
        const validationError = (await response.json()) as {
          code?: unknown
          message?: unknown
        }

        return res.status(401).json({
          code:
            typeof validationError.code === 'string'
              ? validationError.code
              : AUTH_ERROR_CODES.INVALID_ACCESS_TOKEN,
          message:
            typeof validationError.message === 'string'
              ? validationError.message
              : 'La sesión no es válida o expiró.',
        })
      }
      if (!response.ok) return next(new Error(`Session validation failed: ${response.status}`))

      const payload = (await response.json()) as { userId?: unknown }
      if (typeof payload.userId !== 'number') {
        return res.status(401).json({
          code: AUTH_ERROR_CODES.INVALID_ACCESS_TOKEN,
          message: 'La respuesta de autenticación no es válida.',
        })
      }

      req.user = { userId: payload.userId }
      return next()
    } catch (error) {
      return next(error)
    }
  }
}
