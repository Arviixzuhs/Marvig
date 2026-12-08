import React from 'react'
import { Or } from '@/modules/auth/components/Or'
import { AuthBody } from '@/modules/auth/components/AuthBody'
import { AuthForm } from '@/modules/auth/components/AuthInputForm'
import { setMyUser } from '@/features/userSlice'
import { AuthHeader } from '@/modules/auth/components/AuthHeader'
import { AuthFooter } from '@/modules/auth/components/AuthFooter'
import { AuthSubmit } from '@/modules/auth/components/AuthSubmit'
import { useDispatch } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { authService } from '@/modules/auth/services'
import type { IAuthLoginUser } from '@/modules/auth/services/interfaces'
import { AuthLoginOptions } from '@/modules/auth/components/AuthLoginOptions'
import { ContinueWithGoogle } from '@/modules/auth/components/ContinueWithGoogle'

type LoginField = keyof IAuthLoginUser
type LoginErrors = Record<LoginField, string>

const REQUIRED_MESSAGES: Record<LoginField, string> = {
  email: 'Por favor, ingresa tu correo electrónico.',
  password: 'Por favor, ingresa tu contraseña.',
}

const LOGIN_INPUTS = [
  {
    label: 'Email',
    name: 'email' as const,
    type: 'text',
    placeholder: 'Ingresa tu correo electrónico',
  },
  {
    label: 'Contraseña',
    name: 'password' as const,
    type: 'password',
    placeholder: 'Ingresa tu contraseña',
  },
]

const validateField = (name: LoginField, value: string): string =>
  value.trim() === '' ? REQUIRED_MESSAGES[name] : ''

const validateForm = (values: IAuthLoginUser): LoginErrors => ({
  email: validateField('email', values.email),
  password: validateField('password', values.password),
})

export const LoginPage = () => {
  const navigate = useNavigate()
  const dispatch = useDispatch()

  const [data, setData] = React.useState<IAuthLoginUser>({
    email: '',
    password: '',
  })

  const [errors, setErrors] = React.useState<LoginErrors>({
    email: '',
    password: '',
  })

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    const field = name as LoginField

    setData((prev) => ({
      ...prev,
      [field]: value,
    }))

    setErrors((prev) => ({
      ...prev,
      [field]: validateField(field, value),
    }))
  }

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()

    const formErrors = validateForm(data)
    const hasErrors = Object.values(formErrors).some(Boolean)

    if (hasErrors) {
      setErrors(formErrors)
      return
    }

    try {
      const response = await authService.login(data)
      const { user } = response.data
      dispatch(setMyUser(user))
      navigate('/')
    } catch {}
  }

  return (
    <AuthBody onSubmit={handleLogin}>
      <AuthHeader title='¡Hola! Bienvenido' description='' />
      <AuthForm inputs={LOGIN_INPUTS} handleChange={handleChange} errors={errors} />
      <AuthLoginOptions />
      <AuthSubmit label='Iniciar sesión' />
      <Or />
      <ContinueWithGoogle />
      <AuthFooter href='/register/' label='¿No estás registrado aún?' hrefLabel='Crea una cuenta' />
    </AuthBody>
  )
}
