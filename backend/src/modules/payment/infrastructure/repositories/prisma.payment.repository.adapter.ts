import { Injectable } from '@nestjs/common'
import { PaymentPage } from '@/modules/payment/application/dto/payment-page.dto'
import { PaymentModel } from '@/modules/payment/domain/models/payment.model'
import { PrismaClient } from 'generated/prisma/client'
import { PaymentMapper } from '@/modules/payment/infrastructure/mappers/payment.mapper'
import { PaymentStatus } from '@/modules/payment/domain/enums/payment-status.enum'
import { PaymentFilterDto } from '@/modules/payment/application/dto/payment-filter.dto'
import { CreatePaymentDto } from '@/modules/payment/application/dto/create-payment.dto'
import { PaymentRepositoryPort } from '@/modules/payment/domain/repositories/payment.repository.port'
import { PaymentSpecificationBuilder } from './prisma.payment.specificationBuilder'

@Injectable()
export class PrismaPaymentRepositoryAdapter implements PaymentRepositoryPort {
  constructor(private prisma: PrismaClient) {}

  private readonly paymentMapper = new PaymentMapper()

  async createPayment(data: CreatePaymentDto): Promise<PaymentModel> {
    const createdPayment = await this.prisma.payment.create({
      data: {
        date: data.date,
        method: data.method,
        reference: data.reference,
        status: data.status,
        amount: data.amount,
        description: data.description,
        reservationId: data.reservationId,
      },
    })

    return this.paymentMapper.modelToDomain(createdPayment)
  }

  async updateStatus(id: number, status: PaymentStatus): Promise<PaymentModel> {
    const updatedPayment = await this.prisma.payment.update({
      where: {
        id,
      },
      data: {
        status,
      },
    })

    return this.paymentMapper.modelToDomain(updatedPayment)
  }

  async update(id: number, data: Partial<CreatePaymentDto>): Promise<PaymentModel> {
    const updatedPayment = await this.prisma.payment.update({
      where: { id },
      data: {
        date: data.date,
        amount: data.amount,
        method: data.method,
        status: data.status,
        reference: data.reference,
        description: data.description,
      },
    })

    return this.paymentMapper.modelToDomain(updatedPayment)
  }

  async findPayments(filters: PaymentFilterDto): Promise<PaymentPage> {
    const query = new PaymentSpecificationBuilder()
      .withSearch(filters.search)
      .withStatus(filters.status)
      .withMethod(filters.method)
      .withPagination(filters.page, filters.pageSize, filters.isUnpaged)
      .withReservationId(filters.reservationId)
      .withDateBetween(filters.fromDate, filters.toDate)
      .withOrderBy({ createdAt: 'desc' })
      .withInclude({ reservation: { include: { apartments: true } } })
      .build()

    const [payments, totalItems] = await this.prisma.$transaction([
      this.prisma.payment.findMany(query),
      this.prisma.payment.count({ where: query.where }),
    ])

    return {
      content: this.paymentMapper.modelsToDomain(payments),
      totalItems,
      totalPages: Math.ceil(totalItems / query.take),
      currentPage: filters.page,
      rowsPerPage: query.take,
    }
  }

  async existsById(id: number): Promise<boolean> {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      select: { id: true },
    })
    return !!payment
  }

  async findPayment(paymentId: number): Promise<PaymentModel | null> {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
    })

    if (!payment) return null
    return this.paymentMapper.modelToDomain(payment)
  }
}
