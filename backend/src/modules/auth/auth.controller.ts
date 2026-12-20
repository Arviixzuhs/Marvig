import { ApiTags } from '@nestjs/swagger'
import { Request, Response, CookieOptions } from 'express'
import { LoginDto } from './dto/login.dto'
import { SigningDto } from './dto/signing.dto'
import { AuthService } from './auth.service'
import { GoogleAuthDto } from './dto/google-auth.dto'
import { ConfirmSigningDto } from './dto/confirm-signin.dto'
import { User } from '@/interfaces/user.interface'
import { SessionService } from '@/modules/session/application/session.service'
import { PasswordResetCodeRequestDto } from './dto/update-password.dto'
import { AUTH_ERROR_CODES } from '@/common/constants/auth-error-codes'
import {
  ACCESS_TOKEN_COOKIE_TTL_MS,
  REFRESH_TOKEN_TTL_MS,
} from '@/modules/session/application/session.constants'
import {
  Body,
  Controller,
  Post,
  Res,
  HttpCode,
  HttpStatus,
  Get,
  Param,
  Req,
  Delete,
  UnauthorizedException,
} from '@nestjs/common'

@ApiTags('auth')
@Controller('/auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly sessionService: SessionService,
  ) {}

  @Get('/validate-signing-token/:token')
  async validateSigningToken(@Param('token') token: string) {
    return this.authService.validateToken(token)
  }

  @Post('/signing')
  async Signing(@Body() data: SigningDto): Promise<string> {
    await this.authService.signing(data)
    return 'Verificación enviada'
  }

  @Post('/confirm-signing')
  async ConfirmSigning(
    @Body() data: ConfirmSigningDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const tokens = await this.authService.confirmSigning(data, this.getSessionMetadata(req))

    this.setAuthCookies(res, tokens)

    return 'Registro exitoso'
  }

  @Post('/login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() data: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { user, ...tokens } = await this.authService.userLogin(data, this.getSessionMetadata(req))

    this.setAuthCookies(res, tokens)

    return {
      message: 'Inicio de sesión exitoso',
      user: {
        id: user.id,
        role: user.role,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        lastName: user.lastName,
      },
    }
  }

  @Post('/google')
  @HttpCode(HttpStatus.OK)
  async googleAuth(
    @Body() data: GoogleAuthDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { user, ...tokens } = await this.authService.googleAuth(
      data,
      this.getSessionMetadata(req),
    )

    this.setAuthCookies(res, tokens)

    return { user }
  }

  @Post('/refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    try {
      const tokens = await this.authService.refreshSession(req.cookies?.refreshToken)
      this.setAuthCookies(res, tokens)
      return { message: 'Sesión renovada.' }
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        const response = error.getResponse()
        const isConcurrentRefresh =
          typeof response === 'object' &&
          response !== null &&
          'code' in response &&
          response.code === AUTH_ERROR_CODES.REFRESH_TOKEN_ROTATED

        if (!isConcurrentRefresh) this.clearAuthCookies(res)
      }
      throw error
    }
  }

  @Post('/logout')
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.authService.logout(req.cookies?.refreshToken)
    this.clearAuthCookies(res)

    return { message: 'Cierre de sesión exitoso' }
  }

  @Get('/sessions')
  async listSessions(@Req() req: Request & { user: User }) {
    return this.sessionService.listActiveSessions(req.user.userId, req.user.sid)
  }

  @Delete('/sessions/:id')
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
      this.clearAuthCookies(res)
    }

    return { message: 'Sesión revocada.' }
  }

  @Post('/sessions/revoke-others')
  @HttpCode(HttpStatus.OK)
  async revokeOtherSessions(@Req() req: Request & { user: User }) {
    await this.sessionService.revokeOtherSessions(req.user.userId, req.user.sid)
    return { message: 'Las demás sesiones fueron revocadas.' }
  }

  @Get('/validate')
  validateSession(@Req() req: Request & { user: User }) {
    return { userId: req.user.userId, sessionId: req.user.sid }
  }

  @Post('/change-password-by-code')
  @HttpCode(HttpStatus.OK)
  async changePasswordByCode(
    @Body() dto: PasswordResetCodeRequestDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.authService.changePasswordByCode(dto)
    this.clearAuthCookies(res)
    return { message: 'Contraseña actualizada correctamente.' }
  }

  private getAccessCookieOptions(): CookieOptions {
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

  private getRefreshCookieOptions(expiresAt?: Date): CookieOptions {
    const isProduction = process.env.SERVER_MODE === 'PRODUCTION'

    return {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      domain: isProduction ? process.env.DOMAIN : undefined,
      path: '/auth',
      maxAge: expiresAt ? Math.max(expiresAt.getTime() - Date.now(), 0) : REFRESH_TOKEN_TTL_MS,
    }
  }

  private setAuthCookies(
    res: Response,
    tokens: { accessToken: string; refreshToken: string; refreshTokenExpiresAt: Date },
  ): void {
    res.cookie('accessToken', tokens.accessToken, this.getAccessCookieOptions())
    res.cookie(
      'refreshToken',
      tokens.refreshToken,
      this.getRefreshCookieOptions(tokens.refreshTokenExpiresAt),
    )
  }

  private clearAuthCookies(res: Response): void {
    const accessOptions = this.getAccessCookieOptions()
    const refreshOptions = this.getRefreshCookieOptions()
    delete accessOptions.maxAge
    delete refreshOptions.maxAge

    res.clearCookie('accessToken', accessOptions)
    res.clearCookie('refreshToken', refreshOptions)
  }

  private getSessionMetadata(req: Request) {
    return {
      userAgent: req.get('user-agent') || undefined,
      ipAddress: req.ip,
    }
  }
}
