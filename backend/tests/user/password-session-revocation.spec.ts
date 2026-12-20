import { PrismaClient } from 'generated/prisma/client'
import { PrismaUserRepositoryAdapter } from '@/modules/user/infrastructure/repositories/prisma.user.repository.adapter'

describe('Password session revocation', () => {
  it('updates the password and revokes sessions in the same transaction', async () => {
    const updatePassword = jest.fn()
    const revokeSessions = jest.fn()
    const transaction = {
      user: { update: updatePassword },
      session: { updateMany: revokeSessions },
    }
    const prisma = {
      $transaction: jest.fn((callback) => callback(transaction)),
    } as unknown as PrismaClient
    const repository = new PrismaUserRepositoryAdapter(prisma)

    await repository.updatePassword(12, 'new-password-hash')

    expect(updatePassword).toHaveBeenCalledWith({
      where: { id: 12 },
      data: { password: 'new-password-hash' },
    })
    expect(revokeSessions).toHaveBeenCalledWith({
      where: { userId: 12, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    })
  })
})
