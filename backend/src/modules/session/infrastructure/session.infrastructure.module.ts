import { Module } from '@nestjs/common'
import { PrismaModule } from '@/prisma/prisma.module'
import { SESSION_REPOSITORY } from '../domain/repositories/session.repository.port'
import { PrismaSessionRepositoryAdapter } from './prisma-session.repository.adapter'

@Module({
  imports: [PrismaModule],
  providers: [
    {
      provide: SESSION_REPOSITORY,
      useClass: PrismaSessionRepositoryAdapter,
    },
  ],
  exports: [SESSION_REPOSITORY],
})
export class SessionInfrastructureModule {}
