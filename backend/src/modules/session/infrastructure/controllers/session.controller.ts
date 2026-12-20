import { ApiTags } from '@nestjs/swagger'
import { Request, Response } from 'express'
import { User } from '@/interfaces/user.interface'
import { AUTH_ERROR_CODES } from '@/common/constants/auth-error-codes'
import { SessionService } from '@/modules/session/application/services/session.service'
import {
  clearSessionCookies,
  setSessionCookies,
} from '@/modules/session/infrastructure/utils/session-cookie.util'
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common'

@ApiTags('sessions')
@Controller('/sessions')
export class SessionController {
  constructor(private readonly sessionService: SessionService) {}

  @Post('/refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    try {
      const tokens = await this.sessionService.refreshTokenPair(req.cookies?.refreshToken)
      setSessionCookies(res, tokens)
      return { message: 'Sesión renovada.' }
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        const response = error.getResponse()
        const isConcurrentRefresh =
          typeof response === 'object' &&
          response !== null &&
          'code' in response &&
          response.code === AUTH_ERROR_CODES.REFRESH_TOKEN_ROTATED

        if (!isConcurrentRefresh) clearSessionCookies(res)
      }
      throw error
    }
  }

  @Post('/logout')
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.sessionService.logout(req.cookies?.refreshToken)
    clearSessionCookies(res)

    return { message: 'Cierre de sesión exitoso' }
  }

  @Get()
  listSessions(@Req() req: Request & { user: User }) {
    return this.sessionService.listActiveSessions(req.user.userId, req.user.sid)
  }

  @Delete(':id')
  async revokeSession(
    @Param('id') sessionId: string,
    @Req() req: Request & { user: User },
    @Res({ passthrough: true }) res: Response,
  ) {
    const revoked = await this.sessionService.revokeSession(req.user.userId, sessionId)
    if (!revoked) {
      throw new UnauthorizedException('La sesión no existe o ya fue revocada.')
    }

    if (sessionId === req.user.sid) {
      clearSessionCookies(res)
    }

    return { message: 'Sesión revocada.' }
  }

  @Post('/revoke-others')
  @HttpCode(HttpStatus.OK)
  async revokeOtherSessions(@Req() req: Request & { user: User }) {
    await this.sessionService.revokeOtherSessions(req.user.userId, req.user.sid)
    return { message: 'Las demás sesiones fueron revocadas.' }
  }

  @Get('/validate')
  validateSession(@Req() req: Request & { user: User }) {
    return { userId: req.user.userId, sessionId: req.user.sid }
  }
}
