import { config } from 'dotenv'
import { UserRole } from '@/common/enums/user-role.enum'
import { NotificationType } from '@/modules/notification/domain/enums/notification-type.enum'
import { ReservationModel } from '@/modules/reservation/domain/models/reservation.model'
import { ReservationStatus } from '@/modules/reservation/domain/enums/reservation-status.enum'
import { SchedulerRegistry } from '@nestjs/schedule'
import { NotificationStatus } from '@/modules/notification/domain/enums/notification-status.enum'
import { ReservationRepositoryPort } from '@/modules/reservation/domain/repositories/reservation.repository.port'
import { NotificationRepositoryPort } from '@/modules/notification/domain/repositories/notification.repository.port'
import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common'
import {
  getPendingReservationTtlMs,
  getPendingReservationReminderMs,
  getPendingReservationScanIntervalMs,
} from '@/common/utils/pending-reservation.util'

config()

@Injectable()
export class PendingReservationScheduler implements OnModuleInit {
  private readonly logger = new Logger(PendingReservationScheduler.name)

  constructor(
    @Inject('ReservationRepository')
    private readonly reservationRepository: ReservationRepositoryPort,

    @Inject('NotificationRepository')
    private readonly notificationRepository: NotificationRepositoryPort,

    private readonly schedulerRegistry: SchedulerRegistry,
  ) {}

  onModuleInit(): void {
    const intervalMs = getPendingReservationScanIntervalMs()

    this.schedulerRegistry.addInterval(
      'pending-reservation-scan',
      setInterval(() => void this.handlePendingReservations(), intervalMs),
    )
    this.logger.log(`Escaneo de reservas pendientes cada ${intervalMs}ms`)
  }

  async handlePendingReservations(): Promise<void> {
    await this.expireStaleReservations()
    await this.sendAdminReminders()
  }

  private async expireStaleReservations(): Promise<void> {
    const expired = await this.reservationRepository.findPendingReservationsExpired(new Date())

    for (const reservation of expired) {
      try {
        await this.reservationRepository.updateStatus(reservation.id, ReservationStatus.EXPIRED)
        await this.notifyReservationExpired(reservation)
      } catch (error) {
        this.logger.error(
          `No se pudo expirar la reserva #${reservation.id}: ${(error as Error).message}`,
        )
      }
    }

    if (expired.length > 0) {
      this.logger.log(`Reservas pendientes expiradas: ${expired.length}`)
    }
  }

  private async sendAdminReminders(): Promise<void> {
    const remindBefore = new Date(Date.now() + getPendingReservationReminderMs())
    const candidates = await this.reservationRepository.findPendingReservationsForReminder(
      remindBefore,
    )

    for (const reservation of candidates) {
      try {
        await this.notifyAdminReminder(reservation)
        await this.reservationRepository.markAdminReminderSent(reservation.id)
      } catch (error) {
        this.logger.error(
          `No se pudo recordar la reserva #${reservation.id}: ${(error as Error).message}`,
        )
      }
    }
  }

  private async notifyReservationExpired(reservation: ReservationModel): Promise<void> {
    const payload = JSON.stringify({ reservationId: reservation.id })
    const clientLabel = reservation.clientName || 'Un cliente'

    if (reservation.userId) {
      await this.notificationRepository.createNotification({
        title: 'Tu reserva expiró',
        body:
          `La reserva #${reservation.id} de ${clientLabel} expiró por falta de verificación del pago ` +
          `dentro del plazo permitido. Si ya realizaste el pago, contáctanos con tu referencia.`,
        type: NotificationType.PAYMENT_ACTIVITY,
        status: NotificationStatus.UNREAD,
        userId: reservation.userId,
        payload,
      })
    }

    await this.notificationRepository.createNotification({
      title: 'Reserva pendiente expirada',
      body:
        `La reserva #${reservation.id} (${clientLabel}) expiró sin verificación del pago. ` +
        `Las fechas de los apartamentos asociados vuelven a estar disponibles.`,
      type: NotificationType.PAYMENT_ACTIVITY,
      status: NotificationStatus.UNREAD,
      userTargetRole: UserRole.ADMIN,
      payload,
    })
  }

  private async notifyAdminReminder(reservation: ReservationModel): Promise<void> {
    const ttlMs = getPendingReservationTtlMs()
    const msLeft = reservation.expiresAt
      ? Math.max(0, reservation.expiresAt.getTime() - Date.now())
      : ttlMs
    const timeLeft =
      msLeft >= 60 * 60 * 1000
        ? `~${Math.round(msLeft / (60 * 60 * 1000))}h`
        : msLeft >= 60 * 1000
          ? `~${Math.round(msLeft / (60 * 1000))}min`
          : `~${Math.round(msLeft / 1000)}s`

    await this.notificationRepository.createNotification({
      title: 'Reserva pendiente por verificar',
      body:
        `La reserva #${reservation.id} (${reservation.clientName || 'cliente'}) tiene un pago manual ` +
        `pendiente de verificación y expirará en ${timeLeft}. Verifica el pago para confirmar la reserva.`,
      type: NotificationType.PAYMENT_ACTIVITY,
      status: NotificationStatus.UNREAD,
      userTargetRole: UserRole.ADMIN,
      payload: JSON.stringify({ reservationId: reservation.id }),
    })
  }
}
