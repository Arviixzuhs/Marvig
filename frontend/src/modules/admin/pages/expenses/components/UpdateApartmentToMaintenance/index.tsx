import { Switch } from '@heroui/react'
import { Wrench } from 'lucide-react'
import { RootState } from '@/store'
import { setFormData } from '@/features/appTableSlice'
import { ApartmentStatus } from '@/models/ApartmentModel'
import { apartmentService } from '@/services/apartment'
import { SingleAutocomplete } from '@/components/Autocomplete/SingleAutocomplete'
import { useDispatch, useSelector } from 'react-redux'

export const UpdateApartmentToMaintenance = () => {
  const dispatch = useDispatch()
  const table = useSelector((state: RootState) => state.appTable)

  const isSelected = Boolean(table.formData['updateApartmentStatusToMaintenance'])

  const handleChange = (value: boolean) => {
    dispatch(setFormData({ name: 'updateApartmentStatusToMaintenance', value }))
  }

  return (
    <div className='flex w-full flex-col gap-6'>
      <SingleAutocomplete
        label='Apartamento'
        formDataKey='apartment'
        placeholder='Buscar por número o tarifa...'
        isDisabled={false}
        fetchItems={async (search) => {
          const res = await apartmentService.getAll({
            search,
            page: 0,
            pageSize: 10,
            status: [ApartmentStatus.AVAILABLE, ApartmentStatus.OCCUPIED, ApartmentStatus.RESERVED],
          })
          return (
            res?.content.map((item) => ({
              id: item.id,
              name: `Apto. ${item.number} - $${item.pricePerDay}/noche`,
            })) || []
          )
        }}
      />

      <div
        className={`flex items-start justify-between gap-4 rounded-xl border p-4 transition-colors ${
          isSelected
            ? 'border-blue-500/40 bg-blue-50 dark:bg-blue-950/30'
            : 'border-default-200 bg-default-50'
        }`}
      >
        <div className='flex items-start gap-3'>
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
              isSelected ? 'bg-blue-600 text-white' : 'bg-default-200 text-default-600'
            }`}
          >
            <Wrench size={18} />
          </div>

          <div className='flex flex-col gap-0.5'>
            <p className='text-sm font-medium text-foreground'>Pasar a mantenimiento</p>
            <p className='text-xs text-default-500'>
              Al guardar, el apartamento seleccionado cambiará automáticamente a estado
              "Mantenimiento".
            </p>
          </div>
        </div>

        <Switch
          size='sm'
          aria-label='Actualizar automáticamente el estado del apartamento a Mantenimiento'
          isSelected={isSelected}
          onValueChange={handleChange}
          classNames={{
            wrapper: 'group-data-[selected=true]:bg-blue-600',
          }}
        />
      </div>
    </div>
  )
}
