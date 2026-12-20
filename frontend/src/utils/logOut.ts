import { sessionService } from '@/modules/session/services'

export const logOut = async () => {
  try {
    await sessionService.logout()
  } catch (error) {
    console.error('Error al cerrar sesión', error)
  }

  localStorage.removeItem('theme')
  localStorage.removeItem('token')
  window.location.href = '/'
}
