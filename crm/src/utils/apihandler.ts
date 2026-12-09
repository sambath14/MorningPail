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
    if (import.meta.env.DEV && config.url) {
      const urlPath = config.url.replace(/^https?:\/\/[^/]+/, '');
      if (
        urlPath.includes('undefined') ||
        urlPath.includes('null') ||
        urlPath.includes('[object') ||
        urlPath.includes('//')
      ) {
        throw new Error(`Unsafe request path detected in dev: "${config.url}"`);
      }
    }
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
        ...(record.summary !== undefined ? { summary: record.summary } : {}),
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

/**
 * API helper return shapes:
 * - `get<T>`, `post<T>`, `patch<T>`, `put<T>`, `del<T>`:
 *   Unwraps `{ success: true, data }` and returns the inner `data` directly as `T`.
 *   If the response is paginated (`{ success: true, data: [...], total, page, limit }`),
 *   `unwrapResponse` returns `{ items, total, page, limit }`.
 * - `getList<T>`:
 *   Explicitly returns `PaginatedList<T>` (`{ items: T[], page: number, limit: number, total: number }`).
 */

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
