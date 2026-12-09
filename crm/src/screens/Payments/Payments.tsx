import { useEffect, useState } from 'react';
import { AdminLayout } from '../../common/Sidebar';
import { SearchBar } from '../../common/SearchBar';
import { Table, type Column } from '../../common/Table';
import { Pagination } from '../../common/Pagination';
import { StatusBadge } from '../../common/StatusBadge';
import { Modal } from '../../common/Modal';
import { Toast, type ToastState } from '../../common/Toast';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { getList } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import { formatCurrency, formatIST } from '../../utils/formatDate';

interface PaymentRow {
  id: string;
  orderId: string;
  customerId: string;
  customerName: string;
  customerPhone: string | null;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  amountPaise: number;
  amount: number;
  currency: string;
  status: 'created' | 'paid' | 'failed';
  purpose: string;
  failureReason: string | null;
  createdAt: string;
  updatedAt: string;
}

const STATUS_TO_API: Record<string, string | undefined> = {
  ALL: undefined,
  SUCCESS: 'paid',
  PENDING: 'created',
  FAILED: 'failed',
};

const STATUS_LABEL: Record<string, string> = {
  paid: 'SUCCESS',
  created: 'PENDING',
  failed: 'FAILED',
};

export function Payments() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [status, setStatus] = useState('ALL');
  const { page, limit, total, totalPages, setPage, setTotal, resetPage } = usePagination();
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [selected, setSelected] = useState<PaymentRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getList<PaymentRow>(CRM_ENDPOINTS.PAYMENTS, {
      params: {
        search: debouncedSearch || undefined,
        status: STATUS_TO_API[status],
        page,
        limit,
      },
    })
      .then((res) => {
        if (!active) return;
        setRows(res.items);
        setTotal(res.total);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load payments.';
        setToast({ message: msg, type: 'error' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [debouncedSearch, status, page, limit, setTotal]);

  const columns: Column<PaymentRow>[] = [
    {
      key: 'customer',
      header: 'Customer',
      render: (r) => (
        <button
          type="button"
          onClick={() => setSelected(r)}
          className="text-left hover:underline"
        >
          <p className="font-medium text-ink">{r.customerName}</p>
          {r.customerPhone && <p className="text-xs text-ink-muted tabular-nums">{r.customerPhone}</p>}
        </button>
      ),
    },
    {
      key: 'purpose',
      header: 'Purpose',
      render: (r) => (
        <span className="text-sm text-ink">
          {r.purpose === 'wallet_topup' ? 'Wallet Recharge' : 'One-Time / Checkout'}
        </span>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (r) => (
        <span className="font-semibold tabular-nums">
          {formatCurrency(Math.round((r.amountPaise ?? r.amount * 100) / 100))}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => {
        const label = STATUS_LABEL[r.status] ?? r.status.toUpperCase();
        return (
          <StatusBadge
            label={label}
            variant={r.status === 'paid' ? 'success' : r.status === 'created' ? 'warning' : 'error'}
          />
        );
      },
    },
    {
      key: 'razorpayId',
      header: 'Razorpay ID',
      render: (r) => (
        <span className="font-mono text-xs text-ink-muted">
          {r.razorpayPaymentId || r.razorpayOrderId || '—'}
        </span>
      ),
    },
    {
      key: 'createdAt',
      header: 'Timestamp (IST)',
      render: (r) => <span className="text-xs tabular-nums text-ink-muted">{formatIST(r.createdAt)}</span>,
    },
  ];

  return (
    <AdminLayout title="Payments" subtitle="Razorpay wallet top-ups and transaction history">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <SearchBar
          value={search}
          onChange={(v) => {
            setSearch(v);
            resetPage();
          }}
          placeholder="Search customer or Razorpay ID..."
          className="w-full sm:w-72"
        />
        <div className="flex items-center gap-2">
          {['ALL', 'SUCCESS', 'PENDING', 'FAILED'].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setStatus(s);
                resetPage();
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                status === s
                  ? 'bg-primary text-white'
                  : 'border border-border bg-surface text-ink-muted hover:bg-surface-low'
              }`}
            >
              {s}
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
        emptyDescription="No payment transactions found."
      />

      <Pagination page={page} totalPages={totalPages} total={total} onPageChange={setPage} />

      <Modal open={selected !== null} onClose={() => setSelected(null)} title="Payment Details">
        {selected && (
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-muted">Customer</span>
              <span className="font-medium text-ink">
                {selected.customerName} {selected.customerPhone ? `(${selected.customerPhone})` : ''}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Amount</span>
              <span className="font-semibold tabular-nums">
                {formatCurrency(Math.round((selected.amountPaise ?? 0) / 100))}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Purpose</span>
              <span>{selected.purpose === 'wallet_topup' ? 'Wallet Recharge' : 'Checkout'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Status</span>
              <span>{STATUS_LABEL[selected.status] ?? selected.status}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Razorpay Order ID</span>
              <span className="font-mono text-xs">{selected.razorpayOrderId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Razorpay Payment ID</span>
              <span className="font-mono text-xs">{selected.razorpayPaymentId || '—'}</span>
            </div>
            {selected.failureReason && (
              <div className="flex justify-between">
                <span className="text-ink-muted">Failure Reason</span>
                <span className="text-error">{selected.failureReason}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-ink-muted">Created At</span>
              <span>{formatIST(selected.createdAt)}</span>
            </div>
          </div>
        )}
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
