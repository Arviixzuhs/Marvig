import { api, authApi } from '@/api/axios-client'
import type { SessionInfo, ValidatedSession } from '@/modules/session/services/interfaces'

export const sessionService = {
  logout: () => authApi.post('/sessions/logout'),
  validate: async (): Promise<ValidatedSession> => {
    const { data } = await api.get<ValidatedSession>('/sessions/validate')
    return data
  },
  getSessions: async (): Promise<SessionInfo[]> => {
    const { data } = await api.get<SessionInfo[]>('/sessions')
    return data
  },
  revokeSession: (sessionId: string) => api.delete(`/sessions/${sessionId}`),
  revokeOtherSessions: () => api.post('/sessions/revoke-others'),
}
