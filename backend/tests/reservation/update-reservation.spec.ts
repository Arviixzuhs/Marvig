import { buildReservation } from '../support/factories'
import { NotFoundException } from '@nestjs/common'
import { UpdateReservationDto } from '@/modules/reservation/application/dto/update-reservation.dto'
import { UpdateReservationUseCase } from '@/modules/reservation/application/usecases/update-reservation.usecase'
import { ReservationRepositoryPort } from '@/modules/reservation/domain/repositories/reservation.repository.port'

describe('Modificar una reserva (C.P-09)', () => {
  let useCase: UpdateReservationUseCase
  let existsByIdMock: jest.Mock
  let updateReservationMock: jest.Mock

  const updateDto = (overrides: Partial<UpdateReservationDto> = {}): UpdateReservationDto => ({
    startDate: '2026-08-20',
    endDate: '2026-08-25',
    persons: 3,
    clientName: 'Cliente Actualizado',
    ...overrides,
  })

  beforeEach(() => {
    existsByIdMock = jest.fn()
    updateReservationMock = jest.fn()

    const reservationRepository = {
      existsById: existsByIdMock,
      updateReservation: updateReservationMock,
    } as unknown as jest.Mocked<ReservationRepositoryPort>

    useCase = new UpdateReservationUseCase(reservationRepository)
  })

  it('actualiza las nuevas fechas y datos de una reserva existente', async () => {
    const updated = buildReservation({
      id: 10,
      startDate: new Date('2026-08-20T00:00:00.000Z'),
      endDate: new Date('2026-08-25T00:00:00.000Z'),
      persons: 3,
    })
    existsByIdMock.mockResolvedValue(true)
    updateReservationMock.mockResolvedValue(updated)

    const dto = updateDto()
    const result = await useCase.execute(10, dto)

    expect(existsByIdMock).toHaveBeenCalledWith(10)
    expect(updateReservationMock).toHaveBeenCalledWith(10, dto)
    expect(result).toBe(updated)
    expect(result.startDate).toEqual(new Date('2026-08-20T00:00:00.000Z'))
  })

  it('rechaza la modificación cuando la reserva no existe', async () => {
    existsByIdMock.mockResolvedValue(false)

    await expect(useCase.execute(999, updateDto())).rejects.toBeInstanceOf(NotFoundException)
    expect(updateReservationMock).not.toHaveBeenCalled()
  })
})
