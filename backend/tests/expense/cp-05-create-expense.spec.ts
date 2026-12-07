import { buildExpense } from '../support/factories'
import { PaymentMethod } from '@/modules/payment/domain/enums/payment-method.enum'
import { ExpenseCategory } from '@/modules/expense/domain/enums/expense-category.enum'
import { CreateExpenseDto } from '@/modules/expense/application/dto/create-expense.dto'
import { CreateExpenseUseCase } from '@/modules/expense/application/usecases/create-expense.usecase'
import { ExpenseRepositoryPort } from '@/modules/expense/domain/repositories/expense.repository.port'
import { ApartmentRepositoryPort } from '@/modules/apartment/domain/repositories/apartment.repository.port'

describe('C.P-05 - Registro de egresos', () => {
  let useCase: CreateExpenseUseCase
  let createExpenseMock: jest.Mock
  let updateStatusMock: jest.Mock

  const expenseDto = (overrides: Partial<CreateExpenseDto> = {}): CreateExpenseDto => ({
    amount: 75.5,
    category: ExpenseCategory.MAINTENANCE,
    description: 'Ruptura de tubería principal',
    apartmentId: 1,
    paymentMethod: PaymentMethod.CASH,
    ...overrides,
  })

  beforeEach(() => {
    createExpenseMock = jest.fn()
    updateStatusMock = jest.fn()

    const expenseRepository = {
      createExpense: createExpenseMock,
    } as unknown as jest.Mocked<ExpenseRepositoryPort>

    const apartmentRepository = {
      updateStatus: updateStatusMock,
    } as unknown as jest.Mocked<ApartmentRepositoryPort>

    useCase = new CreateExpenseUseCase(expenseRepository, apartmentRepository)
  })

  it('almacena el egreso con categoría, monto y descripción', async () => {
    const saved = buildExpense()
    createExpenseMock.mockResolvedValue(saved)

    const result = await useCase.execute(expenseDto())

    expect(createExpenseMock).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 75.5,
        category: ExpenseCategory.MAINTENANCE,
        description: 'Ruptura de tubería principal',
        apartmentId: 1,
        paymentMethod: PaymentMethod.CASH,
      }),
    )
    expect(result).toBe(saved)
  })

  it('no modifica el estado del apartamento cuando no se solicita mantenimiento', async () => {
    createExpenseMock.mockResolvedValue(buildExpense())

    await useCase.execute(expenseDto({ updateApartmentStatusToMaintenance: false }))

    expect(updateStatusMock).not.toHaveBeenCalled()
    expect(createExpenseMock).toHaveBeenCalledWith(
      expect.not.objectContaining({ updateApartmentStatusToMaintenance: expect.anything() }),
    )
  })

  it('acepta egresos de otras categorías del catálogo financiero', async () => {
    createExpenseMock.mockResolvedValue(
      buildExpense({ category: ExpenseCategory.UTILITIES, amount: 120 }),
    )

    const result = await useCase.execute(
      expenseDto({ category: ExpenseCategory.UTILITIES, amount: 120 }),
    )

    expect(result.category).toBe(ExpenseCategory.UTILITIES)
    expect(result.amount).toBe(120)
  })
})
