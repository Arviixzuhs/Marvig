import { EmployeeDto } from '@/modules/employee/application/dto/employee.dto'
import { buildEmployee } from '../support/factories'
import { NotFoundException } from '@nestjs/common'
import { EmployeeFilterDto } from '@/modules/employee/application/dto/employee-filter.dto'
import { FindEmployeesUseCase } from '@/modules/employee/application/usecases/find-employees.usecase'
import { CreateEmployeeUseCase } from '@/modules/employee/application/usecases/create-employee.usecase'
import { DeleteEmployeeUseCase } from '@/modules/employee/application/usecases/delete-employee.usecase'
import { UpdateEmployeeUseCase } from '@/modules/employee/application/usecases/update-employee.usecase'
import { EmployeeRepositoryPort } from '@/modules/employee/domain/repositories/employee.repository.port'

const buildPage = (employees = [buildEmployee()]) => ({
  content: employees,
  totalItems: employees.length,
  totalPages: 1,
  currentPage: 1,
  rowsPerPage: employees.length,
})

const employeeDto = (): EmployeeDto => ({
  name: 'Juan',
  lastName: 'Pérez',
  email: 'juan.perez@marvig.com',
  phone: '0414-0000000',
})

describe('Gestión de empleados (C.P-13)', () => {
  describe('CreateEmployeeUseCase', () => {
    it('registra un nuevo empleado y lo devuelve', async () => {
      const createEmployeeMock = jest.fn().mockResolvedValue(buildEmployee())
      const repository = {
        createEmployee: createEmployeeMock,
      } as unknown as jest.Mocked<EmployeeRepositoryPort>
      const useCase = new CreateEmployeeUseCase(repository)

      const dto = employeeDto()
      const result = await useCase.execute(dto)

      expect(createEmployeeMock).toHaveBeenCalledWith(dto)
      expect(result.email).toBe('juan.perez@marvig.com')
    })
  })

  describe('FindEmployeesUseCase', () => {
    it('devuelve el listado de empleados del panel administrativo', async () => {
      const findEmployeesMock = jest.fn().mockResolvedValue(buildPage())
      const repository = {
        findEmployees: findEmployeesMock,
      } as unknown as jest.Mocked<EmployeeRepositoryPort>
      const useCase = new FindEmployeesUseCase(repository)

      const result = await useCase.execute(new EmployeeFilterDto())

      expect(result.content).toHaveLength(1)
      expect(result.content[0].name).toBe('Juan')
    })
  })

  describe('UpdateEmployeeUseCase', () => {
    it('actualiza un empleado existente', async () => {
      const findEmployeeMock = jest.fn().mockResolvedValue(buildEmployee())
      const updateEmployeeMock = jest
        .fn()
        .mockResolvedValue(buildEmployee({ name: 'Juan Carlos' }))
      const repository = {
        findEmployee: findEmployeeMock,
        updateEmployee: updateEmployeeMock,
      } as unknown as jest.Mocked<EmployeeRepositoryPort>
      const useCase = new UpdateEmployeeUseCase(repository)

      const result = await useCase.execute(1, { name: 'Juan Carlos' })

      expect(updateEmployeeMock).toHaveBeenCalledWith(1, { name: 'Juan Carlos' })
      expect(result.name).toBe('Juan Carlos')
    })

    it('rechaza la actualización cuando el empleado no existe', async () => {
      const repository = {
        findEmployee: jest.fn().mockResolvedValue(null),
        updateEmployee: jest.fn(),
      } as unknown as jest.Mocked<EmployeeRepositoryPort>
      const useCase = new UpdateEmployeeUseCase(repository)

      await expect(useCase.execute(999, { name: 'X' })).rejects.toBeInstanceOf(NotFoundException)
      expect(repository.updateEmployee).not.toHaveBeenCalled()
    })
  })

  describe('DeleteEmployeeUseCase', () => {
    it('elimina un empleado existente', async () => {
      const findEmployeeMock = jest.fn().mockResolvedValue(buildEmployee())
      const deleteEmployeeMock = jest.fn().mockResolvedValue(undefined)
      const repository = {
        findEmployee: findEmployeeMock,
        deleteEmployee: deleteEmployeeMock,
      } as unknown as jest.Mocked<EmployeeRepositoryPort>
      const useCase = new DeleteEmployeeUseCase(repository)

      await useCase.execute(1)

      expect(deleteEmployeeMock).toHaveBeenCalledWith(1)
    })

    it('rechaza la eliminación cuando el empleado no existe', async () => {
      const repository = {
        findEmployee: jest.fn().mockResolvedValue(null),
        deleteEmployee: jest.fn(),
      } as unknown as jest.Mocked<EmployeeRepositoryPort>
      const useCase = new DeleteEmployeeUseCase(repository)

      await expect(useCase.execute(999)).rejects.toBeInstanceOf(NotFoundException)
      expect(repository.deleteEmployee).not.toHaveBeenCalled()
    })
  })
})
