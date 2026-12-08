import { PaymentStatus } from '@/modules/payment/domain/enums/payment-status.enum'
import { PrismaService } from '@/prisma/prisma.service'
import { ReportService } from '@/modules/report/report.service'
import { ExpenseCategory } from '@/modules/expense/domain/enums/expense-category.enum'
import { PdfGeneratorService } from '@/common/utils/pdf-generator.service'
import { FindPaymentsUseCase } from '@/modules/payment/application/usecases/find-payments.usecase'
import { FindExpensesUseCase } from '@/modules/expense/application/usecases/find-expenses.usecase'
import { PaymentReportQueryDto } from '@/modules/report/dto/payment-report-query.dto'
import { FindReservationsUseCase } from '@/modules/reservation/application/usecases/find-reservations.usecase'

describe('Generación de reportes (C.P-16)', () => {
  let service: ReportService
  let paymentFindManyMock: jest.Mock
  let expenseFindManyMock: jest.Mock
  let apartmentFindManyMock: jest.Mock
  let findPaymentsExecuteMock: jest.Mock
  let findExpensesExecuteMock: jest.Mock
  let findReservationsExecuteMock: jest.Mock

  beforeEach(() => {
    paymentFindManyMock = jest.fn()
    expenseFindManyMock = jest.fn()
    apartmentFindManyMock = jest.fn()
    findPaymentsExecuteMock = jest.fn()
    findExpensesExecuteMock = jest.fn()
    findReservationsExecuteMock = jest.fn()

    const prisma = {
      payment: { findMany: paymentFindManyMock },
      expense: { findMany: expenseFindManyMock },
      apartment: { findMany: apartmentFindManyMock },
    } as unknown as PrismaService

    const pdf = {} as unknown as PdfGeneratorService

    const findPaymentsUseCase = {
      execute: findPaymentsExecuteMock,
    } as unknown as FindPaymentsUseCase

    const findExpensesUseCase = {
      execute: findExpensesExecuteMock,
    } as unknown as FindExpensesUseCase

    const findReservationsUseCase = {
      execute: findReservationsExecuteMock,
    } as unknown as FindReservationsUseCase

    service = new ReportService(
      prisma,
      pdf,
      findPaymentsUseCase,
      findExpensesUseCase,
      findReservationsUseCase,
    )
  })

  describe('getPaymentReport / getExpenseReport / getReservationReport', () => {
    it('delega el reporte de pagos en FindPaymentsUseCase con los filtros recibidos', async () => {
      const filters = new PaymentReportQueryDto()
      const page = { content: [], totalItems: 0, totalPages: 0, currentPage: 1, rowsPerPage: 0 }
      findPaymentsExecuteMock.mockResolvedValue(page)

      const result = await service.getPaymentReport(filters)

      expect(findPaymentsExecuteMock).toHaveBeenCalledWith(filters)
      expect(result).toBe(page)
    })

    it('delega el reporte de gastos en FindExpensesUseCase', async () => {
      const filters = {}
      const page = { content: [], totalItems: 0, totalPages: 0, currentPage: 1, rowsPerPage: 0 }
      findExpensesExecuteMock.mockResolvedValue(page)

      const result = await service.getExpenseReport(filters)

      expect(findExpensesExecuteMock).toHaveBeenCalledWith(filters)
      expect(result).toBe(page)
    })
  })

  describe('getIncomeSummary', () => {
    it('consolida ingresos confirmados, egresos y utilidad neta del período', async () => {
      paymentFindManyMock.mockResolvedValue([{ amount: 200 }, { amount: 100 }])
      expenseFindManyMock.mockResolvedValue([
        { amount: 50, category: ExpenseCategory.MAINTENANCE },
        { amount: 30, category: ExpenseCategory.UTILITIES },
        { amount: 20, category: ExpenseCategory.MAINTENANCE },
      ])

      const result = await service.getIncomeSummary({
        fromDate: '2026-09-01',
        toDate: '2026-09-30',
      })

      expect(result.totalIncome).toBe(300)
      expect(result.totalExpenses).toBe(100)
      expect(result.netProfit).toBe(200)
      expect(result.expensesByCategory).toEqual([
        { category: ExpenseCategory.MAINTENANCE, amount: 70, percentage: 70 },
        { category: ExpenseCategory.UTILITIES, amount: 30, percentage: 30 },
      ])
    })

    it('filtra pagos confirmados y gastos no eliminados dentro del rango de fechas', async () => {
      paymentFindManyMock.mockResolvedValue([])
      expenseFindManyMock.mockResolvedValue([])

      await service.getIncomeSummary({ fromDate: '2026-09-01', toDate: '2026-09-30' })

      expect(paymentFindManyMock).toHaveBeenCalledWith({
        where: {
          status: PaymentStatus.CONFIRMED,
          createdAt: {
            gte: new Date('2026-09-01'),
            lte: new Date('2026-09-30'),
          },
        },
      })
      expect(expenseFindManyMock).toHaveBeenCalledWith({
        where: {
          isDeleted: false,
          createdAt: {
            gte: new Date('2026-09-01'),
            lte: new Date('2026-09-30'),
          },
        },
      })
    })
  })

  describe('getOccupancyReport', () => {
    it('calcula noches ocupadas, bloqueadas, disponibles, ocupación e ingresos por apartamento', async () => {
      apartmentFindManyMock.mockResolvedValue([
        {
          number: 'A-101',
          floor: 1,
          reservations: [
            {
              status: 'CONFIRMED',
              startDate: new Date('2026-09-05T00:00:00.000Z'),
              endDate: new Date('2026-09-08T00:00:00.000Z'),
              payments: [
                {
                  status: 'CONFIRMED',
                  amount: 150,
                  date: new Date('2026-09-06T00:00:00.000Z'),
                },
                {
                  status: 'CONFIRMED',
                  amount: 500,
                  date: new Date('2026-08-01T00:00:00.000Z'),
                },
              ],
            },
            {
              status: 'PENDING',
              startDate: new Date('2026-09-09T00:00:00.000Z'),
              endDate: new Date('2026-09-10T00:00:00.000Z'),
              payments: [],
            },
          ],
        },
      ])

      const result = await service.getOccupancyReport({
        fromDate: '2026-09-01',
        toDate: '2026-09-10',
      })

      expect(result.apartments).toHaveLength(1)
      expect(result.apartments[0]).toEqual({
        apartmentNumber: 'A-101',
        floor: 1,
        totalNights: 9,
        occupiedNights: 3,
        blockedNights: 1,
        availableNights: 5,
        occupancyPercentage: 33.33,
        generatedIncome: 150,
      })
    })
  })
})
