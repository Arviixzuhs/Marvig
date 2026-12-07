import { ApartmentStatusEnum } from '@/modules/apartment/domain/enums/apartment-status.enum'
import { SeasonRepositoryPort } from '@/modules/season/domain/repositories/season.repository.port'
import { ApartmentRepositoryPort } from '@/modules/apartment/domain/repositories/apartment.repository.port'
import { CalculateReservationTotalDto } from '@/modules/reservation/application/dto/calculate-reservation-total.dto'
import { CalculateReservationTotalUseCase } from '@/modules/reservation/application/usecases/calculate-reservation-total.usecase'
import { BadRequestException, NotFoundException } from '@nestjs/common'
import {
  buildSeason,
  buildApartment,
  buildPromotion,
} from '../support/factories'

const BASE_TOTAL = 200

describe('C.P-08 - Cotización de tarifas dinámicas y promociones', () => {
  let useCase: CalculateReservationTotalUseCase
  let findApartmentsMock: jest.Mock
  let findOverlappingSeasonsMock: jest.Mock

  const quoteDto = (overrides: Partial<CalculateReservationTotalDto> = {}): CalculateReservationTotalDto => ({
    apartmentIds: [1],
    startDate: '2026-06-15',
    endDate: '2026-06-19',
    ...overrides,
  })

  const mockApartments = (apartments = [buildApartment({ pricePerDay: 50 })]) => {
    findApartmentsMock.mockResolvedValue({
      content: apartments,
      totalItems: apartments.length,
      totalPages: 1,
      currentPage: 1,
      rowsPerPage: apartments.length,
    })
  }

  beforeEach(() => {
    findApartmentsMock = jest.fn()
    findOverlappingSeasonsMock = jest.fn().mockResolvedValue([])

    const apartmentRepository = {
      findApartments: findApartmentsMock,
    } as unknown as jest.Mocked<ApartmentRepositoryPort>

    const seasonRepository = {
      findOverlappingSeasons: findOverlappingSeasonsMock,
    } as unknown as jest.Mocked<SeasonRepositoryPort>

    useCase = new CalculateReservationTotalUseCase(apartmentRepository, seasonRepository)
  })

  it('cotiza 4 noches a tarifa base de $50 sin descuentos: total $200', async () => {
    mockApartments()

    const total = await useCase.execute(quoteDto())

    expect(total).toBe(BASE_TOTAL)
  })

  it('aplica una promoción del 10%: subtotal $200, descuento $20, total $180', async () => {
    mockApartments([
      buildApartment({
        pricePerDay: 50,
        status: ApartmentStatusEnum.AVAILABLE,
        promotion: buildPromotion({ name: 'PROMO10', value: 10 }),
      }),
    ])

    const total = await useCase.execute(quoteDto())

    expect(total).toBe(180)
  })

  it('aplica el ajuste porcentual de una temporada alta sobre la tarifa base', async () => {
    mockApartments()
    findOverlappingSeasonsMock.mockResolvedValue([
      buildSeason({
        name: 'Temporada alta',
        value: 20,
        startDate: new Date('2026-06-01T00:00:00.000Z'),
        endDate: new Date('2026-06-30T00:00:00.000Z'),
      }),
    ])

    const total = await useCase.execute(quoteDto())

    expect(total).toBe(240)
  })

  it('combina temporada y promoción: $60 - 10% = $54 por noche, total $216', async () => {
    mockApartments([
      buildApartment({
        pricePerDay: 50,
        promotion: buildPromotion({ name: 'PROMO10', value: 10 }),
      }),
    ])

    findOverlappingSeasonsMock.mockResolvedValue([
      buildSeason({ value: 20 }),
    ])

    const total = await useCase.execute(quoteDto())

    expect(total).toBe(216)
  })

  it('rechaza rangos de fechas inválidos', async () => {
    await expect(
      useCase.execute(quoteDto({ startDate: '2026-06-19', endDate: '2026-06-15' })),
    ).rejects.toBeInstanceOf(BadRequestException)
    expect(findApartmentsMock).not.toHaveBeenCalled()
  })

  it('rechaza cuando algún apartamento no existe', async () => {
    findApartmentsMock.mockResolvedValue({
      content: [],
      totalItems: 0,
      totalPages: 0,
      currentPage: 1,
      rowsPerPage: 1,
    })

    await expect(useCase.execute(quoteDto())).rejects.toBeInstanceOf(NotFoundException)
  })
})
