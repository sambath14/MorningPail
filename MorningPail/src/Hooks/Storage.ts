import { MMKVStorage } from '../Screens/Utils/Constants';
import { OfflineQueueAction, User, UserRole } from '../Screens/Utils/Types';

const KEYS = {
  TOKEN: 'auth_token',
  USER: 'auth_user',
  ROLE: 'auth_role',
  RIDER_OFFLINE_QUEUE: 'rider_offline_queue',
  SERVER_TIME_OFFSET_MS: 'server_time_offset_ms',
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
    if (role === 'consumer' || role === 'rider') {
      return role;
    }
    return null;
  },

  setRole(role: UserRole): void {
    MMKVStorage.set(KEYS.ROLE, role);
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
};
