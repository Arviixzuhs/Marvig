import { Stripe } from 'stripe'
import { PaymentModel } from '@/modules/payment/domain/models/payment.model'
import { PaymentMethod } from '@/modules/payment/domain/enums/payment-method.enum'
import { PaymentStatus } from '@/modules/payment/domain/enums/payment-status.enum'
import { NotFoundException } from '@nestjs/common'
import { ReservationStatus } from '@/modules/reservation/domain/enums/reservation-status.enum'
import { PaymentRepositoryPort } from '@/modules/payment/domain/repositories/payment.repository.port'
import { ReservationRepositoryPort } from '@/modules/reservation/domain/repositories/reservation.repository.port'
import { ConfirmStripePaymentUseCase } from '@/modules/payment/application/usecases/confirm-stripe-payment.usecase'
import { buildPayment, buildReservation } from '../support/factories'

const buildPage = (payments: PaymentModel[] = []) => ({
  content: payments,
  totalItems: payments.length,
  totalPages: 1,
  currentPage: 1,
  rowsPerPage: payments.length,
})

const buildSession = (
  overrides: Partial<Stripe.Checkout.Session> = {},
): Stripe.Checkout.Session =>
  ({
    id: 'cs_test_123',
    object: 'checkout.session',
    payment_status: 'paid',
    amount_total: 20000,
    metadata: { reservationId: '10' },
    ...overrides,
  }) as Stripe.Checkout.Session

describe('Integración de pagos con Stripe (C.P-15)', () => {
  let useCase: ConfirmStripePaymentUseCase
  let findPaymentsMock: jest.Mock
  let createPaymentMock: jest.Mock
  let updatePaymentMock: jest.Mock
  let findReservationByIdMock: jest.Mock
  let updateReservationStatusMock: jest.Mock

  beforeEach(() => {
    findPaymentsMock = jest.fn().mockResolvedValue(buildPage([]))
    createPaymentMock = jest.fn().mockResolvedValue(buildPayment())
    updatePaymentMock = jest.fn()
    findReservationByIdMock = jest.fn().mockResolvedValue(
      buildReservation({ id: 10, status: ReservationStatus.PENDING, totalPrice: 200 }),
    )
    updateReservationStatusMock = jest.fn().mockResolvedValue(
      buildReservation({ id: 10, status: ReservationStatus.CONFIRMED }),
    )

    const paymentRepository = {
      findPayments: findPaymentsMock,
      createPayment: createPaymentMock,
      update: updatePaymentMock,
    } as unknown as jest.Mocked<PaymentRepositoryPort>

    const reservationRepository = {
      findReservationById: findReservationByIdMock,
      updateStatus: updateReservationStatusMock,
    } as unknown as jest.Mocked<ReservationRepositoryPort>

    useCase = new ConfirmStripePaymentUseCase(paymentRepository, reservationRepository)
  })

  it('registra el pago confirmado y confirma la reserva al recibir checkout.session.completed', async () => {
    const result = await useCase.execute(buildSession())

    expect(findReservationByIdMock).toHaveBeenCalledWith(10)
    expect(createPaymentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        reservationId: 10,
        amount: 200,
        status: PaymentStatus.CONFIRMED,
        method: PaymentMethod.STRIPE,
        reference: 'cs_test_123',
      }),
    )
    expect(updateReservationStatusMock).toHaveBeenCalledWith(10, ReservationStatus.CONFIRMED)
    expect(result.status).toBe(ReservationStatus.CONFIRMED)
  })

  it('usa el totalPrice de la reserva cuando la sesión no reporta amount_total', async () => {
    await useCase.execute(buildSession({ amount_total: null }))

    expect(createPaymentMock).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 200 }),
    )
  })

  it('no duplica el pago cuando el webhook llega más de una vez con la misma sesión', async () => {
    findPaymentsMock.mockResolvedValue(
      buildPage([
        buildPayment({
          method: PaymentMethod.STRIPE,
          status: PaymentStatus.CONFIRMED,
          reference: 'cs_test_123',
        }),
      ]),
    )
    findReservationByIdMock.mockResolvedValue(
      buildReservation({ id: 10, status: ReservationStatus.CONFIRMED }),
    )

    await useCase.execute(buildSession())

    expect(createPaymentMock).not.toHaveBeenCalled()
    expect(updatePaymentMock).not.toHaveBeenCalled()
    expect(updateReservationStatusMock).not.toHaveBeenCalled()
  })

  it('confirma un pago Stripe pendiente ya registrado con la misma sesión', async () => {
    const pending = buildPayment({
      id: 55,
      method: PaymentMethod.STRIPE,
      status: PaymentStatus.PENDING,
      reference: 'cs_test_123',
    })
    findPaymentsMock.mockResolvedValue(buildPage([pending]))

    await useCase.execute(buildSession())

    expect(updatePaymentMock).toHaveBeenCalledWith(55, { status: PaymentStatus.CONFIRMED })
    expect(createPaymentMock).not.toHaveBeenCalled()
  })

  it('reutiliza un pago pendiente sin referencia de sesión en lugar de crear uno nuevo', async () => {
    const pending = buildPayment({
      id: 56,
      method: PaymentMethod.STRIPE,
      status: PaymentStatus.PENDING,
      reference: 'Pago en línea (Stripe)',
    })
    findPaymentsMock.mockResolvedValue(buildPage([pending]))

    await useCase.execute(buildSession())

    expect(updatePaymentMock).toHaveBeenCalledWith(
      56,
      expect.objectContaining({
        status: PaymentStatus.CONFIRMED,
        reference: 'cs_test_123',
        amount: 200,
      }),
    )
    expect(createPaymentMock).not.toHaveBeenCalled()
  })

  it('rechaza una sesión de Stripe sin reserva asociada', async () => {
    await expect(
      useCase.execute(buildSession({ metadata: {} })),
    ).rejects.toBeInstanceOf(NotFoundException)
    expect(findReservationByIdMock).not.toHaveBeenCalled()
  })

  it('rechaza cuando la reserva de la sesión no existe', async () => {
    findReservationByIdMock.mockResolvedValue(null)

    await expect(useCase.execute(buildSession())).rejects.toBeInstanceOf(NotFoundException)
    expect(createPaymentMock).not.toHaveBeenCalled()
  })
})
