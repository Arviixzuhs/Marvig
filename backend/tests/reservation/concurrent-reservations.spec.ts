import { UserRole } from '@/common/enums/user-role.enum'
import { RentalType } from '@/modules/reservation/domain/enums/rental-type.enum'
import { EmailService } from '@/common/utils/mail-sender.util'
import { PaymentMethod } from '@/modules/payment/domain/enums/payment-method.enum'
import { ConflictException } from '@nestjs/common'
import { ReservationStatus } from '@/modules/reservation/domain/enums/reservation-status.enum'
import { UserRepositoryPort } from '@/modules/user/domain/repositories/user.repository.port'
import { ApartmentStatusEnum } from '@/modules/apartment/domain/enums/apartment-status.enum'
import { SeasonRepositoryPort } from '@/modules/season/domain/repositories/season.repository.port'
import { CreateReservationDto } from '@/modules/reservation/application/dto/create-reservation.dto'
import { ApartmentRepositoryPort } from '@/modules/apartment/domain/repositories/apartment.repository.port'
import { CreateReservationUseCase } from '@/modules/reservation/application/usecases/create-reservation.usecase'
import { ReservationRepositoryPort } from '@/modules/reservation/domain/repositories/reservation.repository.port'
import { ApartmentNotAvailableError } from '@/common/errors/apartment-not-available.error'
import { buildApartment, buildReservation, buildUser } from '../support/factories'

describe('Control de concurrencia en reservas (C.P-11)', () => {
  let useCase: CreateReservationUseCase
  let findApartmentsMock: jest.Mock
  let findOverlappingSeasonsMock: jest.Mock
  let createReservationWithRelationsMock: jest.Mock

  const reservationDto = (): CreateReservationDto => ({
    type: RentalType.DAILY,
    status: ReservationStatus.PENDING,
    startDate: '2026-09-10',
    endDate: '2026-09-15',
    persons: 2,
    totalPrice: 250,
    clientName: 'Cliente Prueba',
    clientEmail: 'cliente@marvig.com',
    apartmentIds: [1],
    payment: {
      method: PaymentMethod.PAGO_MOVIL,
      reference: 'REF-0001',
      description: 'Pago móvil confirmado',
      date: new Date('2026-09-01T00:00:00.000Z'),
    },
  })

  beforeEach(() => {
    process.env.CLIENT_ORIGIN = 'http://localhost:5173'

    findApartmentsMock = jest.fn().mockResolvedValue({
      content: [
        buildApartment({
          id: 1,
          number: 'A-101',
          status: ApartmentStatusEnum.AVAILABLE,
          pricePerDay: 50,
        }),
      ],
      totalItems: 1,
      totalPages: 1,
      currentPage: 1,
      rowsPerPage: 1,
    })
    findOverlappingSeasonsMock = jest.fn().mockResolvedValue([])
    createReservationWithRelationsMock = jest.fn()

    const reservationRepository = {
      createReservationWithRelations: createReservationWithRelationsMock,
    } as unknown as jest.Mocked<ReservationRepositoryPort>

    const apartmentRepository = {
      findApartments: findApartmentsMock,
    } as unknown as jest.Mocked<ApartmentRepositoryPort>

    const userRepository = {
      findUser: jest.fn().mockImplementation((id: number) =>
        Promise.resolve(buildUser({ id, role: UserRole.USER })),
      ),
    } as unknown as jest.Mocked<UserRepositoryPort>

    const seasonRepository = {
      findOverlappingSeasons: findOverlappingSeasonsMock,
    } as unknown as jest.Mocked<SeasonRepositoryPort>

    const emailService = {
      sendSingleEmail: jest.fn(),
    } as unknown as EmailService

    useCase = new CreateReservationUseCase(
      reservationRepository,
      apartmentRepository,
      userRepository,
      seasonRepository,
      emailService,
    )
  })

  it('confirma únicamente una reserva cuando dos usuarios solicitan el mismo apartamento y fechas', async () => {
    let attempts = 0
    createReservationWithRelationsMock.mockImplementation(() => {
      attempts += 1
      if (attempts === 1) {
        return Promise.resolve(buildReservation({ id: 10, status: ReservationStatus.PENDING }))
      }
      return Promise.reject(new ApartmentNotAvailableError())
    })

    const results = await Promise.allSettled([
      useCase.execute(reservationDto(), 1),
      useCase.execute(reservationDto(), 2),
    ])

    const fulfilled = results.filter((r) => r.status === 'fulfilled')
    const rejected = results.filter((r) => r.status === 'rejected')

    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(ConflictException)
    expect(createReservationWithRelationsMock).toHaveBeenCalledTimes(2)
  })
})
