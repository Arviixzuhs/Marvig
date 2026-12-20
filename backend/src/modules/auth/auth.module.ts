import { Module } from '@nestjs/common'
import { AuthService } from './auth.service'
import { PrismaModule } from '@/prisma/prisma.module'
import { EmailService } from '@/common/utils/mail-sender.util'
import { AuthController } from './auth.controller'
import { SessionModule } from '@/modules/session/session.module'
import { VerificationCodeApplicationModule } from '../verificationCode/application/verificationCode.application.module'

@Module({
  imports: [PrismaModule, SessionModule, VerificationCodeApplicationModule],
  providers: [EmailService, AuthService],
  controllers: [AuthController],
  exports: [SessionModule],
})
export class AuthModule {}
