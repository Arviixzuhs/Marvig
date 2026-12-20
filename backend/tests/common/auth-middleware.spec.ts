import * as jwt from 'jsonwebtoken'
import { Request, Response, NextFunction } from 'express'
import { SessionService } from '@/modules/session/application/session.service'
import { AuthMiddleware } from '@/middlewares/auth.middleware'

describe('AuthMiddleware', () => {
  const secret = 'test-access-token-secret'
  const originalSecret = process.env.SECRET_KEY

  beforeEach(() => {
    process.env.SECRET_KEY = secret
  })

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.SECRET_KEY
    } else {
      process.env.SECRET_KEY = originalSecret
    }
  })

  it('rejects access tokens whose session has been revoked', async () => {
    const accessToken = jwt.sign({ userId: 7, sid: 'session-id' }, secret, {
      expiresIn: '5m',
      algorithm: 'HS256',
    })
    const sessionService = {
      isActive: jest.fn().mockResolvedValue(false),
    } as unknown as SessionService
    const middleware = new AuthMiddleware(sessionService)
    const req = {
      cookies: { accessToken },
      headers: {},
    } as unknown as Request
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    } as unknown as Response
    const next = jest.fn() as NextFunction

    await middleware.use(req, res, next)

    expect(sessionService.isActive).toHaveBeenCalledWith('session-id', 7)
    expect(res.status).toHaveBeenCalledWith(401)
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 'SESSION_REVOKED' }))
    expect(next).not.toHaveBeenCalled()
  })
})
