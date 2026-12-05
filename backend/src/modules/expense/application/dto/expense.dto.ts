import { PaymentMethod } from '@/modules/payment/domain/enums/payment-method.enum'
import { ExpenseCategory } from '@/modules/expense/domain/enums/expense-category.enum'

export class ExpenseDto {
  date?: Date
  amount: number
  category: ExpenseCategory
  employeeId?: number
  description?: string
  apartmentId?: number
  paymentMethod?: PaymentMethod
  updateApartmentStatusToMaintenance?: boolean
}
