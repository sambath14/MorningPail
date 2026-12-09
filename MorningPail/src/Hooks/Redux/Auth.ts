import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  deleteToken,
  getMessaging,
  getToken,
} from '@react-native-firebase/messaging';
import { post } from '../../ApiClient/ApiClient';
import { ENDPOINTS } from '../../ApiClient/Constants';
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

export const logout = createAsyncThunk<
  void,
  void,
  { state: { auth: AuthState } }
>('auth/logout', async (_arg, { getState }) => {
  const { token } = getState().auth;
  let fcmToken = Storage.getFcmToken() ?? undefined;

  if (!fcmToken) {
    try {
      fcmToken = (await getToken(getMessaging())) || undefined;
    } catch (error) {
      console.warn('Unable to retrieve an FCM token during logout.', error);
    }
  }

  if (token) {
    try {
      await post(ENDPOINTS.AUTH_LOGOUT, fcmToken ? { fcmToken } : {});
    } catch (error) {
      console.warn('Unable to notify the backend during logout.', error);
    }
  }

  try {
    await deleteToken(getMessaging());
  } catch (error) {
    console.warn('Unable to delete the local FCM token during logout.', error);
  }

  try {
    Storage.clearFcmToken();
  } catch (error) {
    console.warn('Unable to clear the stored FCM token during logout.', error);
  }
});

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
  },
  extraReducers: builder => {
    builder.addCase(logout.fulfilled, state => {
      state.token = null;
      state.user = null;
      state.role = null;
      Storage.clearAuthStorage();
    });
  },
});

export const { setCredentials, updateUser } = authSlice.actions;
export default authSlice.reducer;
