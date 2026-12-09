import { useCallback, useEffect, useState } from 'react';
import { AdminLayout } from '../../common/Sidebar';
import { StatusBadge } from '../../common/StatusBadge';
import { Table, type Column } from '../../common/Table';
import { Toast, type ToastState } from '../../common/Toast';
import { get } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import type { TomorrowDemandData, TomorrowDemandDetail } from '../../types/api';

export function TomorrowDemand() {
  const [data, setData] = useState<TomorrowDemandData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const loadDemand = useCallback(() => {
    setLoading(true);
    setError(null);
    get<TomorrowDemandData>(CRM_ENDPOINTS.TOMORROW_DEMAND)
      .then((res) => {
        setData(res);
      })
      .catch((err: unknown) => {
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          "Unable to load tomorrow's demand.";
        setError(msg);
        setToast({ message: msg, type: 'error' });
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    loadDemand();
  }, [loadDemand]);

  const columns: Column<TomorrowDemandDetail>[] = [
    { key: 'customer', header: 'Customer', render: (r) => <span className="font-medium">{r.customerName}</span> },
    { key: 'address', header: 'Address', render: (r) => <span className="text-ink-muted">{r.address || '—'}</span> },
    { key: 'rider', header: 'Rider', render: (r) => r.riderName },
    { key: 'product', header: 'Product', render: (r) => `${r.productName} (${r.unit})` },
    { key: 'qty', header: 'Qty', align: 'right', render: (r) => <span className="font-semibold tabular-nums">{r.qty}</span> },
    { key: 'plan', header: 'Plan', render: (r) => <StatusBadge label={r.plan} variant="info" /> },
    { key: 'source', header: 'Source', render: (r) => <span className="text-xs text-ink-muted">{r.source}</span> },
  ];

  const locked = Boolean(data?.locked);

  const handleDownloadExport = () => {
    if (!data) return;
    const lines: string[] = [];
    lines.push('Product Demand Summary');
    lines.push('Product,Unit,Total Qty');
    for (const p of data.summary ?? []) {
      lines.push(`"${p.productName}","${p.unit}",${p.totalQty}`);
    }
    lines.push('');
    lines.push('Rider-Wise Product Breakdown');
    lines.push('Rider,Product,Unit,Qty');
    for (const r of data.byRider ?? []) {
      for (const item of r.items ?? []) {
        lines.push(`"${r.riderName}","${item.productName}","${item.unit}",${item.qty}`);
      }
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tomorrow-demand-${data.date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminLayout
      title="Tomorrow's Demand"
      subtitle={data ? `Date: ${data.date} · Cutoff: ${data.cutoffTime} IST` : 'Loading demand...'}
      actions={
        data ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadExport}
              className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-low"
            >
              Download Excel (.csv)
            </button>
            <StatusBadge
              label={locked ? 'Locked' : 'Provisional'}
              variant={locked ? 'success' : 'warning'}
            />
          </div>
        ) : null
      }
    >
      {error ? (
        <div className="mb-6 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadDemand}
            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-surface p-5">
          <h2 className="mb-3 text-sm font-semibold text-ink">Product Summary Totals</h2>
          {loading ? (
            <p className="text-sm text-ink-muted">Loading...</p>
          ) : (data?.summary ?? []).length === 0 ? (
            <p className="text-sm text-ink-muted">No data yet</p>
          ) : (
            <div className="space-y-2.5">
              {(data?.summary ?? []).map((item) => (
                <div
                  key={item.productId}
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
          )}
        </div>

        <div className="rounded-xl border border-border bg-surface p-5">
          <h2 className="mb-3 text-sm font-semibold text-ink">Per-Rider Load Breakdown</h2>
          {loading ? (
            <p className="text-sm text-ink-muted">Loading...</p>
          ) : (data?.byRider ?? []).length === 0 ? (
            <p className="text-sm text-ink-muted">No data yet</p>
          ) : (
            <div className="space-y-2.5">
              {(data?.byRider ?? []).map((rider) => {
                const totalUnits = (rider.items ?? []).reduce((sum, i) => sum + i.qty, 0);
                return (
                  <div
                    key={rider.riderId}
                    className="flex items-center justify-between rounded-lg bg-surface-low px-3.5 py-2.5 text-sm"
                  >
                    <div>
                      <span className="font-medium text-ink">{rider.riderName}</span>
                      <p className="text-xs text-ink-muted">
                        {(rider.items ?? []).map((i) => `${i.productName} ×${i.qty}`).join(', ')}
                      </p>
                    </div>
                    <span className="font-semibold text-ink tabular-nums">{totalUnits} units</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="mt-6">
        <h2 className="mb-3 text-sm font-semibold text-ink">Detailed Order & Stop Rows</h2>
        <Table
          columns={columns}
          data={data?.details ?? []}
          rowKey={(r) => `${r.customerId}-${r.productName}-${r.source}`}
          loading={loading}
          emptyTitle="No data yet"
          emptyDescription="No deliveries scheduled for tomorrow."
        />
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
