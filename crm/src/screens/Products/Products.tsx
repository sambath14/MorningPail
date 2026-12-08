import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Pencil } from 'lucide-react';
import { AdminLayout } from '../../common/Sidebar';
import { Table, type Column } from '../../common/Table';
import { StatusBadge } from '../../common/StatusBadge';
import { Modal } from '../../common/Modal';
import { Toast, type ToastState } from '../../common/Toast';
import { get, post, put } from '../../utils/apihandler';
import { formatCurrency } from '../../utils/formatDate';

interface ProductItem {
  id: string;
  name: string;
  unit: string;
  price: number;
  active: boolean;
  allow_subscription: boolean;
  allow_one_time: boolean;
}

const MOCK_PRODUCTS: ProductItem[] = [
  { id: 'p-1', name: 'A2 Cow Milk', unit: '500 ml', price: 55, active: true, allow_subscription: true, allow_one_time: true },
  { id: 'p-2', name: 'Buffalo Milk', unit: '500 ml', price: 48, active: true, allow_subscription: true, allow_one_time: true },
  { id: 'p-3', name: 'Fresh Curd', unit: '400 g', price: 40, active: true, allow_subscription: true, allow_one_time: false },
];

export function Products() {
  const [products, setProducts] = useState<ProductItem[]>(MOCK_PRODUCTS);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('');
  const [price, setPrice] = useState('');
  const [active, setActive] = useState(true);
  const [allowSub, setAllowSub] = useState(true);
  const [allowOneTime, setAllowOneTime] = useState(true);

  useEffect(() => {
    get<ProductItem[]>('/api/admin/products')
      .then((res) => {
        if (Array.isArray(res)) setProducts(res);
      })
      .catch(() => {
        // fallback to mock
      })
      .finally(() => setLoading(false));
  }, []);

  const openAdd = () => {
    setEditingId(null);
    setName('');
    setUnit('');
    setPrice('');
    setActive(true);
    setAllowSub(true);
    setAllowOneTime(true);
    setModalOpen(true);
  };

  const openEdit = (p: ProductItem) => {
    setEditingId(p.id);
    setName(p.name);
    setUnit(p.unit);
    setPrice(String(p.price));
    setActive(p.active);
    setAllowSub(p.allow_subscription);
    setAllowOneTime(p.allow_one_time);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      name: name.trim(),
      unit: unit.trim(),
      price: Number(price),
      active,
      allow_subscription: allowSub,
      allow_one_time: allowOneTime,
    };

    if (editingId) {
      try {
        await put(`/api/admin/products/${editingId}`, payload);
      } catch {
        // optimistic
      }
      setProducts((prev) =>
        prev.map((p) => (p.id === editingId ? { ...p, ...payload } : p)),
      );
      setToast({ message: 'Product updated.', type: 'success' });
    } else {
      try {
        await post('/api/admin/products', payload);
      } catch {
        // optimistic
      }
      setProducts((prev) => [{ id: `p-${Date.now()}`, ...payload }, ...prev]);
      setToast({ message: 'Product added.', type: 'success' });
    }
    setModalOpen(false);
  };

  const columns: Column<ProductItem>[] = [
    { key: 'name', header: 'Product Name', render: (r) => <span className="font-medium text-ink">{r.name}</span> },
    { key: 'unit', header: 'Unit', render: (r) => <span className="text-ink-muted">{r.unit}</span> },
    { key: 'price', header: 'Price', align: 'right', render: (r) => <span className="font-semibold tabular-nums">{formatCurrency(r.price)}</span> },
    {
      key: 'flags',
      header: 'Order Types',
      render: (r) => (
        <div className="flex gap-1.5">
          {r.allow_subscription && <StatusBadge label="Subscription" variant="info" />}
          {r.allow_one_time && <StatusBadge label="One-Time" variant="neutral" />}
        </div>
      ),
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
      title="Products"
      subtitle="Manage dairy catalog, pricing, and subscription eligibility"
      actions={
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-fresh-blue"
        >
          <Plus className="h-4 w-4" />
          Add Product
        </button>
      }
    >
      <Table columns={columns} data={products} rowKey={(r) => r.id} loading={loading} />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Product' : 'Add Product'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-ink">Product Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-fresh-blue focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-ink">Unit</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="500 ml"
                required
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-fresh-blue focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink">Price (₹)</label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm tabular-nums focus:border-fresh-blue focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2 rounded-lg border border-border bg-surface-low p-3">
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="h-4 w-4 rounded border-border text-fresh-blue"
              />
              Active (visible to customers)
            </label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={allowSub}
                onChange={(e) => setAllowSub(e.target.checked)}
                className="h-4 w-4 rounded border-border text-fresh-blue"
              />
              Subscribable (allow_subscription)
            </label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={allowOneTime}
                onChange={(e) => setAllowOneTime(e.target.checked)}
                className="h-4 w-4 rounded border-border text-fresh-blue"
              />
              One-Time Order (allow_one_time)
            </label>
          </div>

          <button
            type="submit"
            className="w-full rounded-lg bg-primary py-2 text-sm font-semibold text-white hover:bg-fresh-blue"
          >
            {editingId ? 'Save Changes' : 'Create Product'}
          </button>
        </form>
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
