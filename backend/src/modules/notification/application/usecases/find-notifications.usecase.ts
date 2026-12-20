import { NotificationPage } from '@/modules/notification/application/dto/notification-page.dto'
import { UserRepositoryPort } from '@/modules/user/domain/repositories/user.repository.port'
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common'
import { NotificationFilterDto } from '@/modules/notification/application/dto/notification-filter.dto'
import { NotificationRepositoryPort } from '@/modules/notification/domain/repositories/notification.repository.port'

@Injectable()
export class FindNotificationsUseCase {
  constructor(
    @Inject('NotificationRepository')
    private readonly notificationRepository: NotificationRepositoryPort,
    @Inject('UserRepository')
    private readonly userRepository: UserRepositoryPort,
  ) {}

  async execute(filters: NotificationFilterDto, userId: number): Promise<NotificationPage> {
    const user = await this.userRepository.findUser(userId)
    if (!user) throw new UnauthorizedException('El usuario autenticado ya no existe.')

    return this.notificationRepository.findNotifications(filters, userId, user.role)
  }
}
