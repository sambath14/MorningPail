import { useEffect, useState } from 'react';
import { AdminLayout } from '../../common/Sidebar';
import { SearchBar } from '../../common/SearchBar';
import { Table, type Column } from '../../common/Table';
import { Pagination } from '../../common/Pagination';
import { StatusBadge } from '../../common/StatusBadge';
import { Toast, type ToastState } from '../../common/Toast';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { get } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import { formatCurrency, formatIST } from '../../utils/formatDate';

interface PaymentRow {
  id: string;
  customerName: string;
  amount: number;
  type: string;
  status: 'SUCCESS' | 'FAILED' | 'PENDING';
  razorpayId: string;
  createdAt: string;
}

const MOCK_PAYMENTS: PaymentRow[] = [
  {
    id: 'pay-1',
    customerName: 'Ananya Sharma',
    amount: 1000,
    type: 'Wallet Top-up',
    status: 'SUCCESS',
    razorpayId: 'pay_P9xK2mN8qL1v',
    createdAt: '2026-12-08T09:42:00+05:30',
  },
  {
    id: 'pay-2',
    customerName: 'Vikram Nair',
    amount: 500,
    type: 'Wallet Top-up',
    status: 'FAILED',
    razorpayId: 'pay_P9xJ1aB4cD7e',
    createdAt: '2026-12-08T08:15:00+05:30',
  },
];

export function Payments() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [status, setStatus] = useState('ALL');
  const { page, limit, total, totalPages, setPage, setTotal, resetPage } = usePagination();
  const [rows, setRows] = useState<PaymentRow[]>(MOCK_PAYMENTS);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    get<{ items?: PaymentRow[]; total?: number } | PaymentRow[]>(CRM_ENDPOINTS.PAYMENTS, {
      params: {
        search: debouncedSearch || undefined,
        status: status === 'ALL' ? undefined : status.toLowerCase(),
        page,
        limit,
      },
    })
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res) ? res : (res?.items ?? []);
        setRows(list);
        setTotal(Array.isArray(res) ? res.length : (res?.total ?? list.length));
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
    { key: 'customer', header: 'Customer', render: (r) => <span className="font-medium text-ink">{r.customerName}</span> },
    { key: 'type', header: 'Payment Type', render: (r) => r.type },
    { key: 'amount', header: 'Amount', align: 'right', render: (r) => <span className="font-semibold tabular-nums">{formatCurrency(r.amount)}</span> },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <StatusBadge
          label={r.status}
          variant={r.status === 'SUCCESS' ? 'success' : r.status === 'PENDING' ? 'warning' : 'error'}
        />
      ),
    },
    { key: 'razorpayId', header: 'Razorpay ID', render: (r) => <span className="font-mono text-xs text-ink-muted">{r.razorpayId}</span> },
    { key: 'createdAt', header: 'Timestamp (IST)', render: (r) => <span className="text-xs tabular-nums text-ink-muted">{formatIST(r.createdAt)}</span> },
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
                  ? 'bg-fresh-blue text-white'
                  : 'border border-border bg-surface text-ink-muted hover:text-ink'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <Table columns={columns} data={rows} rowKey={(r) => r.id} loading={loading} />
      <Pagination page={page} totalPages={totalPages} total={total} onPageChange={setPage} />
      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
