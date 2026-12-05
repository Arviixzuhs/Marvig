import { api } from '@/api/axios-client'
import React from 'react'
import toast from 'react-hot-toast'
import Confetti from 'react-confetti'
import { Success } from './components/Success'
import { Summary } from './components/Summary'
import { RootState } from '@/store'
import { PaymentInfo } from './components/PaymentInfo'
import { useNavigate } from 'react-router-dom'
import { PaymentMethod } from '@/models/PaymentModel'
import { clearCheckout } from '@/features/checkoutSlice'
import { setReservation } from '@/features/reservationSlice'
import { Stepper, StepItem } from '@/components/Stepper'
import { reservationService } from '@/services/reservation'
import { useCalendarContext } from '@/context/calendarContext'
import { PersonalInformation } from './components/PersonalInformation'
import { useDispatch, useSelector } from 'react-redux'

export const NationalCheckoutPage = () => {
  const [step, setStep] = React.useState<number>(1)
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const user = useSelector((state: RootState) => state.user)
  const checkout = useSelector((state: RootState) => state.checkout)
  const apartment = useSelector((state: RootState) => state.apartment.data)
  const [isLoading, setLoading] = React.useState(false)
  const [showConfetti, setShowConfetti] = React.useState(false)
  const { date, refreshCalendar,clearCalendar } = useCalendarContext()
  const [windowDimension, setWindowDimension] = React.useState({
    width: window.innerWidth,
    height: window.innerHeight,
  })

  const detectSize = () => {
    setWindowDimension({ width: window.innerWidth, height: window.innerHeight })
  }

  React.useEffect(() => {
    window.addEventListener('resize', detectSize)
    return () => {
      window.removeEventListener('resize', detectSize)
    }
  }, [])

  React.useEffect(() => {
    if (!user.isLoading && !user.data) {
      navigate('/', { replace: true })
    }
  }, [user.data, user.isLoading, navigate])

  React.useEffect(() => {
    if (!apartment) return

    if (!date?.end || !date?.start) {
      navigate(`/apartment/${apartment.id}`)
      return
    }
  }, [])

  const checkoutSteps: StepItem[] = [
    {
      label: 'Contacto',
      component: <PersonalInformation />,
    },
    {
      label: 'Pago',
      component: <PaymentInfo />,
    },
    {
      label: 'Confirmación',
      component: <Success />,
    },
  ]

  const isFinalStep = step === checkoutSteps.length

  const getPayload = () => {
    if (!apartment) return null

    const {
      apartments,
      paymentDate,
      paymentMethod,
      clientLastname,
      paymentReference,
      paymentDescription,
      ...rest
    } = checkout.formData
    return {
      ...rest,
      endDate: date?.end.toString() || '',
      startDate: date?.start.toString() || '',
      clientName: rest.clientName + ' ' + clientLastname,
      totalPrice: checkout.totalPrice,
      apartmentIds: [apartment.id],
      payment: {
        date: paymentDate as Date,
        method: paymentMethod as PaymentMethod,
        reference: paymentReference as string,
        description: paymentDescription as string,
      },
    }
  }

  const handleStripeCheckout = async (payload: NonNullable<ReturnType<typeof getPayload>>) => {
    try {
      setLoading(true)
      const { data } = await api.post('/stripe/create-session', {
        ...payload,
        payment: {
          date: new Date().toISOString(),
          method: PaymentMethod.STRIPE,
          reference: 'Pago en línea (Stripe)',
          description: 'Pago en línea con Stripe',
        },
      })

      if (data?.url) {
        window.location.href = data.url
        return
      }
      toast.error('No se pudo obtener el enlace de pago.')
    } catch {
      refreshCalendar()
    } finally {
      setLoading(false)
    }
  }

  const handleFinalSubmit = async () => {
    const payload = getPayload()
    if (!payload) return

    if (payload.payment?.method === PaymentMethod.STRIPE) {
      await handleStripeCheckout(payload)
      return
    }

    try {
      setLoading(true)
      const reservation = await reservationService.create(payload)
      if (reservation) {
        dispatch(setReservation(reservation))
        clearCalendar()
        window.scrollTo(0, 0)
        setStep(checkoutSteps.length)
        setShowConfetti(true)
      }
      dispatch(clearCheckout())
    } catch (error: any) {
      refreshCalendar()
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className='w-full relative flex items-center justify-center'>
      {showConfetti && (
        <div className='absolute inset-0 z-10 overflow-hidden'>
          <Confetti
            width={windowDimension.width}
            height={windowDimension.height}
            recycle={false}
            numberOfPieces={400}
          />
        </div>
      )}
      <div className='w-full max-w-5xl px-4 sm:px-6 py-6 md:py-10 z-20'>
        <div
          className={`flex flex-col gap-8 items-start w-full ${
            isFinalStep ? 'max-w-xl mx-auto' : 'lg:flex-row'
          }`}
        >
          <div className={`w-full order-1 ${isFinalStep ? '' : 'lg:w-3/5 lg:flex-none'}`}>
            <Stepper
              items={checkoutSteps}
              currentStep={step}
              onStepChange={setStep}
              isLoading={isLoading}
              submitButtonText={isLoading ? 'Procesando...' : 'Continuar'}
              onFinalSubmit={handleFinalSubmit}
              showSecondaryButton={step > 1}
            />
          </div>
          {!isFinalStep && (
            <div className='w-full lg:w-2/5 lg:flex-none order-2 lg:sticky lg:top-34'>
              <Summary />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
