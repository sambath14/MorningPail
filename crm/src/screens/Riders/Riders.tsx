import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, Plus } from 'lucide-react';
import { AdminLayout } from '../../common/Sidebar';
import { SearchBar } from '../../common/SearchBar';
import { Table, type Column } from '../../common/Table';
import { Pagination } from '../../common/Pagination';
import { Modal } from '../../common/Modal';
import { Toast, type ToastState } from '../../common/Toast';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { getList, post } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import { formatISTDate } from '../../utils/formatDate';

interface RiderRow {
  id: string;
  name: string;
  phone: string;
  active: boolean;
  deliveredCount: number;
  notDeliveredCount: number;
  pendingToday: number;
  customerCount: number;
  activeSince: string;
}

export function Riders() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const { page, limit, total, totalPages, setPage, setTotal, resetPage } = usePagination();
  const [rows, setRows] = useState<RiderRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [latLng, setLatLng] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getList<RiderRow>(CRM_ENDPOINTS.RIDERS, {
      params: { search: debouncedSearch || undefined, page, limit },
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
          'Failed to load riders.';
        setToast({ message: msg, type: 'error' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [debouncedSearch, page, limit, setTotal]);

  const handleAddRider = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !mobile.trim()) return;
    setSubmitting(true);
    try {
      const created = await post<RiderRow>(CRM_ENDPOINTS.RIDERS, {
        name: name.trim(),
        phone: mobile.trim().replace(/\D/g, '').slice(-10),
      });
      const newRider: RiderRow = {
        id: created.id,
        name: created.name,
        phone: created.phone,
        active: created.active ?? true,
        deliveredCount: created.deliveredCount ?? 0,
        notDeliveredCount: created.notDeliveredCount ?? 0,
        pendingToday: created.pendingToday ?? 0,
        customerCount: created.customerCount ?? 0,
        activeSince: created.activeSince ?? new Date().toISOString(),
      };
      setRows((prev) => [newRider, ...prev]);
      setToast({ message: `Rider ${newRider.name} added.`, type: 'success' });
      setAddOpen(false);
      setName('');
      setMobile('');
      setLatLng('');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to create rider.';
      setToast({ message: msg, type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const columns: Column<RiderRow>[] = [
    { key: 'name', header: 'Rider Name', render: (r) => <span className="font-medium text-ink">{r.name}</span> },
    { key: 'phone', header: 'Phone', render: (r) => <span className="tabular-nums text-ink-muted">{r.phone}</span> },
    { key: 'customers', header: 'Customers', align: 'right', render: (r) => <span className="tabular-nums">{r.customerCount}</span> },
    {
      key: 'progress',
      header: "Today's Stops",
      align: 'right',
      render: (r) => (
        <span className="font-medium tabular-nums">
          {r.deliveredCount} del / {r.pendingToday} pend / {r.notDeliveredCount} missed
        </span>
      ),
    },
    {
      key: 'activeSince',
      header: 'Active Since',
      render: (r) => <span className="text-xs text-ink-muted">{formatISTDate(r.activeSince)}</span>,
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (r) => (
        <button
          type="button"
          onClick={() => navigate(`/riders/${r.id}`)}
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
      title="Riders"
      subtitle="Manage delivery partners and route assignments"
      actions={
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-fresh-blue"
        >
          <Plus className="h-4 w-4" />
          Add Rider
        </button>
      }
    >
      <div className="mb-4">
        <SearchBar
          value={search}
          onChange={(v) => {
            setSearch(v);
            resetPage();
          }}
          placeholder="Search riders by name or mobile..."
          className="w-full sm:w-72"
        />
      </div>

      <Table columns={columns} data={rows} rowKey={(r) => r.id} loading={loading} />
      <Pagination page={page} totalPages={totalPages} total={total} onPageChange={setPage} />

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add New Rider">
        <form onSubmit={handleAddRider} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-ink">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-fresh-blue focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink">Mobile Number</label>
            <input
              type="text"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="+91 98450 00000"
              required
              className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm tabular-nums focus:border-fresh-blue focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink">
              Route Area Lat/Lng (Optional)
            </label>
            <input
              type="text"
              value={latLng}
              onChange={(e) => setLatLng(e.target.value)}
              placeholder="12.9716, 77.6412"
              className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm tabular-nums focus:border-fresh-blue focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-primary py-2 text-sm font-semibold text-white hover:bg-fresh-blue disabled:opacity-60"
          >
            {submitting ? 'Creating...' : 'Create Rider'}
          </button>
        </form>
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
