import React from 'react'
import { Outlet } from 'react-router-dom'
import { clearMyUser, setIsUserLoading, setMyUser } from '@/features/userSlice'
import { userService } from '@/services/user'
import { useDispatch } from 'react-redux'
import axios from 'axios'
import { CombinedGraphQLErrors } from '@apollo/client/errors'
import { GRAPHQL_AUTH_ERROR_CODES } from '@/api/auth-constants'

const isAuthenticationError = (error: unknown) =>
  (axios.isAxiosError(error) && error.response?.status === 401) ||
  (CombinedGraphQLErrors.is(error) &&
    error.errors.some(
      (graphqlError) => graphqlError.extensions?.code === GRAPHQL_AUTH_ERROR_CODES.UNAUTHENTICATED,
    ))

export const LoadCurrentUserMiddleware = () => {
  const dispatch = useDispatch()

  const loadData = async () => {
    try {
      dispatch(setIsUserLoading(true))
      const data = await userService.findCurrent()
      if (!data) {
        dispatch(clearMyUser())
        return
      }
      dispatch(setMyUser(data))
    } catch (error) {
      if (isAuthenticationError(error)) {
        dispatch(clearMyUser())
      } else {
        console.error('No se pudo cargar el usuario actual.', error)
      }
    } finally {
      dispatch(setIsUserLoading(false))
    }
  }

  React.useEffect(() => {
    loadData()
  }, [])

  return <Outlet />
}
