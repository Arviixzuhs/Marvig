import { ExpenseModel } from '@/modules/expense/domain/models/expense.model'
import { CreateExpenseDto } from '@/modules/expense/application/dto/create-expense.dto'
import { ApartmentStatusEnum } from '@/modules/apartment/domain/enums/apartment-status.enum'
import { ExpenseRepositoryPort } from '@/modules/expense/domain/repositories/expense.repository.port'
import { ApartmentRepositoryPort } from '@/modules/apartment/domain/repositories/apartment.repository.port'
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common'

@Injectable()
export class CreateExpenseUseCase {
  constructor(
    @Inject('ExpenseRepository')
    private readonly expenseRepository: ExpenseRepositoryPort,

    @Inject('ApartmentRepository')
    private readonly apartmentRepository: ApartmentRepositoryPort,
  ) {}

  async execute(data: CreateExpenseDto): Promise<ExpenseModel> {
    const { updateApartmentStatusToMaintenance, ...rest } = data

    if (updateApartmentStatusToMaintenance) {
      if (!data.apartmentId) {
        throw new BadRequestException(
          'El ID del apartamento es obligatorio cuando se solicita cambiar su estado a mantenimiento.',
        )
      }

      const exists = await this.apartmentRepository.existsById(data.apartmentId)
      if (!exists) throw new NotFoundException('Apartamento no encontrado')
    }

    const createdExpense = await this.expenseRepository.createExpense(rest)

    if (updateApartmentStatusToMaintenance && data.apartmentId) {
      await this.apartmentRepository.updateStatus(
        data.apartmentId,
        ApartmentStatusEnum.MAINTENANCE,
      )
    }

    return createdExpense
  }
}
