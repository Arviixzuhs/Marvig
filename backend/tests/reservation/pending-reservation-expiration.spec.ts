import { UserRole } from '@/common/enums/user-role.enum'
import { NotificationType } from '@/modules/notification/domain/enums/notification-type.enum'
import { buildReservation } from '../support/factories'
import { SchedulerRegistry } from '@nestjs/schedule'
import { ReservationStatus } from '@/modules/reservation/domain/enums/reservation-status.enum'
import { NotificationStatus } from '@/modules/notification/domain/enums/notification-status.enum'
import { ReservationRepositoryPort } from '@/modules/reservation/domain/repositories/reservation.repository.port'
import { NotificationRepositoryPort } from '@/modules/notification/domain/repositories/notification.repository.port'
import { PendingReservationScheduler } from '@/modules/reservation/application/scheduler/pending-reservation.scheduler'

describe('Expiración automática de reservas (C.P-20)', () => {
  let scheduler: PendingReservationScheduler
  let findPendingReservationsExpiredMock: jest.Mock
  let findPendingReservationsForReminderMock: jest.Mock
  let updateStatusMock: jest.Mock
  let markAdminReminderSentMock: jest.Mock
  let createNotificationMock: jest.Mock

  beforeEach(() => {
    findPendingReservationsExpiredMock = jest.fn().mockResolvedValue([])
    findPendingReservationsForReminderMock = jest.fn().mockResolvedValue([])
    updateStatusMock = jest.fn()
    markAdminReminderSentMock = jest.fn().mockResolvedValue(undefined)
    createNotificationMock = jest.fn().mockResolvedValue({})

    const reservationRepository = {
      findPendingReservationsExpired: findPendingReservationsExpiredMock,
      findPendingReservationsForReminder: findPendingReservationsForReminderMock,
      updateStatus: updateStatusMock,
      markAdminReminderSent: markAdminReminderSentMock,
    } as unknown as jest.Mocked<ReservationRepositoryPort>

    const notificationRepository = {
      createNotification: createNotificationMock,
    } as unknown as jest.Mocked<NotificationRepositoryPort>

    const schedulerRegistry = {
      addInterval: jest.fn(),
    } as unknown as SchedulerRegistry

    scheduler = new PendingReservationScheduler(
      reservationRepository,
      notificationRepository,
      schedulerRegistry,
    )
  })

  it('expira las reservas pendientes vencidas y notifica al cliente y al administrador', async () => {
    const expired = buildReservation({
      id: 10,
      status: ReservationStatus.PENDING,
      userId: 1,
      clientName: 'Cliente Prueba',
    })
    findPendingReservationsExpiredMock.mockResolvedValue([expired])
    updateStatusMock.mockResolvedValue(
      buildReservation({ id: 10, status: ReservationStatus.EXPIRED }),
    )

    await scheduler.handlePendingReservations()

    expect(updateStatusMock).toHaveBeenCalledWith(10, ReservationStatus.EXPIRED)
    expect(createNotificationMock).toHaveBeenCalledTimes(2)
    expect(createNotificationMock).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Tu reserva expiró',
        userId: 1,
        status: NotificationStatus.UNREAD,
        type: NotificationType.PAYMENT_ACTIVITY,
      }),
    )
    expect(createNotificationMock).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Reserva pendiente expirada',
        userTargetRole: UserRole.ADMIN,
        status: NotificationStatus.UNREAD,
      }),
    )
  })

  it('no modifica nada cuando no hay reservas expiradas', async () => {
    await scheduler.handlePendingReservations()

    expect(updateStatusMock).not.toHaveBeenCalled()
    expect(createNotificationMock).not.toHaveBeenCalled()
  })

  it('continúa expirando el resto aunque una reserva falle', async () => {
    const first = buildReservation({ id: 10, status: ReservationStatus.PENDING, userId: 1 })
    const second = buildReservation({ id: 11, status: ReservationStatus.PENDING, userId: 2 })
    findPendingReservationsExpiredMock.mockResolvedValue([first, second])
    updateStatusMock
      .mockRejectedValueOnce(new Error('fallo de base de datos'))
      .mockResolvedValueOnce(buildReservation({ id: 11, status: ReservationStatus.EXPIRED }))

    await scheduler.handlePendingReservations()

    expect(updateStatusMock).toHaveBeenCalledWith(10, ReservationStatus.EXPIRED)
    expect(updateStatusMock).toHaveBeenCalledWith(11, ReservationStatus.EXPIRED)
    expect(createNotificationMock).toHaveBeenCalledTimes(2)
  })

  it('envía el recordatorio al administrador y lo marca como enviado', async () => {
    const reminder = buildReservation({
      id: 20,
      status: ReservationStatus.PENDING,
      clientName: 'Ana Pérez',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    })
    findPendingReservationsForReminderMock.mockResolvedValue([reminder])

    await scheduler.handlePendingReservations()

    expect(createNotificationMock).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Reserva pendiente por verificar',
        userTargetRole: UserRole.ADMIN,
        status: NotificationStatus.UNREAD,
      }),
    )
    expect(markAdminReminderSentMock).toHaveBeenCalledWith(20)
  })
})
