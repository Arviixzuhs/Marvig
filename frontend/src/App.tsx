import { LoginPage } from '@/modules/auth/pages/Login'
import { UserLayout } from '@/layout'
import { ConfigPage } from '@/modules/config'
import { LandingPage } from '@/modules/landing'
import { AdminLayout } from '@/modules/admin/layout'
import CreatePassword from './modules/auth/pages/CreatePassword'
import { RegisterPage } from '@/modules/auth/pages/Register'
import { AdminUserPage } from '@/modules/admin/pages/users'
import { ApartmentPage } from '@/modules/apartments/pages/apartment'
import { ApartmentsPage } from '@/modules/apartments/pages/apartments'
import { AuthMiddleware } from './middlewares/AuthMiddleware'
import { AdminReportsPage } from '@/modules/admin/pages/reports'
import { AdminPaymentPage } from '@/modules/admin/pages/payments'
import { AdminExpensePage } from '@/modules/admin/pages/expenses'
import { AdminPricingPage } from './modules/admin/pages/pricing/index.tsx'
import { AdminEmployeePage } from '@/modules/admin/pages/employees'
import RecoverPasswordCode from './modules/auth/pages/RecoverPasswordCode.tsx'
import { IsAdminMiddleware } from '@/modules/admin/middlewares/IsAdminMiddleware'
import RecoverPasswordEmail from './modules/auth/pages/RecoverPasswordEmail.tsx'
import RecoverPasswordChange from './modules/auth/pages/RecoverPasswordChange.tsx'
import { AdminPromotionPage } from '@/modules/admin/pages/promotion'
import { AdminApartmentPage } from '@/modules/admin/pages/apartments'
import { AdminDashboardPage } from '@/modules/admin/pages/dashboard'
import { MyReservationsPage } from './modules/reservations'
import { CheckoutSuccessPage } from '@/modules/checkout/pages/success'
import { AdminReservationPage } from '@/modules/admin/pages/reservations'
import { NationalCheckoutPage } from '@/modules/checkout/pages/national'
import ConfirmRegisterMessage from './modules/auth/pages/ConfirmRegisterMessage'
import { Navigate, Route, Routes } from 'react-router-dom'
import { LoadCurrentUserMiddleware } from '@/middlewares/LoadCurrentUserMiddleware'
import { RecoverPasswordMiddleware } from './middlewares/RecoverPasswordMiddleware.tsx'
import { LoadCurrentApartmentMiddleware } from './middlewares/LoadCurrentApartmentMiddleware'

function App() {
  return (
    <Routes>
      <Route path='*' element={<Navigate to='/' />} />
      <Route path='/login' element={<LoginPage />} />
      <Route path='/register' element={<RegisterPage />} />
      <Route path='/register/message' element={<ConfirmRegisterMessage />} />
      <Route path='/register/create-password/:confirmationToken' element={<CreatePassword />} />
      <Route element={<RecoverPasswordMiddleware />}>
        <Route path={'/recovery-password/email'} element={<RecoverPasswordEmail />} />
        <Route path={'/recovery-password/code'} element={<RecoverPasswordCode />} />
        <Route path={'/recovery-password/change'} element={<RecoverPasswordChange />} />
      </Route>
      
      <Route element={<LoadCurrentUserMiddleware />}>
        <Route element={<UserLayout />}>
          <Route element={<AuthMiddleware />}>
            <Route element={<ConfigPage />} path='/config' />
            <Route element={<MyReservationsPage />} path='/reservations' />
            <Route element={<CheckoutSuccessPage />} path='/checkout/success' />
          </Route>
          <Route element={<LandingPage />} path='/' />
          <Route element={<LoadCurrentApartmentMiddleware />}>
            <Route element={<NationalCheckoutPage />} path='/checkout/national/:apartmentId' />
            <Route element={<ApartmentPage />} path='/apartment/:apartmentId' />
          </Route>
          <Route element={<ApartmentsPage />} path='/apartments' />
        </Route>
      </Route>

      <Route element={<IsAdminMiddleware />}>
        <Route element={<AdminLayout />} path='/admin'>
          <Route element={<AdminUserPage />} path='users' />
          <Route element={<AdminReportsPage />} path='reports' />
          <Route element={<AdminPaymentPage />} path='payments' />
          <Route element={<AdminExpensePage />} path='expenses' />
          <Route element={<AdminPricingPage />} path='pricing' />
          <Route element={<AdminEmployeePage />} path='employees' />
          <Route element={<AdminDashboardPage />} path='dashboard' />
          <Route element={<AdminApartmentPage />} path='apartments' />
          <Route element={<AdminPromotionPage />} path='promotions' />
          <Route element={<AdminReservationPage />} path='reservations' />
        </Route>
      </Route>
    </Routes>
  )
}

export default App
