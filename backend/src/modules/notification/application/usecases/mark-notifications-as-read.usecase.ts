import { UserRepositoryPort } from '@/modules/user/domain/repositories/user.repository.port'
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common'
import { NotificationRepositoryPort } from '@/modules/notification/domain/repositories/notification.repository.port'

@Injectable()
export class MarkNotificationsAsReadUseCase {
  constructor(
    @Inject('NotificationRepository')
    private readonly notificationRepository: NotificationRepositoryPort,
    @Inject('UserRepository')
    private readonly userRepository: UserRepositoryPort,
  ) {}

  async execute(userId: number): Promise<void> {
    const user = await this.userRepository.findUser(userId)
    if (!user) throw new UnauthorizedException('El usuario autenticado ya no existe.')

    await this.notificationRepository.markNotificationsAsRead(userId, user.role)
  }
}
