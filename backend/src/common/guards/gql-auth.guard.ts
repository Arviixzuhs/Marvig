import { User } from '@/interfaces/user.interface'
import * as jwt from 'jsonwebtoken'
import { SessionService } from '@/modules/session/application/session.service'
import { Reflector } from '@nestjs/core'
import { IS_PUBLIC_KEY } from '@/common/decorators/public.decorator'
import { GqlExecutionContext } from '@nestjs/graphql'
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  InternalServerErrorException,
} from '@nestjs/common'

@Injectable()
export class GqlAuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private readonly sessionService: SessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType<string>() !== 'graphql') {
      return true
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ])

    if (isPublic) return true

    const ctx = GqlExecutionContext.create(context)
    const { req } = ctx.getContext()

    try {
      let token = req.cookies?.accessToken

      if (!token) {
        const authHeader = req.headers.authorization
        if (authHeader && authHeader.startsWith('Bearer ')) {
          token = authHeader.split(' ')[1]
        }
      }

      if (!token) {
        throw new UnauthorizedException('No se proporcionó ningún token.')
      }

      const decoded = await new Promise<User>((resolve, reject) => {
        const secret = process.env.SECRET_KEY
        if (!secret) {
          return reject(new InternalServerErrorException('SECRET_KEY no está configurada.'))
        }

        jwt.verify(token, secret, { algorithms: ['HS256'] }, (error, decodedToken) => {
          if (error) {
            const message =
              error instanceof jwt.TokenExpiredError
                ? 'El access token expiró.'
                : 'El token no es válido.'
            return reject(new UnauthorizedException(message))
          }

          if (
            typeof decodedToken === 'string' ||
            typeof decodedToken.userId !== 'number' ||
            typeof decodedToken.sid !== 'string'
          ) {
            return reject(
              new UnauthorizedException('El access token no contiene una sesión válida.'),
            )
          }

          resolve(decodedToken as User)
        })
      })

      const isActive = await this.sessionService.isActive(decoded.sid, decoded.userId)
      if (!isActive) {
        throw new UnauthorizedException('La sesión ya no está activa.')
      }

      req.user = decoded
      return true
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error
      }

      throw new InternalServerErrorException('Error interno del servidor.')
    }
  }
}
