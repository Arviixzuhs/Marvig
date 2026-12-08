import { buildReservation } from '../support/factories'
import { NotFoundException } from '@nestjs/common'
import { ReservationStatus } from '@/modules/reservation/domain/enums/reservation-status.enum'
import { ReservationRepositoryPort } from '@/modules/reservation/domain/repositories/reservation.repository.port'
import { UpdateReservationStatusUseCase } from '@/modules/reservation/application/usecases/update-reservation-status.usecase'

describe('Cancelar una reserva (C.P-10)', () => {
  let useCase: UpdateReservationStatusUseCase
  let existsByIdMock: jest.Mock
  let updateStatusMock: jest.Mock

  beforeEach(() => {
    existsByIdMock = jest.fn()
    updateStatusMock = jest.fn()

    const reservationRepository = {
      existsById: existsByIdMock,
      updateStatus: updateStatusMock,
    } as unknown as jest.Mocked<ReservationRepositoryPort>

    useCase = new UpdateReservationStatusUseCase(reservationRepository)
  })

  it('cambia el estado de una reserva confirmada a CANCELLED conservando el registro', async () => {
    const cancelled = buildReservation({
      id: 10,
      status: ReservationStatus.CANCELLED,
    })
    existsByIdMock.mockResolvedValue(true)
    updateStatusMock.mockResolvedValue(cancelled)

    const result = await useCase.execute(10, ReservationStatus.CANCELLED)

    expect(existsByIdMock).toHaveBeenCalledWith(10)
    expect(updateStatusMock).toHaveBeenCalledWith(10, ReservationStatus.CANCELLED)
    expect(result.status).toBe(ReservationStatus.CANCELLED)
  })

  it('rechaza la cancelación cuando la reserva no existe', async () => {
    existsByIdMock.mockResolvedValue(false)

    await expect(useCase.execute(999, ReservationStatus.CANCELLED)).rejects.toBeInstanceOf(
      NotFoundException,
    )
    expect(updateStatusMock).not.toHaveBeenCalled()
  })
})
