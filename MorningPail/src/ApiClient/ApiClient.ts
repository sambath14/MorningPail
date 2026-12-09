import axios, { AxiosRequestConfig } from 'axios';
import { createNavigationContainerRef } from '@react-navigation/native';
import { BASE_URL } from './Constants';
import { ApiPaginatedSuccess, ApiSuccess } from './ApiTypes';
import { Storage } from '../Hooks/Storage';
import { RootStackParamList } from '../Screens/Utils/Types';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

export interface PaginatedListResult<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
}

export const assertSafeRequestUrl = (fullUrl: string): void => {
  if (!__DEV__) {
    return;
  }
  const withoutProtocol = fullUrl.replace(/^https?:\/\//, '');
  const pathPart = withoutProtocol.includes('/')
    ? withoutProtocol.slice(withoutProtocol.indexOf('/'))
    : '';

  if (
    fullUrl.includes('undefined') ||
    fullUrl.includes('null') ||
    fullUrl.includes('[object') ||
    pathPart.includes('//')
  ) {
    throw new Error(`Unsafe request URL detected: ${fullUrl}`);
  }
};

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  config => {
    const fullUrl = `${config.baseURL ?? ''}${config.url ?? ''}`;
    assertSafeRequestUrl(fullUrl);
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
        // Clears auth token & user, NEVER clears rider offline queue
        Storage.clearAuthStorage();
      }
    }
    return Promise.reject(error);
  },
);

/**
 * Performs a GET request and returns the unwrapped inner `data` payload (`T`).
 */
export const get = async <T>(
  url: string,
  config?: AxiosRequestConfig,
): Promise<T> => {
  const response = await api.get<ApiSuccess<T>>(url, config);
  return response.data.data;
};

/**
 * Performs a paginated GET request and returns `{ items, page, limit, total }`
 * extracted from `{ data: [...], page, limit, total }`.
 */
export const getList = async <T>(
  url: string,
  config?: AxiosRequestConfig,
): Promise<PaginatedListResult<T>> => {
  const response = await api.get<ApiPaginatedSuccess<T>>(url, config);
  const body = response.data;
  return {
    items: Array.isArray(body?.data) ? body.data : [],
    page: body?.page ?? 1,
    limit: body?.limit ?? 20,
    total: body?.total ?? 0,
  };
};

/**
 * Performs a POST request and returns the unwrapped inner `data` payload (`T`).
 */
export const post = async <T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
): Promise<T> => {
  const response = await api.post<ApiSuccess<T>>(url, data, config);
  return response.data.data;
};

/**
 * Performs a PATCH request and returns the unwrapped inner `data` payload (`T`).
 */
export const patch = async <T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
): Promise<T> => {
  const response = await api.patch<ApiSuccess<T>>(url, data, config);
  return response.data.data;
};

/**
 * Performs a PUT request and returns the unwrapped inner `data` payload (`T`).
 */
export const put = async <T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
): Promise<T> => {
  const response = await api.put<ApiSuccess<T>>(url, data, config);
  return response.data.data;
};

/**
 * Performs a DELETE request and returns the unwrapped inner `data` payload (`T`).
 */
export const del = async <T>(
  url: string,
  config?: AxiosRequestConfig,
): Promise<T> => {
  const response = await api.delete<ApiSuccess<T>>(url, config);
  return response.data.data;
};

export default api;
