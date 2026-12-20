import { Injectable, NestMiddleware } from '@nestjs/common'
import { Request, Response, NextFunction } from 'express'
import * as jwt from 'jsonwebtoken'
import { AUTH_ERROR_CODES } from '@/common/constants/auth-error-codes'

@Injectable()
export class AuthMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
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

    const secret = process.env.SECRET_KEY
    if (!secret) {
      return next(new Error('SECRET_KEY no está configurada.'))
    }

    try {
      const payload = jwt.verify(token, secret, { algorithms: ['HS256'] })
      if (
        typeof payload === 'string' ||
        typeof payload.userId !== 'number' ||
        typeof payload.sid !== 'string'
      ) {
        return res.status(401).json({
          code: AUTH_ERROR_CODES.INVALID_ACCESS_TOKEN,
          message: 'El access token no contiene una sesión válida.',
        })
      }

      req.user = { userId: payload.userId }
      return next()
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        return res.status(401).json({
          code: AUTH_ERROR_CODES.ACCESS_TOKEN_EXPIRED,
          message: 'El access token expiró.',
        })
      }

      if (error instanceof jwt.JsonWebTokenError) {
        return res.status(401).json({
          code: AUTH_ERROR_CODES.INVALID_ACCESS_TOKEN,
          message: 'Token no válido.',
        })
      }

      return next(error)
    }
  }
}
