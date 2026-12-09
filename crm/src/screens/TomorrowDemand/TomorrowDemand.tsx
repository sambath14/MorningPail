import { useEffect, useState } from 'react';
import { AdminLayout } from '../../common/Sidebar';
import { StatusBadge } from '../../common/StatusBadge';
import { Table, type Column } from '../../common/Table';
import { Toast, type ToastState } from '../../common/Toast';
import { get } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';

interface ProductSummary {
  productName: string;
  unit: string;
  totalQty: number;
}

interface RiderLoad {
  riderId: string;
  riderName: string;
  totalStops: number;
  totalUnits: number;
}

interface DemandRow {
  id: string;
  customerName: string;
  address: string;
  riderName: string;
  productName: string;
  qty: number;
  plan: string;
  source: string;
}

interface TomorrowDemandData {
  status: 'PROVISIONAL' | 'LOCKED';
  cutoffTime: string;
  productSummary: ProductSummary[];
  riderLoad: RiderLoad[];
  rows: DemandRow[];
}

const MOCK_DEMAND: TomorrowDemandData = {
  status: 'PROVISIONAL',
  cutoffTime: '20:00 IST',
  productSummary: [
    { productName: 'A2 Cow Milk', unit: '500 ml', totalQty: 312 },
    { productName: 'Buffalo Milk', unit: '500 ml', totalQty: 145 },
    { productName: 'Fresh Curd', unit: '400 g', totalQty: 68 },
  ],
  riderLoad: [
    { riderId: 'r-1', riderName: 'Ramesh Kumar', totalStops: 51, totalUnits: 74 },
    { riderId: 'r-2', riderName: 'Suresh Babu', totalStops: 44, totalUnits: 62 },
    { riderId: 'r-3', riderName: 'Mahesh Yadav', totalStops: 42, totalUnits: 58 },
  ],
  rows: [
    {
      id: 'd-1',
      customerName: 'Ananya Sharma',
      address: '12th Main, Indiranagar',
      riderName: 'Ramesh Kumar',
      productName: 'A2 Cow Milk (500 ml)',
      qty: 2,
      plan: 'Daily',
      source: 'Subscription',
    },
    {
      id: 'd-2',
      customerName: 'Vikram Nair',
      address: '4th Block, Koramangala',
      riderName: 'Suresh Babu',
      productName: 'Buffalo Milk (500 ml)',
      qty: 1,
      plan: 'One-Time',
      source: 'App Order',
    },
  ],
};

export function TomorrowDemand() {
  const [data, setData] = useState<TomorrowDemandData>(MOCK_DEMAND);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    let active = true;
    get<TomorrowDemandData>(CRM_ENDPOINTS.TOMORROW_DEMAND)
      .then((res) => {
        if (active && res) setData(res);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          "Unable to load tomorrow's demand.";
        setToast({ message: msg, type: 'error' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const columns: Column<DemandRow>[] = [
    { key: 'customer', header: 'Customer', render: (r) => <span className="font-medium">{r.customerName}</span> },
    { key: 'address', header: 'Address', render: (r) => <span className="text-ink-muted">{r.address}</span> },
    { key: 'rider', header: 'Rider', render: (r) => r.riderName },
    { key: 'product', header: 'Product', render: (r) => r.productName },
    { key: 'qty', header: 'Qty', align: 'right', render: (r) => <span className="font-semibold tabular-nums">{r.qty}</span> },
    { key: 'plan', header: 'Plan', render: (r) => <StatusBadge label={r.plan} variant="info" /> },
    { key: 'source', header: 'Source', render: (r) => <span className="text-xs text-ink-muted">{r.source}</span> },
  ];

  return (
    <AdminLayout
      title="Tomorrow's Demand"
      subtitle={`Order cutoff: ${data.cutoffTime}`}
      actions={
        <StatusBadge
          label={data.status === 'LOCKED' ? 'Locked (Post-Cutoff)' : 'Provisional (Pre-Cutoff)'}
          variant={data.status === 'LOCKED' ? 'success' : 'warning'}
        />
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-surface p-5">
          <h2 className="mb-3 text-sm font-semibold text-ink">Product Summary Totals</h2>
          <div className="space-y-2.5">
            {(data?.productSummary ?? []).map((item) => (
              <div
                key={item.productName}
                className="flex items-center justify-between rounded-lg bg-surface-low px-3.5 py-2.5 text-sm"
              >
                <div>
                  <span className="font-medium text-ink">{item.productName}</span>
                  <span className="ml-2 text-xs text-ink-muted">({item.unit})</span>
                </div>
                <span className="font-bold text-fresh-blue tabular-nums">{item.totalQty}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface p-5">
          <h2 className="mb-3 text-sm font-semibold text-ink">Per-Rider Load Breakdown</h2>
          <div className="space-y-2.5">
            {(data?.riderLoad ?? []).map((rider) => (
              <div
                key={rider.riderId}
                className="flex items-center justify-between rounded-lg bg-surface-low px-3.5 py-2.5 text-sm"
              >
                <span className="font-medium text-ink">{rider.riderName}</span>
                <div className="flex items-center gap-4 text-xs tabular-nums">
                  <span className="text-ink-muted">{rider.totalStops} stops</span>
                  <span className="font-semibold text-ink">{rider.totalUnits} units</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6">
        <h2 className="mb-3 text-sm font-semibold text-ink">Detailed Order & Stop Rows</h2>
        <Table
          columns={columns}
          data={data?.rows ?? []}
          rowKey={(r) => r.id}
          loading={loading}
        />
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
