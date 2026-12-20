export const SESSION_REPOSITORY = Symbol('SESSION_REPOSITORY')

export interface NewSessionRecord {
  userId: number
  refreshTokenHash: string
  userAgent?: string
  ipAddress?: string
  createdAt: Date
  expiresAt: Date
}

export interface ActiveSessionRecord {
  id: string
  userAgent: string | null
  ipAddress: string | null
  createdAt: Date
  lastUsedAt: Date
  expiresAt: Date
}

export type RefreshRotationResult =
  | {
      status: 'rotated'
      userId: number
      sessionId: string
      expiresAt: Date
    }
  | { status: 'concurrent' }
  | { status: 'rejected'; reason: 'invalid' | 'reused' }

export interface SessionRepositoryPort {
  create(data: NewSessionRecord): Promise<{ id: string }>
  rotateRefreshToken(
    currentTokenHash: string,
    nextTokenHash: string,
    now: Date,
    gracePeriodMs: number,
  ): Promise<RefreshRotationResult>
  isActive(sessionId: string, userId: number, now: Date): Promise<boolean>
  revokeByRefreshTokenHash(tokenHash: string): Promise<void>
  revokeSession(userId: number, sessionId: string): Promise<boolean>
  revokeOtherSessions(userId: number, currentSessionId: string): Promise<void>
  findActiveSessions(userId: number, now: Date): Promise<ActiveSessionRecord[]>
  deleteOldHistory(cutoff: Date): Promise<number>
}
