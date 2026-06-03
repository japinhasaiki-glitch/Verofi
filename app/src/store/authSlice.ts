import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../services/api';

interface User {
  id: string;
  nome: string;
  email: string;
  plano: string;
}

interface AuthState {
  user: User | null;
  loading: boolean;
  error: string | null;
}

const initialState: AuthState = { user: null, loading: false, error: null };

export const login = createAsyncThunk(
  'auth/login',
  async (creds: { email: string; senha: string }, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/auth/login', creds);
      await AsyncStorage.setItem('accessToken', data.accessToken);
      await AsyncStorage.setItem('refreshToken', data.refreshToken);
      return data.user as User;
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.error ?? 'Erro ao fazer login.');
    }
  }
);

export const register = createAsyncThunk(
  'auth/register',
  async (body: { nome: string; email: string; senha: string }, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/auth/register', body);
      await AsyncStorage.setItem('accessToken', data.accessToken);
      await AsyncStorage.setItem('refreshToken', data.refreshToken);
      return data.user as User;
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.error ?? 'Erro ao criar conta.');
    }
  }
);

export const loadUser = createAsyncThunk('auth/loadUser', async (_, { rejectWithValue }) => {
  try {
    const token = await AsyncStorage.getItem('accessToken');
    if (!token) return rejectWithValue('no-token');
    const { data } = await api.get('/auth/me');
    return data.user as User;
  } catch {
    return rejectWithValue('session-invalid');
  }
});

export const logout = createAsyncThunk('auth/logout', async () => {
  try { await api.post('/auth/logout'); } catch { /* ignora */ }
  await AsyncStorage.multiRemove(['accessToken', 'refreshToken']);
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearError(state) { state.error = null; },
  },
  extraReducers: (builder) => {
    const pending   = (s: AuthState) => { s.loading = true; s.error = null; };
    const fulfilled = (s: AuthState, a: PayloadAction<User>) => { s.loading = false; s.user = a.payload; };
    const rejected  = (s: AuthState, a: any) => { s.loading = false; s.error = a.payload; };

    builder
      .addCase(login.pending, pending).addCase(login.fulfilled, fulfilled).addCase(login.rejected, rejected)
      .addCase(register.pending, pending).addCase(register.fulfilled, fulfilled).addCase(register.rejected, rejected)
      .addCase(loadUser.pending, pending).addCase(loadUser.fulfilled, fulfilled).addCase(loadUser.rejected, (s) => { s.loading = false; })
      .addCase(logout.fulfilled, (s) => { s.user = null; });
  },
});

export const { clearError } = authSlice.actions;
export default authSlice.reducer;
