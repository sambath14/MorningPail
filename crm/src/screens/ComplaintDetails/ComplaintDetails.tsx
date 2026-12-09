import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { AdminLayout } from '../../common/Sidebar';
import { StatusBadge } from '../../common/StatusBadge';
import { Toast, type ToastState } from '../../common/Toast';
import { get, post } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import { formatIST } from '../../utils/formatDate';
import type { ComplaintDetailResponse } from '../../types/crm';

export function ComplaintDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [complaint, setComplaint] = useState<ComplaintDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [message, setMessage] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const fetchComplaint = useCallback(() => {
    if (!id) {
      setLoadError('Missing complaint ID.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError('');
    get<ComplaintDetailResponse>(CRM_ENDPOINTS.SUPPORT_BY_ID(id))
      .then((res) => {
        if (!res) {
          setLoadError('Complaint not found.');
          return;
        }
        setComplaint(res);
      })
      .catch((err: unknown) => {
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load complaint details.';
        setLoadError(msg);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [id]);

  useEffect(() => {
    fetchComplaint();
  }, [fetchComplaint]);

  const handleResolve = async (e: FormEvent) => {
    e.preventDefault();
    if (!id || !message.trim()) return;
    setSaving(true);
    try {
      await post(CRM_ENDPOINTS.SUPPORT_RESOLVE(id), {
        message: message.trim(),
        refundAmount: refundAmount ? Number(refundAmount) : 0,
      });
      setToast({ message: 'Complaint marked as resolved.', type: 'success' });
      fetchComplaint();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to resolve complaint.';
      setToast({ message: msg, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const statusUpper = (complaint?.status ?? 'OPEN').toUpperCase();

  return (
    <AdminLayout
      title="Complaint Details"
      subtitle={
        complaint
          ? `Reported by ${complaint.reporterName ?? 'User'} • ${formatIST(complaint.createdAt)}`
          : 'Loading complaint'
      }
      actions={
        <button
          type="button"
          onClick={() => navigate('/support')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-low"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
      }
    >
      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-ink-muted">
          Loading complaint...
        </div>
      ) : loadError || !complaint ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-error/30 bg-error-container p-6 text-center">
          <p className="text-sm font-medium text-on-error-container">
            {loadError || 'Complaint not found.'}
          </p>
          <button
            type="button"
            onClick={fetchComplaint}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-fresh-blue"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">{complaint.subject ?? 'Issue'}</h2>
              <StatusBadge
                label={statusUpper}
                variant={statusUpper === 'RESOLVED' ? 'success' : 'warning'}
              />
            </div>
            <p className="mt-3 text-sm text-ink-muted">{complaint.description ?? 'No description'}</p>
            {complaint.imageUrl && (
              <img
                src={complaint.imageUrl}
                alt="Complaint attachment"
                className="mt-4 max-h-64 rounded-lg border border-border object-cover"
              />
            )}
            {complaint.resolutionMessage && (
              <div className="mt-4 rounded-lg bg-success-container/60 p-3 text-xs text-on-success-container">
                <span className="font-semibold">Resolution:</span> {complaint.resolutionMessage}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-border bg-surface p-5">
            <h2 className="mb-4 text-sm font-semibold text-ink">Resolve Complaint</h2>
            <form onSubmit={handleResolve} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink">
                  Admin Resolution Message
                </label>
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Explain the resolution or apology..."
                  required
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-fresh-blue focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink">
                  Optional Wallet Refund (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                  placeholder="0"
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm tabular-nums focus:border-fresh-blue focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={saving || statusUpper === 'RESOLVED'}
                className="w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-white hover:bg-fresh-blue disabled:opacity-50"
              >
                {statusUpper === 'RESOLVED' ? 'Already Resolved' : saving ? 'Resolving...' : 'Resolve Complaint'}
              </button>
            </form>
          </div>
        </div>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
