import { UserRole } from '@/common/enums/user-role.enum'
import { Reflector } from '@nestjs/core'
import { ExecutionContext, ForbiddenException } from '@nestjs/common'
import { UserRepositoryPort } from '@/modules/user/domain/repositories/user.repository.port'
import { PermissionGuard } from '@/common/guards/permission.guard'
import { buildUser } from '../support/factories'

describe('PermissionGuard', () => {
  it('checks required roles against the current user from the repository', async () => {
    const userRepository = {
      findUser: jest.fn().mockResolvedValue(buildUser({ role: UserRole.USER })),
    } as unknown as jest.Mocked<UserRepositoryPort>
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(UserRole.ADMIN),
    } as unknown as Reflector
    const guard = new PermissionGuard(userRepository, reflector)
    const request = { user: { userId: 7, role: UserRole.ADMIN } }
    const context = {
      getType: () => 'http',
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: jest.fn(),
      getClass: jest.fn(),
    } as unknown as ExecutionContext

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException)
    expect(userRepository.findUser).toHaveBeenCalledWith(7)
  })
})
