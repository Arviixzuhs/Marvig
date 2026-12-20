export type RefreshRotationResult =
  | {
      status: 'rotated'
      userId: number
      sessionId: string
      expiresAt: Date
    }
  | { status: 'concurrent' }
  | { status: 'rejected'; reason: 'invalid' | 'reused' }
