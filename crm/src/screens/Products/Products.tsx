import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { AdminLayout } from '../../common/Sidebar';
import { Table, type Column } from '../../common/Table';
import { StatusBadge } from '../../common/StatusBadge';
import { Toast, type ToastState } from '../../common/Toast';
import { get, patch } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import { formatCurrency } from '../../utils/formatDate';

interface ProductItem {
  id: number | string;
  name?: string;
  unit?: string;
  pricePaise?: number;
  price?: number;
  active?: boolean;
  allowOneTime?: boolean;
  allow_one_time?: boolean;
  allowSubscription?: boolean;
  allow_subscription?: boolean;
  subscriptionFrequencies?: string[];
  subscriptionPlanDays?: number[];
}

const FREQ_LABELS: Record<string, string> = {
  daily: 'Daily',
  alternate: 'Alternate',
  weekdays: 'Weekdays',
};

const DAY_LABELS: Record<number, string> = {
  7: '1w',
  14: '2w',
  28: '4w',
  30: '30d',
};

const MOCK_PRODUCTS: ProductItem[] = [
  {
    id: 'p-1',
    name: 'Cow Milk',
    unit: '500 ml',
    pricePaise: 6000,
    active: true,
    allowOneTime: true,
    allowSubscription: true,
    subscriptionFrequencies: ['daily', 'alternate'],
    subscriptionPlanDays: [7, 14, 28],
  },
  {
    id: 'p-2',
    name: 'Paneer',
    unit: '200 g',
    pricePaise: 9000,
    active: true,
    allowOneTime: true,
    allowSubscription: false,
    subscriptionFrequencies: [],
    subscriptionPlanDays: [],
  },
];

function summarizePlans(p: ProductItem): string {
  const allowSub = p.allowSubscription ?? p.allow_subscription ?? false;
  if (!allowSub) return '—';
  const freqs = (p.subscriptionFrequencies ?? []).map((f) => FREQ_LABELS[f] ?? f);
  const days = (p.subscriptionPlanDays ?? []).map((d) => DAY_LABELS[d] ?? `${d}d`);
  if (freqs.length === 0 && days.length === 0) return '—';
  return `${freqs.join(', ')} | ${days.join(', ')}`;
}

export function Products() {
  const navigate = useNavigate();
  const [products, setProducts] = useState<ProductItem[]>(MOCK_PRODUCTS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    let mounted = true;
    get<ProductItem[] | { items?: ProductItem[] }>(CRM_ENDPOINTS.PRODUCTS)
      .then((res) => {
        if (!mounted) return;
        const list = Array.isArray(res) ? res : res?.items;
        if (Array.isArray(list)) {
          setProducts(list);
        }
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load products.';
        setError(msg);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleToggleActive = async (p: ProductItem) => {
    const nextActive = !(p.active ?? true);
    try {
      await patch(CRM_ENDPOINTS.PRODUCT_BY_ID(String(p.id)), { active: nextActive });
      setProducts((prev) =>
        prev.map((item) => (item.id === p.id ? { ...item, active: nextActive } : item)),
      );
      setToast({
        message: `${p.name ?? 'Product'} marked ${nextActive ? 'active' : 'inactive'}.`,
        type: 'success',
      });
    } catch {
      setToast({ message: 'Failed to update product status.', type: 'error' });
    }
  };

  const columns: Column<ProductItem>[] = [
    {
      key: 'name',
      header: 'Product',
      render: (r) => <span className="font-medium text-ink">{r.name ?? 'Unnamed'}</span>,
    },
    {
      key: 'unit',
      header: 'Unit',
      render: (r) => <span className="text-ink-muted">{r.unit ?? '—'}</span>,
    },
    {
      key: 'price',
      header: 'Price',
      align: 'right',
      render: (r) => {
        const rs =
          typeof r.pricePaise === 'number' ? r.pricePaise / 100 : (r.price ?? 0);
        return <span className="font-semibold tabular-nums">{formatCurrency(rs)}</span>;
      },
    },
    {
      key: 'oneTime',
      header: 'One-time',
      render: (r) => {
        const enabled = r.allowOneTime ?? r.allow_one_time ?? false;
        return enabled ? (
          <StatusBadge label="One-time" variant="neutral" />
        ) : (
          <span className="text-xs text-ink-muted">—</span>
        );
      },
    },
    {
      key: 'subscription',
      header: 'Subscription',
      render: (r) => {
        const enabled = r.allowSubscription ?? r.allow_subscription ?? false;
        return enabled ? (
          <StatusBadge label="Subscription" variant="info" />
        ) : (
          <span className="text-xs text-ink-muted">—</span>
        );
      },
    },
    {
      key: 'plans',
      header: 'Plans Summary',
      render: (r) => (
        <span className="text-xs text-ink-muted">{summarizePlans(r)}</span>
      ),
    },
    {
      key: 'active',
      header: 'Active',
      align: 'right',
      render: (r) => {
        const isActive = r.active ?? true;
        return (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleToggleActive(r);
            }}
            className="inline-flex items-center"
          >
            <StatusBadge
              label={isActive ? 'Active' : 'Inactive'}
              variant={isActive ? 'success' : 'error'}
            />
          </button>
        );
      },
    },
  ];

  return (
    <AdminLayout
      title="Products"
      subtitle="Manage dairy catalog, pricing, and subscription plans"
      actions={
        <button
          type="button"
          onClick={() => navigate('/products/new')}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-fresh-blue"
        >
          <Plus className="h-4 w-4" />
          Add product
        </button>
      }
    >
      {error && (
        <div className="mb-4 rounded-lg border border-error/20 bg-error-container p-3 text-xs text-on-error-container">
          {error}
        </div>
      )}

      <Table
        columns={columns}
        data={products}
        rowKey={(r) => String(r.id)}
        loading={loading}
        emptyTitle="No products yet"
        emptyDescription="Create your first dairy product to start taking orders."
        onRowClick={(r) => navigate(`/products/${r.id}`)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
