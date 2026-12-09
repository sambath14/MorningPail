import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { AdminLayout } from '../../common/Sidebar';
import { SearchBar } from '../../common/SearchBar';
import { Table, type Column } from '../../common/Table';
import { Pagination } from '../../common/Pagination';
import { StatusBadge } from '../../common/StatusBadge';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { get } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import { formatCurrency } from '../../utils/formatDate';

interface CustomerRow {
  id: string;
  name: string;
  mobile: string;
  address: string;
  riderName: string | null;
  walletBalance: number;
  activeSubscriptions: number;
}

const MOCK_CUSTOMERS: CustomerRow[] = [
  {
    id: 'c-101',
    name: 'Ananya Sharma',
    mobile: '+91 98450 11223',
    address: '12th Main, Indiranagar, Bengaluru',
    riderName: 'Ramesh Kumar',
    walletBalance: 1240,
    activeSubscriptions: 2,
  },
  {
    id: 'c-102',
    name: 'Vikram Nair',
    mobile: '+91 98451 44556',
    address: '4th Block, Koramangala, Bengaluru',
    riderName: null,
    walletBalance: 85,
    activeSubscriptions: 1,
  },
  {
    id: 'c-103',
    name: 'Priya Menon',
    mobile: '+91 99001 77889',
    address: 'Sector 2, HSR Layout, Bengaluru',
    riderName: 'Mahesh Yadav',
    walletBalance: 650,
    activeSubscriptions: 1,
  },
];

export function Customers() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [filter, setFilter] = useState(searchParams.get('filter') || 'all');
  const { page, limit, total, totalPages, setPage, setTotal, resetPage } = usePagination();
  const [rows, setRows] = useState<CustomerRow[]>(MOCK_CUSTOMERS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    get<{ items: CustomerRow[]; total: number }>(CRM_ENDPOINTS.CUSTOMERS, {
      params: { search: debouncedSearch, filter, page, limit },
    })
      .then((res) => {
        if (active && res?.items) {
          setRows(res.items);
          setTotal(res?.total ?? res?.items?.length ?? 0);
        }
      })
      .catch(() => {
        if (active) {
          const filtered = MOCK_CUSTOMERS.filter((c) => {
            const matchesSearch =
              !debouncedSearch ||
              c.name.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
              c.mobile.includes(debouncedSearch);
            const matchesFilter =
              filter === 'all' ||
              (filter === 'unassigned' && !c.riderName) ||
              (filter === 'low_balance' && c.walletBalance < 200);
            return matchesSearch && matchesFilter;
          });
          setRows(filtered);
          setTotal(filtered.length);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [debouncedSearch, filter, page, limit, setTotal]);

  const handleFilterChange = (val: string) => {
    setFilter(val);
    resetPage();
    if (val === 'all') {
      searchParams.delete('filter');
    } else {
      searchParams.set('filter', val);
    }
    setSearchParams(searchParams);
  };

  const columns: Column<CustomerRow>[] = [
    {
      key: 'name',
      header: 'Customer',
      render: (r) => (
        <div>
          <p className="font-medium text-ink">{r.name}</p>
          <p className="text-xs text-ink-muted tabular-nums">{r.mobile}</p>
        </div>
      ),
    },
    {
      key: 'address',
      header: 'Address',
      render: (r) => <span className="text-xs text-ink-muted">{r.address}</span>,
    },
    {
      key: 'rider',
      header: 'Assigned Rider',
      render: (r) =>
        r.riderName ? (
          <span className="text-sm text-ink">{r.riderName}</span>
        ) : (
          <StatusBadge label="Unassigned" variant="warning" />
        ),
    },
    {
      key: 'wallet',
      header: 'Wallet Balance',
      align: 'right',
      render: (r) => (
        <span
          className={`font-semibold tabular-nums ${
            r.walletBalance < 200 ? 'text-error' : 'text-ink'
          }`}
        >
          {formatCurrency(r.walletBalance)}
        </span>
      ),
    },
    {
      key: 'subs',
      header: 'Subscriptions',
      align: 'center',
      render: (r) => <span className="tabular-nums">{r.activeSubscriptions}</span>,
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (r) => (
        <button
          type="button"
          onClick={() => navigate(`/customers/${r.id}`)}
          className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-ink transition hover:bg-surface-low"
        >
          <Eye className="h-3.5 w-3.5" />
          View
        </button>
      ),
    },
  ];

  return (
    <AdminLayout title="Customers" subtitle="Manage customer profiles, wallets, and riders">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <SearchBar
          value={search}
          onChange={(v) => {
            setSearch(v);
            resetPage();
          }}
          placeholder="Search by name or mobile..."
          className="w-full sm:w-72"
        />
        <div className="flex items-center gap-2">
          {[
            { key: 'all', label: 'All' },
            { key: 'unassigned', label: 'Unassigned' },
            { key: 'low_balance', label: 'Low Balance (< ₹200)' },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => handleFilterChange(f.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                filter === f.key
                  ? 'bg-fresh-blue text-white'
                  : 'border border-border bg-surface text-ink-muted hover:text-ink'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <Table columns={columns} data={rows} rowKey={(r) => r.id} loading={loading} />
      <Pagination page={page} totalPages={totalPages} total={total} onPageChange={setPage} />
    </AdminLayout>
  );
}
