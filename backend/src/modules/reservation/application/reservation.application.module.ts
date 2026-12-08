import { config } from 'dotenv'
import { Module } from '@nestjs/common'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from 'generated/prisma/client'
import { EmailService } from '@/common/utils/mail-sender.util'
import { FindReservationUseCase } from './usecases/find-reservation.usecase'
import { GetInvalidDatesUseCase } from './usecases/get-invalid-dates.usercase'
import { FindReservationsUseCase } from './usecases/find-reservations.usecase'
import { UpdateReservationUseCase } from './usecases/update-reservation.usecase'
import { CreateReservationUseCase } from './usecases/create-reservation.usecase'
import { DeleteReservationUseCase } from './usecases/delete-reservation.usecase'
import { PendingReservationScheduler } from './scheduler/pending-reservation.scheduler'
import { PrismaUserRepositoryAdapter } from '@/modules/user/infrastructure/repositories/prisma.user.repository.adapter'
import { PrismaSeasonRepositoryAdapter } from '@/modules/season/infrastructure/repositories/prisma.season.repository.adapter'
import { UpdateReservationStatusUseCase } from './usecases/update-reservation-status.usecase'
import { PrismaPaymentRepositoryAdapter } from '@/modules/payment/infrastructure/repositories/prisma.payment.repository.adapter'
import { CalculateReservationTotalUseCase } from './usecases/calculate-reservation-total.usecase'
import { PrismaApartmentRepositoryAdapter } from '@/modules/apartment/infrastructure/repositories/prisma.apartment.repository.adapter'
import { PrismaReservationRepositoryAdapter } from '@/modules/reservation/infrastructure/repositories/prisma.reservation.repository.adapter'
import { PrismaNotificationRepositoryAdapter } from '@/modules/notification/infrastructure/repositories/prisma.notification.repository.adapter'

config()
@Module({
  imports: [],
  providers: [
    {
      provide: PrismaClient,
      useValue: new PrismaClient({
        adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
      }),
    },
    EmailService,
    GetInvalidDatesUseCase,
    CreateReservationUseCase,
    DeleteReservationUseCase,
    FindReservationUseCase,
    FindReservationsUseCase,
    UpdateReservationUseCase,
    UpdateReservationStatusUseCase,
    CalculateReservationTotalUseCase,
    PendingReservationScheduler,
    {
      provide: 'ReservationRepository',
      useClass: PrismaReservationRepositoryAdapter,
    },
    {
      provide: 'SeasonRepository',
      useClass: PrismaSeasonRepositoryAdapter,
    },
    {
      provide: 'ApartmentRepository',
      useClass: PrismaApartmentRepositoryAdapter,
    },
    {
      provide: 'PaymentRepository',
      useClass: PrismaPaymentRepositoryAdapter,
    },
    {
      provide: 'UserRepository',
      useClass: PrismaUserRepositoryAdapter,
    },
    {
      provide: 'NotificationRepository',
      useClass: PrismaNotificationRepositoryAdapter,
    },
  ],
  exports: [
    GetInvalidDatesUseCase,
    FindReservationUseCase,
    FindReservationsUseCase,
    CreateReservationUseCase,
    UpdateReservationUseCase,
    DeleteReservationUseCase,
    UpdateReservationStatusUseCase,
    CalculateReservationTotalUseCase,
  ],
})
export class ReservationApplicationModule {}
