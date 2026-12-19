import { createHash } from 'crypto'
import { PrismaService } from '@/prisma/prisma.service'
import { SessionService, REFRESH_TOKEN_TTL_MS } from '@/modules/session/session.service'
import { UnauthorizedException } from '@nestjs/common'

const hash = (token: string) => createHash('sha256').update(token).digest('hex')

describe('SessionService', () => {
  it('stores only a hash of the refresh token and uses a thirty-day absolute expiry', async () => {
    const createMock = jest.fn().mockResolvedValue({ id: 'session-1' })
    const prisma = {
      session: { create: createMock },
    } as unknown as PrismaService
    const service = new SessionService(prisma)

    const result = await service.create(7, { userAgent: 'Browser', ipAddress: '127.0.0.1' })
    const createArgs = createMock.mock.calls[0][0]
    const sessionData = createArgs.data

    expect(sessionData.userId).toBe(7)
    expect(sessionData.refreshTokenHash).toBe(hash(result.refreshToken))
    expect(sessionData.refreshTokenHash).not.toBe(result.refreshToken)
    expect(result.expiresAt.getTime() - sessionData.createdAt.getTime()).toBe(REFRESH_TOKEN_TTL_MS)
  })

  it('rotates a valid refresh token atomically while preserving its absolute expiry', async () => {
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS)
    const findUniqueMock = jest.fn().mockResolvedValue({
      id: 'session-2',
      userId: 7,
      expiresAt,
      revokedAt: null,
    })
    const updateManyMock = jest.fn().mockResolvedValue({ count: 1 })
    const transaction = {
      session: { findUnique: findUniqueMock, updateMany: updateManyMock },
    }
    const prisma = {
      $transaction: jest.fn((callback) => callback(transaction)),
    } as unknown as PrismaService
    const service = new SessionService(prisma)

    const result = await service.rotate('previous-refresh-token')
    const updateData = updateManyMock.mock.calls[0][0].data

    expect(result.userId).toBe(7)
    expect(result.sessionId).toBe('session-2')
    expect(result.refreshToken).not.toBe('previous-refresh-token')
    expect(result.expiresAt).toBe(expiresAt)
    expect(updateData.previousRefreshTokenHash).toBe(hash('previous-refresh-token'))
    expect(updateData.refreshTokenHash).toBe(hash(result.refreshToken))
  })

  it('revokes the session when a rotated refresh token is replayed after the grace period', async () => {
    const findUniqueMock = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'session-3',
        refreshTokenRotatedAt: new Date(Date.now() - 15_000),
      })
    const updateManyMock = jest.fn().mockResolvedValue({ count: 1 })
    const transaction = {
      session: { findUnique: findUniqueMock, updateMany: updateManyMock },
    }
    const prisma = {
      $transaction: jest.fn((callback) => callback(transaction)),
    } as unknown as PrismaService
    const service = new SessionService(prisma)

    await expect(service.rotate('replayed-token')).rejects.toBeInstanceOf(UnauthorizedException)
    expect(updateManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'session-3',
          previousRefreshTokenHash: hash('replayed-token'),
          revokedAt: null,
        }),
        data: expect.objectContaining({ revokedAt: expect.any(Date) }),
      }),
    )
  })

  it('identifies concurrent refresh attempts without revoking the active session', async () => {
    const findUniqueMock = jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({
      id: 'session-4',
      refreshTokenRotatedAt: new Date(),
    })
    const updateManyMock = jest.fn()
    const transaction = {
      session: { findUnique: findUniqueMock, updateMany: updateManyMock },
    }
    const prisma = {
      $transaction: jest.fn((callback) => callback(transaction)),
    } as unknown as PrismaService
    const service = new SessionService(prisma)

    await expect(service.rotate('concurrent-refresh-token')).rejects.toMatchObject({
      response: {
        code: 'REFRESH_TOKEN_ROTATED',
      },
    })
    expect(updateManyMock).not.toHaveBeenCalled()
  })
})
