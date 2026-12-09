import { useEffect, useState, type FormEvent } from 'react';
import { AdminLayout } from '../../common/Sidebar';
import { Toast, type ToastState } from '../../common/Toast';
import { get, put } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';

interface ConfigData {
  order_cutoff: string;
  rider_lockout: string;
}

export function Configure() {
  const [orderCutoff, setOrderCutoff] = useState('20:00');
  const [riderLockout, setRiderLockout] = useState('07:00');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    let active = true;
    get<ConfigData>(CRM_ENDPOINTS.SETTINGS)
      .then((res) => {
        if (!active) return;
        if (res?.order_cutoff) setOrderCutoff(res.order_cutoff);
        if (res?.rider_lockout) setRiderLockout(res.rider_lockout);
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
    if (!isValidHHMM(orderCutoff) || !isValidHHMM(riderLockout)) {
      setToast({ message: 'Please enter valid HH:mm times in 24-hour IST format.', type: 'error' });
      return;
    }

    setSaving(true);
    try {
      await put(CRM_ENDPOINTS.SETTINGS, {
        order_cutoff: orderCutoff,
        rider_lockout: riderLockout,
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
