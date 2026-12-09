import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, UserMinus, RefreshCw } from 'lucide-react';
import { AdminLayout } from '../../common/Sidebar';
import { StatCard } from '../../common/StatCard';
import { StatusBadge } from '../../common/StatusBadge';
import { Table, type Column } from '../../common/Table';
import { Toast, type ToastState } from '../../common/Toast';
import { get, patch } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import type { RiderCustomerStop, RiderDetailResponse } from '../../types/crm';

export function RiderDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [data, setData] = useState<RiderDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState<ToastState | null>(null);

  const fetchRider = useCallback(() => {
    if (!id) {
      setLoadError('Missing rider ID.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError('');
    get<RiderDetailResponse>(CRM_ENDPOINTS.RIDER_DETAILS(id))
      .then((res) => {
        if (!res) {
          setLoadError('Rider not found.');
          return;
        }
        setData(res);
      })
      .catch((err: unknown) => {
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load rider details.';
        setLoadError(msg);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [id]);

  useEffect(() => {
    fetchRider();
  }, [fetchRider]);

  const rider = data ? (data.rider ?? data) : null;
  const customers: RiderCustomerStop[] = data?.customers ?? [];

  const handleUnassign = async (customerId: string | number) => {
    if (!id) return;
    try {
      await patch(CRM_ENDPOINTS.CUSTOMER_RIDER(String(customerId)), { riderId: null });
      setToast({ message: 'Customer unassigned from rider.', type: 'success' });
      fetchRider();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to unassign customer.';
      setToast({ message: msg, type: 'error' });
    }
  };

  const columns: Column<RiderCustomerStop>[] = [
    {
      key: 'name',
      header: 'Customer',
      render: (r) => (
        <button
          type="button"
          onClick={() => navigate(`/customers/${r.id}`)}
          className="font-medium text-fresh-blue hover:underline"
        >
          {r.name ?? 'Unnamed Customer'}
        </button>
      ),
    },
    {
      key: 'address',
      header: 'Address',
      render: (r) => <span className="text-ink-muted">{r.address ?? '—'}</span>,
    },
    {
      key: 'status',
      header: "Today's Delivery",
      render: (r) => {
        const status = (r.todayStatus ?? r.status ?? 'PENDING').toUpperCase();
        return (
          <StatusBadge
            label={status.replace('_', ' ')}
            variant={
              status === 'DELIVERED'
                ? 'success'
                : status === 'PENDING'
                  ? 'warning'
                  : 'error'
            }
          />
        );
      },
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (r) => (
        <button
          type="button"
          onClick={() => handleUnassign(r.id)}
          className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-error hover:bg-error-container/40"
        >
          <UserMinus className="h-3.5 w-3.5" />
          Unassign
        </button>
      ),
    },
  ];

  return (
    <AdminLayout
      title={rider?.name ?? 'Rider Details'}
      subtitle={rider?.mobile ?? rider?.phone ?? 'Loading rider profile'}
      actions={
        <button
          type="button"
          onClick={() => navigate('/riders')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-low"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
      }
    >
      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-ink-muted">
          Loading rider details...
        </div>
      ) : loadError || !rider ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-error/30 bg-error-container p-6 text-center">
          <p className="text-sm font-medium text-on-error-container">
            {loadError || 'Rider not found.'}
          </p>
          <button
            type="button"
            onClick={fetchRider}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-fresh-blue"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard title="Today Delivered" value={rider.delivered ?? 0} accent="green" />
            <StatCard title="Today Pending" value={rider.pending ?? 0} accent="amber" />
            <StatCard title="Today Not Delivered" value={rider.notDelivered ?? 0} accent="red" />
          </div>

          <h2 className="mb-3 text-sm font-semibold text-ink">Assigned Customers</h2>
          <Table columns={columns} data={customers} rowKey={(r) => String(r.id)} />
        </>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
