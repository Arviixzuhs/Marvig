import { EmployeeModel } from './EmployeeModel'
import { IPaginationFilter } from '@/api/interfaces'
import { ApartmentModel } from './ApartmentModel'
import { PaymentMethod } from './PaymentModel'

export enum ExpenseCategory {
  MAINTENANCE = 'MAINTENANCE',
  UTILITIES = 'UTILITIES',
  CLEANING = 'CLEANING',
  TAXES = 'TAXES',
  SUPPLIES = 'SUPPLIES',
  OTHER = 'OTHER',
}

export interface ExpenseModel {
  id: number
  amount: number
  employee?: EmployeeModel
  apartment?: ApartmentModel
  images?: IExpenseImage[]
  category: ExpenseCategory
  description?: string | null
  apartmentId?: number | null
  employeeId?: number | null
  createdAt: Date
  updatedAt: Date
}

export interface ICreateExpense extends ExpenseModel {
  updateApartmentStatusToMaintenance?: boolean
}

export interface IExpenseFilter extends IPaginationFilter {
  search?: string
  apartmentId?: number
  employeeId?: number
  category?: ExpenseCategory[]
  paymentMethod?: PaymentMethod[]
  minAmount?: number
  maxAmount?: number
  fromDate?: string
  toDate?: string
}

export interface IExpenseImage {
  id: number
  url: string
  expenseId: number
}

export interface IExpenseMonthlyPerformance {
  month: string
  MAINTENANCE: number
  UTILITIES: number
  CLEANING: number
  TAXES: number
  SUPPLIES: number
  OTHER: number
}

export interface IExpenseMetricItem {
  amount: string
  percentage: string
  isPositive: boolean
}

export interface IExpenseMetricsSummary {
  totalExpenses: IExpenseMetricItem
  dailyExpenses: IExpenseMetricItem
}

export interface IExpensePerformance {
  expenses: IExpenseMonthlyPerformance[]
  metrics: IExpenseMetricsSummary
}
