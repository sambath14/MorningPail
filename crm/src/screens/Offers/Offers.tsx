import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { AdminLayout } from '../../common/Sidebar';
import { Table, type Column } from '../../common/Table';
import { StatusBadge } from '../../common/StatusBadge';
import { Toast, type ToastState } from '../../common/Toast';
import { get } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import { formatCurrency, formatISTDate } from '../../utils/formatDate';

interface OfferItem {
  id: number | string;
  title?: string;
  code?: string;
  type?: string;
  discountType?: 'percent' | 'flat' | null;
  value?: number | null;
  trialDays?: number | null;
  trialPricePaise?: number | null;
  freeDays?: number | null;
  planDays?: number | null;
  startsAt?: string;
  endsAt?: string;
  usedCount?: number;
  totalDiscountPaise?: number;
  active?: boolean;
  status?: string;
}

const MOCK_OFFERS: OfferItem[] = [
  {
    id: 'o-1',
    title: '5% recharge bonus',
    type: 'recharge_bonus',
    discountType: 'percent',
    value: 5,
    startsAt: '2026-12-01T00:00:00+05:30',
    endsAt: '2026-12-31T23:59:00+05:30',
    usedCount: 12,
    totalDiscountPaise: 84000,
    active: true,
    status: 'active',
  },
  {
    id: 'o-2',
    title: '₹100 flat off',
    type: 'subscription_discount',
    discountType: 'flat',
    value: 10000,
    startsAt: '2026-12-01T00:00:00+05:30',
    endsAt: '2026-12-15T23:59:00+05:30',
    usedCount: 7,
    totalDiscountPaise: 70000,
    active: true,
    status: 'active',
  },
];

function formatOfferDiscount(o: OfferItem): string {
  if (o.type === 'trial_price') {
    const rs = typeof o.trialPricePaise === 'number' ? o.trialPricePaise / 100 : 0;
    return `${o.trialDays ?? 0}d @ ${formatCurrency(rs)}`;
  }
  if (o.type === 'free_days') {
    return `${o.freeDays ?? 0} free days`;
  }
  if (o.discountType === 'percent') {
    return `${o.value ?? 0}%`;
  }
  if (o.discountType === 'flat') {
    return formatCurrency((o.value ?? 0) / 100);
  }
  return '—';
}

export function Offers() {
  const navigate = useNavigate();
  const [offers, setOffers] = useState<OfferItem[]>(MOCK_OFFERS);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    let mounted = true;
    get<OfferItem[] | { items?: OfferItem[] }>(CRM_ENDPOINTS.OFFERS)
      .then((res) => {
        if (!mounted) return;
        const list = Array.isArray(res) ? res : res?.items;
        if (Array.isArray(list)) {
          setOffers(list);
        }
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load offers.';
        setToast({ message: msg, type: 'error' });
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const columns: Column<OfferItem>[] = [
    {
      key: 'title',
      header: 'Offer',
      render: (r) => (
        <div>
          <p className="font-medium text-ink">{r.title ?? r.code ?? 'Untitled Offer'}</p>
          <p className="text-xs text-ink-muted">{(r.type ?? '').replace('_', ' ')}</p>
        </div>
      ),
    },
    {
      key: 'discount',
      header: 'Discount',
      render: (r) => (
        <span className="font-semibold text-fresh-blue tabular-nums">
          {formatOfferDiscount(r)}
        </span>
      ),
    },
    {
      key: 'validity',
      header: 'Validity',
      render: (r) => (
        <span className="text-xs text-ink-muted tabular-nums">
          {formatISTDate(r.startsAt)} – {formatISTDate(r.endsAt)}
        </span>
      ),
    },
    {
      key: 'used',
      header: 'Uses',
      align: 'right',
      render: (r) => <span className="tabular-nums">{r.usedCount ?? 0}</span>,
    },
    {
      key: 'totalDiscount',
      header: 'Total Discount',
      align: 'right',
      render: (r) => (
        <span className="font-semibold tabular-nums">
          {formatCurrency((r.totalDiscountPaise ?? 0) / 100)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => {
        const active = r.active ?? true;
        const label = r.status ?? (active ? 'active' : 'off');
        return (
          <StatusBadge
            label={label}
            variant={active ? 'success' : 'error'}
          />
        );
      },
    },
  ];

  return (
    <AdminLayout
      title="Offers"
      subtitle="Manage recharge bonuses, subscription discounts, trials, and free days"
      actions={
        <button
          type="button"
          onClick={() => navigate('/offers/new')}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-fresh-blue"
        >
          <Plus className="h-4 w-4" />
          Create offer
        </button>
      }
    >
      <Table
        columns={columns}
        data={offers}
        rowKey={(r) => String(r.id)}
        loading={loading}
        emptyTitle="No offers yet"
        emptyDescription="Create your first offer to boost recharges and subscriptions."
        onRowClick={(r) => navigate(`/offers/${r.id}/edit`)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
