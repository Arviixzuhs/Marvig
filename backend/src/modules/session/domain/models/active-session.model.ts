export class ActiveSessionModel {
  id: string
  userAgent: string | null
  ipAddress: string | null
  createdAt: Date
  lastUsedAt: Date
  expiresAt: Date
}
