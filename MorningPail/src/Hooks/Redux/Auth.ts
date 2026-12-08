import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Storage } from '../Storage';
import { User, UserRole } from '../../Screens/Utils/Types';

interface AuthState {
  token: string | null;
  user: User | null;
  role: UserRole | null;
}

const initialState: AuthState = {
  token: Storage.getToken(),
  user: Storage.getUser(),
  role: Storage.getRole(),
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (
      state,
      action: PayloadAction<{ token: string; user: User; role: UserRole }>,
    ) => {
      state.token = action.payload.token;
      state.user = action.payload.user;
      state.role = action.payload.role;
      Storage.setToken(action.payload.token);
      Storage.setUser(action.payload.user);
      Storage.setRole(action.payload.role);
    },
    updateUser: (state, action: PayloadAction<User>) => {
      state.user = action.payload;
      Storage.setUser(action.payload);
    },
    logout: state => {
      state.token = null;
      state.user = null;
      state.role = null;
      Storage.clearAuthStorage();
    },
  },
});

export const { setCredentials, updateUser, logout } = authSlice.actions;
export default authSlice.reducer;
