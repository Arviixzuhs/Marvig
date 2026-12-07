import { UserRole } from '@/common/enums/user-role.enum'
import { RentalType } from '@/modules/reservation/domain/enums/rental-type.enum'
import { EmailService } from '@/common/utils/mail-sender.util'
import { PaymentMethod } from '@/modules/payment/domain/enums/payment-method.enum'
import { PaymentStatus } from '@/modules/payment/domain/enums/payment-status.enum'
import { ReservationStatus } from '@/modules/reservation/domain/enums/reservation-status.enum'
import { UserRepositoryPort } from '@/modules/user/domain/repositories/user.repository.port'
import { ApartmentStatusEnum } from '@/modules/apartment/domain/enums/apartment-status.enum'
import { SeasonRepositoryPort } from '@/modules/season/domain/repositories/season.repository.port'
import { CreateReservationDto } from '@/modules/reservation/application/dto/create-reservation.dto'
import { ApartmentRepositoryPort } from '@/modules/apartment/domain/repositories/apartment.repository.port'
import { CreateReservationUseCase } from '@/modules/reservation/application/usecases/create-reservation.usecase'
import { ReservationRepositoryPort } from '@/modules/reservation/domain/repositories/reservation.repository.port'
import { ApartmentNotAvailableError } from '@/common/errors/apartment-not-available.error'
import { ConcurrentReservationError } from '@/common/errors/concurrent-reservation.error'
import { buildApartment, buildReservation, buildUser } from '../support/factories'
import {
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common'

const APARTMENT_PRICE_PER_DAY = 50
const RESERVATION_TOTAL = 200

describe('C.P-07 - Control anti-sobreventa (overbooking)', () => {
  let useCase: CreateReservationUseCase
  let findUserMock: jest.Mock
  let findApartmentsMock: jest.Mock
  let findOverlappingSeasonsMock: jest.Mock
  let createReservationWithRelationsMock: jest.Mock
  let sendEmailMock: jest.Mock

  const reservationDto = (overrides: Partial<CreateReservationDto> = {}): CreateReservationDto => ({
    type: RentalType.DAILY,
    status: ReservationStatus.PENDING,
    startDate: '2026-06-15',
    endDate: '2026-06-19',
    persons: 4,
    totalPrice: RESERVATION_TOTAL,
    clientName: 'Cliente Prueba',
    clientEmail: 'cliente@marvig.com',
    apartmentIds: [1],
    payment: {
      method: PaymentMethod.PAGO_MOVIL,
      reference: 'REF-0001',
      description: 'Pago móvil confirmado',
      date: new Date('2026-06-10T00:00:00.000Z'),
    },
    ...overrides,
  })

  const mockAvailableApartment = () => {
    const apartment = buildApartment({
      id: 1,
      number: 'A-101',
      status: ApartmentStatusEnum.AVAILABLE,
      pricePerDay: APARTMENT_PRICE_PER_DAY,
    })
    findApartmentsMock.mockResolvedValue({
      content: [apartment],
      totalItems: 1,
      totalPages: 1,
      currentPage: 1,
      rowsPerPage: 1,
    })
    findOverlappingSeasonsMock.mockResolvedValue([])
  }

  beforeEach(() => {
    process.env.CLIENT_ORIGIN = 'http://localhost:5173'

    findUserMock = jest.fn().mockResolvedValue(buildUser({ role: UserRole.USER }))
    findApartmentsMock = jest.fn()
    findOverlappingSeasonsMock = jest.fn()
    createReservationWithRelationsMock = jest.fn()
    sendEmailMock = jest.fn()

    const reservationRepository = {
      createReservationWithRelations: createReservationWithRelationsMock,
    } as unknown as jest.Mocked<ReservationRepositoryPort>

    const apartmentRepository = {
      findApartments: findApartmentsMock,
    } as unknown as jest.Mocked<ApartmentRepositoryPort>

    const userRepository = {
      findUser: findUserMock,
    } as unknown as jest.Mocked<UserRepositoryPort>

    const seasonRepository = {
      findOverlappingSeasons: findOverlappingSeasonsMock,
    } as unknown as jest.Mocked<SeasonRepositoryPort>

    const emailService = {
      sendSingleEmail: sendEmailMock,
    } as unknown as EmailService

    useCase = new CreateReservationUseCase(
      reservationRepository,
      apartmentRepository,
      userRepository,
      seasonRepository,
      emailService,
    )
  })

  it('crea la reserva cuando las fechas no se solapan con otra confirmada', async () => {
    mockAvailableApartment()
    createReservationWithRelationsMock.mockResolvedValue(buildReservation())

    const result = await useCase.execute(reservationDto(), 1)

    expect(createReservationWithRelationsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 1,
        reservation: expect.objectContaining({
          totalPrice: RESERVATION_TOTAL,
          status: ReservationStatus.PENDING,
        }),
        payment: expect.objectContaining({
          amount: RESERVATION_TOTAL,
          status: PaymentStatus.PENDING,
          method: PaymentMethod.PAGO_MOVIL,
        }),
      }),
    )
    expect(result).toBeDefined()
    expect(sendEmailMock).toHaveBeenCalled()
  })

  it('rechaza con 409 cuando las fechas se solapan con una reserva existente', async () => {
    mockAvailableApartment()
    createReservationWithRelationsMock.mockRejectedValue(new ApartmentNotAvailableError())

    const attempt = useCase.execute(reservationDto(), 1)

    await expect(attempt).rejects.toBeInstanceOf(ConflictException)
    await expect(attempt).rejects.toMatchObject({ status: 409 })
  })

  it('rechaza con 409 cuando otra reserva se procesa en paralelo', async () => {
    mockAvailableApartment()
    createReservationWithRelationsMock.mockRejectedValue(new ConcurrentReservationError())

    await expect(useCase.execute(reservationDto(), 1)).rejects.toBeInstanceOf(ConflictException)
  })

  it('rechaza apartamentos en mantenimiento antes de crear la reserva', async () => {
    const apartment = buildApartment({
      id: 1,
      status: ApartmentStatusEnum.MAINTENANCE,
      pricePerDay: APARTMENT_PRICE_PER_DAY,
    })
    findApartmentsMock.mockResolvedValue({
      content: [apartment],
      totalItems: 1,
      totalPages: 1,
      currentPage: 1,
      rowsPerPage: 1,
    })
    findOverlappingSeasonsMock.mockResolvedValue([])

    await expect(useCase.execute(reservationDto(), 1)).rejects.toBeInstanceOf(ConflictException)
    expect(createReservationWithRelationsMock).not.toHaveBeenCalled()
  })

  it('rechaza cuando el total enviado no coincide con el calculado por el servidor', async () => {
    mockAvailableApartment()

    await expect(
      useCase.execute(reservationDto({ totalPrice: 999 }), 1),
    ).rejects.toBeInstanceOf(BadRequestException)
    expect(createReservationWithRelationsMock).not.toHaveBeenCalled()
  })

  it('rechaza rangos de fechas inválidos (entrada posterior a la salida)', async () => {
    await expect(
      useCase.execute(
        reservationDto({ startDate: '2026-06-20', endDate: '2026-06-15' }),
        1,
      ),
    ).rejects.toBeInstanceOf(BadRequestException)
    expect(findApartmentsMock).not.toHaveBeenCalled()
  })

  it('rechaza cuando el usuario no existe', async () => {
    findUserMock.mockResolvedValue(null)

    await expect(useCase.execute(reservationDto(), 999)).rejects.toBeInstanceOf(
      NotFoundException,
    )
  })

  it('rechaza cuando algún apartamento de la solicitud no existe', async () => {
    findApartmentsMock.mockResolvedValue({
      content: [],
      totalItems: 0,
      totalPages: 0,
      currentPage: 1,
      rowsPerPage: 1,
    })

    await expect(useCase.execute(reservationDto(), 1)).rejects.toBeInstanceOf(NotFoundException)
  })
})
