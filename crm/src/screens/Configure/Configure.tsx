import { useEffect, useState, type FormEvent } from 'react';
import { AdminLayout } from '../../common/Sidebar';
import { Toast, type ToastState } from '../../common/Toast';
import { get, patch } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import type { SettingsData } from '../../types/api';

export function Configure() {
  const [orderCutoff, setOrderCutoff] = useState('20:00');
  const [riderStartTime, setRiderStartTime] = useState('05:00');
  const [riderLockout, setRiderLockout] = useState('10:00');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    let active = true;
    get<SettingsData>(CRM_ENDPOINTS.SETTINGS)
      .then((res) => {
        if (!active) return;
        const cutoff = res?.orderCutoffTimeIst ?? res?.orderCutoff ?? res?.order_cutoff_ist;
        const lockout = res?.riderLockoutTimeIst ?? res?.riderLockout ?? res?.rider_lockout_ist;
        const start = res?.riderStartTimeIst ?? res?.rider_start_time_ist;
        if (cutoff) setOrderCutoff(cutoff);
        if (lockout) setRiderLockout(lockout);
        if (start) setRiderStartTime(start);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load configuration.';
        setToast({ message: msg, type: 'error' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const isValidHHMM = (val: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(val);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValidHHMM(orderCutoff) || !isValidHHMM(riderStartTime) || !isValidHHMM(riderLockout)) {
      setToast({ message: 'Please enter valid HH:mm times in 24-hour IST format.', type: 'error' });
      return;
    }

    setSaving(true);
    try {
      await patch(CRM_ENDPOINTS.SETTINGS, {
        orderCutoffTimeIst: orderCutoff,
        riderStartTimeIst: riderStartTime,
        riderLockoutTimeIst: riderLockout,
        orderCutoff,
        riderLockout,
      });
      setToast({ message: 'Configuration saved successfully.', type: 'success' });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to save configuration.';
      setToast({ message: msg, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout
      title="Configure"
      subtitle="Manage daily cutoff and rider lockout timings (IST)"
    >
      <div className="max-w-xl rounded-xl border border-border bg-surface p-6">
        {loading ? (
          <p className="text-sm text-ink-muted">Loading configuration...</p>
        ) : (
        <form onSubmit={handleSave} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-ink">
              Order Cutoff Time (IST)
            </label>
            <p className="mt-0.5 text-xs text-ink-muted">
              Orders and subscription edits lock after this time (default 20:00).
            </p>
            <input
              type="time"
              value={orderCutoff}
              onChange={(e) => setOrderCutoff(e.target.value)}
              required
              className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink tabular-nums focus:border-fresh-blue focus:outline-none focus:ring-2 focus:ring-fresh-blue/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-ink">
              Rider Start Time (IST)
            </label>
            <p className="mt-0.5 text-xs text-ink-muted">
              Riders can begin marking deliveries starting at this time (default 05:00).
            </p>
            <input
              type="time"
              value={riderStartTime}
              onChange={(e) => setRiderStartTime(e.target.value)}
              required
              className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink tabular-nums focus:border-fresh-blue focus:outline-none focus:ring-2 focus:ring-fresh-blue/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-ink">
              Rider Lockout Time (IST)
            </label>
            <p className="mt-0.5 text-xs text-ink-muted">
              Riders must complete morning deliveries before this time (default 07:00).
            </p>
            <input
              type="time"
              value={riderLockout}
              onChange={(e) => setRiderLockout(e.target.value)}
              required
              className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink tabular-nums focus:border-fresh-blue focus:outline-none focus:ring-2 focus:ring-fresh-blue/20"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-fresh-blue disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Configuration'}
          </button>
        </form>
        )}
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
