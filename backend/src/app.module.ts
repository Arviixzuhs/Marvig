import { join } from 'path'
import { config } from 'dotenv'
import { APP_GUARD } from '@nestjs/core'
import { AuthModule } from '@/modules/auth/auth.module'
import { UserModule } from '@/modules/user/user.module'
import { FileModule } from '@/modules/file/file.module'
import { AppResolver } from '@/app.resolver'
import { PrismaModule } from '@/prisma/prisma.module'
import { ApolloDriver } from '@nestjs/apollo'
import { GqlAuthGuard } from '@/common/guards/gql-auth.guard'
import { SeasonModule } from '@/modules/season/season.module'
import { ReportModule } from '@/modules/report/report.module'
import { AppController } from '@/app.controller'
import { ExpenseModule } from '@/modules/expense/expense.module'
import { PaymentModule } from '@/modules/payment/payment.module'
import { GraphQLModule } from '@nestjs/graphql'
import { EmployeeModule } from '@/modules/employee/employee.module'
import { AuthMiddleware } from '@/middlewares/auth.middleware'
import { CsrfMiddleware } from '@/middlewares/csrf.middleware'
import { ScheduleModule } from '@nestjs/schedule'
import { ApartmentModule } from '@/modules/apartment/apartment.module'
import { ThrottlerModule } from '@nestjs/throttler'
import { PromotionModule } from '@/modules/promotion/promotion.module'
import { PermissionGuard } from '@/common/guards/permission.guard'
import { ServeStaticModule } from '@nestjs/serve-static'
import { ReservationModule } from '@/modules/reservation/reservation.module'
import { GqlThrottlerGuard } from '@/common/guards/gql-throttler.guard'
import { NotificationModule } from '@/modules/notification/notification.module'
import { SessionModule } from '@/modules/session/session.module'
import { VerificationCodeModule } from '@/modules/verificationCode/verificationCode.module'
import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common'

config()
@Module({
  imports: [
    FileModule,
    UserModule,
    AuthModule,
    PrismaModule,
    SeasonModule,
    ReportModule,
    ExpenseModule,
    PaymentModule,
    EmployeeModule,
    PromotionModule,
    ApartmentModule,
    NotificationModule,
    ReservationModule,
    VerificationCodeModule,
    SessionModule,
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot({
      throttlers: [
        {
          ttl: 60000,
          limit: 100,
        },
      ],
    }),
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), 'uploads'),
      serveRoot: '/uploads',
      serveStaticOptions: {
        setHeaders: (res, path) => {
          const ext = path.split('.').pop()?.toLowerCase()
          const mimeTypes: Record<string, string> = {
            jpg: 'image/jpeg',
            jpeg: 'image/jpeg',
            png: 'image/png',
            webp: 'image/webp',
            gif: 'image/gif',
          }
          if (ext && mimeTypes[ext]) {
            res.setHeader('Content-Type', mimeTypes[ext])
          }
        },
      },
    }),
    GraphQLModule.forRoot({
      autoSchemaFile: join(process.cwd(), 'graphql/schema.gql'),
      driver: ApolloDriver,
      path: '/graphql',
      debug: process.env['SERVER_MODE'] === 'DEVELOPMENT',
      playground: process.env['SERVER_MODE'] === 'DEVELOPMENT',
      csrfPrevention: false,
      context: ({ req, res }) => ({ req, res, user: req.user }),
    }),
  ],
  controllers: [AppController],
  providers: [
    AppResolver,
    AuthMiddleware,
    CsrfMiddleware,
    {
      provide: APP_GUARD,
      useClass: GqlAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: GqlThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(CsrfMiddleware).forRoutes('*')
    consumer
      .apply(AuthMiddleware)
      .exclude(
        '/auth/login',
        '/auth/signing',
        '/auth/google',
        '/sessions/refresh',
        '/sessions/logout',
        '/auth/change-password-by-code',
        '/auth/confirm-signing',
        '/auth/validate-signing-token/:token',
        '/stripe/webhook',
        '/api',
        '/graphql',
        '/uploads/(.*)',
      )
      .forRoutes('*')
  }
}
