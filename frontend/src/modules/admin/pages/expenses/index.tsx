import toast from 'react-hot-toast'
import { Divider } from '@heroui/react'
import { AppTable } from '@/components/AppTable'
import { useQuery } from '@apollo/client/react'
import { RootState } from '@/store'
import { useDebounce } from 'use-debounce'
import { GET_EXPENSES } from '@/services/exepense/graphql/getExpensesQuery'
import { ExpenseModel } from '@/models/ExpenseModel'
import { useTablePage } from '@/hooks/useTablePage'
import { ImageUploader } from '@/components/ImageUploader'
import { IPageResponse } from '@/api/interfaces'
import { expenseService } from '@/services/exepense'
import { ApartmentModel } from '@/models/ApartmentModel'
import { useImageUpload } from '@/components/ImageUploader/providers/ImageUploaderProvider'
import { AppTableActions } from '@/components/AppTable/interfaces/appTable'
import { Edit, Info, Trash2 } from 'lucide-react'
import { ExpenseDetailModal } from './components/ExpenseDetailModal'
import { useDispatch, useSelector } from 'react-redux'
import { tableColumns, modalInputs } from './data'
import { UpdateApartmentToMaintenance } from './components/UpdateApartmentToMaintenance'
import { fileService, FileUploadVisibility } from '@/services/file'
import {
  toggleEditItemModal,
  toggleViewItemModal,
  setCurrentItemToView,
  setCurrentItemToDelete,
  setCurrentItemToUpdate,
  toggleConfirmDeleteModal,
} from '@/features/appTableSlice'

export const AdminExpensePage = () => {
  const table = useSelector((state: RootState) => state.appTable)
  const id = table.currentItemToUpdate
  const { formData, images } = useImageUpload()
  const [debounceValue] = useDebounce(table.filterValue, 100)
  const dispatch = useDispatch()
  useTablePage({ tableColumns, modalInputs })

  const { data, refetch, previousData } = useQuery<{ findExpenses: IPageResponse<ExpenseModel> }>(
    GET_EXPENSES,
    {
      variables: {
        filters: {
          page: table.currentPage,
          search: debounceValue,
          pageSize: table.rowsPerPage,
          category: table.filters['category'],
          paymentMethod: table.filters['paymentMethod'],
          fromDate: table.dateFilter.start,
          toDate: table.dateFilter.end,
        },
      },
      notifyOnNetworkStatusChange: true,
    },
  )

  const currentExpenseView = data?.findExpenses.content.find(
    (item) => item.id === table.currentItemToView,
  )

  const tableActions: AppTableActions = {
    create: async () => {
      const { apartment, ...rest } = table.formData as typeof table.formData & {
        apartment?: ApartmentModel | null
      }

      const newExpense = await expenseService.create({
        ...rest,
        ...(apartment?.id ? { apartmentId: apartment.id } : {}),
      })

      if (images.length > 0 && newExpense) {
        const uploadRes = await fileService.uploadFiles(formData, FileUploadVisibility.PRIVATE)
        await expenseService.updateImages(newExpense.id, uploadRes.fileUrls)
      }

      await refetch()
      toast.success('Gasto registrado correctamente')
    },
    update: async () => {
      try {
        await expenseService.update(id, table.formData)

        const existingURLs = images
          .filter((img) => img.imageURL && !img.file)
          .map((img) => img.imageURL)

        let finalURLs = [...existingURLs]

        const containsNewFiles = images.some((img) => img.file)
        if (containsNewFiles) {
          const uploadRes = await fileService.uploadFiles(formData, FileUploadVisibility.PRIVATE)
          finalURLs = [...finalURLs, ...uploadRes.fileUrls]
        }

        await expenseService.updateImages(id, finalURLs)

        await refetch()
        toast.success('Gasto actualizado correctamente')
      } catch (error) {
        console.error(error)
        toast.error('Error al actualizar el gasto')
      }
    },
    delete: async () => {
      try {
        await expenseService.delete(table.currentItemToDelete)
        await refetch()
        toast.success('Gasto eliminado correctamente')
      } catch (error) {
        toast.error('Error al eliminar')
      }
    },
  }

  return (
    <>
      <AppTable
        totalPages={data?.findExpenses.totalPages || previousData?.findExpenses.totalPages}
        tableContent={data?.findExpenses.content || []}
        filterByDate
        dropdownItems={[
          {
            key: 'view',
            title: 'Ver detalles',
            startContent: <Info size={14} />,
            onPress: (itemId: number) => {
              dispatch(setCurrentItemToView(itemId))
              dispatch(toggleViewItemModal(null))
            },
          },
          {
            key: 'edit',
            title: 'Editar',
            startContent: <Edit size={14} />,
            onPress: (itemId: number) => {
              dispatch(setCurrentItemToUpdate(itemId))
              dispatch(toggleEditItemModal(null))
            },
          },
          {
            key: 'delete',
            title: <span className='text-danger'>Eliminar</span>,
            startContent: <Trash2 size={14} className='text-danger' />,
            onPress: (itemId: number) => {
              dispatch(setCurrentItemToDelete(itemId))
              dispatch(toggleConfirmDeleteModal(null))
            },
          },
        ]}
        modalExtension={
          <>
            {!table.isEditItemModalOpen && (
              <>
                <Divider />
                <UpdateApartmentToMaintenance />
              </>
            )}
            <Divider />
            <ImageUploader />
          </>
        }
        tableActions={tableActions}
        searchbarPlaceholder='Buscar gasto por descripción...'
      />
      <ExpenseDetailModal expense={currentExpenseView} />
    </>
  )
}
