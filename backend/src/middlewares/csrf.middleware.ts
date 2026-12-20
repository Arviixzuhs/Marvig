import { Injectable, NestMiddleware } from '@nestjs/common'
import { Request, Response, NextFunction } from 'express'

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

@Injectable()
export class CsrfMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const hasSessionCookie = !!(req.cookies?.accessToken || req.cookies?.refreshToken)
    if (!hasSessionCookie || !STATE_CHANGING_METHODS.has(req.method)) {
      return next()
    }

    const origin = req.get('origin')
    const clientOrigin = process.env.CLIENT_ORIGIN
    if (!origin || !clientOrigin) {
      return res.status(403).json({ message: 'Origen de solicitud no permitido.' })
    }

    try {
      if (new URL(origin).origin === new URL(clientOrigin).origin) {
        return next()
      }
    } catch {
      return res.status(403).json({ message: 'Origen de solicitud no permitido.' })
    }

    return res.status(403).json({ message: 'Origen de solicitud no permitido.' })
  }
}
