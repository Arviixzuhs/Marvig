import React from 'react'
import { Or } from '@/modules/auth/components/Or'
import { AuthBody } from '@/modules/auth/components/AuthBody'
import { AuthForm } from '@/modules/auth/components/AuthInputForm'
import { AuthSubmit } from '@/modules/auth/components/AuthSubmit'
import { AuthHeader } from '@/modules/auth/components/AuthHeader'
import { AuthFooter } from '@/modules/auth/components/AuthFooter'
import { useDispatch } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { authService } from '@/modules/auth/services'
import { setAuthFormdata } from '../slice/authSlice'
import type { IAuthSigning } from '@/modules/auth/services/interfaces'
import { ContinueWithGoogle } from '@/modules/auth/components/ContinueWithGoogle'

type RegisterField = keyof IAuthSigning
type RegisterErrors = Record<RegisterField, string>

interface IRegisterInputConfig {
  label: string
  name: RegisterField
  type: 'text' | 'email'
  placeholder: string
  requiredMessage: string
  pattern?: RegExp
  patternMessage?: string
}

const MAX_LENGTH = 100
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const NAME_REGEX = /^[a-zA-ZÀ-ÿ\s'-]+$/

const REGISTER_FIELD_CONFIGS: IRegisterInputConfig[] = [
  {
    label: 'Nombre',
    name: 'name',
    type: 'text',
    placeholder: 'Ingresa tu nombre.',
    requiredMessage: 'Por favor, ingresa tu nombre.',
    pattern: NAME_REGEX,
    patternMessage: 'Solo se permiten letras.',
  },
  {
    label: 'Apellido',
    name: 'lastName',
    type: 'text',
    placeholder: 'Ingresa tu apellido',
    requiredMessage: 'Por favor, ingresa tu apellido.',
    pattern: NAME_REGEX,
    patternMessage: 'Solo se permiten letras.',
  },
  {
    label: 'Email',
    name: 'email',
    type: 'email',
    placeholder: 'Escribe tu correo electrónico',
    requiredMessage: 'Por favor, ingresa un correo electrónico.',
    pattern: EMAIL_REGEX,
    patternMessage: 'Por favor, ingresa un correo electrónico válido.',
  },
]

const FIELD_CONFIG_MAP = Object.fromEntries(
  REGISTER_FIELD_CONFIGS.map((field) => [field.name, field]),
) as Record<RegisterField, IRegisterInputConfig>

const INITIAL_ERRORS: RegisterErrors = {
  name: '',
  lastName: '',
  email: '',
}

const validateField = (name: RegisterField, value: string): string => {
  const config = FIELD_CONFIG_MAP[name]
  const trimmedValue = value.trim()

  if (!trimmedValue) {
    return config.requiredMessage
  }

  if (config.pattern && !config.pattern.test(value)) {
    return config.patternMessage ?? 'Formato inválido.'
  }

  return ''
}

const validateForm = (values: IAuthSigning): RegisterErrors => ({
  name: validateField('name', values.name),
  lastName: validateField('lastName', values.lastName),
  email: validateField('email', values.email),
})

export const RegisterPage = () => {
  const navigate = useNavigate()
  const dispatch = useDispatch()

  const [data, setData] = React.useState<IAuthSigning>({
    email: '',
    name: '',
    lastName: '',
  })

  const [errors, setErrors] = React.useState<RegisterErrors>(INITIAL_ERRORS)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    const field = name as RegisterField

    if (value.length > MAX_LENGTH) {
      return
    }

    setData((prev) => ({
      ...prev,
      [field]: value,
    }))

    setErrors((prev) => ({
      ...prev,
      [field]: validateField(field, value),
    }))
  }

  const handleRegister = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()

    const formErrors = validateForm(data)
    const isValid = Object.values(formErrors).every((error) => error === '')

    setErrors(formErrors)

    if (!isValid) {
      return
    }

    try {
      await authService.signing(data)

      dispatch(
        setAuthFormdata({
          name: 'email',
          value: data.email,
        }),
      )

      navigate('/register/message')
    } catch (error) {
      console.error(error)
    }
  }

  const registerInputs = REGISTER_FIELD_CONFIGS.map(
    ({ requiredMessage, pattern, patternMessage, ...input }) => ({
      ...input,
      value: data[input.name],
      maxLength: MAX_LENGTH,
    }),
  )

  return (
    <AuthBody onSubmit={handleRegister}>
      <AuthHeader title='Crea tu cuenta' />
      <AuthForm inputs={registerInputs} handleChange={handleChange} errors={errors} />
      <AuthSubmit label='Continuar' />
      <Or />
      <ContinueWithGoogle />
      <AuthFooter href='/login' label='¿Ya estás registrado?' hrefLabel='Haz click aquí' />
    </AuthBody>
  )
}
