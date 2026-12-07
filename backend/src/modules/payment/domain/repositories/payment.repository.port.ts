import { PaymentPage } from '@/modules/payment/application/dto/payment-page.dto'
import { PaymentModel } from '@/modules/payment/domain/models/payment.model'
import { CreatePaymentDto } from '@/modules/payment/application/dto/create-payment.dto'
import { PaymentFilterDto } from '@/modules/payment/application/dto/payment-filter.dto'

export interface PaymentRepositoryPort {
  update(id: number, data: Partial<CreatePaymentDto>): Promise<PaymentModel>
  existsById(paymentId: number): Promise<boolean>
  findPayment(paymentId: number): Promise<PaymentModel | null>
  findPayments(filters: PaymentFilterDto): Promise<PaymentPage>
  updateStatus(id: number, status: string): Promise<PaymentModel>
  createPayment(payment: CreatePaymentDto): Promise<PaymentModel>
}
