import {
  enqueueOfflineAction,
  getPendingOfflineActions,
  syncOfflineQueue,
} from '../src/Hooks/OfflineQueue';
import { Storage } from '../src/Hooks/Storage';

describe('Rider OfflineQueue', () => {
  beforeEach(() => {
    Storage.setOfflineQueue([]);
    Storage.setServerTimeOffset(1500);
  });

  it('enqueues delivered action with UUID clientActionId, deviceTime, and offsetMs', () => {
    const entry = enqueueOfflineAction({
      stopId: 'stop_1',
      action: 'delivered',
      lat: 12.9784,
      lng: 77.6408,
      gpsTime: '2026-12-09T06:15:00.000Z',
      photoBase64: 'data:image/jpeg;base64,abc',
      photoUri: 'file://proof.jpg',
    });

    expect(entry.clientActionId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(entry.deviceTime).toBeTruthy();
    expect(entry.offsetMs).toBe(1500);
    expect(getPendingOfflineActions()).toHaveLength(1);
  });

  it('removes actions only on accepted/duplicate/rejected and preserves on network error', async () => {
    enqueueOfflineAction({ stopId: 'stop_1', action: 'delivered' });
    enqueueOfflineAction({
      stopId: 'stop_2',
      action: 'not_delivered',
      reason: 'Gate locked',
    });
    enqueueOfflineAction({ stopId: 'stop_3', action: 'delivered' });

    const rejectedReasons: string[] = [];
    const result = await syncOfflineQueue(
      async action => {
        if (action.stopId === 'stop_1') {
          return { result: 'accepted', reason: null, stopStatus: 'delivered' };
        }
        if (action.stopId === 'stop_2') {
          return {
            result: 'rejected',
            reason: 'Lockout passed',
            stopStatus: null,
          };
        }
        throw new Error('Network Error');
      },
      undefined,
      (_action, reason) => rejectedReasons.push(reason),
    );

    expect(result.syncedCount).toBe(2);
    expect(result.failedCount).toBe(1);
    expect(rejectedReasons).toEqual(['Lockout passed']);
    const remaining = getPendingOfflineActions();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].stopId).toBe('stop_3');
  });

  it('never clears rider offline queue when clearAuthStorage is called', () => {
    Storage.setToken('tok_123');
    enqueueOfflineAction({ stopId: 'stop_9', action: 'delivered' });

    Storage.clearAuthStorage();

    expect(Storage.getToken()).toBeNull();
    expect(getPendingOfflineActions()).toHaveLength(1);
  });
});
