import axios, { type AxiosRequestConfig } from 'axios';
import { API_BASE_URL } from '../constants/api';
import { TOKEN_KEY } from './constants';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      if (window.location.hash !== '#/login') {
        window.location.hash = '#/login';
      }
    }
    return Promise.reject(error);
  },
);

function unwrapResponse<T>(body: unknown): T {
  if (body && typeof body === 'object' && 'success' in body && 'data' in body) {
    const record = body as Record<string, unknown>;
    if ('total' in record) {
      return {
        items: record.data,
        total: record.total,
        page: record.page,
        limit: record.limit,
      } as T;
    }
    return record.data as T;
  }
  return body as T;
}

export interface PaginatedList<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
}

export async function getList<T>(url: string, config?: AxiosRequestConfig): Promise<PaginatedList<T>> {
  const res = await api.get(url, config);
  const body = res.data as Record<string, unknown> | undefined;
  const items = Array.isArray(body?.data) ? (body.data as T[]) : [];
  return {
    items,
    page: Number(body?.page ?? 1),
    limit: Number(body?.limit ?? (items.length || 20)),
    total: Number(body?.total ?? items.length),
  };
}

export async function get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const res = await api.get(url, config);
  return unwrapResponse<T>(res.data);
}

export async function post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
  const res = await api.post(url, data, config);
  return unwrapResponse<T>(res.data);
}

export async function patch<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
  const res = await api.patch(url, data, config);
  return unwrapResponse<T>(res.data);
}

export async function put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
  const res = await api.put(url, data, config);
  return unwrapResponse<T>(res.data);
}

export async function del<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const res = await api.delete(url, config);
  return unwrapResponse<T>(res.data);
}

export default api;
