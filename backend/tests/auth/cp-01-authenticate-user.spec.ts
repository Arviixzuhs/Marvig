import * as bcrypt from 'bcrypt'
import { UserRole } from '@/common/enums/user-role.enum'
import { LoginDto } from '@/modules/auth/dto/login.dto'
import { AuthService } from '@/modules/auth/auth.service'
import { EmailService } from '@/common/utils/mail-sender.util'
import { PrismaService } from '@/prisma/prisma.service'
import { HttpException, HttpStatus } from '@nestjs/common'
import { ValidateVarificationCodeUseCase } from '@/modules/verificationCode/application/usecases/validate-verification-code.usecase'

const TEST_SECRET = 'test-secret-key'
const VALID_PASSWORD = 'Clave123*'
const ADMIN_EMAIL = 'admin@marvig.com'

interface AuthUserRecord {
  id: number
  name: string
  lastName: string
  email: string
  role: UserRole
  password: string | null
  avatar: string | null
  phone: string | null
  hasPassword: boolean
}

const buildAuthUserRecord = (overrides: Partial<AuthUserRecord> = {}): AuthUserRecord => ({
  id: 1,
  name: 'Admin',
  lastName: 'Marvig',
  email: ADMIN_EMAIL,
  role: UserRole.ADMIN,
  password: null,
  avatar: null,
  phone: null,
  hasPassword: true,
  ...overrides,
})

describe('C.P-01 - Autenticar usuario', () => {
  let service: AuthService
  let findUniqueMock: jest.Mock

  const loginDto = (overrides: Partial<LoginDto> = {}): LoginDto => ({
    email: ADMIN_EMAIL,
    password: VALID_PASSWORD,
    ...overrides,
  })

  beforeAll(() => {
    process.env.SECRET_KEY = TEST_SECRET
  })

  beforeEach(() => {
    findUniqueMock = jest.fn()

    const prisma = {
      user: { findUnique: findUniqueMock },
    } as unknown as PrismaService

    const validateCodeUseCase = {
      execute: jest.fn(),
    } as unknown as ValidateVarificationCodeUseCase

    const emailService = {
      sendSingleEmail: jest.fn(),
    } as unknown as EmailService

    service = new AuthService(prisma, validateCodeUseCase, emailService)
  })

  it('autentica al usuario con credenciales correctas y devuelve un token', async () => {
    const hashedPassword = await bcrypt.hash(VALID_PASSWORD, 10)
    findUniqueMock.mockResolvedValue(buildAuthUserRecord({ password: hashedPassword }))

    const result = await service.userLogin(loginDto())

    expect(findUniqueMock).toHaveBeenCalledWith({ where: { email: ADMIN_EMAIL } })
    expect(result.user.email).toBe(ADMIN_EMAIL)
    expect(result.user.role).toBe(UserRole.ADMIN)
    expect(typeof result.token).toBe('string')
    expect(result.token.length).toBeGreaterThan(0)
  })

  it('rechaza el inicio de sesión cuando el correo no está registrado', async () => {
    findUniqueMock.mockResolvedValue(null)

    await expect(service.userLogin(loginDto())).rejects.toBeInstanceOf(HttpException)
    await expect(service.userLogin(loginDto())).rejects.toMatchObject({
      status: HttpStatus.NOT_FOUND,
    })
  })

  it('rechaza el inicio de sesión cuando la contraseña es incorrecta', async () => {
    const hashedPassword = await bcrypt.hash(VALID_PASSWORD, 10)
    findUniqueMock.mockResolvedValue(buildAuthUserRecord({ password: hashedPassword }))

    await expect(
      service.userLogin(loginDto({ password: 'ClaveIncorrecta*' })),
    ).rejects.toMatchObject({ status: HttpStatus.UNAUTHORIZED })
  })

  it('rechaza usuarios autenticados con Google que no tienen contraseña local', async () => {
    findUniqueMock.mockResolvedValue(buildAuthUserRecord({ password: null }))

    await expect(service.userLogin(loginDto())).rejects.toMatchObject({
      status: HttpStatus.UNAUTHORIZED,
    })
  })

  it('el token emitido contiene el identificador y rol del usuario', async () => {
    const hashedPassword = await bcrypt.hash(VALID_PASSWORD, 10)
    findUniqueMock.mockResolvedValue(
      buildAuthUserRecord({ id: 42, role: UserRole.ADMIN, password: hashedPassword }),
    )

    const { token } = await service.userLogin(loginDto())
    const payload = service.validateToken<{ userId: number; role: UserRole }>(token)

    expect(payload.userId).toBe(42)
    expect(payload.role).toBe(UserRole.ADMIN)
  })
})
