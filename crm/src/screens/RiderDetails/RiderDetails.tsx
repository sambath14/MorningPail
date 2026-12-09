import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, UserMinus } from 'lucide-react';
import { AdminLayout } from '../../common/Sidebar';
import { StatCard } from '../../common/StatCard';
import { StatusBadge } from '../../common/StatusBadge';
import { Table, type Column } from '../../common/Table';
import { Toast, type ToastState } from '../../common/Toast';
import { del, get } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';

interface RiderCustomer {
  id: string;
  name: string;
  address: string;
  todayStatus: 'DELIVERED' | 'PENDING' | 'NOT_DELIVERED';
}

interface RiderDetail {
  id: string;
  name: string;
  mobile: string;
  delivered: number;
  pending: number;
  notDelivered: number;
  customers: RiderCustomer[];
}

const MOCK_RIDER: RiderDetail = {
  id: 'r-1',
  name: 'Ramesh Kumar',
  mobile: '+91 98450 22334',
  delivered: 48,
  pending: 2,
  notDelivered: 1,
  customers: [
    { id: 'c-101', name: 'Ananya Sharma', address: '12th Main, Indiranagar', todayStatus: 'DELIVERED' },
    { id: 'c-104', name: 'Karthik Rao', address: '8th Cross, Indiranagar', todayStatus: 'PENDING' },
  ],
};

export function RiderDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [rider, setRider] = useState<RiderDetail>(MOCK_RIDER);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    get<RiderDetail>(CRM_ENDPOINTS.RIDER_DETAILS(id))
      .then((res) => {
        if (active && res) setRider(res);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load rider details.';
        setToast({ message: msg, type: 'error' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleUnassign = async (customerId: string) => {
    try {
      await del(CRM_ENDPOINTS.UNASSIGN_RIDER_CUSTOMER(rider.id, customerId));
      setRider((prev) => ({
        ...prev,
        customers: (prev?.customers ?? []).filter((c) => c.id !== customerId),
      }));
      setToast({ message: 'Customer unassigned from rider.', type: 'success' });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to unassign customer.';
      setToast({ message: msg, type: 'error' });
    }
  };

  const columns: Column<RiderCustomer>[] = [
    {
      key: 'name',
      header: 'Customer',
      render: (r) => (
        <button
          type="button"
          onClick={() => navigate(`/customers/${r.id}`)}
          className="font-medium text-fresh-blue hover:underline"
        >
          {r.name}
        </button>
      ),
    },
    { key: 'address', header: 'Address', render: (r) => <span className="text-ink-muted">{r.address}</span> },
    {
      key: 'status',
      header: "Today's Delivery",
      render: (r) => (
        <StatusBadge
          label={(r?.todayStatus ?? 'PENDING').replace('_', ' ')}
          variant={
            r?.todayStatus === 'DELIVERED'
              ? 'success'
              : r?.todayStatus === 'PENDING'
                ? 'warning'
                : 'error'
          }
        />
      ),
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
      title={rider.name}
      subtitle={rider.mobile}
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
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard title="Today Delivered" value={rider.delivered} accent="green" />
        <StatCard title="Today Pending" value={rider.pending} accent="amber" />
        <StatCard title="Today Not Delivered" value={rider.notDelivered} accent="red" />
      </div>

      <h2 className="mb-3 text-sm font-semibold text-ink">Assigned Customers</h2>
      <Table columns={columns} data={rider?.customers ?? []} rowKey={(r) => String(r.id)} loading={loading} />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
