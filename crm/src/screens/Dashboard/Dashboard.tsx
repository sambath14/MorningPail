import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bike,
  Users,
  ClipboardList,
  CheckCircle2,
  Clock,
  XCircle,
  IndianRupee,
  Wallet,
  UserX,
} from 'lucide-react';
import { AdminLayout } from '../../common/Sidebar';
import { StatCard } from '../../common/StatCard';
import { Toast, type ToastState } from '../../common/Toast';
import { get } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import { formatCurrency } from '../../utils/formatDate';

import type { DashboardStats } from '../../types/api';

export function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const loadDashboard = useCallback(() => {
    setLoading(true);
    setError(null);
    get<DashboardStats>(CRM_ENDPOINTS.DASHBOARD)
      .then((data) => {
        if (data) setStats(data);
      })
      .catch((err: unknown) => {
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Unable to load live dashboard metrics.';
        setError(msg);
        setToast({ message: msg, type: 'error' });
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <AdminLayout
      title="Dashboard"
      subtitle="Daily morning milk delivery overview"
    >
      {error ? (
        <div className="mb-6 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadDashboard}
            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard
          title="Total Riders"
          value={stats?.totalRiders ?? 0}
          icon={<Bike className="h-4 w-4" />}
          accent="blue"
          onClick={() => navigate('/riders')}
        />
        <StatCard
          title="Total Customers"
          value={stats?.totalCustomers ?? 0}
          icon={<Users className="h-4 w-4" />}
          accent="blue"
          onClick={() => navigate('/customers')}
        />
        <StatCard
          title="Tomorrow's Orders"
          value={stats?.tomorrowOrders ?? 0}
          subtitle="View demand & cutoff"
          icon={<ClipboardList className="h-4 w-4" />}
          accent="blue"
          onClick={() => navigate('/tomorrow-demand')}
        />
        <StatCard
          title="Today Delivered"
          value={stats?.todayDelivered ?? 0}
          icon={<CheckCircle2 className="h-4 w-4" />}
          accent="green"
          onClick={() => navigate('/riders')}
        />
        <StatCard
          title="Today Pending"
          value={stats?.todayPending ?? 0}
          icon={<Clock className="h-4 w-4" />}
          accent="amber"
          onClick={() => navigate('/riders')}
        />
        <StatCard
          title="Today Not Delivered"
          value={stats?.todayNotDelivered ?? 0}
          icon={<XCircle className="h-4 w-4" />}
          accent="red"
          onClick={() => navigate('/support')}
        />
        <StatCard
          title="Payments Received Today"
          value={formatCurrency(Math.round((stats?.paymentsTodayPaise ?? 0) / 100))}
          icon={<IndianRupee className="h-4 w-4" />}
          accent="green"
          onClick={() => navigate('/payments')}
        />
        <StatCard
          title="Total Wallet Balance"
          value={formatCurrency(Math.round((stats?.totalWalletBalancePaise ?? 0) / 100))}
          subtitle="Sum of all customer wallets"
          icon={<Wallet className="h-4 w-4" />}
          accent="slate"
          onClick={() => navigate('/customers')}
        />
        <StatCard
          title="Unassigned Customers"
          value={stats?.unassignedCustomers ?? 0}
          subtitle="Needs rider assignment"
          icon={<UserX className="h-4 w-4" />}
          accent="amber"
          onClick={() => navigate('/customers?filter=unassigned')}
        />
        <StatCard
          title="Bottles to Collect (Pending)"
          value={stats?.totalBottlesToCollect ?? 0}
          subtitle={`${stats?.pendingBottleReturnsCount ?? 0} pending requests`}
          icon={<ClipboardList className="h-4 w-4" />}
          accent="blue"
          onClick={() => navigate('/riders')}
        />
        <StatCard
          title="Picked Bottles (Collected)"
          value={stats?.totalBottlesPickedUp ?? 0}
          subtitle={`${stats?.pickedUpBottleReturnsCount ?? 0} requests · ${stats?.totalBottlesPickedUpToday ?? 0} today`}
          icon={<CheckCircle2 className="h-4 w-4" />}
          accent="green"
          onClick={() => navigate('/riders')}
        />
      </div>

      <section className="mt-6 rounded-xl border border-border bg-surface p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">Today's Routes</h2>
            <p className="text-xs text-ink-muted">
              Per-rider delivery completion progress
            </p>
          </div>
          {loading && (
            <span className="text-xs text-ink-muted">Refreshing...</span>
          )}
        </div>

        <div className="space-y-4">
          {(stats?.todayRoutes ?? []).length === 0 ? (
            <p className="text-sm text-ink-muted">{loading ? 'Loading...' : 'No data yet'}</p>
          ) : (
            (stats?.todayRoutes ?? []).map((route) => {
              const total = route.delivered + route.pending + route.notDelivered;
              const pct = total > 0 ? Math.round((route.delivered / total) * 100) : 0;
              return (
                <div
                  key={route.riderId}
                  onClick={() => navigate(`/riders/${route.riderId}`)}
                  className="cursor-pointer rounded-lg border border-border bg-surface-low p-4 transition hover:border-fresh-blue/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-ink">
                        {route.riderName}
                      </p>
                      {route.lastUpdated && (
                        <p className="text-xs text-ink-muted">Updated {route.lastUpdated}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-xs tabular-nums">
                      <span className="font-medium text-success">
                        Delivered: {route.delivered}
                      </span>
                      <span className="font-medium text-warning">
                        Pending: {route.pending}
                      </span>
                      <span className="font-medium text-error">
                        Not Delivered: {route.notDelivered}
                      </span>
                      <span className="font-semibold text-ink">{pct}%</span>
                    </div>
                  </div>
                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-surface-container">
                    <div
                      className="h-full rounded-full bg-success-bright transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
