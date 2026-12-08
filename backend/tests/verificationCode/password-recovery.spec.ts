import { createHash } from 'crypto'
import { EmailService } from '@/common/utils/mail-sender.util'
import { VerificationCodeType } from '@/modules/verificationCode/domain/enums/verificationCode.enum'
import { buildVerificationCode } from '../support/factories'
import { CreateVarificationCodeUseCase } from '@/modules/verificationCode/application/usecases/create-verification-code.usecase'
import { VerificationCodeRepositoryPort } from '@/modules/verificationCode/domain/repositories/verificationCode.repository.port'
import { ValidateVarificationCodeUseCase } from '@/modules/verificationCode/application/usecases/validate-verification-code.usecase'
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common'

const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex')

const SIX_HOURS_MS = 6 * 60 * 60 * 1000
const FIVE_MINUTES_MS = 5 * 60 * 1000
const TEN_MINUTES_MS = 10 * 60 * 1000

describe('Recuperación de contraseña (C.P-14)', () => {
  describe('CreateVarificationCodeUseCase', () => {
    let findLastestMock: jest.Mock
    let createMock: jest.Mock
    let sendSingleEmailMock: jest.Mock
    let useCase: CreateVarificationCodeUseCase

    beforeEach(() => {
      findLastestMock = jest.fn()
      createMock = jest.fn()
      sendSingleEmailMock = jest.fn()

      const repository = {
        findLastest: findLastestMock,
        create: createMock,
      } as unknown as jest.Mocked<VerificationCodeRepositoryPort>

      const emailService = {
        sendSingleEmail: sendSingleEmailMock,
      } as unknown as EmailService

      useCase = new CreateVarificationCodeUseCase(repository, emailService)
    })

    it('genera un código hasheado con expiración de 5 minutos y lo envía por correo', async () => {
      findLastestMock.mockResolvedValue(
        buildVerificationCode({ nextAllowedAt: new Date(Date.now() - 1000) }),
      )

      await useCase.execute(VerificationCodeType.PASSWORD_RESET, 'admin@marvig.com')

      expect(createMock).toHaveBeenCalledTimes(1)
      const [, type, hashedCode, expiresAt, nextAllowedAt] = createMock.mock.calls[0]
      expect(type).toBe(VerificationCodeType.PASSWORD_RESET)
      expect(hashedCode).toMatch(/^[a-f0-9]{64}$/)
      expect(nextAllowedAt.getTime() - expiresAt.getTime()).toBe(SIX_HOURS_MS - FIVE_MINUTES_MS)

      expect(sendSingleEmailMock).toHaveBeenCalledTimes(1)
      const email = sendSingleEmailMock.mock.calls[0][0]
      expect(email.to).toBe('admin@marvig.com')
      expect(email.subject).toContain('Restablecimiento de Contraseña')

      const rawCode = email.content.match(/(\d{5})/)?.[1]
      expect(rawCode).toBeDefined()
      expect(sha256(rawCode)).toBe(hashedCode)
    })

    it('usa una expiración de 10 minutos para la verificación de correo', async () => {
      findLastestMock.mockResolvedValue(
        buildVerificationCode({
          type: VerificationCodeType.VERIFY_EMAIL,
          nextAllowedAt: new Date(Date.now() - 1000),
        }),
      )

      await useCase.execute(VerificationCodeType.VERIFY_EMAIL, 'user@marvig.com')

      const [, , , expiresAt, nextAllowedAt] = createMock.mock.calls[0]
      expect(nextAllowedAt.getTime() - expiresAt.getTime()).toBe(SIX_HOURS_MS - TEN_MINUTES_MS)
      expect(sendSingleEmailMock.mock.calls[0][0].subject).toContain('Confirmación de Correo')
    })

    it('rechaza una nueva solicitud si aún no transcurre el tiempo mínimo entre códigos', async () => {
      findLastestMock.mockResolvedValue(
        buildVerificationCode({ nextAllowedAt: new Date(Date.now() + 60 * 60 * 1000) }),
      )

      await expect(
        useCase.execute(VerificationCodeType.PASSWORD_RESET, 'admin@marvig.com'),
      ).rejects.toBeInstanceOf(ConflictException)
      expect(createMock).not.toHaveBeenCalled()
      expect(sendSingleEmailMock).not.toHaveBeenCalled()
    })
  })

  describe('ValidateVarificationCodeUseCase', () => {
    let findLastestMock: jest.Mock
    let updateMock: jest.Mock
    let useCase: ValidateVarificationCodeUseCase

    const validCode = () =>
      buildVerificationCode({
        code: sha256('12345'),
        expiresAt: new Date(Date.now() + FIVE_MINUTES_MS),
      })

    beforeEach(() => {
      findLastestMock = jest.fn()
      updateMock = jest.fn().mockResolvedValue(buildVerificationCode())

      const repository = {
        findLastest: findLastestMock,
        update: updateMock,
      } as unknown as jest.Mocked<VerificationCodeRepositoryPort>

      useCase = new ValidateVarificationCodeUseCase(repository)
    })

    it('rechaza cuando no existe un código para el correo', async () => {
      findLastestMock.mockResolvedValue(null)

      await expect(
        useCase.execute('12345', VerificationCodeType.PASSWORD_RESET, 'admin@marvig.com'),
      ).rejects.toBeInstanceOf(NotFoundException)
    })

    it('rechaza cuando se superó el número máximo de intentos', async () => {
      const code = validCode()
      code.attempts = 3
      findLastestMock.mockResolvedValue(code)

      await expect(
        useCase.execute('12345', VerificationCodeType.PASSWORD_RESET, 'admin@marvig.com'),
      ).rejects.toBeInstanceOf(BadRequestException)
      expect(updateMock).not.toHaveBeenCalled()
    })

    it('rechaza un código ya utilizado', async () => {
      const code = validCode()
      code.isUsed = true
      findLastestMock.mockResolvedValue(code)

      await expect(
        useCase.execute('12345', VerificationCodeType.PASSWORD_RESET, 'admin@marvig.com'),
      ).rejects.toBeInstanceOf(BadRequestException)
    })

    it('rechaza un código expirado', async () => {
      const code = validCode()
      code.expiresAt = new Date(Date.now() - 1000)
      findLastestMock.mockResolvedValue(code)

      await expect(
        useCase.execute('12345', VerificationCodeType.PASSWORD_RESET, 'admin@marvig.com'),
      ).rejects.toBeInstanceOf(BadRequestException)
    })

    it('incrementa los intentos cuando el código es incorrecto', async () => {
      const code = validCode()
      code.attempts = 1
      findLastestMock.mockResolvedValue(code)

      await expect(
        useCase.execute('99999', VerificationCodeType.PASSWORD_RESET, 'admin@marvig.com'),
      ).rejects.toBeInstanceOf(BadRequestException)
      expect(updateMock).toHaveBeenCalledWith(code.id, { attempts: 2 })
    })

    it('acepta el código correcto sin marcarlo como usado por defecto', async () => {
      findLastestMock.mockResolvedValue(validCode())

      const result = await useCase.execute(
        '12345',
        VerificationCodeType.PASSWORD_RESET,
        'admin@marvig.com',
      )

      expect(result).toBe(true)
      expect(updateMock).not.toHaveBeenCalled()
    })

    it('marca el código como usado cuando se indica', async () => {
      const code = validCode()
      findLastestMock.mockResolvedValue(code)

      const result = await useCase.execute(
        '12345',
        VerificationCodeType.PASSWORD_RESET,
        'admin@marvig.com',
        true,
      )

      expect(result).toBe(true)
      expect(updateMock).toHaveBeenCalledWith(code.id, { isUsed: true })
    })
  })
})
