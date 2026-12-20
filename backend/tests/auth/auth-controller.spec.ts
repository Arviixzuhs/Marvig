import { Request, Response } from 'express'
import { UnauthorizedException } from '@nestjs/common'
import { AUTH_ERROR_CODES } from '@/common/constants/auth-error-codes'
import { SessionController } from '@/modules/session/infrastructure/controllers/session.controller'
import { SessionService } from '@/modules/session/application/services/session.service'

describe('SessionController refresh cookies', () => {
  it('preserves cookies when another request already rotated the refresh token', async () => {
    const sessionService = {
      refreshTokenPair: jest.fn().mockRejectedValue(
        new UnauthorizedException({
          message: 'El refresh token ya fue utilizado por otra solicitud.',
          code: AUTH_ERROR_CODES.REFRESH_TOKEN_ROTATED,
        }),
      ),
    } as unknown as SessionService
    const controller = new SessionController(sessionService)
    const req = { cookies: { refreshToken: 'stale-token' } } as unknown as Request
    const res = {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
    } as unknown as Response

    await expect(controller.refresh(req, res)).rejects.toBeInstanceOf(UnauthorizedException)

    expect(res.clearCookie).not.toHaveBeenCalled()
  })
})
