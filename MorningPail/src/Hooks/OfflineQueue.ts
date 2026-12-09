import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { RiderActionResult } from '../ApiClient/ApiTypes';
import { Storage } from './Storage';
import { OfflineQueueAction } from '../Screens/Utils/Types';

export const generateClientActionId = (): string => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => {
    const rand = Math.floor(Math.random() * 16);
    const val = char === 'x' ? rand : (rand & 0x3) | 0x8;
    return val.toString(16);
  });
};

export const enqueueOfflineAction = (
  action: Omit<
    OfflineQueueAction,
    'clientActionId' | 'createdAt' | 'synced' | 'attempts' | 'deviceTime' | 'offsetMs'
  >,
): OfflineQueueAction => {
  const queue = Storage.getOfflineQueue();
  const nowIso = new Date().toISOString();
  const entry: OfflineQueueAction = {
    ...action,
    clientActionId: generateClientActionId(),
    deviceTime: nowIso,
    offsetMs: Storage.getServerTimeOffset(),
    createdAt: nowIso,
    synced: false,
    attempts: 0,
  };
  Storage.setOfflineQueue([...queue, entry]);
  return entry;
};

export const getPendingOfflineActions = (): OfflineQueueAction[] =>
  Storage.getOfflineQueue().filter(item => !item.synced);

export const syncOfflineQueue = async (
  submitFn: (action: OfflineQueueAction) => Promise<RiderActionResult>,
  onProgress?: (current: number, total: number) => void,
  onRejected?: (action: OfflineQueueAction, reason: string) => void,
): Promise<{
  syncedCount: number;
  failedCount: number;
  rejectedReasons: string[];
}> => {
  const queue = Storage.getOfflineQueue();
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
      const res = await submitFn(item);
      if (
        res.result === 'accepted' ||
        res.result === 'duplicate' ||
        res.result === 'rejected'
      ) {
        removeIds.add(item.clientActionId);
        syncedCount += 1;
        if (res.result === 'rejected') {
          const reason = res.reason ?? 'Action rejected by server';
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
  submitFn: (action: OfflineQueueAction) => Promise<RiderActionResult>,
  onRejected?: (action: OfflineQueueAction, reason: string) => void,
  onSynced?: () => void,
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
  const isMountedRef = useRef(true);
  const submitFnRef = useRef(submitFn);
  const onRejectedRef = useRef(onRejected);
  const onSyncedRef = useRef(onSynced);

  submitFnRef.current = submitFn;
  onRejectedRef.current = onRejected;
  onSyncedRef.current = onSynced;

  const refreshPendingCount = useCallback(() => {
    if (isMountedRef.current) {
      setPendingCount(getPendingOfflineActions().length);
    }
  }, []);

  const runSync = useCallback(async () => {
    const pending = getPendingOfflineActions();
    if (isMountedRef.current) {
      setPendingCount(pending.length);
    }
    if (pending.length === 0 || syncingRef.current) {
      return;
    }

    syncingRef.current = true;
    if (isMountedRef.current) {
      setIsSyncing(true);
      setUploadingIndex(1);
      setUploadingTotal(pending.length);
    }

    try {
      const result = await syncOfflineQueue(
        submitFnRef.current,
        (current, total) => {
          if (isMountedRef.current) {
            setUploadingIndex(current);
            setUploadingTotal(total);
          }
        },
        (action, reason) => {
          if (isMountedRef.current) {
            setLastRejection(reason);
          }
          onRejectedRef.current?.(action, reason);
        },
      );
      if (result.syncedCount > 0) {
        onSyncedRef.current?.();
      }
    } finally {
      syncingRef.current = false;
      if (isMountedRef.current) {
        setIsSyncing(false);
        setUploadingIndex(0);
        setUploadingTotal(0);
        setPendingCount(getPendingOfflineActions().length);
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;

    const unsubscribeNet = NetInfo.addEventListener(state => {
      const connected = Boolean(
        state.isConnected && state.isInternetReachable !== false,
      );
      if (isMountedRef.current) {
        setIsOnline(connected);
      }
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
      if (isMountedRef.current) {
        setPendingCount(pending.length);
      }
      if (pending.length > 0) {
        runSync();
      }
    }, 30000);

    return () => {
      isMountedRef.current = false;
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
