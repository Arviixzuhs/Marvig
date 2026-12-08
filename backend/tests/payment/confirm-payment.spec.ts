import { PaymentModel } from '@/modules/payment/domain/models/payment.model'
import { buildPayment } from '../support/factories'
import { PaymentStatus } from '@/modules/payment/domain/enums/payment-status.enum'
import { PaymentRepositoryPort } from '@/modules/payment/domain/repositories/payment.repository.port'
import { ReservationRepositoryPort } from '@/modules/reservation/domain/repositories/reservation.repository.port'
import { NotificationRepositoryPort } from '@/modules/notification/domain/repositories/notification.repository.port'
import { UpdatePaymentStatusUseCase } from '@/modules/payment/application/usecases/update-payment-status.usecase'

describe('Registro y verificación de pagos de reservas', () => {
  let useCase: UpdatePaymentStatusUseCase
  let existsByIdMock: jest.Mock
  let updateStatusMock: jest.Mock
  let findReservationByIdMock: jest.Mock

  beforeEach(() => {
    existsByIdMock = jest.fn()
    updateStatusMock = jest.fn()
    findReservationByIdMock = jest.fn().mockResolvedValue(null)

    const paymentRepository = {
      existsById: existsByIdMock,
      updateStatus: updateStatusMock,
    } as unknown as jest.Mocked<PaymentRepositoryPort>

    const reservationRepository = {
      findReservationById: findReservationByIdMock,
    } as unknown as jest.Mocked<ReservationRepositoryPort>

    const notificationRepository = {} as unknown as jest.Mocked<NotificationRepositoryPort>

    useCase = new UpdatePaymentStatusUseCase(
      paymentRepository,
      reservationRepository,
      notificationRepository,
    )
  })

  it('confirma el pago de una reserva y devuelve el modelo actualizado', async () => {
    const confirmed = buildPayment({ status: PaymentStatus.CONFIRMED })
    existsByIdMock.mockResolvedValue(true)
    updateStatusMock.mockResolvedValue(confirmed)

    const result = await useCase.execute(confirmed.id, PaymentStatus.CONFIRMED)

    expect(existsByIdMock).toHaveBeenCalledWith(confirmed.id)
    expect(updateStatusMock).toHaveBeenCalledWith(confirmed.id, PaymentStatus.CONFIRMED)
    expect(result.status).toBe(PaymentStatus.CONFIRMED)
  })

  it('rechaza la confirmación cuando el pago no existe', async () => {
    existsByIdMock.mockResolvedValue(false)

    await expect(useCase.execute(999, PaymentStatus.CONFIRMED)).rejects.toThrow(
      'Pago no encontrado.',
    )
    expect(updateStatusMock).not.toHaveBeenCalled()
  })

  it('propaga el modelo persistido con el nuevo estado sin alterarlo', async () => {
    const updated: PaymentModel = buildPayment({
      id: 7,
      status: PaymentStatus.CONFIRMED,
      reservationId: 10,
    })
    existsByIdMock.mockResolvedValue(true)
    updateStatusMock.mockResolvedValue(updated)

    const result = await useCase.execute(7, PaymentStatus.CONFIRMED)

    expect(result).toBe(updated)
    expect(result.reservationId).toBe(10)
  })
})
