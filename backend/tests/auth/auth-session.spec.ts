import * as jwt from 'jsonwebtoken'
import * as bcrypt from 'bcrypt'
import { AuthService } from '@/modules/auth/auth.service'
import { PrismaService } from '@/prisma/prisma.service'
import { SessionService } from '@/modules/session/application/session.service'
import { ValidateVarificationCodeUseCase } from '@/modules/verificationCode/application/usecases/validate-verification-code.usecase'
import { EmailService } from '@/common/utils/mail-sender.util'

describe('AuthService access tokens', () => {
  const secret = 'test-access-token-secret'
  const originalSecret = process.env.SECRET_KEY

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.SECRET_KEY
    } else {
      process.env.SECRET_KEY = originalSecret
    }
  })

  it('issues a five-minute access token with the user and session identifiers only', async () => {
    process.env.SECRET_KEY = secret
    const user = {
      id: 8,
      name: 'Test User',
      email: 'test@example.com',
      role: 'ADMIN',
      password: await bcrypt.hash('correct-password', 1),
    }
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue(user) },
    } as unknown as PrismaService
    const sessionService = {
      create: jest.fn().mockResolvedValue({
        userId: user.id,
        sessionId: 'session-id',
        refreshToken: 'refresh-token',
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      }),
    } as unknown as SessionService
    const service = new AuthService(
      prisma,
      sessionService,
      {} as ValidateVarificationCodeUseCase,
      {} as EmailService,
    )

    const result = await service.userLogin({
      email: user.email,
      password: 'correct-password',
    })
    const payload = jwt.verify(result.accessToken, secret)

    expect(typeof payload).toBe('object')
    if (typeof payload === 'string') throw new Error('Expected a JWT payload object.')
    expect(payload.userId).toBe(user.id)
    expect(payload.sid).toBe('session-id')
    expect(payload.exp! - payload.iat!).toBe(5 * 60)
    expect(payload).not.toHaveProperty('role')
    expect(payload).not.toHaveProperty('email')
    expect(sessionService.create).toHaveBeenCalledWith(user.id, {})
  })

  it('updates the password and revokes sessions transactionally after a recovery code', async () => {
    process.env.SECRET_KEY = secret
    const user = {
      id: 8,
      email: 'test@example.com',
      password: await bcrypt.hash('old-password', 1),
    }
    const updatePassword = jest.fn()
    const revokeSessions = jest.fn()
    const transaction = {
      user: { update: updatePassword },
      session: { updateMany: revokeSessions },
    }
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue(user) },
      $transaction: jest.fn((callback) => callback(transaction)),
    } as unknown as PrismaService
    const validateCode = {
      execute: jest.fn().mockResolvedValue(undefined),
    } as unknown as ValidateVarificationCodeUseCase
    const service = new AuthService(prisma, {} as SessionService, validateCode, {} as EmailService)

    await service.changePasswordByCode({
      email: user.email,
      code: '12345',
      newPassword: 'new-password',
      repeatNewPassword: 'new-password',
    })

    expect(updatePassword).toHaveBeenCalledWith({
      where: { id: user.id },
      data: { password: expect.any(String) },
    })
    expect(revokeSessions).toHaveBeenCalledWith({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    })
  })
})
