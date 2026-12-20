import type { CreateSessionDto } from '@/modules/session/application/dto/create-session.dto'
import type { ActiveSessionModel } from '@/modules/session/domain/models/active-session.model'
import type { RefreshRotationResult } from '@/modules/session/domain/types/refresh-rotation-result.type'

export const SESSION_REPOSITORY = Symbol('SESSION_REPOSITORY')

export interface SessionRepositoryPort {
  create(data: CreateSessionDto): Promise<{ id: string }>
  rotateRefreshToken(
    currentTokenHash: string,
    nextTokenHash: string,
    now: Date,
    gracePeriodMs: number,
  ): Promise<RefreshRotationResult>
  revokeByRefreshTokenHash(tokenHash: string): Promise<void>
  revokeSession(userId: number, sessionId: string): Promise<boolean>
  revokeOtherSessions(userId: number, currentSessionId: string): Promise<void>
  findActiveSessions(userId: number, now: Date): Promise<ActiveSessionModel[]>
  deleteOldHistory(cutoff: Date): Promise<number>
}
