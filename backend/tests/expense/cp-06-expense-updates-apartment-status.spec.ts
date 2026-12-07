import { PaymentMethod } from '@/modules/payment/domain/enums/payment-method.enum'
import { ExpenseCategory } from '@/modules/expense/domain/enums/expense-category.enum'
import { CreateExpenseDto } from '@/modules/expense/application/dto/create-expense.dto'
import { ApartmentStatusEnum } from '@/modules/apartment/domain/enums/apartment-status.enum'
import { CreateExpenseUseCase } from '@/modules/expense/application/usecases/create-expense.usecase'
import { ExpenseRepositoryPort } from '@/modules/expense/domain/repositories/expense.repository.port'
import { ApartmentRepositoryPort } from '@/modules/apartment/domain/repositories/apartment.repository.port'
import { buildApartment, buildExpense } from '../support/factories'
import { BadRequestException, NotFoundException } from '@nestjs/common'

describe('C.P-06 - Incidencia crítica actualiza el estado del inventario', () => {
  let useCase: CreateExpenseUseCase
  let createExpenseMock: jest.Mock
  let existsByIdMock: jest.Mock
  let updateStatusMock: jest.Mock

  const incidentDto = (overrides: Partial<CreateExpenseDto> = {}): CreateExpenseDto => ({
    amount: 350,
    category: ExpenseCategory.MAINTENANCE,
    description: 'Ruptura de tubería principal',
    apartmentId: 1,
    paymentMethod: PaymentMethod.CASH,
    updateApartmentStatusToMaintenance: true,
    ...overrides,
  })

  beforeEach(() => {
    createExpenseMock = jest.fn()
    existsByIdMock = jest.fn()
    updateStatusMock = jest.fn()

    const expenseRepository = {
      createExpense: createExpenseMock,
    } as unknown as jest.Mocked<ExpenseRepositoryPort>

    const apartmentRepository = {
      existsById: existsByIdMock,
      updateStatus: updateStatusMock,
    } as unknown as jest.Mocked<ApartmentRepositoryPort>

    useCase = new CreateExpenseUseCase(expenseRepository, apartmentRepository)
  })

  it('guarda la incidencia y muta el apartamento a MAINTENANCE', async () => {
    existsByIdMock.mockResolvedValue(true)
    updateStatusMock.mockResolvedValue(buildApartment({ status: ApartmentStatusEnum.MAINTENANCE }))
    createExpenseMock.mockResolvedValue(buildExpense())

    await useCase.execute(incidentDto())

    expect(existsByIdMock).toHaveBeenCalledWith(1)
    expect(createExpenseMock).toHaveBeenCalled()
    expect(updateStatusMock).toHaveBeenCalledWith(1, ApartmentStatusEnum.MAINTENANCE)
  })

  it('rechaza la incidencia si el apartamento no existe', async () => {
    existsByIdMock.mockResolvedValue(false)

    await expect(useCase.execute(incidentDto())).rejects.toBeInstanceOf(NotFoundException)
    expect(createExpenseMock).not.toHaveBeenCalled()
    expect(updateStatusMock).not.toHaveBeenCalled()
  })

  it('exige el ID del apartamento cuando se solicita el cambio de estado', async () => {
    await expect(
      useCase.execute(incidentDto({ apartmentId: undefined })),
    ).rejects.toBeInstanceOf(BadRequestException)
    expect(createExpenseMock).not.toHaveBeenCalled()
  })

  it('no cambia el estado si la incidencia no lo solicita explícitamente', async () => {
    createExpenseMock.mockResolvedValue(buildExpense())

    await useCase.execute(incidentDto({ updateApartmentStatusToMaintenance: false }))

    expect(existsByIdMock).not.toHaveBeenCalled()
    expect(updateStatusMock).not.toHaveBeenCalled()
  })
})
