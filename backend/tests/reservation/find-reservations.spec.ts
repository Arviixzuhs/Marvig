import { buildUser } from '../support/factories'
import { UserRole } from '@/common/enums/user-role.enum'
import { ForbiddenException } from '@nestjs/common'
import { ReservationFilterDto } from '@/modules/reservation/application/dto/reservation-filter.dto'
import { UserRepositoryPort } from '@/modules/user/domain/repositories/user.repository.port'
import { ReservationRepositoryPort } from '@/modules/reservation/domain/repositories/reservation.repository.port'
import { FindReservationsUseCase } from '@/modules/reservation/application/usecases/find-reservations.usecase'

describe('FindReservationsUseCase', () => {
  it('uses the role from the user repository instead of the token claim', async () => {
    const userRepository = {
      findUser: jest.fn().mockResolvedValue(buildUser({ role: UserRole.USER })),
    } as unknown as jest.Mocked<UserRepositoryPort>
    const findReservationsMock = jest.fn()
    const reservationRepository = {
      findReservations: findReservationsMock,
    } as unknown as jest.Mocked<ReservationRepositoryPort>
    const useCase = new FindReservationsUseCase(reservationRepository, userRepository)
    const filters = new ReservationFilterDto()
    filters.userId = 99
    const tokenUser = { userId: 7, sid: 'session-id', role: UserRole.ADMIN }

    await expect(useCase.execute(filters, tokenUser)).rejects.toBeInstanceOf(ForbiddenException)

    expect(userRepository.findUser).toHaveBeenCalledWith(7)
    expect(findReservationsMock).not.toHaveBeenCalled()
  })
})
