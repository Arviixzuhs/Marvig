import { createHash, randomBytes } from 'crypto'
import * as jwt from 'jsonwebtoken'
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common'
import { AUTH_ERROR_CODES } from '@/common/constants/auth-error-codes'
import { SessionIdentityDto } from '@/modules/session/application/dto/session-identity.dto'
import { SessionMetadataDto } from '@/modules/session/application/dto/session-metadata.dto'
import { SessionTokenPairDto } from '@/modules/session/application/dto/session-token-pair.dto'
import {
  SESSION_REPOSITORY,
  type SessionRepositoryPort,
} from '@/modules/session/domain/repositories/session.repository.port'
import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_ROTATION_GRACE_MS,
  REFRESH_TOKEN_TTL_MS,
} from '@/modules/session/application/constants/session.constants'

@Injectable()
export class SessionService {
  constructor(
    @Inject(SESSION_REPOSITORY)
    private readonly sessionRepository: SessionRepositoryPort,
  ) {}

  async create(userId: number, metadata: SessionMetadataDto = {}): Promise<SessionIdentityDto> {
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

  async rotate(refreshToken: string): Promise<SessionIdentityDto> {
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

  async createTokenPair(
    userId: number,
    metadata: SessionMetadataDto = {},
  ): Promise<SessionTokenPairDto> {
    const secretKey = this.getAccessTokenSecret()
    return this.createTokenPairFromSession(await this.create(userId, metadata), secretKey)
  }

  async refreshTokenPair(refreshToken?: string): Promise<SessionTokenPairDto> {
    if (!refreshToken) {
      throw new UnauthorizedException('No se proporcionó refresh token.')
    }

    const secretKey = this.getAccessTokenSecret()
    return this.createTokenPairFromSession(await this.rotate(refreshToken), secretKey)
  }

  async logout(refreshToken?: string): Promise<void> {
    await this.revokeByRefreshToken(refreshToken)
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

  private createTokenPairFromSession(
    session: SessionIdentityDto,
    secretKey: string,
  ): SessionTokenPairDto {
    return {
      accessToken: this.signAccessToken(session, secretKey),
      refreshToken: session.refreshToken,
      refreshTokenExpiresAt: session.expiresAt,
    }
  }

  private signAccessToken(session: SessionIdentityDto, secretKey: string): string {
    return jwt.sign({ userId: session.userId, sid: session.sessionId }, secretKey, {
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      algorithm: 'HS256',
    })
  }

  private getAccessTokenSecret(): string {
    const secretKey = process.env.SECRET_KEY
    if (!secretKey) {
      throw new Error('SECRET_KEY no está configurada en las variables de entorno.')
    }

    return secretKey
  }
}
