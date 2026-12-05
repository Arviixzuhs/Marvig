import { authSlice } from '@/modules/auth/slice/authSlice'
import { chatbotSlice } from '@/features/chatbotSlice'
import { manageUserSlice } from '@/features/userSlice'
import { manageCheckoutSlice } from '@/features/checkoutSlice'
import { manageAppTableSlice } from '@/features/appTableSlice'
import { manageApartmentSlice } from '@/features/apartmentSlice'
import { manageReservationSlice } from '@/features/reservationSlice'
import { combineReducers, configureStore } from '@reduxjs/toolkit'

const appReducer = combineReducers({
  user: manageUserSlice.reducer,
  auth: authSlice.reducer,
  chatbot: chatbotSlice.reducer,
  checkout: manageCheckoutSlice.reducer,
  appTable: manageAppTableSlice.reducer,
  apartment: manageApartmentSlice.reducer,
  reservation: manageReservationSlice.reducer,
})

const store = configureStore({
  reducer: appReducer,
})

export type RootState = ReturnType<typeof store.getState>

export default store
