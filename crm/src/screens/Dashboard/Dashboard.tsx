import { useEffect, useState } from 'react';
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

interface RiderRouteProgress {
  riderId: string;
  riderName: string;
  area?: string;
  delivered: number;
  pending: number;
  notDelivered: number;
  total: number;
}

interface DashboardStats {
  totalRiders: number;
  totalCustomers: number;
  tomorrowOrders: number;
  todayDelivered: number;
  todayPending: number;
  todayNotDelivered: number;
  paymentsReceivedToday: number;
  totalWalletBalance: number;
  unassignedCustomers: number;
  todayRoutes: RiderRouteProgress[];
}

const MOCK_DASHBOARD: DashboardStats = {
  totalRiders: 14,
  totalCustomers: 482,
  tomorrowOrders: 418,
  todayDelivered: 392,
  todayPending: 18,
  todayNotDelivered: 8,
  paymentsReceivedToday: 24650,
  totalWalletBalance: 148920,
  unassignedCustomers: 6,
  todayRoutes: [
    {
      riderId: 'r-1',
      riderName: 'Ramesh Kumar',
      area: 'Indiranagar',
      delivered: 48,
      pending: 2,
      notDelivered: 1,
      total: 51,
    },
    {
      riderId: 'r-2',
      riderName: 'Suresh Babu',
      area: 'Koramangala',
      delivered: 42,
      pending: 0,
      notDelivered: 2,
      total: 44,
    },
    {
      riderId: 'r-3',
      riderName: 'Mahesh Yadav',
      area: 'HSR Layout',
      delivered: 35,
      pending: 6,
      notDelivered: 1,
      total: 42,
    },
  ],
};

export function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats>(MOCK_DASHBOARD);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    let active = true;
    get<DashboardStats>(CRM_ENDPOINTS.DASHBOARD)
      .then((data) => {
        if (active && data) setStats(data);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Unable to load live dashboard metrics.';
        setToast({ message: msg, type: 'error' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <AdminLayout
      title="Dashboard"
      subtitle="Daily morning milk delivery overview"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard
          title="Total Riders"
          value={stats.totalRiders}
          icon={<Bike className="h-4 w-4" />}
          accent="blue"
          onClick={() => navigate('/riders')}
        />
        <StatCard
          title="Total Customers"
          value={stats.totalCustomers}
          icon={<Users className="h-4 w-4" />}
          accent="blue"
          onClick={() => navigate('/customers')}
        />
        <StatCard
          title="Tomorrow's Orders"
          value={stats.tomorrowOrders}
          subtitle="View demand & cutoff"
          icon={<ClipboardList className="h-4 w-4" />}
          accent="blue"
          onClick={() => navigate('/tomorrow-demand')}
        />
        <StatCard
          title="Today Delivered"
          value={stats.todayDelivered}
          icon={<CheckCircle2 className="h-4 w-4" />}
          accent="green"
          onClick={() => navigate('/riders')}
        />
        <StatCard
          title="Today Pending"
          value={stats.todayPending}
          icon={<Clock className="h-4 w-4" />}
          accent="amber"
          onClick={() => navigate('/riders')}
        />
        <StatCard
          title="Today Not Delivered"
          value={stats.todayNotDelivered}
          icon={<XCircle className="h-4 w-4" />}
          accent="red"
          onClick={() => navigate('/support')}
        />
        <StatCard
          title="Payments Received Today"
          value={formatCurrency(stats.paymentsReceivedToday)}
          icon={<IndianRupee className="h-4 w-4" />}
          accent="green"
          onClick={() => navigate('/payments')}
        />
        <StatCard
          title="Total Wallet Balance"
          value={formatCurrency(stats.totalWalletBalance)}
          subtitle="Sum of all customer wallets"
          icon={<Wallet className="h-4 w-4" />}
          accent="slate"
          onClick={() => navigate('/customers')}
        />
        <StatCard
          title="Unassigned Customers"
          value={stats.unassignedCustomers}
          subtitle="Needs rider assignment"
          icon={<UserX className="h-4 w-4" />}
          accent="amber"
          onClick={() => navigate('/customers?filter=unassigned')}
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
          {(stats.todayRoutes ?? []).map((route) => {
            const pct =
              route.total > 0
                ? Math.round((route.delivered / route.total) * 100)
                : 0;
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
                    {route.area && (
                      <p className="text-xs text-ink-muted">{route.area}</p>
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
          })}
        </div>
      </section>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
