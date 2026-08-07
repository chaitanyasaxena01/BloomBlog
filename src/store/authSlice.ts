import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AuthUser } from '../types';

export interface AuthState {
  status: boolean;
  userData: AuthUser | null;
}

const initialState: AuthState = {
  status: false,
  userData: null,
};

type LoginPayload = AuthUser | { userData: AuthUser };

function normalizeUser(payload: LoginPayload): AuthUser {
  if ('userData' in payload) {
    return payload.userData;
  }
  return payload;
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    login: (state, action: PayloadAction<LoginPayload>) => {
      state.status = true;
      state.userData = normalizeUser(action.payload);
    },
    logout: (state) => {
      state.status = false;
      state.userData = null;
    },
  },
});

export const { login, logout } = authSlice.actions;
export default authSlice.reducer;
