import { Stripe } from 'stripe'
import { config } from 'dotenv'
import { ApiBearerAuth } from '@nestjs/swagger'
import { User } from '@/interfaces/user.interface'
import { PaymentMethod } from '@/modules/payment/domain/enums/payment-method.enum'
import { PaymentStatus } from '@/modules/payment/domain/enums/payment-status.enum'
import { ReservationDto } from '@/modules/reservation/application/dto/reservation.dto'
import { ReservationStatus } from '@/modules/reservation/domain/enums/reservation-status.enum'
import { Request, Response } from 'express'
import { FindReservationsUseCase } from '@/modules/reservation/application/usecases/find-reservations.usecase'
import { CreateReservationUseCase } from '@/modules/reservation/application/usecases/create-reservation.usecase'
import { ConfirmStripePaymentUseCase } from '@/modules/payment/application/usecases/confirm-stripe-payment.usecase'
import { UpdateReservationStatusUseCase } from '@/modules/reservation/application/usecases/update-reservation-status.usecase'
import {
  Req,
  Res,
  Get,
  Post,
  Param,
  Body,
  Headers,
  Controller,
  HttpException,
  RawBodyRequest,
  BadRequestException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common'

config()

@Controller('stripe')
@ApiBearerAuth()
export class StripeController {
  private stripeClient?: Stripe

  constructor(
    private readonly createReservationUseCase: CreateReservationUseCase,
    private readonly findReservationsUseCase: FindReservationsUseCase,
    private readonly confirmStripePaymentUseCase: ConfirmStripePaymentUseCase,
    private readonly updateReservationStatusUseCase: UpdateReservationStatusUseCase,
  ) {}

  private get stripe(): Stripe {
    if (process.env.STRIPE_ENABLED !== 'true') {
      throw new ServiceUnavailableException(
        'El pago con tarjeta (Stripe) no está disponible temporalmente.',
      )
    }

    if (!this.stripeClient) {
      this.stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY)
    }

    return this.stripeClient
  }

  @Post('create-session')
  async createSession(@Body() reservationDto: ReservationDto, @Req() req: Request) {
    try {
      const reservation = await this.getOrCreateReservation(reservationDto, req.user as User)

      const session = await this.stripe.checkout.sessions.create({
        client_reference_id: String(req.user.userId),
        customer_email: reservationDto.clientEmail || undefined,
        locale: 'es',
        metadata: {
          reservationId: reservation.id.toString(),
        },
        payment_intent_data: {
          metadata: {
            reservationId: reservation.id.toString(),
          },
        },
        line_items: [
          {
            price_data: {
              product_data: {
                name: `Reserva en Posada Marvig - Aptos: ${reservationDto.apartmentIds.join(', ')}`,
                description: `Estadía desde ${reservationDto.startDate} hasta ${reservationDto.endDate}`,
              },
              currency: 'usd',
              unit_amount: Math.round(Number(reservation.totalPrice) * 100),
            },
            quantity: 1,
          },
        ],
        mode: 'payment',
        success_url: `${process.env.CLIENT_ORIGIN}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${process.env.CLIENT_ORIGIN}/checkout/national/${reservationDto.apartmentIds[0]}`,
      })

      return { url: session.url }
    } catch (error) {
      console.error('Error al crear sesión:', error)
      const message =
        error instanceof HttpException ? error.message : 'No se pudo crear la sesión de pago.'
      throw new BadRequestException(message)
    }
  }

  @Get('session/:sessionId')
  async getSessionStatus(@Param('sessionId') sessionId: string, @Req() req: Request) {
    const session = await this.stripe.checkout.sessions.retrieve(sessionId)

    if (session.client_reference_id !== String(req.user.userId)) {
      throw new ForbiddenException('Esta sesión de pago no te pertenece.')
    }

    if (session.payment_status !== 'paid') {
      return { paid: false, paymentStatus: session.payment_status }
    }

    const reservation = await this.confirmStripePaymentUseCase.execute(session)
    return { paid: true, reservation }
  }

  @Post('webhook')
  async handleWebhook(
    @Headers('stripe-signature') sig: string,
    @Req() req: RawBodyRequest<Request>,
    @Res() res: Response,
  ) {
    const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET
    let event: Stripe.Event

    try {
      event = this.stripe.webhooks.constructEvent(req.rawBody, sig, endpointSecret)
    } catch (err: any) {
      console.error(`Error de validación de Webhook: ${err.message}`)
      throw new BadRequestException('No se pudo validar la firma del webhook.')
    }

    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const session = event.data.object as Stripe.Checkout.Session
        if (session.payment_status !== 'paid') {
          console.log(
            `Sesión ${session.id} completada sin pago confirmado aún (${session.payment_status})`,
          )
          break
        }
        try {
          await this.confirmStripePaymentUseCase.execute(session)
        } catch (error) {
          console.error(`Error al confirmar la reserva ${session.metadata?.reservationId}:`, error)
        }
        break
      }

      case 'checkout.session.async_payment_failed':
      case 'checkout.session.expired': {
        const session = event.data.object as Stripe.Checkout.Session
        await this.markReservationAsFailed(session.metadata?.reservationId)
        break
      }

      case 'payment_intent.payment_failed': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent
        console.log(`Pago fallido: ${paymentIntent.id}`)
        await this.markReservationAsFailed(paymentIntent.metadata?.reservationId)
        break
      }

      default:
        console.log(`Evento no manejado: ${event.type}`)
    }

    return res.status(200).send({ received: true })
  }

  private async getOrCreateReservation(reservationDto: ReservationDto, user: User) {
    const { content: pendingReservations } = await this.findReservationsUseCase.execute(
      {
        mine: true,
        status: [ReservationStatus.PENDING],
        apartmentIds: reservationDto.apartmentIds,
        isUnpaged: true,
      },
      user,
    )

    const startDate = new Date(reservationDto.startDate).getTime()
    const endDate = new Date(reservationDto.endDate).getTime()
    const apartmentIds = [...reservationDto.apartmentIds].sort((a, b) => a - b)

    const reusable = pendingReservations.find((reservation) => {
      const sameDates =
        new Date(reservation.startDate).getTime() === startDate &&
        new Date(reservation.endDate).getTime() === endDate
      const sameApartments =
        (reservation.apartments ?? [])
          .map((apartment) => apartment.id)
          .sort((a, b) => a - b)
          .join(',') === apartmentIds.join(',')
      const hasPendingStripePayment = (reservation.payments ?? []).some(
        (payment) =>
          payment.method === PaymentMethod.STRIPE && payment.status === PaymentStatus.PENDING,
      )

      return sameDates && sameApartments && hasPendingStripePayment
    })

    if (reusable) return reusable

    return this.createReservationUseCase.execute(
      {
        ...reservationDto,
        payment: {
          ...reservationDto.payment,
          method: PaymentMethod.STRIPE,
          reference: reservationDto.payment?.reference || 'Pago en línea (Stripe)',
          description: reservationDto.payment?.description || 'Pago en línea con Stripe',
        },
      },
      user.userId,
    )
  }

  private async markReservationAsFailed(reservationId?: string) {
    if (!reservationId) return

    try {
      await this.updateReservationStatusUseCase.execute(
        Number(reservationId),
        ReservationStatus.FAILED,
      )
    } catch (error) {
      console.error(`No se pudo marcar la reserva ${reservationId} como fallida:`, error)
    }
  }
}
