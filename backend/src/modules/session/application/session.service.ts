import { createHash, randomBytes } from 'crypto'
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common'
import { AUTH_ERROR_CODES } from '@/common/constants/auth-error-codes'
import {
  SESSION_REPOSITORY,
  type SessionRepositoryPort,
} from '../domain/repositories/session.repository.port'
import { REFRESH_TOKEN_ROTATION_GRACE_MS, REFRESH_TOKEN_TTL_MS } from './session.constants'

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
  constructor(
    @Inject(SESSION_REPOSITORY)
    private readonly sessionRepository: SessionRepositoryPort,
  ) {}

  async create(userId: number, metadata: SessionMetadata = {}): Promise<SessionIdentity> {
    const refreshToken = this.generateRefreshToken()
    const now = new Date()
    const expiresAt = new Date(now.getTime() + REFRESH_TOKEN_TTL_MS)
    const session = await this.sessionRepository.create({
      userId,
      refreshTokenHash: this.hashToken(refreshToken),
      userAgent: metadata.userAgent?.slice(0, 512),
      ipAddress: metadata.ipAddress?.slice(0, 45),
      createdAt: now,
      expiresAt,
    })

    return { userId, sessionId: session.id, refreshToken, expiresAt }
  }

  async rotate(refreshToken: string): Promise<SessionIdentity> {
    const nextRefreshToken = this.generateRefreshToken()
    const result = await this.sessionRepository.rotateRefreshToken(
      this.hashToken(refreshToken),
      this.hashToken(nextRefreshToken),
      new Date(),
      REFRESH_TOKEN_ROTATION_GRACE_MS,
    )

    if (result.status === 'concurrent') {
      throw new UnauthorizedException({
        message: 'El refresh token ya fue utilizado por otra solicitud.',
        code: AUTH_ERROR_CODES.REFRESH_TOKEN_ROTATED,
      })
    }

    if (result.status === 'rejected') {
      const message =
        result.reason === 'reused'
          ? 'Se detectó la reutilización de un refresh token.'
          : 'La sesión de renovación no es válida o expiró.'
      throw new UnauthorizedException(message)
    }

    return {
      userId: result.userId,
      sessionId: result.sessionId,
      refreshToken: nextRefreshToken,
      expiresAt: result.expiresAt,
    }
  }

  async isActive(sessionId: string, userId: number): Promise<boolean> {
    return this.sessionRepository.isActive(sessionId, userId, new Date())
  }

  async revokeByRefreshToken(refreshToken?: string): Promise<void> {
    if (!refreshToken) return

    await this.sessionRepository.revokeByRefreshTokenHash(this.hashToken(refreshToken))
  }

  revokeSession(userId: number, sessionId: string): Promise<boolean> {
    return this.sessionRepository.revokeSession(userId, sessionId)
  }

  revokeOtherSessions(userId: number, currentSessionId: string): Promise<void> {
    return this.sessionRepository.revokeOtherSessions(userId, currentSessionId)
  }

  async listActiveSessions(userId: number, currentSessionId: string) {
    const sessions = await this.sessionRepository.findActiveSessions(userId, new Date())

    return sessions.map((session) => ({
      ...session,
      isCurrent: session.id === currentSessionId,
    }))
  }

  deleteOldSessionHistory(cutoff: Date): Promise<number> {
    return this.sessionRepository.deleteOldHistory(cutoff)
  }

  private generateRefreshToken(): string {
    return randomBytes(32).toString('base64url')
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex')
  }
}
