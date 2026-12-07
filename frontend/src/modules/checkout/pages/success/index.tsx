import React from 'react'
import { api } from '@/api/axios-client'
import Confetti from 'react-confetti'
import { useDispatch } from 'react-redux'
import { clearCheckout } from '@/features/checkoutSlice'
import { formatCurrency } from '@/utils/formatCurrency'
import { ReservationModel } from '@/models/ReservationModel'
import { useCalendarContext } from '@/context/calendarContext'
import { getFormattedDateTime } from '@/utils/getFormattedDateTime'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, Clock, XCircle } from 'lucide-react'

interface SessionStatusResponse {
  paid: boolean
  paymentStatus?: string
  reservation?: ReservationModel
}

export const CheckoutSuccessPage = () => {
  const dispatch = useDispatch()
  const [searchParams] = useSearchParams()
  const sessionId = searchParams.get('session_id')
  const { clearCalendar } = useCalendarContext()

  const [isLoading, setIsLoading] = React.useState(true)
  const [result, setResult] = React.useState<SessionStatusResponse | null>(null)
  const [hasError, setHasError] = React.useState(false)
  const [showConfetti, setShowConfetti] = React.useState(false)
  const [windowDimension, setWindowDimension] = React.useState({
    width: window.innerWidth,
    height: window.innerHeight,
  })

  React.useEffect(() => {
    const detectSize = () => {
      setWindowDimension({ width: window.innerWidth, height: window.innerHeight })
    }
    window.addEventListener('resize', detectSize)
    return () => window.removeEventListener('resize', detectSize)
  }, [])

  React.useEffect(() => {
    const loadSessionStatus = async () => {
      if (!sessionId) {
        setHasError(true)
        setIsLoading(false)
        return
      }

      try {
        const { data } = await api.get<SessionStatusResponse>(`/stripe/session/${sessionId}`)
        setResult(data)
        if (data?.paid) {
          dispatch(clearCheckout())
          clearCalendar()
          setShowConfetti(true)
        }
      } catch {
        setHasError(true)
      } finally {
        setIsLoading(false)
      }
    }

    loadSessionStatus()
  }, [sessionId, dispatch, clearCalendar])

  if (isLoading) {
    return (
      <div className='pt-10'>
        <div className='flex flex-col items-center justify-center text-center w-full px-4'>
          <p className='text-muted-foreground text-sm'>Verificando tu pago...</p>
        </div>
      </div>
    )
  }

  if (hasError || !result) {
    return (
      <StatusContainer
        icon={<XCircle size={36} className='text-red-500' strokeWidth={2.5} />}
        title='No pudimos verificar tu pago'
        description='Ocurrió un error al consultar el estado de tu sesión de pago. Si realizaste el pago, tu reserva se confirmará en breve.'
      />
    )
  }

  if (!result.paid) {
    return (
      <StatusContainer
        icon={<Clock size={36} className='text-amber-500' strokeWidth={2.5} />}
        title='Pago pendiente'
        description='Tu pago aún no ha sido completado. Si ya realizaste el pago, puede tardar unos minutos en confirmarse. Puedes revisar el estado en tus reservas.'
      />
    )
  }

  const reservation = result.reservation

  return (
    <div className='pt-10'>
      {showConfetti && (
        <div className='absolute inset-0 z-10 overflow-hidden pointer-events-none'>
          <Confetti
            width={windowDimension.width}
            height={windowDimension.height}
            recycle={false}
            numberOfPieces={400}
          />
        </div>
      )}
      <div className='flex flex-col items-center justify-center text-center w-full px-4'>
      <div className='w-20 h-20 rounded-full bg-green-100 dark:bg-green-950/30 flex items-center justify-center mb-5 shrink-0'>
        <Check size={36} className='text-green-600 dark:text-green-500' strokeWidth={2.5} />
      </div>
      <h2 className='text-2xl font-semibold mb-2 tracking-tight text-foreground'>
        ¡Pago confirmado!
      </h2>
      <p className='text-muted-foreground text-sm mb-7 max-w-sm leading-relaxed'>
        Tu reserva ha sido confirmada exitosamente. Recibirás un correo con todos los detalles.
      </p>
      {reservation && (
        <div className='bg-muted/60 border border-border rounded-xl p-5 text-left text-sm space-y-2.5 w-full max-w-sm mb-7'>
          <div className='flex justify-between items-center'>
            <span className='text-muted-foreground'>Entrada</span>
            <span className='font-medium text-foreground'>
              {getFormattedDateTime({ value: reservation.startDate })}
            </span>
          </div>
          <div className='flex justify-between items-center'>
            <span className='text-muted-foreground'>Sálida</span>
            <span className='font-medium text-foreground'>
              {getFormattedDateTime({ value: reservation.endDate })}
            </span>
          </div>
          <div className='flex justify-between items-center font-bold border-t border-border pt-2.5 mt-1'>
            <span className='text-foreground'>Total pagado</span>
            <span className='text-foreground'>{formatCurrency(reservation.totalPrice)}</span>
          </div>
        </div>
      )}
      <Link
        to='/reservations'
        className='text-sm text-blue-500 font-bold underline hover:opacity-80 transition-opacity'
      >
        Ver mis reservas
      </Link>
      </div>
    </div>
  )
}

interface StatusContainerProps {
  icon: React.ReactNode
  title: string
  description: string
}

const StatusContainer: React.FC<StatusContainerProps> = ({ icon, title, description }) => (
  <div className='pt-10'>
    <div className='flex flex-col items-center justify-center text-center w-full px-4'>
    <div className='w-20 h-20 rounded-full bg-muted/60 border border-border flex items-center justify-center mb-5 shrink-0'>
      {icon}
    </div>
    <h2 className='text-2xl font-semibold mb-2 tracking-tight text-foreground'>{title}</h2>
    <p className='text-muted-foreground text-sm mb-7 max-w-sm leading-relaxed'>{description}</p>
    <Link
      to='/reservations'
      className='text-sm text-blue-500 font-bold underline hover:opacity-80 transition-opacity'
    >
      Ver mis reservas
    </Link>
    </div>
  </div>
)
