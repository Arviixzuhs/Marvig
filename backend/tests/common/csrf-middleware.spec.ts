import { Request, Response, NextFunction } from 'express'
import { CsrfMiddleware } from '@/middlewares/csrf.middleware'

describe('CsrfMiddleware', () => {
  const originalClientOrigin = process.env.CLIENT_ORIGIN

  afterEach(() => {
    if (originalClientOrigin === undefined) {
      delete process.env.CLIENT_ORIGIN
    } else {
      process.env.CLIENT_ORIGIN = originalClientOrigin
    }
  })

  it('rejects state-changing cookie requests from an untrusted origin', () => {
    process.env.CLIENT_ORIGIN = 'https://app.example.com'
    const middleware = new CsrfMiddleware()
    const req = {
      method: 'POST',
      cookies: { refreshToken: 'refresh-token' },
      get: jest.fn().mockReturnValue('https://attacker.example'),
    } as unknown as Request
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    } as unknown as Response
    const next = jest.fn() as NextFunction

    middleware.use(req, res, next)

    expect(res.status).toHaveBeenCalledWith(403)
    expect(next).not.toHaveBeenCalled()
  })

  it('does not apply cookie-origin validation to bearer-only server requests', () => {
    const middleware = new CsrfMiddleware()
    const req = {
      method: 'POST',
      cookies: {},
      headers: { authorization: 'Bearer access-token' },
      get: jest.fn(),
    } as unknown as Request
    const res = {} as Response
    const next = jest.fn() as NextFunction

    middleware.use(req, res, next)

    expect(next).toHaveBeenCalledTimes(1)
  })
})
