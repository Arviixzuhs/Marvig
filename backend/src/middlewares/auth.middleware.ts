import * as jwt from 'jsonwebtoken'
import { User } from '@/interfaces/user.interface'
import { SessionService } from '@/modules/session/application/session.service'
import { Injectable, NestMiddleware, UnauthorizedException } from '@nestjs/common'
import { Request, Response, NextFunction } from 'express'
import { AUTH_ERROR_CODES } from '@/common/constants/auth-error-codes'

@Injectable()
export class AuthMiddleware implements NestMiddleware {
  constructor(private readonly sessionService: SessionService) {}

  async use(req: Request, res: Response, next: NextFunction) {
    let token = req.cookies?.accessToken

    if (!token) {
      const authHeader = req.headers.authorization
      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.slice('Bearer '.length)
      }
    }

    if (!token) {
      return res
        .status(401)
        .json({ code: AUTH_ERROR_CODES.NO_ACCESS_TOKEN, message: 'No token provided' })
    }

    let decoded: User
    try {
      const secret = process.env.SECRET_KEY
      if (!secret) throw new Error('SECRET_KEY no está configurada.')
      const payload = jwt.verify(token, secret, { algorithms: ['HS256'] })
      if (
        typeof payload === 'string' ||
        typeof payload.userId !== 'number' ||
        typeof payload.sid !== 'string'
      ) {
        throw new UnauthorizedException('El access token no contiene una sesión válida.')
      }
      decoded = payload as User
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        return res.status(401).json({
          code: AUTH_ERROR_CODES.ACCESS_TOKEN_EXPIRED,
          message: 'El access token expiró.',
        })
      }
      if (error instanceof UnauthorizedException) {
        return res
          .status(401)
          .json({ code: AUTH_ERROR_CODES.INVALID_ACCESS_TOKEN, message: error.message })
      }
      if (error instanceof jwt.JsonWebTokenError) {
        return res
          .status(401)
          .json({ code: AUTH_ERROR_CODES.INVALID_ACCESS_TOKEN, message: 'Token no válido.' })
      }
      return next(error)
    }

    try {
      const isActive = await this.sessionService.isActive(decoded.sid, decoded.userId)
      if (!isActive) {
        return res.status(401).json({
          code: AUTH_ERROR_CODES.SESSION_REVOKED,
          message: 'La sesión ya no está activa.',
        })
      }

      req.user = decoded
      return next()
    } catch (error) {
      return next(error)
    }
  }
}
