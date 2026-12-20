import * as jwt from 'jsonwebtoken'
import { Request, Response, NextFunction } from 'express'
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

  it('authenticates a valid access token without querying session persistence', () => {
    const accessToken = jwt.sign({ userId: 7, sid: 'session-id' }, secret, {
      expiresIn: '5m',
      algorithm: 'HS256',
    })
    const middleware = new AuthMiddleware()
    const req = {
      cookies: { accessToken },
      headers: {},
    } as unknown as Request
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    } as unknown as Response
    const next = jest.fn() as NextFunction

    middleware.use(req, res, next)

    expect(req.user).toMatchObject({ userId: 7, sid: 'session-id' })
    expect(next).toHaveBeenCalled()
    expect(res.status).not.toHaveBeenCalled()
  })
})
