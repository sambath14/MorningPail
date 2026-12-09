import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Repeat, PauseCircle, Package } from 'lucide-react';
import { AdminLayout } from '../../common/Sidebar';
import { StatCard } from '../../common/StatCard';
import { SearchBar } from '../../common/SearchBar';
import { Table, type Column } from '../../common/Table';
import { Pagination } from '../../common/Pagination';
import { StatusBadge } from '../../common/StatusBadge';
import { Toast, type ToastState } from '../../common/Toast';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { get } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import { formatCurrency } from '../../utils/formatDate';

interface SubscriptionRow {
  id: string;
  status: 'active' | 'paused' | 'cancelled' | string;
  frequency: string;
  startDate: string;
  endDate: string;
  dailyEstimatedPaise: number;
  customer: {
    id: string;
    name: string;
    phone: string;
    address: string;
    walletBalancePaise: number;
  };
  items: Array<{
    productId: string;
    productName: string;
    unit: string;
    quantity: number;
    unitPricePaise: number;
  }>;
}

interface SubscriptionsApiResponse {
  summary?: {
    activeCount: number;
    pausedCount: number;
    cancelledCount: number;
    totalDailyUnits: number;
  };
  items?: SubscriptionRow[];
  data?: SubscriptionRow[];
  subscriptions?: SubscriptionRow[];
  total?: number;
}

const STATUS_TABS = [
  { key: 'active', label: 'Active' },
  { key: 'paused', label: 'Paused' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'all', label: 'All' },
] as const;

export function Subscriptions() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<string>('active');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const { page, limit, total, totalPages, setPage, setTotal, resetPage } = usePagination();

  const [rows, setRows] = useState<SubscriptionRow[]>([]);
  const [summary, setSummary] = useState({
    activeCount: 0,
    pausedCount: 0,
    cancelledCount: 0,
    totalDailyUnits: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const loadSubscriptions = useCallback(() => {
    setLoading(true);
    setError(null);
    get<SubscriptionsApiResponse | SubscriptionRow[]>(CRM_ENDPOINTS.SUBSCRIPTIONS, {
      params: {
        status,
        search: debouncedSearch || undefined,
        page,
        limit,
      },
    })
      .then((res) => {
        if (Array.isArray(res)) {
          setRows(res);
          setTotal(res.length);
        } else {
          const list = res?.items ?? res?.subscriptions ?? res?.data ?? [];
          setRows(list);
          if (res?.summary) setSummary(res.summary);
          setTotal(res?.total ?? list.length);
        }
      })
      .catch((err: unknown) => {
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load subscriptions.';
        setError(msg);
        setToast({ message: msg, type: 'error' });
      })
      .finally(() => {
        setLoading(false);
      });
  }, [status, debouncedSearch, page, limit, setTotal]);

  useEffect(() => {
    loadSubscriptions();
  }, [loadSubscriptions]);

  const columns: Column<SubscriptionRow>[] = [
    {
      key: 'customer',
      header: 'Customer',
      render: (r) => (
        <button
          type="button"
          onClick={() => navigate(`/customers/${r.customer?.id}`)}
          className="text-left hover:underline"
        >
          <p className="font-medium text-ink">{r.customer?.name}</p>
          <p className="text-xs text-ink-muted tabular-nums">{r.customer?.phone}</p>
        </button>
      ),
    },
    {
      key: 'address',
      header: 'Address',
      render: (r) => <span className="text-xs text-ink-muted">{r.customer?.address || '—'}</span>,
    },
    {
      key: 'items',
      header: 'Subscribed Products',
      render: (r) => (
        <div className="space-y-0.5 text-xs text-ink">
          {(r.items ?? []).map((it, idx) => (
            <div key={`${it.productId}-${idx}`}>
              {it.productName} ({it.unit}) × <span className="font-semibold">{it.quantity}</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      key: 'frequency',
      header: 'Frequency',
      render: (r) => <StatusBadge label={r.frequency.toUpperCase()} variant="info" />,
    },
    {
      key: 'dates',
      header: 'Schedule',
      render: (r) => (
        <span className="text-xs tabular-nums text-ink-muted">
          {r.startDate} → {r.endDate}
        </span>
      ),
    },
    {
      key: 'wallet',
      header: 'Wallet Balance',
      align: 'right',
      render: (r) => (
        <span className="font-semibold tabular-nums">
          {formatCurrency(Math.round((r.customer?.walletBalancePaise ?? 0) / 100))}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <StatusBadge
          label={r.status.toUpperCase()}
          variant={
            r.status === 'active'
              ? 'success'
              : r.status === 'paused'
                ? 'warning'
                : 'error'
          }
        />
      ),
    },
  ];

  return (
    <AdminLayout title="Subscriptions" subtitle="Active and scheduled customer milk plans">
      {error ? (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadSubscriptions}
            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      ) : null}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Active Subscriptions"
          value={summary.activeCount}
          icon={<Repeat className="h-4 w-4" />}
          accent="green"
        />
        <StatCard
          title="Daily Subscribed Units"
          value={summary.totalDailyUnits}
          icon={<Package className="h-4 w-4" />}
          accent="blue"
        />
        <StatCard
          title="Paused / Cancelled"
          value={summary.pausedCount + summary.cancelledCount}
          icon={<PauseCircle className="h-4 w-4" />}
          accent="amber"
        />
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <SearchBar
          value={search}
          onChange={(v) => {
            setSearch(v);
            resetPage();
          }}
          placeholder="Search customer, phone, or product..."
          className="w-full sm:w-80"
        />
        <div className="flex items-center gap-2">
          {STATUS_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setStatus(t.key);
                resetPage();
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                status === t.key
                  ? 'bg-primary text-white'
                  : 'border border-border bg-surface text-ink-muted hover:bg-surface-low'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <Table
        columns={columns}
        data={rows}
        rowKey={(r) => r.id}
        loading={loading}
        emptyTitle="No data yet"
        emptyDescription="No subscriptions match the selected filter."
      />

      <Pagination page={page} totalPages={totalPages} total={total} onPageChange={setPage} />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
