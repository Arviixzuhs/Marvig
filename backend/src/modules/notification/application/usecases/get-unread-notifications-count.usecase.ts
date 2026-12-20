import { UserRepositoryPort } from '@/modules/user/domain/repositories/user.repository.port'
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common'
import { NotificationRepositoryPort } from '@/modules/notification/domain/repositories/notification.repository.port'

@Injectable()
export class GetUnreadNotificationsCountUseCase {
  constructor(
    @Inject('NotificationRepository')
    private readonly notificationRepository: NotificationRepositoryPort,
    @Inject('UserRepository')
    private readonly userRepository: UserRepositoryPort,
  ) {}

  async execute(userId: number): Promise<number> {
    const user = await this.userRepository.findUser(userId)
    if (!user) throw new UnauthorizedException('El usuario autenticado ya no existe.')

    return this.notificationRepository.getUnreadNotificationsCount(userId, user.role)
  }
}
