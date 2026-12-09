import axios, { AxiosRequestConfig } from 'axios';
import { createNavigationContainerRef } from '@react-navigation/native';
import { BASE_URL } from './Constants';
import { Storage } from '../Hooks/Storage';
import { RootStackParamList } from '../Screens/Utils/Types';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  config => {
    const token = Storage.getToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  error => Promise.reject(error),
);

export const extractErrorMessage = (error: unknown): string => {
  if (!error) {
    return 'Something went wrong. Please try again.';
  }
  const err = error as {
    message?: string;
    code?: string;
    response?: {
      status?: number;
      data?: { message?: string; error?: string };
    };
  };
  const serverMsg = err?.response?.data?.message ?? err?.response?.data?.error;
  if (serverMsg && typeof serverMsg === 'string') {
    return serverMsg;
  }
  if (err?.code === 'ECONNABORTED') {
    return 'Request timed out. Please try again.';
  }
  if (err?.message && typeof err.message === 'string') {
    return err.message;
  }
  return 'Network error. Please check your connection.';
};

api.interceptors.response.use(
  response => response,
  async error => {
    const config = error?.config as
      | (AxiosRequestConfig & { _retried?: boolean })
      | undefined;
    const isGet = config?.method?.toLowerCase() === 'get';
    const isNetworkOrTimeout =
      !error?.response || error?.code === 'ECONNABORTED';

    if (config && isGet && isNetworkOrTimeout && !config._retried) {
      config._retried = true;
      return api.request(config);
    }

    if (error?.response?.status === 401) {
      const url = config?.url ?? '';
      if (!url.includes('/auth/')) {
        // Clears auth token & user, NEVER clears rider offline queue,
        // and keeps user on current screen so error reason can be displayed
        Storage.clearAuthStorage();
      }
    }
    return Promise.reject(error);
  },
);

function unwrapResponse<T>(body: unknown): T {
  if (body && typeof body === 'object' && 'success' in body && 'data' in body) {
    return (body as { data: T }).data;
  }
  return body as T;
}

export const get = async <T>(
  url: string,
  config?: AxiosRequestConfig,
): Promise<T> => {
  const response = await api.get(url, config);
  return unwrapResponse<T>(response.data);
};

export const post = async <T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
): Promise<T> => {
  const response = await api.post(url, data, config);
  return unwrapResponse<T>(response.data);
};

export const patch = async <T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
): Promise<T> => {
  const response = await api.patch(url, data, config);
  return unwrapResponse<T>(response.data);
};

export const put = async <T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
): Promise<T> => {
  const response = await api.put(url, data, config);
  return unwrapResponse<T>(response.data);
};

export const del = async <T>(
  url: string,
  config?: AxiosRequestConfig,
): Promise<T> => {
  const response = await api.delete(url, config);
  return unwrapResponse<T>(response.data);
};

export default api;
