import { ApolloClient, HttpLink, InMemoryCache, Observable, from } from '@apollo/client'
import { CombinedGraphQLErrors } from '@apollo/client/errors'
import { ErrorLink } from '@apollo/client/link/error'
import { AUTH_CONTEXT_KEYS, GRAPHQL_AUTH_ERROR_CODES } from './auth-constants'
import { isConcurrentRefreshError, refreshAccessToken } from '@/modules/session/services/refresh'

const refreshLink = new ErrorLink(({ error, operation, forward }) => {
  const isUnauthorized =
    CombinedGraphQLErrors.is(error) &&
    error.errors.some(
      (graphqlError) => graphqlError.extensions?.code === GRAPHQL_AUTH_ERROR_CODES.UNAUTHENTICATED,
    )

  if (!isUnauthorized || operation.getContext()[AUTH_CONTEXT_KEYS.REFRESH_RETRIED]) return

  operation.setContext({ [AUTH_CONTEXT_KEYS.REFRESH_RETRIED]: true })

  return new Observable((observer) => {
    let subscription: { unsubscribe: () => void } | undefined
    let cancelled = false

    refreshAccessToken()
      .then(() => {
        if (cancelled) return
        subscription = forward(operation).subscribe({
          next: (result) => observer.next(result),
          error: (retryError) => observer.error(retryError),
          complete: () => observer.complete(),
        })
      })
      .catch((refreshError) => {
        const authFailureIsAnonymous =
          operation.getContext()[AUTH_CONTEXT_KEYS.FAILURE_IS_ANONYMOUS]
        if (!authFailureIsAnonymous && !isConcurrentRefreshError(refreshError)) {
          window.location.href = '/login'
        }
        observer.error(refreshError)
      })

    return () => {
      cancelled = true
      subscription?.unsubscribe()
    }
  })
})

const httpLink = new HttpLink({
  uri: import.meta.env.VITE_SERVER_API + '/graphql',
  credentials: 'include',
})

export const apolloClient = new ApolloClient({
  link: from([refreshLink, httpLink]),
  cache: new InMemoryCache(),
})
