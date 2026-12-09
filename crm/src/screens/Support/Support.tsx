import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { AdminLayout } from '../../common/Sidebar';
import { Table, type Column } from '../../common/Table';
import { StatusBadge } from '../../common/StatusBadge';
import { Toast, type ToastState } from '../../common/Toast';
import { get } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import { formatIST } from '../../utils/formatDate';

interface ComplaintItem {
  id: string;
  source: 'CUSTOMER' | 'RIDER';
  reporterName: string;
  subject: string;
  status: 'OPEN' | 'RESOLVED';
  createdAt: string;
}

const MOCK_COMPLAINTS: ComplaintItem[] = [
  {
    id: 'cmp-1',
    source: 'CUSTOMER',
    reporterName: 'Ananya Sharma',
    subject: 'Milk packet leaked at doorstep',
    status: 'OPEN',
    createdAt: '2026-12-08T07:10:00+05:30',
  },
  {
    id: 'cmp-2',
    source: 'RIDER',
    reporterName: 'Ramesh Kumar',
    subject: 'Gate locked at 12th Main, no response',
    status: 'RESOLVED',
    createdAt: '2026-12-07T06:45:00+05:30',
  },
];

export function Support() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'CUSTOMER' | 'RIDER'>('CUSTOMER');
  const [items, setItems] = useState<ComplaintItem[]>(MOCK_COMPLAINTS);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    get<ComplaintItem[] | { items?: ComplaintItem[] }>(CRM_ENDPOINTS.SUPPORT, {
      params: { type: tab.toLowerCase() },
    })
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res) ? res : (res?.items ?? []);
        setItems(list);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load complaints.';
        setToast({ message: msg, type: 'error' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tab]);

  const filtered = (items ?? []).filter((i) => (i?.source ?? '').toUpperCase() === tab);

  const columns: Column<ComplaintItem>[] = [
    { key: 'reporter', header: tab === 'CUSTOMER' ? 'Customer' : 'Rider', render: (r) => <span className="font-medium text-ink">{r.reporterName}</span> },
    { key: 'subject', header: 'Issue', render: (r) => r.subject },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <StatusBadge label={r.status} variant={r.status === 'RESOLVED' ? 'success' : 'warning'} />
      ),
    },
    { key: 'createdAt', header: 'Reported (IST)', render: (r) => <span className="text-xs tabular-nums text-ink-muted">{formatIST(r.createdAt)}</span> },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (r) => (
        <button
          type="button"
          onClick={() => navigate(`/support/${r.id}`)}
          className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-ink hover:bg-surface-low"
        >
          <Eye className="h-3.5 w-3.5" />
          View
        </button>
      ),
    },
  ];

  return (
    <AdminLayout title="Support" subtitle="Resolve customer and rider complaints">
      <div className="mb-4 flex gap-2">
        {(['CUSTOMER', 'RIDER'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === t
                ? 'bg-fresh-blue text-white'
                : 'border border-border bg-surface text-ink-muted hover:text-ink'
            }`}
          >
            {t === 'CUSTOMER' ? 'Customers' : 'Riders'}
          </button>
        ))}
      </div>

      <Table columns={columns} data={filtered} rowKey={(r) => String(r.id)} loading={loading} />
      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
