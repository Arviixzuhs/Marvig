import { createHash } from 'crypto'
import * as jwt from 'jsonwebtoken'
import { AUTH_ERROR_CODES } from '@/common/constants/auth-error-codes'
import type { SessionRepositoryPort } from '@/modules/session/domain/repositories/session.repository.port'
import { SessionService } from '@/modules/session/application/services/session.service'
import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_ROTATION_GRACE_MS,
  REFRESH_TOKEN_TTL_MS,
} from '@/modules/session/application/constants/session.constants'

const hash = (token: string) => createHash('sha256').update(token).digest('hex')

describe('SessionService', () => {
  const originalSecret = process.env.SECRET_KEY

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.SECRET_KEY
    } else {
      process.env.SECRET_KEY = originalSecret
    }
  })

  it('uses the configured access token TTL and only signs user and session identifiers', async () => {
    const secret = 'test-access-token-secret'
    process.env.SECRET_KEY = secret
    const create = jest.fn().mockResolvedValue({ id: 'session-id' })
    const repository = { create } as unknown as SessionRepositoryPort
    const service = new SessionService(repository)

    const result = await service.createTokenPair(8)
    const payload = jwt.verify(result.accessToken, secret)

    expect(typeof payload).toBe('object')
    if (typeof payload === 'string') throw new Error('Expected a JWT payload object.')
    expect(payload.userId).toBe(8)
    expect(payload.sid).toBe('session-id')
    expect(payload.exp! - payload.iat!).toBe(ACCESS_TOKEN_TTL_SECONDS)
    expect(payload).not.toHaveProperty('role')
    expect(payload).not.toHaveProperty('email')
  })

  it('stores only a hash of the refresh token and uses an absolute expiry', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'session-1' })
    const repository = { create } as unknown as SessionRepositoryPort
    const service = new SessionService(repository)
    const startedAt = Date.now()

    const result = await service.create(7, { userAgent: 'Browser', ipAddress: '127.0.0.1' })
    const input = create.mock.calls[0][0]

    expect(input.userId).toBe(7)
    expect(input.refreshTokenHash).toBe(hash(result.refreshToken))
    expect(input.refreshTokenHash).not.toBe(result.refreshToken)
    expect(input.userAgent).toBe('Browser')
    expect(input.ipAddress).toBe('127.0.0.1')
    expect(result.expiresAt.getTime() - startedAt).toBeGreaterThanOrEqual(REFRESH_TOKEN_TTL_MS)
    expect(result.expiresAt.getTime() - startedAt).toBeLessThan(REFRESH_TOKEN_TTL_MS + 100)
  })

  it('maps repository rotation into a new refresh token with the same absolute expiry', async () => {
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS)
    const rotateRefreshToken = jest.fn().mockResolvedValue({
      status: 'rotated',
      userId: 7,
      sessionId: 'session-2',
      expiresAt,
    })
    const repository = { rotateRefreshToken } as unknown as SessionRepositoryPort
    const service = new SessionService(repository)

    const result = await service.rotate('previous-refresh-token')
    const [currentTokenHash, nextTokenHash, rotatedAt, gracePeriod] =
      rotateRefreshToken.mock.calls[0]

    expect(currentTokenHash).toBe(hash('previous-refresh-token'))
    expect(nextTokenHash).toBe(hash(result.refreshToken))
    expect(result.refreshToken).not.toBe('previous-refresh-token')
    expect(result.userId).toBe(7)
    expect(result.sessionId).toBe('session-2')
    expect(result.expiresAt).toBe(expiresAt)
    expect(rotatedAt).toBeInstanceOf(Date)
    expect(gracePeriod).toBe(REFRESH_TOKEN_ROTATION_GRACE_MS)
  })

  it('returns a stable error code when the repository detects a concurrent rotation', async () => {
    const repository = {
      rotateRefreshToken: jest.fn().mockResolvedValue({ status: 'concurrent' }),
    } as unknown as SessionRepositoryPort
    const service = new SessionService(repository)

    await expect(service.rotate('racing-refresh-token')).rejects.toMatchObject({
      response: {
        code: AUTH_ERROR_CODES.REFRESH_TOKEN_ROTATED,
      },
    })
  })

  it('rejects invalid refresh tokens without treating them as a reuse attack', async () => {
    const repository = {
      rotateRefreshToken: jest.fn().mockResolvedValue({
        status: 'rejected',
        reason: 'invalid',
      }),
    } as unknown as SessionRepositoryPort
    const service = new SessionService(repository)

    await expect(service.rotate('invalid-refresh-token')).rejects.toMatchObject({
      response: { message: 'La sesión de renovación no es válida o expiró.' },
    })
  })

  it('hashes refresh tokens before asking the repository to revoke them', async () => {
    const revokeByRefreshTokenHash = jest.fn().mockResolvedValue(undefined)
    const repository = { revokeByRefreshTokenHash } as unknown as SessionRepositoryPort
    const service = new SessionService(repository)

    await service.revokeByRefreshToken('refresh-token')

    expect(revokeByRefreshTokenHash).toHaveBeenCalledWith(hash('refresh-token'))
  })
})
