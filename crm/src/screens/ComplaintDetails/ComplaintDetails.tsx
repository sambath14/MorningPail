import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { AdminLayout } from '../../common/Sidebar';
import { StatusBadge } from '../../common/StatusBadge';
import { Toast, type ToastState } from '../../common/Toast';
import { get, post } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import { formatIST } from '../../utils/formatDate';

interface ComplaintDetail {
  id: string;
  reporterName: string;
  source: 'CUSTOMER' | 'RIDER';
  subject: string;
  description: string;
  imageUrl?: string;
  status: 'OPEN' | 'RESOLVED';
  createdAt: string;
  resolutionMessage?: string;
}

const MOCK_COMPLAINT: ComplaintDetail = {
  id: 'cmp-1',
  reporterName: 'Ananya Sharma',
  source: 'CUSTOMER',
  subject: 'Milk packet leaked at doorstep',
  description: 'One of the two A2 Cow Milk packets was torn at the corner when picked up at 6:30 AM.',
  status: 'OPEN',
  createdAt: '2026-12-08T07:10:00+05:30',
};

export function ComplaintDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [complaint, setComplaint] = useState<ComplaintDetail>(MOCK_COMPLAINT);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    get<ComplaintDetail>(CRM_ENDPOINTS.SUPPORT_BY_ID(id))
      .then((res) => {
        if (active && res) setComplaint(res);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load complaint details.';
        setToast({ message: msg, type: 'error' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleResolve = async (e: FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSaving(true);
    try {
      await post(CRM_ENDPOINTS.SUPPORT_RESOLVE(complaint.id), {
        message: message.trim(),
        refundAmount: refundAmount ? Number(refundAmount) : 0,
      });
      setComplaint((prev) => ({
        ...prev,
        status: 'RESOLVED',
        resolutionMessage: message.trim(),
      }));
      setToast({ message: 'Complaint marked as resolved.', type: 'success' });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to resolve complaint.';
      setToast({ message: msg, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout
      title="Complaint Details"
      subtitle={`Reported by ${complaint.reporterName} • ${formatIST(complaint.createdAt)}`}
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
      ) : (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">{complaint.subject}</h2>
            <StatusBadge
              label={complaint.status}
              variant={complaint.status === 'RESOLVED' ? 'success' : 'warning'}
            />
          </div>
          <p className="mt-3 text-sm text-ink-muted">{complaint.description}</p>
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
              disabled={saving || complaint.status === 'RESOLVED'}
              className="w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-white hover:bg-fresh-blue disabled:opacity-50"
            >
              {complaint.status === 'RESOLVED' ? 'Already Resolved' : saving ? 'Resolving...' : 'Resolve Complaint'}
            </button>
          </form>
        </div>
      </div>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
