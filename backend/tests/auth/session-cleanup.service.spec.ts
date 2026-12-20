import { SessionCleanupService } from '@/modules/session/application/services/session-cleanup.service'
import { SESSION_HISTORY_RETENTION_MS } from '@/modules/session/application/constants/session.constants'
import { SessionService } from '@/modules/session/application/services/session.service'

describe('SessionCleanupService', () => {
  it('keeps revoked and expired session history for the retention period', async () => {
    const deleteOldSessionHistory = jest.fn().mockResolvedValue(0)
    const sessionService = {
      deleteOldSessionHistory,
    } as unknown as SessionService
    const service = new SessionCleanupService(sessionService)
    const before = Date.now()

    await service.purgeOldSessionHistory()

    const cutoff = deleteOldSessionHistory.mock.calls[0][0] as Date
    expect(cutoff).toBeInstanceOf(Date)
    expect(Math.abs(before - SESSION_HISTORY_RETENTION_MS - cutoff.getTime())).toBeLessThan(100)
  })
})
