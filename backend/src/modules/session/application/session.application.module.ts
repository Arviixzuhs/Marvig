import { Module } from '@nestjs/common'
import { SessionCleanupService } from '@/modules/session/application/services/session-cleanup.service'
import { SessionInfrastructureModule } from '@/modules/session/infrastructure/session.infrastructure.module'
import { SessionService } from '@/modules/session/application/services/session.service'

@Module({
  imports: [SessionInfrastructureModule],
  providers: [SessionService, SessionCleanupService],
  exports: [SessionService],
})
export class SessionApplicationModule {}
