import { UserRole } from '@/common/enums/user-role.enum'
import { UserModel } from '@/modules/user/domain/models/user.model'
import { createHash } from 'crypto'
import { SeasonType } from '@/modules/season/domain/enums/season-type.enum'
import { RentalType } from '@/modules/reservation/domain/enums/rental-type.enum'
import { SeasonModel } from '@/modules/season/domain/models/season.model'
import { PaymentModel } from '@/modules/payment/domain/models/payment.model'
import { ExpenseModel } from '@/modules/expense/domain/models/expense.model'
import { PaymentStatus } from '@/modules/payment/domain/enums/payment-status.enum'
import { PaymentMethod } from '@/modules/payment/domain/enums/payment-method.enum'
import { EmployeeModel } from '@/modules/employee/domain/models/employee.model'
import { PromotionModel } from '@/modules/promotion/domain/models/promotion.model'
import { ApartmentModel } from '@/modules/apartment/domain/models/apartment.model'
import { AdjustmentUnit } from '@/modules/season/domain/enums/adjustment-unit.enum'
import { ExpenseCategory } from '@/modules/expense/domain/enums/expense-category.enum'
import { NotificationType } from '@/modules/notification/domain/enums/notification-type.enum'
import { ReservationModel } from '@/modules/reservation/domain/models/reservation.model'
import { ReservationStatus } from '@/modules/reservation/domain/enums/reservation-status.enum'
import { PromotionTypeEnum } from '@/modules/promotion/domain/enums/promotion-type.enum'
import { PriceModifierType } from '@/modules/season/domain/enums/price-modifier-type.enum'
import { NotificationModel } from '@/modules/notification/domain/models/notification.model'
import { NotificationStatus } from '@/modules/notification/domain/enums/notification-status.enum'
import { ApartmentStatusEnum } from '@/modules/apartment/domain/enums/apartment-status.enum'
import { VerificationCodeType } from '@/modules/verificationCode/domain/enums/verificationCode.enum'
import { VerificationCodeModel } from '@/modules/verificationCode/domain/models/verificationCode.model'

const NOW = new Date('2026-01-01T00:00:00.000Z')

export const buildUser = (overrides: Partial<UserModel> = {}): UserModel => ({
  id: 1,
  name: 'Víctor Pandolfi',
  lastName: 'Pandolfi',
  email: 'admin@marvig.com',
  role: UserRole.USER,
  reservations: [],
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides,
})

export const buildApartment = (overrides: Partial<ApartmentModel> = {}): ApartmentModel => ({
  id: 1,
  floor: 1,
  number: 'A-101',
  status: ApartmentStatusEnum.AVAILABLE,
  bedrooms: 2,
  bathrooms: 1,
  squareMeters: 45,
  pricePerDay: 50,
  images: [],
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides,
})

export const buildSeason = (overrides: Partial<SeasonModel> = {}): SeasonModel => ({
  id: 1,
  name: 'Temporada alta',
  startDate: new Date('2026-06-01T00:00:00.000Z'),
  endDate: new Date('2026-06-30T00:00:00.000Z'),
  value: 20,
  unit: AdjustmentUnit.PERCENTAGE,
  action: PriceModifierType.INCREASE,
  type: SeasonType.HIGH,
  isActive: true,
  apartmentIds: [],
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides,
})

export const buildPromotion = (overrides: Partial<PromotionModel> = {}): PromotionModel => ({
  id: 1,
  name: 'PROMO10',
  type: PromotionTypeEnum.PERCENTAGE,
  value: 10,
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides,
})

export const buildPayment = (overrides: Partial<PaymentModel> = {}): PaymentModel => ({
  id: 1,
  amount: 200,
  status: PaymentStatus.PENDING,
  method: PaymentMethod.PAGO_MOVIL,
  reference: 'REF-0001',
  date: NOW,
  reservationId: 10,
  ...overrides,
})

export const buildExpense = (overrides: Partial<ExpenseModel> = {}): ExpenseModel => ({
  id: 1,
  amount: 75.5,
  category: ExpenseCategory.MAINTENANCE,
  description: 'Ruptura de tubería principal',
  apartmentId: 1,
  paymentMethod: PaymentMethod.CASH,
  date: NOW,
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides,
})

export const buildReservation = (overrides: Partial<ReservationModel> = {}): ReservationModel => ({
  id: 10,
  type: RentalType.DAILY,
  status: ReservationStatus.PENDING,
  userId: 1,
  startDate: new Date('2026-06-15T00:00:00.000Z'),
  endDate: new Date('2026-06-19T00:00:00.000Z'),
  totalPrice: 200,
  persons: 4,
  clientName: 'Cliente Prueba',
  clientEmail: 'cliente@marvig.com',
  ...overrides,
})

export const buildEmployee = (overrides: Partial<EmployeeModel> = {}): EmployeeModel => ({
  id: 1,
  name: 'Juan',
  lastName: 'Pérez',
  email: 'juan.perez@marvig.com',
  phone: '0414-0000000',
  address: 'Calle 1, Porlamar',
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides,
})

export const buildNotification = (
  overrides: Partial<NotificationModel> = {},
): NotificationModel => ({
  id: 1,
  type: NotificationType.PAYMENT_ACTIVITY,
  body: 'Cuerpo de la notificación',
  title: 'Notificación de prueba',
  status: NotificationStatus.UNREAD,
  payload: '{}',
  userId: 1,
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides,
})

export const buildVerificationCode = (
  overrides: Partial<VerificationCodeModel> = {},
): VerificationCodeModel => ({
  id: 1,
  code: createHash('sha256').update('12345').digest('hex'),
  type: VerificationCodeType.PASSWORD_RESET,
  isUsed: false,
  userId: 1,
  attempts: 0,
  createdAt: NOW,
  expiresAt: new Date(Date.now() + 5 * 60 * 1000),
  nextAllowedAt: new Date(Date.now() - 60 * 1000),
  ...overrides,
})
