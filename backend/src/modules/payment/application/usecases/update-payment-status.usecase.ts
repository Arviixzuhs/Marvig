import { UserRole } from '@/common/enums/user-role.enum'
import { PaymentModel } from '@/modules/payment/domain/models/payment.model'
import { PaymentStatus } from '@/modules/payment/domain/enums/payment-status.enum'
import { ReservationModel } from '@/modules/reservation/domain/models/reservation.model'
import { NotificationType } from '@/modules/notification/domain/enums/notification-type.enum'
import { ReservationStatus } from '@/modules/reservation/domain/enums/reservation-status.enum'
import { NotificationStatus } from '@/modules/notification/domain/enums/notification-status.enum'
import { PaymentRepositoryPort } from '@/modules/payment/domain/repositories/payment.repository.port'
import { ReservationRepositoryPort } from '@/modules/reservation/domain/repositories/reservation.repository.port'
import { NotificationRepositoryPort } from '@/modules/notification/domain/repositories/notification.repository.port'
import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common'

@Injectable()
export class UpdatePaymentStatusUseCase {
  private readonly logger = new Logger(UpdatePaymentStatusUseCase.name)

  constructor(
    @Inject('PaymentRepository')
    private readonly paymentRepository: PaymentRepositoryPort,

    @Inject('ReservationRepository')
    private readonly reservationRepository: ReservationRepositoryPort,

    @Inject('NotificationRepository')
    private readonly notificationRepository: NotificationRepositoryPort,
  ) {}

  async execute(id: number, status: PaymentStatus): Promise<PaymentModel> {
    const exists = await this.paymentRepository.existsById(id)
    if (!exists) throw new NotFoundException('Pago no encontrado.')

    const payment = await this.paymentRepository.updateStatus(id, status)

    if (status === PaymentStatus.CONFIRMED) {
      await this.syncReservationWithConfirmedPayment(payment.reservationId)
    }

    return payment
  }

  private async syncReservationWithConfirmedPayment(reservationId: number): Promise<void> {
    const reservation = await this.reservationRepository.findReservationById(reservationId)
    if (!reservation) return

    if (reservation.status === ReservationStatus.PENDING) {
      await this.reservationRepository.updateStatus(reservation.id, ReservationStatus.CONFIRMED)
      await this.notifyUserReservationConfirmed(reservation)
      return
    }

    if (reservation.status !== ReservationStatus.EXPIRED) return

    const available = await this.reservationRepository.checkAvailabilityExcludingReservation(
      reservation.id,
    )

    if (available) {
      await this.reservationRepository.updateStatus(reservation.id, ReservationStatus.CONFIRMED)
      await this.notifyUserReservationReactivated(reservation)
      return
    }

    await this.notifyAdminReactivationConflict(reservation)
  }

  private async notifyUserReservationConfirmed(reservation: ReservationModel): Promise<void> {
    if (!reservation.userId) return

    await this.notificationRepository.createNotification({
      title: 'Reserva confirmada',
      body: `Tu reserva #${reservation.id} fue confirmada. ¡Te esperamos!`,
      type: NotificationType.PAYMENT_ACTIVITY,
      status: NotificationStatus.UNREAD,
      userId: reservation.userId,
      payload: JSON.stringify({ reservationId: reservation.id }),
    })
  }

  private async notifyUserReservationReactivated(reservation: ReservationModel): Promise<void> {
    if (!reservation.userId) return

    await this.notificationRepository.createNotification({
      title: 'Reserva reactivada',
      body:
        `Tu pago de la reserva #${reservation.id} fue verificado y la reserva quedó confirmada.`,
      type: NotificationType.PAYMENT_ACTIVITY,
      status: NotificationStatus.UNREAD,
      userId: reservation.userId,
      payload: JSON.stringify({ reservationId: reservation.id }),
    })
  }

  private async notifyAdminReactivationConflict(reservation: ReservationModel): Promise<void> {
    this.logger.warn(
      `Reserva #${reservation.id} expirada con pago confirmado y fechas no disponibles.`,
    )

    await this.notificationRepository.createNotification({
      title: 'Conflicto: pago confirmado con reserva expirada',
      body:
        `El pago de la reserva #${reservation.id} fue confirmado, pero la reserva había expirado ` +
        `y sus fechas ya no están disponibles. Requiere resolución manual (reembolso o reasignación).`,
      type: NotificationType.PAYMENT_ACTIVITY,
      status: NotificationStatus.UNREAD,
      userTargetRole: UserRole.ADMIN,
      payload: JSON.stringify({ reservationId: reservation.id }),
    })
  }
}
