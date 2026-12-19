import { createHash, randomBytes } from 'crypto'
import { PrismaService } from '@/prisma/prisma.service'
import { Injectable, UnauthorizedException } from '@nestjs/common'

export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000

export interface SessionMetadata {
  userAgent?: string
  ipAddress?: string
}

export interface SessionIdentity {
  userId: number
  sessionId: string
  refreshToken: string
  expiresAt: Date
}

@Injectable()
export class SessionService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: number, metadata: SessionMetadata = {}): Promise<SessionIdentity> {
    const refreshToken = this.generateRefreshToken()
    const now = new Date()
    const expiresAt = new Date(now.getTime() + REFRESH_TOKEN_TTL_MS)
    const session = await this.prisma.session.create({
      data: {
        userId,
        refreshTokenHash: this.hashToken(refreshToken),
        userAgent: metadata.userAgent?.slice(0, 512),
        ipAddress: metadata.ipAddress?.slice(0, 45),
        createdAt: now,
        lastUsedAt: now,
        expiresAt,
      },
      select: { id: true },
    })

    return { userId, sessionId: session.id, refreshToken, expiresAt }
  }

  async rotate(refreshToken: string): Promise<SessionIdentity> {
    const now = new Date()
    const currentHash = this.hashToken(refreshToken)
    const nextRefreshToken = this.generateRefreshToken()

    const result = await this.prisma.$transaction(async (transaction) => {
      const session = await transaction.session.findUnique({
        where: { refreshTokenHash: currentHash },
      })

      if (!session) {
        const rotatedSession = await transaction.session.findUnique({
          where: { previousRefreshTokenHash: currentHash },
        })

        if (rotatedSession?.refreshTokenRotatedAt) {
          const withinRotationGrace =
            now.getTime() - rotatedSession.refreshTokenRotatedAt.getTime() < 10_000

          if (!withinRotationGrace) {
            await transaction.session.updateMany({
              where: {
                id: rotatedSession.id,
                previousRefreshTokenHash: currentHash,
                revokedAt: null,
              },
              data: { revokedAt: now },
            })
            return { error: 'Se detectó la reutilización de un refresh token.' }
          }

          return { error: 'REFRESH_TOKEN_ROTATED' as const }
        }

        return { error: 'El refresh token ya fue utilizado.' }
      }

      if (session.revokedAt || session.expiresAt <= now) {
        return { error: 'La sesión de renovación no es válida o expiró.' }
      }

      const update = await transaction.session.updateMany({
        where: {
          id: session.id,
          refreshTokenHash: currentHash,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          previousRefreshTokenHash: currentHash,
          refreshTokenRotatedAt: now,
          refreshTokenHash: this.hashToken(nextRefreshToken),
          lastUsedAt: now,
        },
      })

      if (update.count !== 1) {
        return { error: 'El refresh token ya fue utilizado.' }
      }

      return {
        identity: {
          userId: session.userId,
          sessionId: session.id,
          refreshToken: nextRefreshToken,
          expiresAt: session.expiresAt,
        },
      }
    })

    if ('error' in result) {
      if (result.error === 'REFRESH_TOKEN_ROTATED') {
        throw new UnauthorizedException({
          message: 'El refresh token ya fue utilizado por otra solicitud.',
          code: result.error,
        })
      }

      throw new UnauthorizedException(result.error)
    }

    return result.identity
  }

  async isActive(sessionId: string, userId: number): Promise<boolean> {
    const session = await this.prisma.session.findFirst({
      where: {
        id: sessionId,
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: { id: true },
    })

    return !!session
  }

  async revokeByRefreshToken(refreshToken?: string): Promise<void> {
    if (!refreshToken) return

    await this.prisma.session.updateMany({
      where: {
        OR: [
          { refreshTokenHash: this.hashToken(refreshToken) },
          { previousRefreshTokenHash: this.hashToken(refreshToken) },
        ],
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

  async listActiveSessions(userId: number, currentSessionId: string) {
    const now = new Date()
    const sessions = await this.prisma.session.findMany({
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

    return sessions.map((session) => ({
      ...session,
      isCurrent: session.id === currentSessionId,
    }))
  }

  private generateRefreshToken(): string {
    return randomBytes(32).toString('base64url')
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex')
  }
}
