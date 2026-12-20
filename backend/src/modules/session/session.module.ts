import { Module } from '@nestjs/common'
import { SessionDomainModule } from '@/modules/session/domain/session.domain.module'
import { SessionApplicationModule } from '@/modules/session/application/session.application.module'
import { SessionInfrastructureModule } from '@/modules/session/infrastructure/session.infrastructure.module'
import { SessionController } from '@/modules/session/infrastructure/controllers/session.controller'

@Module({
  imports: [SessionDomainModule, SessionApplicationModule, SessionInfrastructureModule],
  controllers: [SessionController],
  exports: [SessionApplicationModule],
})
export class SessionModule {}
