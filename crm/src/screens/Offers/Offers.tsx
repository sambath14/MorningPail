import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Pencil } from 'lucide-react';
import { AdminLayout } from '../../common/Sidebar';
import { Table, type Column } from '../../common/Table';
import { StatusBadge } from '../../common/StatusBadge';
import { Modal } from '../../common/Modal';
import { Toast, type ToastState } from '../../common/Toast';
import { get, post, put } from '../../utils/apihandler';
import { formatCurrency, formatISTDate } from '../../utils/formatDate';

interface OfferItem {
  id: string;
  code: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  validFrom: string;
  validTo: string;
  usageLimitPerCustomer: number;
  usageCount: number;
  totalDiscountGiven: number;
  active: boolean;
}

const MOCK_OFFERS: OfferItem[] = [
  {
    id: 'o-1',
    code: 'MORNING20',
    discountType: 'PERCENTAGE',
    discountValue: 20,
    validFrom: '2026-12-01',
    validTo: '2026-12-31',
    usageLimitPerCustomer: 1,
    usageCount: 84,
    totalDiscountGiven: 6420,
    active: true,
  },
  {
    id: 'o-2',
    code: 'FLAT50',
    discountType: 'FIXED',
    discountValue: 50,
    validFrom: '2026-12-01',
    validTo: '2026-12-15',
    usageLimitPerCustomer: 2,
    usageCount: 39,
    totalDiscountGiven: 1950,
    active: true,
  },
];

export function Offers() {
  const [offers, setOffers] = useState<OfferItem[]>(MOCK_OFFERS);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'PERCENTAGE' | 'FIXED'>('PERCENTAGE');
  const [discountValue, setDiscountValue] = useState('');
  const [validFrom, setValidFrom] = useState('');
  const [validTo, setValidTo] = useState('');
  const [usageLimit, setUsageLimit] = useState('1');
  const [active, setActive] = useState(true);

  useEffect(() => {
    get<OfferItem[]>('/api/admin/offers')
      .then((res) => {
        if (Array.isArray(res)) setOffers(res);
      })
      .catch(() => {
        // fallback to mock
      })
      .finally(() => setLoading(false));
  }, []);

  const openAdd = () => {
    setEditingId(null);
    setCode('');
    setDiscountType('PERCENTAGE');
    setDiscountValue('');
    setValidFrom('2026-12-08');
    setValidTo('2026-12-31');
    setUsageLimit('1');
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (o: OfferItem) => {
    setEditingId(o.id);
    setCode(o.code);
    setDiscountType(o.discountType);
    setDiscountValue(String(o.discountValue));
    setValidFrom(o.validFrom);
    setValidTo(o.validTo);
    setUsageLimit(String(o.usageLimitPerCustomer));
    setActive(o.active);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      code: code.trim().toUpperCase(),
      discountType,
      discountValue: Number(discountValue),
      validFrom,
      validTo,
      usageLimitPerCustomer: Number(usageLimit) || 1,
      active,
    };

    if (editingId) {
      try {
        await put(`/api/admin/offers/${editingId}`, payload);
      } catch {
        // optimistic
      }
      setOffers((prev) =>
        prev.map((o) => (o.id === editingId ? { ...o, ...payload } : o)),
      );
      setToast({ message: 'Offer updated.', type: 'success' });
    } else {
      try {
        await post('/api/admin/offers', payload);
      } catch {
        // optimistic
      }
      setOffers((prev) => [
        { id: `o-${Date.now()}`, ...payload, usageCount: 0, totalDiscountGiven: 0 },
        ...prev,
      ]);
      setToast({ message: 'Offer created.', type: 'success' });
    }
    setModalOpen(false);
  };

  const columns: Column<OfferItem>[] = [
    { key: 'code', header: 'Code', render: (r) => <span className="font-mono font-semibold text-ink">{r.code}</span> },
    {
      key: 'discount',
      header: 'Discount',
      render: (r) =>
        r.discountType === 'PERCENTAGE'
          ? `${r.discountValue}%`
          : formatCurrency(r.discountValue),
    },
    {
      key: 'validity',
      header: 'Validity',
      render: (r) => (
        <span className="text-xs text-ink-muted tabular-nums">
          {formatISTDate(r.validFrom)} – {formatISTDate(r.validTo)}
        </span>
      ),
    },
    { key: 'usage', header: 'Uses', align: 'right', render: (r) => <span className="tabular-nums">{r.usageCount}</span> },
    {
      key: 'totalDiscount',
      header: 'Total Discount',
      align: 'right',
      render: (r) => <span className="font-semibold tabular-nums">{formatCurrency(r.totalDiscountGiven)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <StatusBadge label={r.active ? 'Active' : 'Inactive'} variant={r.active ? 'success' : 'error'} />
      ),
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (r) => (
        <button
          type="button"
          onClick={() => openEdit(r)}
          className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-ink hover:bg-surface-low"
        >
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </button>
      ),
    },
  ];

  return (
    <AdminLayout
      title="Offers"
      subtitle="Manage percentage and fixed-amount promo codes"
      actions={
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-fresh-blue"
        >
          <Plus className="h-4 w-4" />
          Add Offer
        </button>
      }
    >
      <Table columns={columns} data={offers} rowKey={(r) => r.id} loading={loading} />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Offer' : 'Add Offer'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-ink">Promo Code</label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="MORNING20"
              required
              className="mt-1 w-full rounded-lg border border-border px-3 py-2 font-mono text-sm uppercase focus:border-fresh-blue focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-ink">Discount Type</label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as 'PERCENTAGE' | 'FIXED')}
                className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm focus:border-fresh-blue focus:outline-none"
              >
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FIXED">Fixed Amount (₹)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink">
                Value ({discountType === 'PERCENTAGE' ? '%' : '₹'})
              </label>
              <input
                type="number"
                min="1"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm tabular-nums focus:border-fresh-blue focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-ink">Valid From</label>
              <input
                type="date"
                value={validFrom}
                onChange={(e) => setValidFrom(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-fresh-blue focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink">Valid To</label>
              <input
                type="date"
                value={validTo}
                onChange={(e) => setValidTo(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-fresh-blue focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-ink">Usage Limit per Customer</label>
            <input
              type="number"
              min="1"
              value={usageLimit}
              onChange={(e) => setUsageLimit(e.target.value)}
              required
              className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm tabular-nums focus:border-fresh-blue focus:outline-none"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="h-4 w-4 rounded border-border text-fresh-blue"
            />
            Active
          </label>
          <button
            type="submit"
            className="w-full rounded-lg bg-primary py-2 text-sm font-semibold text-white hover:bg-fresh-blue"
          >
            {editingId ? 'Save Offer' : 'Create Offer'}
          </button>
        </form>
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
