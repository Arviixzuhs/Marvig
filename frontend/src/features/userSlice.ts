import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { UserModel } from '@/models/UserModel'

export interface IUserSlice {
  data: UserModel | null
  isLoading: boolean
}

export const manageUserSlice = createSlice({
  name: 'user',
  initialState: {
    data: null,
    isLoading: false,
  } as IUserSlice,
  reducers: {
    setMyUser: (state, action: PayloadAction<UserModel | null>) => {
      state.data = action.payload
    },
    clearMyUser: (state) => {
      state.data = null
    },
    setIsUserLoading: (state, action) => {
      state.isLoading = action.payload
    },
  },
})

export const { setMyUser, clearMyUser, setIsUserLoading } = manageUserSlice.actions
