import { buildApartment } from '../support/factories'
import { ApartmentFilterDto } from '@/modules/apartment/application/dto/apartment-filter.dto'
import { ApartmentStatusEnum } from '@/modules/apartment/domain/enums/apartment-status.enum'
import { FindApartmentsUseCase } from '@/modules/apartment/application/usecases/find-apartments.usecase'
import { ApartmentRepositoryPort } from '@/modules/apartment/domain/repositories/apartment.repository.port'

const buildPage = (apartments = [buildApartment()]) => ({
  content: apartments,
  totalItems: apartments.length,
  totalPages: 1,
  currentPage: 1,
  rowsPerPage: apartments.length,
})

describe('C.P-02 - Listar apartamentos (catálogo público)', () => {
  let useCase: FindApartmentsUseCase
  let findApartmentsMock: jest.Mock

  beforeEach(() => {
    findApartmentsMock = jest.fn()

    const apartmentRepository = {
      findApartments: findApartmentsMock,
    } as unknown as jest.Mocked<ApartmentRepositoryPort>

    useCase = new FindApartmentsUseCase(apartmentRepository)
  })

  it('devuelve el catálogo con número, imágenes, dimensiones, baños, habitaciones y estado', async () => {
    const apartment = buildApartment({
      number: 'A-101',
      squareMeters: 45,
      bathrooms: 2,
      bedrooms: 3,
      status: ApartmentStatusEnum.AVAILABLE,
    })
    findApartmentsMock.mockResolvedValue(buildPage([apartment]))

    const result = await useCase.execute(new ApartmentFilterDto())

    expect(result.content).toHaveLength(1)
    const [item] = result.content
    expect(item.number).toBe('A-101')
    expect(item.images).toBeDefined()
    expect(item.squareMeters).toBe(45)
    expect(item.bathrooms).toBe(2)
    expect(item.bedrooms).toBe(3)
    expect(item.status).toBe(ApartmentStatusEnum.AVAILABLE)
  })

  it('reenvía los filtros de consulta al repositorio sin modificarlos', async () => {
    findApartmentsMock.mockResolvedValue(buildPage())
    const filters: ApartmentFilterDto = {
      status: ApartmentStatusEnum.AVAILABLE,
      minPrice: 40,
      maxPrice: 80,
      page: 1,
      pageSize: 12,
    }

    await useCase.execute(filters)

    expect(findApartmentsMock).toHaveBeenCalledWith(filters)
  })

  it('devuelve una página vacía cuando no hay apartamentos que coincidan', async () => {
    findApartmentsMock.mockResolvedValue({
      content: [],
      totalItems: 0,
      totalPages: 0,
      currentPage: 1,
      rowsPerPage: 12,
    })

    const result = await useCase.execute(new ApartmentFilterDto())

    expect(result.content).toEqual([])
    expect(result.totalItems).toBe(0)
  })
})
