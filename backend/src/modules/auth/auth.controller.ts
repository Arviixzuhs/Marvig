import { ApiTags } from '@nestjs/swagger'
import { Request, Response } from 'express'
import { LoginDto } from './dto/login.dto'
import { SigningDto } from './dto/signing.dto'
import { AuthService } from './auth.service'
import { GoogleAuthDto } from './dto/google-auth.dto'
import { ConfirmSigningDto } from './dto/confirm-signin.dto'
import { PasswordResetCodeRequestDto } from './dto/update-password.dto'
import {
  clearSessionCookies,
  setSessionCookies,
} from '@/modules/session/infrastructure/utils/session-cookie.util'
import { Body, Controller, Post, Res, HttpCode, HttpStatus, Get, Param, Req } from '@nestjs/common'

@ApiTags('auth')
@Controller('/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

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

    setSessionCookies(res, tokens)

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

    setSessionCookies(res, tokens)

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

    setSessionCookies(res, tokens)

    return { user }
  }

  @Post('/change-password-by-code')
  @HttpCode(HttpStatus.OK)
  async changePasswordByCode(
    @Body() dto: PasswordResetCodeRequestDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.authService.changePasswordByCode(dto)
    clearSessionCookies(res)
    return { message: 'Contraseña actualizada correctamente.' }
  }

  private getSessionMetadata(req: Request) {
    return {
      userAgent: req.get('user-agent') || undefined,
      ipAddress: req.ip,
    }
  }
}
