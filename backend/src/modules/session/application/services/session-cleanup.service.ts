import { Logger, Injectable } from '@nestjs/common'
import { Cron, CronExpression } from '@nestjs/schedule'
import { SESSION_HISTORY_RETENTION_MS } from '@/modules/session/application/constants/session.constants'
import { SessionService } from '@/modules/session/application/services/session.service'

@Injectable()
export class SessionCleanupService {
  private readonly logger = new Logger(SessionCleanupService.name)

  constructor(private readonly sessionService: SessionService) {}

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async purgeOldSessionHistory(): Promise<void> {
    const cutoff = new Date(Date.now() - SESSION_HISTORY_RETENTION_MS)
    const deletedCount = await this.sessionService.deleteOldSessionHistory(cutoff)

    if (deletedCount > 0) {
      this.logger.log(`Deleted ${deletedCount} old session records.`)
    }
  }
}
