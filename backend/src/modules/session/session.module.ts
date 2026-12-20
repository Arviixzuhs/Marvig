import { Module } from '@nestjs/common'
import { SessionDomainModule } from './domain/session.domain.module'
import { SessionApplicationModule } from './application/session.application.module'
import { SessionInfrastructureModule } from './infrastructure/session.infrastructure.module'

@Module({
  imports: [SessionDomainModule, SessionApplicationModule, SessionInfrastructureModule],
  exports: [SessionApplicationModule],
})
export class SessionModule {}
