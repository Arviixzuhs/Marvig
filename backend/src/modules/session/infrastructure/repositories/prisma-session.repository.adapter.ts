import { Injectable } from '@nestjs/common'
import { PrismaService } from '@/prisma/prisma.service'
import type { Prisma } from 'generated/prisma/client'
import type { CreateSessionDto } from '@/modules/session/application/dto/create-session.dto'
import type { ActiveSessionModel } from '@/modules/session/domain/models/active-session.model'
import type { RefreshRotationResult } from '@/modules/session/domain/types/refresh-rotation-result.type'
import type { SessionRepositoryPort } from '@/modules/session/domain/repositories/session.repository.port'

@Injectable()
export class PrismaSessionRepositoryAdapter implements SessionRepositoryPort {
  constructor(private readonly prisma: PrismaService) {}

  create(data: CreateSessionDto): Promise<{ id: string }> {
    return this.prisma.session.create({
      data,
      select: { id: true },
    })
  }

  async rotateRefreshToken(
    currentTokenHash: string,
    nextTokenHash: string,
    now: Date,
    gracePeriodMs: number,
  ): Promise<RefreshRotationResult> {
    return this.prisma.$transaction(async (transaction) => {
      const session = await transaction.session.findUnique({
        where: { refreshTokenHash: currentTokenHash },
      })

      if (!session) {
        return this.handleReusedToken(transaction, currentTokenHash, now, gracePeriodMs)
      }

      if (session.revokedAt || session.expiresAt <= now) {
        return { status: 'rejected', reason: 'invalid' }
      }

      const update = await transaction.session.updateMany({
        where: {
          id: session.id,
          refreshTokenHash: currentTokenHash,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          previousRefreshTokenHash: currentTokenHash,
          refreshTokenRotatedAt: now,
          refreshTokenHash: nextTokenHash,
          lastUsedAt: now,
        },
      })

      if (update.count !== 1) {
        return this.handleReusedToken(transaction, currentTokenHash, now, gracePeriodMs)
      }

      return {
        status: 'rotated',
        userId: session.userId,
        sessionId: session.id,
        expiresAt: session.expiresAt,
      }
    })
  }

  async revokeByRefreshTokenHash(tokenHash: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: {
        OR: [{ refreshTokenHash: tokenHash }, { previousRefreshTokenHash: tokenHash }],
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    })
  }

  async revokeSession(userId: number, sessionId: string): Promise<boolean> {
    const result = await this.prisma.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    })

    return result.count > 0
  }

  async revokeOtherSessions(userId: number, currentSessionId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: {
        userId,
        id: { not: currentSessionId },
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    })
  }

  findActiveSessions(userId: number, now: Date): Promise<ActiveSessionModel[]> {
    return this.prisma.session.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
      },
      orderBy: { lastUsedAt: 'desc' },
    })
  }

  async deleteOldHistory(cutoff: Date): Promise<number> {
    const result = await this.prisma.session.deleteMany({
      where: {
        OR: [{ revokedAt: { lt: cutoff } }, { revokedAt: null, expiresAt: { lt: cutoff } }],
      },
    })

    return result.count
  }

  private async handleReusedToken(
    transaction: Prisma.TransactionClient,
    currentTokenHash: string,
    now: Date,
    gracePeriodMs: number,
  ): Promise<RefreshRotationResult> {
    const session = await transaction.session.findUnique({
      where: { previousRefreshTokenHash: currentTokenHash },
      select: { id: true, refreshTokenRotatedAt: true },
    })

    if (!session) return { status: 'rejected', reason: 'invalid' }
    if (!session.refreshTokenRotatedAt) return { status: 'rejected', reason: 'invalid' }

    const wasRecentlyRotated =
      now.getTime() - session.refreshTokenRotatedAt.getTime() < gracePeriodMs
    if (wasRecentlyRotated) return { status: 'concurrent' }

    await transaction.session.updateMany({
      where: {
        id: session.id,
        previousRefreshTokenHash: currentTokenHash,
        revokedAt: null,
      },
      data: { revokedAt: now },
    })

    return { status: 'rejected', reason: 'reused' }
  }
}
