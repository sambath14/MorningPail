import { useEffect, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { Storage } from './Storage';
import { OfflineQueueAction } from '../Screens/Utils/Types';

export const generateClientActionId = (): string =>
  `act_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

export const enqueueOfflineAction = (
  action: Omit<OfflineQueueAction, 'clientActionId' | 'createdAt' | 'synced' | 'attempts'>,
): OfflineQueueAction => {
  const queue = Storage.getOfflineQueue();
  const entry: OfflineQueueAction = {
    ...action,
    clientActionId: generateClientActionId(),
    createdAt: new Date().toISOString(),
    synced: false,
    attempts: 0,
  };
  Storage.setOfflineQueue([...queue, entry]);
  return entry;
};

export const getPendingOfflineActions = (): OfflineQueueAction[] =>
  Storage.getOfflineQueue().filter(item => !item.synced);

export const syncOfflineQueue = async (
  submitFn: (action: OfflineQueueAction) => Promise<void>,
): Promise<{ syncedCount: number; failedCount: number }> => {
  const queue = Storage.getOfflineQueue();
  const pending = queue.filter(item => !item.synced);
  if (pending.length === 0) {
    return { syncedCount: 0, failedCount: 0 };
  }

  let syncedCount = 0;
  let failedCount = 0;
  const updated = [...queue];

  for (const item of pending) {
    const idx = updated.findIndex(q => q.clientActionId === item.clientActionId);
    if (idx === -1) {
      continue;
    }
    try {
      await submitFn(item);
      updated[idx] = { ...updated[idx], synced: true, attempts: updated[idx].attempts + 1 };
      syncedCount += 1;
    } catch {
      updated[idx] = { ...updated[idx], attempts: updated[idx].attempts + 1 };
      failedCount += 1;
    }
  }

  Storage.setOfflineQueue(updated.filter(item => !item.synced));
  return { syncedCount, failedCount };
};

export const useOfflineSync = (
  submitFn: (action: OfflineQueueAction) => Promise<void>,
) => {
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [pendingCount, setPendingCount] = useState<number>(
    getPendingOfflineActions().length,
  );
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const runSync = async () => {
    const pending = getPendingOfflineActions();
    setPendingCount(pending.length);
    if (pending.length === 0 || isSyncing) {
      return;
    }
    setIsSyncing(true);
    try {
      await syncOfflineQueue(submitFn);
    } finally {
      setPendingCount(getPendingOfflineActions().length);
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      const connected = Boolean(state.isConnected && state.isInternetReachable !== false);
      setIsOnline(connected);
      if (connected) {
        runSync();
      }
    });
    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { isOnline, pendingCount, isSyncing, runSync };
};
