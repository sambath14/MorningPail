import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, Package, CheckCircle2, XCircle, Clock, ClipboardList } from 'lucide-react';
import { AdminLayout } from '../../common/Sidebar';
import { StatCard } from '../../common/StatCard';
import { SearchBar } from '../../common/SearchBar';
import { Table, type Column } from '../../common/Table';
import { StatusBadge } from '../../common/StatusBadge';
import { Toast, type ToastState } from '../../common/Toast';
import { useDebounce } from '../../hooks/useDebounce';
import { get, patch } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import { formatCurrency } from '../../utils/formatDate';

interface OrderItem {
  productId: string;
  productName: string;
  unit: string;
  quantity: number;
  pricePaise: number;
}

interface AdminOrderRow {
  id: string;
  orderId: string;
  deliveryId: string;
  stopSequence: number;
  deliveryDate: string;
  status: 'delivered' | 'not_delivered' | 'pending';
  rawStatus: string;
  isSubscription: boolean;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  riderName: string;
  items: OrderItem[];
  totalAmountPaise: number;
  proofOfDeliveryUrl: string | null;
  reason: string | null;
}

interface OrdersResponse {
  date: string;
  summary: { total: number; delivered: number; notDelivered: number; pending: number };
  productSummary: Array<{
    productId: string;
    productName: string;
    unit: string;
    totalQuantity: number;
    orderCount: number;
  }>;
  orders: AdminOrderRow[];
}

function getTodayIST(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'not_delivered', label: 'Not Delivered' },
  { key: 'pending', label: 'Pending' },
] as const;

export function Orders() {
  const navigate = useNavigate();
  const [date, setDate] = useState(getTodayIST);
  const [status, setStatus] = useState<string>('all');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  const [data, setData] = useState<OrdersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [rowDates, setRowDates] = useState<Record<string, string>>({});
  const [updatingRowId, setUpdatingRowId] = useState<string | null>(null);
  const todayIst = getTodayIST();

  const loadOrders = useCallback(() => {
    setLoading(true);
    setError(null);
    get<OrdersResponse | { data?: OrdersResponse }>(CRM_ENDPOINTS.ORDERS, {
      params: {
        date,
        status,
        search: debouncedSearch || undefined,
      },
    })
      .then((res) => {
        const normalized =
          res && 'orders' in res
            ? res
            : ((res as { data?: OrdersResponse })?.data ?? null);
        setData(normalized);
      })
      .catch((err: unknown) => {
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load orders.';
        setError(msg);
        setToast({ message: msg, type: 'error' });
      })
      .finally(() => {
        setLoading(false);
      });
  }, [date, status, debouncedSearch]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleChangeDeliveryDate = async (row: AdminOrderRow, targetDate: string) => {
    if (!row?.id || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      setToast({ message: 'Please select a valid YYYY-MM-DD date.', type: 'error' });
      return;
    }
    setUpdatingRowId(row.id);
    try {
      await patch(CRM_ENDPOINTS.ORDER_DELIVERY_DATE(row.id), {
        deliveryDate: targetDate,
      });
      setToast({
        message: `Delivery date changed to ${targetDate} (Testing)`,
        type: 'success',
      });
      setRowDates((prev) => {
        const next = { ...prev };
        delete next[row.id];
        return next;
      });
      loadOrders();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to update delivery date.';
      setToast({ message: msg, type: 'error' });
    } finally {
      setUpdatingRowId(null);
    }
  };

  const summary = data?.summary ?? { total: 0, delivered: 0, notDelivered: 0, pending: 0 };
  const productSummary = data?.productSummary ?? [];
  const totalUnits = productSummary.reduce((sum, p) => sum + p.totalQuantity, 0);

  const columns: Column<AdminOrderRow>[] = [
    {
      key: 'stop',
      header: 'Stop #',
      render: (r) => <span className="font-mono text-xs font-semibold">#{r.stopSequence}</span>,
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (r) => (
        <div>
          <p className="font-medium text-ink">{r.customerName}</p>
          <p className="text-xs text-ink-muted tabular-nums">{r.customerPhone}</p>
        </div>
      ),
    },
    {
      key: 'items',
      header: 'Products & Quantities',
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
      key: 'rider',
      header: 'Rider',
      render: (r) => <span className="text-sm text-ink">{r.riderName}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (r) => (
        <span className="font-semibold tabular-nums">
          {formatCurrency(Math.round((r.totalAmountPaise ?? 0) / 100))}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <div className="space-y-1">
          <StatusBadge
            label={
              r.status === 'delivered'
                ? 'Delivered'
                : r.status === 'not_delivered'
                  ? 'Not Delivered'
                  : 'Pending'
            }
            variant={
              r.status === 'delivered'
                ? 'success'
                : r.status === 'not_delivered'
                  ? 'error'
                  : 'warning'
            }
          />
          {r.reason && <p className="text-xs text-error">{r.reason}</p>}
        </div>
      ),
    },
    {
      key: 'pod',
      header: 'POD',
      align: 'center',
      render: (r) => (
        <span className="text-xs text-ink-muted">{r.proofOfDeliveryUrl ? 'Yes' : '—'}</span>
      ),
    },
    {
      key: 'dateChange',
      header: 'DateChange (For Testing Purpose Only)',
      render: (r) => {
        const currentRowDate = r?.deliveryDate ?? date;
        const selectedDate = rowDates[r.id] ?? currentRowDate;
        const isUpdating = updatingRowId === r.id;
        const isAlreadyToday = currentRowDate === todayIst;
        const hasCustomChange = Boolean(selectedDate && selectedDate !== currentRowDate);

        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="date"
              aria-label={`Delivery date for ${r.customerName ?? 'order'}`}
              value={selectedDate}
              disabled={isUpdating}
              onChange={(e) =>
                setRowDates((prev) => ({ ...prev, [r.id]: e.target.value }))
              }
              className="rounded border border-border bg-surface px-2 py-1 text-xs text-ink disabled:opacity-50"
            />
            {!isAlreadyToday ? (
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => handleChangeDeliveryDate(r, todayIst)}
                className="rounded bg-amber-100 px-2 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-200 disabled:opacity-50"
              >
                {isUpdating ? 'Updating...' : 'Move to Today'}
              </button>
            ) : null}
            {hasCustomChange ? (
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => handleChangeDeliveryDate(r, selectedDate)}
                className="rounded bg-primary px-2 py-1 text-[11px] font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                {isUpdating ? 'Updating...' : 'Save Date'}
              </button>
            ) : null}
          </div>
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
          onClick={() => navigate(`/orders/${r.id}`)}
          className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-ink hover:bg-surface-low"
        >
          <Eye className="h-3.5 w-3.5" />
          View
        </button>
      ),
    },
  ];

  return (
    <AdminLayout
      title="Orders & Deliveries"
      subtitle={`Date: ${date} (IST)`}
      actions={
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink"
        />
      }
    >
      {error ? (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadOrders}
            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      ) : null}

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface p-4 lg:col-span-1">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Package className="h-4 w-4 text-fresh-blue" />
              Products Ordered ({totalUnits} units)
            </div>
          </div>
          {productSummary.length === 0 ? (
            <p className="text-xs text-ink-muted">{loading ? 'Loading...' : 'No products ordered for this date'}</p>
          ) : (
            <div className="space-y-1.5">
              {productSummary.map((p) => (
                <div
                  key={p.productId}
                  className="flex items-center justify-between rounded-lg bg-surface-low px-3 py-1.5 text-xs"
                >
                  <span className="font-medium text-ink">
                    {p.productName} ({p.unit})
                  </span>
                  <span className="font-bold text-fresh-blue tabular-nums">{p.totalQuantity} qty</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:col-span-2">
          <StatCard
            title="Total Stops"
            value={summary.total}
            icon={<ClipboardList className="h-4 w-4" />}
            accent="blue"
            onClick={() => setStatus('all')}
          />
          <StatCard
            title="Delivered"
            value={summary.delivered}
            icon={<CheckCircle2 className="h-4 w-4" />}
            accent="green"
            onClick={() => setStatus('delivered')}
          />
          <StatCard
            title="Not Delivered"
            value={summary.notDelivered}
            icon={<XCircle className="h-4 w-4" />}
            accent="red"
            onClick={() => setStatus('not_delivered')}
          />
          <StatCard
            title="Pending"
            value={summary.pending}
            icon={<Clock className="h-4 w-4" />}
            accent="amber"
            onClick={() => setStatus('pending')}
          />
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search customer, phone, stop #, or product..."
          className="w-full sm:w-80"
        />
        <div className="flex items-center gap-2">
          {STATUS_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setStatus(t.key)}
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
        data={data?.orders ?? []}
        rowKey={(r) => r.id}
        loading={loading}
        emptyTitle="No data yet"
        emptyDescription="No deliveries found for the selected date and filter."
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
