export class CreateSessionDto {
  userId: number
  refreshTokenHash: string
  userAgent?: string
  ipAddress?: string
  createdAt: Date
  expiresAt: Date
}
