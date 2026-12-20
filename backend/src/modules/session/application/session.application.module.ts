import { Module } from '@nestjs/common'
import { SessionCleanupService } from './session-cleanup.service'
import { SessionInfrastructureModule } from '../infrastructure/session.infrastructure.module'
import { SessionService } from './session.service'

@Module({
  imports: [SessionInfrastructureModule],
  providers: [SessionService, SessionCleanupService],
  exports: [SessionService],
})
export class SessionApplicationModule {}
