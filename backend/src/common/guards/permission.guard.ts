import { UserRole } from '../enums/user-role.enum'
import { Reflector } from '@nestjs/core'
import { GqlExecutionContext } from '@nestjs/graphql'
import { UserRepositoryPort } from '@/modules/user/domain/repositories/user.repository.port'
import {
  Inject,
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common'

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    @Inject('UserRepository')
    private readonly userRepository: UserRepositoryPort,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isGraphQL = context.getType<string>() === 'graphql'
    const req = isGraphQL
      ? GqlExecutionContext.create(context).getContext().req
      : context.switchToHttp().getRequest()

    if (!req) return true
    const currentUser = req.user

    const requiredRole = this.reflector.getAllAndOverride<UserRole>('role', [
      context.getHandler(),
      context.getClass(),
    ])

    if (!requiredRole) return true

    if (!currentUser) throw new ForbiddenException('No se encontró al usuario en la solicitud.')

    const user = await this.userRepository.findUser(currentUser.userId)

    if (!user || user.role !== requiredRole) {
      throw new ForbiddenException(`Acceso denegado. Se requiere el rol ${requiredRole}.`)
    }

    return true
  }
}
