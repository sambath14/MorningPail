import { MMKVStorage } from '../Screens/Utils/Constants';
import {
  CartItem,
  OfflineQueueAction,
  PendingCheckout,
  User,
  UserRole,
} from '../Screens/Utils/Types';

const KEYS = {
  TOKEN: 'auth_token',
  USER: 'auth_user',
  ROLE: 'auth_role',
  FCM_TOKEN: 'fcm_token',
  RIDER_OFFLINE_QUEUE: 'rider_offline_queue',
  SERVER_TIME_OFFSET_MS: 'server_time_offset_ms',
  CART_ITEMS: 'consumer_cart_items',
  PENDING_CHECKOUT: 'consumer_pending_checkout',
} as const;

export const Storage = {
  getToken(): string | null {
    return MMKVStorage.getString(KEYS.TOKEN) ?? null;
  },

  setToken(token: string): void {
    MMKVStorage.set(KEYS.TOKEN, token);
  },

  getUser(): User | null {
    const raw = MMKVStorage.getString(KEYS.USER);
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  },

  setUser(user: User): void {
    MMKVStorage.set(KEYS.USER, JSON.stringify(user));
  },

  getRole(): UserRole | null {
    const role = MMKVStorage.getString(KEYS.ROLE);
    if (role === 'customer' || role === 'rider') {
      return role;
    }
    return null;
  },

  setRole(role: UserRole): void {
    MMKVStorage.set(KEYS.ROLE, role);
  },

  getFcmToken(): string | null {
    return MMKVStorage.getString(KEYS.FCM_TOKEN) ?? null;
  },

  setFcmToken(token: string): void {
    MMKVStorage.set(KEYS.FCM_TOKEN, token);
  },

  clearFcmToken(): void {
    MMKVStorage.remove(KEYS.FCM_TOKEN);
  },

  clearAuthStorage(): void {
    MMKVStorage.remove(KEYS.TOKEN);
    MMKVStorage.remove(KEYS.USER);
    MMKVStorage.remove(KEYS.ROLE);
    // Intentionally NEVER clears KEYS.RIDER_OFFLINE_QUEUE
  },

  getOfflineQueue(): OfflineQueueAction[] {
    const raw = MMKVStorage.getString(KEYS.RIDER_OFFLINE_QUEUE);
    if (!raw) {
      return [];
    }
    try {
      return JSON.parse(raw) as OfflineQueueAction[];
    } catch {
      return [];
    }
  },

  setOfflineQueue(queue: OfflineQueueAction[]): void {
    MMKVStorage.set(KEYS.RIDER_OFFLINE_QUEUE, JSON.stringify(queue));
  },

  getServerTimeOffset(): number {
    return MMKVStorage.getNumber(KEYS.SERVER_TIME_OFFSET_MS) ?? 0;
  },

  setServerTimeOffset(offsetMs: number): void {
    MMKVStorage.set(KEYS.SERVER_TIME_OFFSET_MS, offsetMs);
  },

  getCart(): CartItem[] {
    const raw = MMKVStorage.getString(KEYS.CART_ITEMS);
    if (!raw) {
      return [];
    }
    try {
      return JSON.parse(raw) as CartItem[];
    } catch {
      return [];
    }
  },

  setCart(items: CartItem[]): void {
    MMKVStorage.set(KEYS.CART_ITEMS, JSON.stringify(items));
  },

  getPendingCheckout(): PendingCheckout | null {
    const raw = MMKVStorage.getString(KEYS.PENDING_CHECKOUT);
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as PendingCheckout;
    } catch {
      return null;
    }
  },

  setPendingCheckout(pending: PendingCheckout): void {
    MMKVStorage.set(KEYS.PENDING_CHECKOUT, JSON.stringify(pending));
  },

  clearPendingCheckout(): void {
    MMKVStorage.remove(KEYS.PENDING_CHECKOUT);
  },
};
