import { Stripe } from 'stripe'
import { PaymentMethod } from '@/modules/payment/domain/enums/payment-method.enum'
import { PaymentStatus } from '@/modules/payment/domain/enums/payment-status.enum'
import { ReservationModel } from '@/modules/reservation/domain/models/reservation.model'
import { ReservationStatus } from '@/modules/reservation/domain/enums/reservation-status.enum'
import { PaymentRepositoryPort } from '@/modules/payment/domain/repositories/payment.repository.port'
import { ReservationRepositoryPort } from '@/modules/reservation/domain/repositories/reservation.repository.port'
import { Inject, Injectable, NotFoundException } from '@nestjs/common'

@Injectable()
export class ConfirmStripePaymentUseCase {
  constructor(
    @Inject('PaymentRepository')
    private readonly paymentRepository: PaymentRepositoryPort,

    @Inject('ReservationRepository')
    private readonly reservationRepository: ReservationRepositoryPort,
  ) {}

  async execute(session: Stripe.Checkout.Session): Promise<ReservationModel> {
    const reservationId = Number(session.metadata?.reservationId)
    if (!reservationId) {
      throw new NotFoundException('La sesión de Stripe no tiene una reserva asociada.')
    }

    const reservation = await this.reservationRepository.findReservationById(reservationId)
    if (!reservation) throw new NotFoundException('Reserva no encontrada.')

    const amount =
      session.amount_total != null ? session.amount_total / 100 : reservation.totalPrice
    const description = `Pago en línea (Stripe) - Session ID: ${session.id}`

    const { content: payments } = await this.paymentRepository.findPayments({
      reservationId,
      isUnpaged: true,
    })
    const stripePayments = payments.filter((p) => p.method === PaymentMethod.STRIPE)

    const alreadyRegistered = stripePayments.find((p) => p.reference === session.id)
    if (alreadyRegistered) {
      if (alreadyRegistered.status !== PaymentStatus.CONFIRMED) {
        await this.paymentRepository.update(alreadyRegistered.id, {
          status: PaymentStatus.CONFIRMED,
        })
      }
    } else {
      const pendingPayment =
        stripePayments.find(
          (p) => p.status === PaymentStatus.PENDING || p.status === PaymentStatus.FAILED,
        ) ?? stripePayments.find((p) => !p.reference.startsWith('cs_'))

      if (pendingPayment) {
        await this.paymentRepository.update(pendingPayment.id, {
          amount,
          status: PaymentStatus.CONFIRMED,
          reference: session.id,
          description,
        })
      } else {
        await this.paymentRepository.createPayment({
          date: new Date(),
          amount,
          status: PaymentStatus.CONFIRMED,
          method: PaymentMethod.STRIPE,
          reference: session.id,
          description,
          reservationId,
        })
      }
    }

    if (reservation.status !== ReservationStatus.CONFIRMED) {
      return this.reservationRepository.updateStatus(reservationId, ReservationStatus.CONFIRMED)
    }

    return reservation
  }
}
