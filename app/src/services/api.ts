import axios, { InternalAxiosRequestConfig, AxiosError } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

const PORTA_API = 3000;
const PREFIXO_API = '/api/v1';

// Em dev, descobre o IP do PC automaticamente a partir do host de onde o
// Expo serviu o app (hostUri tipo "192.168.1.25:8081"). Assim o login
// funciona em qualquer rede sem precisar editar o IP na mão.
function resolverBaseUrlDev(): string {
  // No navegador (web) o backend está no mesmo localhost
  if (Platform.OS === 'web') {
    return `http://localhost:${PORTA_API}${PREFIXO_API}`;
  }

  // No celular, extrai o IP do host do Expo
  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as any).expoGoConfig?.debuggerHost ??
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ??
    (Constants as any).manifest?.debuggerHost;

  const host = hostUri ? String(hostUri).split(':')[0] : null;

  // Fallback para o IP fixo caso não consiga detectar
  const ip = host || '192.168.1.25';
  return `http://${ip}:${PORTA_API}${PREFIXO_API}`;
}

const BASE_URL = __DEV__
  ? resolverBaseUrlDev()
  : 'https://api.verofi.com.br/api/v1';

const api = axios.create({ baseURL: BASE_URL, timeout: 15_000 });

// Injeta access token em toda requisição
api.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const token = await AsyncStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto-refresh quando o token expirar
api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const refreshToken = await AsyncStorage.getItem('refreshToken');
        const { data } = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken });
        await AsyncStorage.setItem('accessToken', data.accessToken);
        await AsyncStorage.setItem('refreshToken', data.refreshToken);
        original.headers.Authorization = `Bearer ${data.accessToken}`;
        return api(original);
      } catch {
        await AsyncStorage.multiRemove(['accessToken', 'refreshToken']);
        // O store vai detectar a ausência dos tokens e redirecionar para login
      }
    }
    return Promise.reject(error);
  }
);

export default api;
