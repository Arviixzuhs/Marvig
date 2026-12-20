import { PrismaService } from '@/prisma/prisma.service'
import { PrismaSessionRepositoryAdapter } from '@/modules/session/infrastructure/repositories/prisma-session.repository.adapter'

const createAdapter = (findUnique: jest.Mock, updateMany: jest.Mock) => {
  const transaction = {
    session: { findUnique, updateMany },
  }
  const prisma = {
    $transaction: jest.fn((callback) => callback(transaction)),
  } as unknown as PrismaService

  return new PrismaSessionRepositoryAdapter(prisma)
}

describe('PrismaSessionRepositoryAdapter refresh rotation', () => {
  const now = new Date()
  const expiresAt = new Date(now.getTime() + 60_000)

  it('rotates a current refresh token with a conditional update', async () => {
    const findUnique = jest.fn().mockResolvedValue({
      id: 'session-1',
      userId: 7,
      expiresAt,
      revokedAt: null,
    })
    const updateMany = jest.fn().mockResolvedValue({ count: 1 })
    const adapter = createAdapter(findUnique, updateMany)

    const result = await adapter.rotateRefreshToken('current-hash', 'next-hash', now, 10_000)

    expect(result).toEqual({
      status: 'rotated',
      userId: 7,
      sessionId: 'session-1',
      expiresAt,
    })
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'session-1',
          refreshTokenHash: 'current-hash',
          revokedAt: null,
        }),
        data: expect.objectContaining({
          previousRefreshTokenHash: 'current-hash',
          refreshTokenHash: 'next-hash',
        }),
      }),
    )
  })

  it('classifies a compare-and-swap loser inside the grace period as concurrent', async () => {
    const findUnique = jest
      .fn()
      .mockResolvedValueOnce({
        id: 'session-2',
        userId: 7,
        expiresAt,
        revokedAt: null,
      })
      .mockResolvedValueOnce({
        id: 'session-2',
        refreshTokenRotatedAt: now,
      })
    const updateMany = jest.fn().mockResolvedValue({ count: 0 })
    const adapter = createAdapter(findUnique, updateMany)

    const result = await adapter.rotateRefreshToken('old-hash', 'next-hash', now, 10_000)

    expect(result).toEqual({ status: 'concurrent' })
    expect(updateMany).toHaveBeenCalledTimes(1)
  })

  it('revokes a session when a compare-and-swap loser reuses a token after grace', async () => {
    const findUnique = jest
      .fn()
      .mockResolvedValueOnce({
        id: 'session-3',
        userId: 7,
        expiresAt,
        revokedAt: null,
      })
      .mockResolvedValueOnce({
        id: 'session-3',
        refreshTokenRotatedAt: new Date(now.getTime() - 15_000),
      })
    const updateMany = jest
      .fn()
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 })
    const adapter = createAdapter(findUnique, updateMany)

    const result = await adapter.rotateRefreshToken('replayed-hash', 'next-hash', now, 10_000)

    expect(result).toEqual({ status: 'rejected', reason: 'reused' })
    expect(updateMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'session-3',
          previousRefreshTokenHash: 'replayed-hash',
          revokedAt: null,
        }),
        data: { revokedAt: now },
      }),
    )
  })

  it('rejects an unknown refresh token without marking a session as replayed', async () => {
    const findUnique = jest.fn().mockResolvedValue(null)
    const updateMany = jest.fn()
    const adapter = createAdapter(findUnique, updateMany)

    const result = await adapter.rotateRefreshToken('unknown-hash', 'next-hash', now, 10_000)

    expect(result).toEqual({ status: 'rejected', reason: 'invalid' })
    expect(updateMany).not.toHaveBeenCalled()
  })

  it('deletes only sessions whose revocation or expiry is older than the cutoff', async () => {
    const deleteMany = jest.fn().mockResolvedValue({ count: 2 })
    const prisma = {
      session: { deleteMany },
    } as unknown as PrismaService
    const adapter = new PrismaSessionRepositoryAdapter(prisma)
    const cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

    await adapter.deleteOldHistory(cutoff)

    expect(deleteMany).toHaveBeenCalledWith({
      where: {
        OR: [{ revokedAt: { lt: cutoff } }, { revokedAt: null, expiresAt: { lt: cutoff } }],
      },
    })
  })
})
