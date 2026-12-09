import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { Storage } from './Storage';
import { OfflineQueueAction } from '../Screens/Utils/Types';

export interface QueuedRiderAction extends OfflineQueueAction {
  deviceTime: string;
  serverTimeOffset: number;
  gpsTime?: string;
}

export type ServerSyncStatus = 'accepted' | 'duplicate' | 'rejected';

export interface SyncActionResult {
  status: ServerSyncStatus;
  reason?: string;
}

export const generateClientActionId = (): string => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => {
    const rand = Math.floor(Math.random() * 16);
    const val = char === 'x' ? rand : (rand & 0x3) | 0x8;
    return val.toString(16);
  });
};

export const enqueueOfflineAction = (
  action: Omit<
    QueuedRiderAction,
    'clientActionId' | 'createdAt' | 'synced' | 'attempts' | 'deviceTime' | 'serverTimeOffset'
  >,
): QueuedRiderAction => {
  const queue = Storage.getOfflineQueue() as QueuedRiderAction[];
  const nowIso = new Date().toISOString();
  const entry: QueuedRiderAction = {
    ...action,
    clientActionId: generateClientActionId(),
    deviceTime: nowIso,
    serverTimeOffset: Storage.getServerTimeOffset(),
    createdAt: nowIso,
    synced: false,
    attempts: 0,
  };
  Storage.setOfflineQueue([...queue, entry]);
  return entry;
};

export const getPendingOfflineActions = (): QueuedRiderAction[] =>
  (Storage.getOfflineQueue() as QueuedRiderAction[]).filter(item => !item.synced);

export const syncOfflineQueue = async (
  submitFn: (action: QueuedRiderAction) => Promise<SyncActionResult>,
  onProgress?: (current: number, total: number) => void,
  onRejected?: (action: QueuedRiderAction, reason: string) => void,
): Promise<{
  syncedCount: number;
  failedCount: number;
  rejectedReasons: string[];
}> => {
  const queue = Storage.getOfflineQueue() as QueuedRiderAction[];
  const pending = queue.filter(item => !item.synced);
  if (pending.length === 0) {
    return { syncedCount: 0, failedCount: 0, rejectedReasons: [] };
  }

  let syncedCount = 0;
  let failedCount = 0;
  const rejectedReasons: string[] = [];
  const removeIds = new Set<string>();
  const updated = [...queue];

  for (let i = 0; i < pending.length; i += 1) {
    const item = pending[i];
    onProgress?.(i + 1, pending.length);

    const idx = updated.findIndex(q => q.clientActionId === item.clientActionId);
    if (idx === -1) {
      continue;
    }

    try {
      const result = await submitFn(item);
      if (
        result.status === 'accepted' ||
        result.status === 'duplicate' ||
        result.status === 'rejected'
      ) {
        removeIds.add(item.clientActionId);
        syncedCount += 1;
        if (result.status === 'rejected') {
          const reason = result.reason || 'Action rejected by server';
          rejectedReasons.push(reason);
          onRejected?.(item, reason);
        }
      } else {
        updated[idx] = { ...updated[idx], attempts: updated[idx].attempts + 1 };
        failedCount += 1;
      }
    } catch {
      // Network, 401, or server error: keep action in MMKV queue
      updated[idx] = { ...updated[idx], attempts: updated[idx].attempts + 1 };
      failedCount += 1;
    }
  }

  const remaining = updated.filter(item => !removeIds.has(item.clientActionId));
  Storage.setOfflineQueue(remaining);

  return { syncedCount, failedCount, rejectedReasons };
};

export const useOfflineSync = (
  submitFn: (action: QueuedRiderAction) => Promise<SyncActionResult>,
  onRejected?: (action: QueuedRiderAction, reason: string) => void,
) => {
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [pendingCount, setPendingCount] = useState<number>(
    getPendingOfflineActions().length,
  );
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [uploadingIndex, setUploadingIndex] = useState<number>(0);
  const [uploadingTotal, setUploadingTotal] = useState<number>(0);
  const [lastRejection, setLastRejection] = useState<string | null>(null);

  const syncingRef = useRef(false);

  const refreshPendingCount = useCallback(() => {
    setPendingCount(getPendingOfflineActions().length);
  }, []);

  const runSync = useCallback(async () => {
    const pending = getPendingOfflineActions();
    setPendingCount(pending.length);
    if (pending.length === 0 || syncingRef.current) {
      return;
    }

    syncingRef.current = true;
    setIsSyncing(true);
    setUploadingIndex(1);
    setUploadingTotal(pending.length);

    try {
      await syncOfflineQueue(
        submitFn,
        (current, total) => {
          setUploadingIndex(current);
          setUploadingTotal(total);
        },
        (action, reason) => {
          setLastRejection(reason);
          onRejected?.(action, reason);
        },
      );
    } finally {
      syncingRef.current = false;
      setIsSyncing(false);
      setUploadingIndex(0);
      setUploadingTotal(0);
      setPendingCount(getPendingOfflineActions().length);
    }
  }, [onRejected, submitFn]);

  useEffect(() => {
    const unsubscribeNet = NetInfo.addEventListener(state => {
      const connected = Boolean(
        state.isConnected && state.isInternetReachable !== false,
      );
      setIsOnline(connected);
      if (connected) {
        runSync();
      }
    });

    const appStateSub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        refreshPendingCount();
        runSync();
      }
    });

    const interval = setInterval(() => {
      const pending = getPendingOfflineActions();
      setPendingCount(pending.length);
      if (pending.length > 0) {
        runSync();
      }
    }, 30000);

    return () => {
      unsubscribeNet();
      appStateSub.remove();
      clearInterval(interval);
    };
  }, [refreshPendingCount, runSync]);

  return {
    isOnline,
    pendingCount,
    isSyncing,
    uploadingIndex,
    uploadingTotal,
    lastRejection,
    refreshPendingCount,
    runSync,
  };
};
