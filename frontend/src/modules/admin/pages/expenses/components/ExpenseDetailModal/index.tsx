import { RootState } from '@/store'
import { ExpenseModel } from '@/models/ExpenseModel'
import { ApartmentMiniCard } from '@/components/ApartmentMiniCard'
import { toggleViewItemModal } from '@/features/appTableSlice'
import { useDispatch, useSelector } from 'react-redux'
import { Calendar, DollarSign, FileText, ImageIcon, Tag } from 'lucide-react'
import {
  Chip,
  Modal,
  Divider,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalContent,
} from '@heroui/react'
import { expenseCategoryChip } from './data'

interface ExpenseDetailModalProps {
  expense: ExpenseModel | null | undefined
}

export const ExpenseDetailModal = ({ expense }: ExpenseDetailModalProps) => {
  const table = useSelector((state: RootState) => state.appTable)
  const dispatch = useDispatch()
  if (!expense) return null

  const formatDate = (dateStr: Date | string) => {
    const d = new Date(dateStr)
    return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`
  }

  const chip = expenseCategoryChip[expense.category]

  const onClose = () => dispatch(toggleViewItemModal(null))

  return (
    <Modal
      size='4xl'
      isOpen={table.isViewItemModalOpen}
      onClose={onClose}
      scrollBehavior='inside'
      backdrop='blur'
    >
      <ModalContent className='bg-card text-foreground'>
        {() => (
          <>
            <ModalHeader className='flex justify-between items-center pr-10'>
              <div className='flex items-center gap-3'>
                <span className='text-xl font-semibold text-foreground'>Gasto #{expense.id}</span>
                <Chip
                  color='secondary'
                  size='sm'
                  radius='full'
                  variant='flat'
                  style={{
                    color: chip.color,
                    background: chip.color + '40',
                  }}
                >
                  {chip.label}
                </Chip>
              </div>
            </ModalHeader>

            <ModalBody>
              <div className='flex flex-col gap-3'>
                <div className='flex flex-col gap-2'>
                  <span className='text-sm font-medium text-muted-foreground'>
                    Información del Gasto
                  </span>
                  <Divider className='bg-border' />
                </div>
                <div className='grid grid-cols-1 sm:grid-cols-3 gap-4 bg-default-50 p-4 rounded-xl border border-default-100/50'>
                  <div className='flex items-center gap-2'>
                    <DollarSign className='w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0' />
                    <div>
                      <p className='text-xs text-muted-foreground'>Monto</p>
                      <p className='text-sm font-semibold text-rose-600 dark:text-rose-400'>
                        $
                        {expense.amount.toLocaleString('es-ES', {
                          minimumFractionDigits: 2,
                        })}
                      </p>
                    </div>
                  </div>

                  <div className='flex items-center gap-2'>
                    <Tag className='w-4 h-4 text-muted-foreground shrink-0' />
                    <div>
                      <p className='text-xs text-muted-foreground'>Categoría</p>
                      <p className='text-sm font-semibold text-foreground'>{chip.label}</p>
                    </div>
                  </div>

                  <div className='flex items-center gap-2'>
                    <Calendar className='w-4 h-4 text-muted-foreground shrink-0' />
                    <div>
                      <p className='text-xs text-muted-foreground'>Registrado el</p>
                      <p className='text-sm font-semibold text-foreground'>
                        {formatDate(expense.createdAt)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className='flex flex-col gap-3'>
                <div className='flex flex-col gap-2'>
                  <span className='text-sm font-medium text-muted-foreground'>Descripción</span>
                  <Divider className='bg-border' />
                </div>
                <div className='flex items-start gap-2 bg-default-50 border border-default-100/50 p-4 rounded-xl'>
                  <FileText className='w-4 h-4 text-muted-foreground shrink-0 mt-0.5' />
                  {expense.description ? (
                    <p className='text-sm font-medium text-foreground whitespace-pre-wrap break-words'>
                      {expense.description}
                    </p>
                  ) : (
                    <p className='text-xs text-muted-foreground italic opacity-80'>
                      Este gasto no tiene descripción.
                    </p>
                  )}
                </div>
              </div>

              <div className='flex flex-col gap-3'>
                <div className='flex flex-col gap-2'>
                  <span className='text-sm font-medium text-muted-foreground'>
                    Apartamento Asociado
                  </span>
                  <Divider className='bg-border' />
                </div>
                {expense.apartment ? (
                  <ApartmentMiniCard apartment={expense.apartment} />
                ) : (
                  <p className='text-xs text-muted-foreground italic opacity-80'>
                    Este gasto no está asociado a ningún apartamento.
                  </p>
                )}
              </div>

              <div className='flex flex-col gap-3'>
                <div className='flex flex-col gap-2'>
                  <span className='text-sm font-medium text-muted-foreground'>Imágenes</span>
                  <Divider className='bg-border' />
                </div>
                {expense.images && expense.images.length > 0 ? (
                  <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 bg-default-50 border border-default-100/50 p-4 rounded-xl'>
                    {expense.images.map((image, index) => (
                      <a
                        key={image.id}
                        href={image.url}
                        target='_blank'
                        rel='noreferrer'
                        className='group relative aspect-square overflow-hidden rounded-lg border border-default-200 bg-default-100'
                      >
                        <img
                          src={image.url}
                          alt={`Imagen ${index + 1} del gasto #${expense.id}`}
                          loading='lazy'
                          className='h-full w-full object-cover transition-transform duration-200 group-hover:scale-105'
                        />
                      </a>
                    ))}
                  </div>
                ) : (
                  <div className='flex items-center gap-2 bg-default-50 border border-default-100/50 p-4 rounded-xl'>
                    <ImageIcon className='w-4 h-4 text-muted-foreground shrink-0' />
                    <p className='text-xs text-muted-foreground italic opacity-80'>
                      Este gasto no tiene imágenes adjuntas.
                    </p>
                  </div>
                )}
              </div>
            </ModalBody>
            <ModalFooter />
          </>
        )}
      </ModalContent>
    </Modal>
  )
}
