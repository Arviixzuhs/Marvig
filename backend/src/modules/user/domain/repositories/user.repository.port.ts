import { UserDto } from '@/modules/user/application/dto/user.dto'
import { UserModel } from '@/modules/user/domain/models/user.model'
import { UserPageDto } from '@/modules/user/application/dto/user-page.dto'
import { UserFilterDto } from '@/modules/user/application/dto/user-filter.dto'
import { UpdateUserDto } from '@/modules/user/application/dto/update-user.dto'

export interface UserRepositoryPort {
  findUser(userId: number): Promise<UserModel | null>
  findUsers(filters: UserFilterDto): Promise<UserPageDto>
  createUser(user: UserDto): Promise<UserModel>
  deleteUser(userId: number): Promise<void>
  existsById(userId: number): Promise<boolean>
  updateUser(userId: number, newData: UpdateUserDto): Promise<UserModel>
  getPasswordHash(userId: number): Promise<string | null>
  updatePassword(userId: number, passwordHash: string): Promise<void>
}
