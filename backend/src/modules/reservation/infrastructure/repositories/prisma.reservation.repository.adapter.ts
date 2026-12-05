import { UserRole } from '@/common/enums/user-role.enum'
import { Injectable } from '@nestjs/common'
import { formatCurrency } from '@/common/utils/format-currency.util'
import { ReservationDto } from '@/modules/reservation/application/dto/reservation.dto'
import { NotificationType } from '@/modules/notification/domain/enums/notification-type.enum'
import { ReservationModel } from '@/modules/reservation/domain/models/reservation.model'
import { ReservationMapper } from '@/modules/reservation/infrastructure/mappers/reservation.mapper'
import { ReservationStatus } from '@/modules/reservation/domain/enums/reservation-status.enum'
import { NotificationStatus } from '@/modules/notification/domain/enums/notification-status.enum'
import { ReservationPageDto } from '@/modules/reservation/application/dto/reservation-page.dto'
import { ReservationFilterDto } from '@/modules/reservation/application/dto/reservation-filter.dto'
import { CreateReservationDto } from '@/modules/reservation/application/dto/create-reservation.dto'
import { Prisma, PrismaClient } from 'generated/prisma/client'
import { ReservationRepositoryPort } from '@/modules/reservation/domain/repositories/reservation.repository.port'
import { ApartmentNotAvailableError } from '@/common/errors/apartment-not-available.error'
import { ConcurrentReservationError } from '@/common/errors/concurrent-reservation.error'
import { ReservationSpecificationBuilder } from './prisma.reservation.specificationBuilder'
import { CreateReservationTransactionInput } from '@/modules/reservation/application/dto/create-reservation-transaction.dto'
import { withSerializationRetry } from '@/common/utils/with-serialization-retry.util'

@Injectable()
export class PrismaReservationRepositoryAdapter implements ReservationRepositoryPort {
  constructor(private prisma: PrismaClient) {}

  private readonly reservationMapper = new ReservationMapper()

  async findReservations(filters: ReservationFilterDto): Promise<ReservationPageDto> {
    const query = new ReservationSpecificationBuilder()
      .withUserId(filters.userId)
      .withApartmentId(filters.apartmentId)
      .withStatus(filters.status)
      .withType(filters.type)
      .withApartmentIds(filters.apartmentIds)
      .withSearch(filters.search)
      .withStayDates(filters.startDate, filters.endDate)
      .withTotalPriceBetween(filters.minPrice, filters.maxPrice)
      .withIsDeleted(false)
      .withOrderBy({ createdAt: 'desc' })
      .withPagination(filters.page, filters.pageSize, filters.isUnpaged)
      .withInclude({
        user: true,
        apartments: {
          include: {
            images: true,
          },
        },
        payments: true,
      })
      .build()

    const [reservations, reservationsCount] = await this.prisma.$transaction([
      this.prisma.reservation.findMany(query),
      this.prisma.reservation.count({
        where: query.where,
      }),
    ])

    return {
      content: this.reservationMapper.modelsToDomain(reservations),
      totalItems: reservationsCount,
      totalPages: Math.ceil(reservationsCount / (query.take || 10)),
      currentPage: filters.page,
      rowsPerPage: query.take,
    }
  }

  async createReservationWithRelations(
    input: CreateReservationTransactionInput,
  ): Promise<ReservationModel> {
    const { reservation: data, userId, userRole, payment } = input

    const created = await withSerializationRetry(
      () =>
        this.prisma.$transaction(
          async (tx) => {
            const isAvailable = await this.checkAvailability(
              data.apartmentIds,
              new Date(data.startDate),
              new Date(data.endDate),
              tx,
            )

            if (!isAvailable) {
              throw new ApartmentNotAvailableError()
            }

            const reservation = await tx.reservation.create({
              data: {
                type: data.type,
                status: data.status,
                persons: data.persons,
                endDate: new Date(data.endDate),
                startDate: new Date(data.startDate),
                totalPrice: data.totalPrice,
                clientName: data.clientName,
                clientEmail: data.clientEmail,
                clientPhone: data.clientPhone,
                user: { connect: { id: userId } },
                apartments: { connect: data.apartmentIds.map((id) => ({ id })) },
              },
              include: {
                apartments: { include: { promotion: true } },
                user: true,
              },
            })

            await tx.payment.create({
              data: {
                date: payment.date,
                amount: payment.amount,
                status: payment.status,
                method: payment.method,
                reference: payment.reference,
                description: payment.description,
                reservationId: reservation.id,
              },
            })

            if (userRole !== UserRole.ADMIN) {
              const clientLabel = reservation.clientName || reservation.user?.name || 'Un cliente'
              const amount = formatCurrency(payment.amount)
              const payload = { reservationId: reservation.id }

              await tx.notification.createMany({
                data: [
                  {
                    title: 'Nueva reserva por verificar',
                    body:
                      `${clientLabel} registró la reserva #${reservation.id} y reportó un pago de ${amount} ` +
                      `(Ref: ${payment.reference}). Verifica el pago para confirmar la reserva.`,
                    type: NotificationType.PAYMENT_ACTIVITY,
                    status: NotificationStatus.UNREAD,
                    userTargetRole: UserRole.ADMIN,
                    payload,
                  },
                  {
                    title: 'Reserva en proceso de confirmación',
                    body:
                      `Recibimos tu reserva #${reservation.id} y tu reporte de pago por ${amount} ` +
                      `(Ref: ${payment.reference}). Estamos verificándolo y te avisaremos cuando quede confirmada.`,
                    type: NotificationType.PAYMENT_ACTIVITY,
                    status: NotificationStatus.UNREAD,
                    userId,
                    payload,
                  },
                ],
              })
            }

            return reservation
          },
          {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
            maxWait: 5000,
            timeout: 10000,
          },
        ),
      { onExhausted: () => new ConcurrentReservationError() },
    )

    return this.reservationMapper.modelToDomain(created)
  }

  async findAvailableReservations(apartmentIds: number[], reserveIdToExclude?: number) {
    const result = await this.prisma.reservation.findMany({
      where: {
        isDeleted: false,
        ...(reserveIdToExclude && {
          id: {
            not: reserveIdToExclude,
          },
        }),
        apartments: {
          some: {
            id: { in: apartmentIds },
          },
        },
        status: {
          in: [ReservationStatus.CONFIRMED, ReservationStatus.PENDING],
        },
      },
    })

    return this.reservationMapper.modelsToDomain(result)
  }

  async existsById(id: number): Promise<boolean> {
    const reservation = await this.prisma.reservation.findFirst({
      where: {
        id,
        isDeleted: false,
      },
    })
    return !!reservation
  }

  async createReservation(data: CreateReservationDto, userId?: number): Promise<ReservationModel> {
    const reservation = await this.prisma.reservation.create({
      data: {
        type: data.type,
        status: data.status || ReservationStatus.PENDING,
        persons: data.persons,
        endDate: new Date(data.endDate),
        startDate: new Date(data.startDate),
        totalPrice: data.totalPrice,
        clientName: data.clientName,
        clientEmail: data.clientEmail,
        clientPhone: data.clientPhone,
        ...(userId && {
          user: {
            connect: { id: userId },
          },
        }),
        apartments: {
          connect: data.apartmentIds.map((id) => ({ id })),
        },
      },
      include: {
        apartments: {
          include: {
            promotion: true,
          },
        },
        user: true,
      },
    })

    return this.reservationMapper.modelToDomain(reservation)
  }

  async findByApartmentId(apartmentId: number): Promise<ReservationModel[]> {
    const reservations = await this.prisma.reservation.findMany({
      where: {
        apartments: {
          some: {
            id: apartmentId,
            isDeleted: false,
          },
        },
        isDeleted: false,
      },
      include: {
        payments: true,
        apartments: true,
        user: true,
      },
    })

    return this.reservationMapper.modelsToDomain(reservations)
  }

  async findReservationById(id: number): Promise<ReservationModel | null> {
    const reservation = await this.prisma.reservation.findFirst({
      where: {
        id,
        isDeleted: false,
      },
    })

    if (!reservation) return null
    return this.reservationMapper.modelToDomain(reservation)
  }

  async updateReservation(id: number, newData: Partial<ReservationDto>): Promise<ReservationModel> {
    const updatedReservation = await this.prisma.reservation.update({
      where: { id, isDeleted: false },
      data: {
        ...newData,
        startDate: newData.startDate ? new Date(newData.startDate) : undefined,
        endDate: newData.endDate ? new Date(newData.endDate) : undefined,
      },
      include: { apartments: true, user: true },
    })
    return this.reservationMapper.modelToDomain(updatedReservation)
  }

  async deleteReservation(id: number): Promise<void> {
    await this.prisma.reservation.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
      },
    })
  }

  async updateStatus(id: number, status: ReservationStatus): Promise<ReservationModel> {
    const updatedReservation = await this.prisma.reservation.update({
      where: { id, isDeleted: false },
      data: { status },
      include: { apartments: true, user: true },
    })

    return this.reservationMapper.modelToDomain(updatedReservation)
  }

  async checkAvailability(
    apartmentIds: number[],
    startDate: Date,
    endDate: Date,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    const db = tx ?? this.prisma

    const overlappingReservations = await db.reservation.count({
      where: {
        apartments: {
          some: {
            id: { in: apartmentIds },
          },
        },
        isDeleted: false,
        status: { in: [ReservationStatus.CONFIRMED, ReservationStatus.PENDING] },
        AND: [
          {
            OR: [
              {
                // Caso 1: La nueva reserva empieza durante una existente
                startDate: { lte: startDate },
                endDate: { gt: startDate },
              },
              {
                // Caso 2: La nueva reserva termina durante una existente
                startDate: { lt: endDate },
                endDate: { gte: endDate },
              },
              {
                // Caso 3: La nueva reserva envuelve completamente a una existente
                startDate: { gte: startDate },
                endDate: { lte: endDate },
              },
            ],
          },
        ],
      },
    })

    return overlappingReservations === 0
  }
}
