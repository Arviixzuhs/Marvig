import { config } from 'dotenv'
import { Module } from '@nestjs/common'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from 'generated/prisma/client'
import { FindExpenseUseCase } from './usecases/find-expense.usecase'
import { FindExpensesUseCase } from './usecases/find-expenses.usecase'
import { CreateExpenseUseCase } from './usecases/create-expense.usecase'
import { UpdateExpenseUseCase } from './usecases/update-expense.usecase'
import { DeleteExpenseUseCase } from './usecases/delete-expense.usecase'
import { UpdateExpenseImagesUseCase } from './usecases/update-expense-image.usecase'
import { GetExpensesPerformanceUseCase } from './usecases/get-expense-performance.usecase'
import { PrismaExpenseRepositoryAdapter } from '@/modules/expense/infrastructure/repositories/prisma.expense.repository.adapter'
import { PrismaApartmentRepositoryAdapter } from '@/modules/apartment/infrastructure/repositories/prisma.apartment.repository.adapter'
import { PrismaExpenseImageRepositoryAdapter } from '@/modules/expense/infrastructure/repositories/prisma.expense-image.repository.adapter'

config()

@Module({
  imports: [],
  providers: [
    {
      provide: PrismaClient,
      useValue: new PrismaClient({
        adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
      }),
    },
    FindExpenseUseCase,
    UpdateExpenseUseCase,
    DeleteExpenseUseCase,
    FindExpensesUseCase,
    CreateExpenseUseCase,
    UpdateExpenseImagesUseCase,
    GetExpensesPerformanceUseCase,
    {
      provide: 'ExpenseImageRepository',
      useClass: PrismaExpenseImageRepositoryAdapter,
    },
    {
      provide: 'ExpenseRepository',
      useClass: PrismaExpenseRepositoryAdapter,
    },
    {
      provide: 'ApartmentRepository',
      useClass: PrismaApartmentRepositoryAdapter,
    }
  ],
  exports: [
    FindExpenseUseCase,
    FindExpensesUseCase,
    UpdateExpenseUseCase,
    DeleteExpenseUseCase,
    CreateExpenseUseCase,
    UpdateExpenseImagesUseCase,
    GetExpensesPerformanceUseCase,
  ],
})
export class ExpenseApplicationModule { }
