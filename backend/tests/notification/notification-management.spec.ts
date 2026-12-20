import { UserRole } from '@/common/enums/user-role.enum'
import { buildNotification, buildUser } from '../support/factories'
import { NotificationFilterDto } from '@/modules/notification/application/dto/notification-filter.dto'
import { NotificationRepositoryPort } from '@/modules/notification/domain/repositories/notification.repository.port'
import { UserRepositoryPort } from '@/modules/user/domain/repositories/user.repository.port'
import { FindNotificationsUseCase } from '@/modules/notification/application/usecases/find-notifications.usecase'
import { MarkNotificationsAsReadUseCase } from '@/modules/notification/application/usecases/mark-notifications-as-read.usecase'
import { GetUnreadNotificationsCountUseCase } from '@/modules/notification/application/usecases/get-unread-notifications-count.usecase'

const buildPage = (notifications = [buildNotification()]) => ({
  content: notifications,
  totalItems: notifications.length,
  totalPages: 1,
  currentPage: 1,
  rowsPerPage: notifications.length,
})

describe('Gestión de notificaciones (C.P-12)', () => {
  describe('FindNotificationsUseCase', () => {
    it('devuelve las notificaciones del usuario según su rol', async () => {
      const findNotificationsMock = jest.fn().mockResolvedValue(buildPage())
      const repository = {
        findNotifications: findNotificationsMock,
      } as unknown as jest.Mocked<NotificationRepositoryPort>
      const userRepository = {
        findUser: jest.fn().mockResolvedValue(buildUser({ role: UserRole.ADMIN })),
      } as unknown as jest.Mocked<UserRepositoryPort>
      const useCase = new FindNotificationsUseCase(repository, userRepository)

      const filters = new NotificationFilterDto()
      const result = await useCase.execute(filters, 7)

      expect(userRepository.findUser).toHaveBeenCalledWith(7)
      expect(findNotificationsMock).toHaveBeenCalledWith(filters, 7, UserRole.ADMIN)
      expect(result.content).toHaveLength(1)
    })
  })

  describe('MarkNotificationsAsReadUseCase', () => {
    it('marca como leídas las notificaciones del usuario', async () => {
      const markNotificationsAsReadMock = jest.fn().mockResolvedValue(undefined)
      const repository = {
        markNotificationsAsRead: markNotificationsAsReadMock,
      } as unknown as jest.Mocked<NotificationRepositoryPort>
      const userRepository = {
        findUser: jest.fn().mockResolvedValue(buildUser({ role: UserRole.ADMIN })),
      } as unknown as jest.Mocked<UserRepositoryPort>
      const useCase = new MarkNotificationsAsReadUseCase(repository, userRepository)

      await useCase.execute(7)

      expect(userRepository.findUser).toHaveBeenCalledWith(7)
      expect(markNotificationsAsReadMock).toHaveBeenCalledWith(7, UserRole.ADMIN)
    })
  })

  describe('GetUnreadNotificationsCountUseCase', () => {
    it('devuelve el conteo de notificaciones no leídas', async () => {
      const getUnreadNotificationsCountMock = jest.fn().mockResolvedValue(3)
      const repository = {
        getUnreadNotificationsCount: getUnreadNotificationsCountMock,
      } as unknown as jest.Mocked<NotificationRepositoryPort>
      const userRepository = {
        findUser: jest.fn().mockResolvedValue(buildUser({ role: UserRole.USER })),
      } as unknown as jest.Mocked<UserRepositoryPort>
      const useCase = new GetUnreadNotificationsCountUseCase(repository, userRepository)

      const result = await useCase.execute(7)

      expect(userRepository.findUser).toHaveBeenCalledWith(7)
      expect(getUnreadNotificationsCountMock).toHaveBeenCalledWith(7, UserRole.USER)
      expect(result).toBe(3)
    })
  })
})
