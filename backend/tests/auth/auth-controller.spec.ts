import { Request, Response } from 'express'
import { UnauthorizedException } from '@nestjs/common'
import { AUTH_ERROR_CODES } from '@/common/constants/auth-error-codes'
import { AuthController } from '@/modules/auth/auth.controller'
import { AuthService } from '@/modules/auth/auth.service'
import { SessionService } from '@/modules/session/application/session.service'

describe('AuthController refresh cookies', () => {
  it('preserves cookies when another request already rotated the refresh token', async () => {
    const authService = {
      refreshSession: jest.fn().mockRejectedValue(
        new UnauthorizedException({
          message: 'El refresh token ya fue utilizado por otra solicitud.',
          code: AUTH_ERROR_CODES.REFRESH_TOKEN_ROTATED,
        }),
      ),
    } as unknown as AuthService
    const controller = new AuthController(authService, {} as SessionService)
    const req = { cookies: { refreshToken: 'stale-token' } } as unknown as Request
    const res = {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
    } as unknown as Response

    await expect(controller.refresh(req, res)).rejects.toBeInstanceOf(UnauthorizedException)

    expect(res.clearCookie).not.toHaveBeenCalled()
  })
})
