import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, PlusCircle, MinusCircle, ExternalLink } from 'lucide-react';
import { AdminLayout } from '../../common/Sidebar';
import { StatusBadge } from '../../common/StatusBadge';
import { Modal } from '../../common/Modal';
import { Toast, type ToastState } from '../../common/Toast';
import { Table, type Column } from '../../common/Table';
import { get, post, patch } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import { formatCurrency, formatIST } from '../../utils/formatDate';

interface LedgerEntry {
  id: string;
  date: string;
  type: 'CREDIT' | 'DEBIT';
  amount: number;
  reason: string;
  balanceAfter: number;
}

interface SubscriptionItem {
  id: string;
  productName: string;
  qty: number;
  frequency: string;
  status: 'ACTIVE' | 'PAUSED';
}

interface CustomerDetail {
  id: string;
  name: string;
  mobile: string;
  email?: string;
  address: string;
  deliveryInstructions?: string;
  lat?: number;
  lng?: number;
  riderId?: string | null;
  riderName?: string | null;
  walletBalance: number;
  streakDays: number;
  subscriptions: SubscriptionItem[];
  ledger: LedgerEntry[];
}

const MOCK_DETAIL: CustomerDetail = {
  id: 'c-101',
  name: 'Ananya Sharma',
  mobile: '+91 98450 11223',
  email: 'ananya.sharma@example.com',
  address: '12th Main, HAL 2nd Stage, Indiranagar, Bengaluru 560038',
  deliveryInstructions: 'Leave in the blue milk bag on the gate hook.',
  lat: 12.9716,
  lng: 77.6412,
  riderId: 'r-1',
  riderName: 'Ramesh Kumar',
  walletBalance: 1240,
  streakDays: 18,
  subscriptions: [
    { id: 's-1', productName: 'A2 Cow Milk (500 ml)', qty: 2, frequency: 'Daily', status: 'ACTIVE' },
    { id: 's-2', productName: 'Fresh Curd (400 g)', qty: 1, frequency: 'Alternate Days', status: 'ACTIVE' },
  ],
  ledger: [
    { id: 'l-1', date: '2026-12-08T06:15:00+05:30', type: 'DEBIT', amount: 110, reason: 'Morning Delivery - A2 Cow Milk x2', balanceAfter: 1240 },
    { id: 'l-2', date: '2026-12-06T18:20:00+05:30', type: 'CREDIT', amount: 1000, reason: 'Razorpay Top-up', balanceAfter: 1350 },
  ],
};

interface RiderOption {
  id: string | number;
  name: string;
}

export function CustomerDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [customer, setCustomer] = useState<CustomerDetail>(MOCK_DETAIL);
  const [loading, setLoading] = useState(true);
  const [riders, setRiders] = useState<RiderOption[]>([
    { id: 'r-1', name: 'Ramesh Kumar' },
    { id: 'r-2', name: 'Suresh Babu' },
    { id: 'r-3', name: 'Mahesh Yadav' },
  ]);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Wallet modal
  const [walletModal, setWalletModal] = useState<'CREDIT' | 'DEBIT' | null>(null);
  const [walletAmount, setWalletAmount] = useState('');
  const [walletReason, setWalletReason] = useState('');

  // Location modal
  const [locationModal, setLocationModal] = useState(false);
  const [addressInput, setAddressInput] = useState('');
  const [latLngInput, setLatLngInput] = useState('');

  // Assign rider modal
  const [riderModal, setRiderModal] = useState(false);
  const [selectedRider, setSelectedRider] = useState('');

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    get<CustomerDetail>(CRM_ENDPOINTS.CUSTOMER_DETAILS(id))
      .then((res) => {
        if (active && res) setCustomer(res);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load customer details.';
        setToast({ message: msg, type: 'error' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    get<{ items?: RiderOption[] } | RiderOption[]>(CRM_ENDPOINTS.RIDERS)
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res) ? res : (res?.items ?? []);
        if (list.length > 0) setRiders(list);
      })
      .catch(() => {
        // keep default options
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleWalletSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const amt = Number(walletAmount);
    if (!amt || amt <= 0 || !walletReason.trim() || !walletModal) return;

    try {
      await post(CRM_ENDPOINTS.CUSTOMER_WALLET(customer.id), {
        type: walletModal.toLowerCase(),
        amount: amt,
        reason: walletReason.trim(),
      });

      const newBalance =
        walletModal === 'CREDIT'
          ? (customer?.walletBalance ?? 0) + amt
          : Math.max(0, (customer?.walletBalance ?? 0) - amt);

      setCustomer((prev) => ({
        ...prev,
        walletBalance: newBalance,
        ledger: [
          {
            id: `l-${Date.now()}`,
            date: new Date().toISOString(),
            type: walletModal,
            amount: amt,
            reason: walletReason.trim(),
            balanceAfter: newBalance,
          },
          ...(prev?.ledger ?? []),
        ],
      }));
      setToast({ message: `Wallet ${walletModal.toLowerCase()}ed by ${formatCurrency(amt)}.`, type: 'success' });
      setWalletModal(null);
      setWalletAmount('');
      setWalletReason('');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to update wallet.';
      setToast({ message: msg, type: 'error' });
    }
  };

  const handleLocationSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parts = latLngInput.split(',').map((s) => Number(s.trim()));
    const lat = !Number.isNaN(parts[0]) ? parts[0] : customer.lat;
    const lng = !Number.isNaN(parts[1]) ? parts[1] : customer.lng;

    try {
      await patch(CRM_ENDPOINTS.CUSTOMER_LOCATION(customer.id), {
        address: addressInput,
        lat,
        lng,
      });
      setCustomer((prev) => ({ ...prev, address: addressInput, lat, lng }));
      setToast({ message: 'Customer location updated.', type: 'success' });
      setLocationModal(false);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to update customer location.';
      setToast({ message: msg, type: 'error' });
    }
  };

  const handleAssignRider = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRider) return;
    try {
      await patch(CRM_ENDPOINTS.CUSTOMER_RIDER(customer.id), { riderId: selectedRider || null });
      const matched = riders.find((r) => String(r.id) === String(selectedRider));
      setCustomer((prev) => ({
        ...prev,
        riderId: selectedRider,
        riderName: matched?.name ?? selectedRider,
      }));
      setToast({ message: `Assigned to ${matched?.name ?? selectedRider}.`, type: 'success' });
      setRiderModal(false);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to assign rider.';
      setToast({ message: msg, type: 'error' });
    }
  };

  const ledgerColumns: Column<LedgerEntry>[] = [
    { key: 'date', header: 'Date (IST)', render: (r) => <span className="text-xs tabular-nums">{formatIST(r.date)}</span> },
    {
      key: 'type',
      header: 'Type',
      render: (r) => (
        <StatusBadge label={r.type} variant={r.type === 'CREDIT' ? 'success' : 'error'} />
      ),
    },
    { key: 'reason', header: 'Reason', render: (r) => r.reason },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (r) => (
        <span className={`font-semibold tabular-nums ${r.type === 'CREDIT' ? 'text-success' : 'text-error'}`}>
          {r.type === 'CREDIT' ? '+' : '-'}{formatCurrency(r.amount)}
        </span>
      ),
    },
    {
      key: 'balance',
      header: 'Balance After',
      align: 'right',
      render: (r) => <span className="font-medium tabular-nums">{formatCurrency(r.balanceAfter)}</span>,
    },
  ];

  return (
    <AdminLayout
      title={customer.name}
      subtitle={`${customer.mobile} • ${customer.streakDays}-day delivery streak`}
      actions={
        <button
          type="button"
          onClick={() => navigate('/customers')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-low"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface p-5 lg:col-span-2">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-sm font-semibold text-ink">Profile & Delivery Address</h2>
              <p className="mt-2 text-sm text-ink">{customer.address}</p>
              {customer.deliveryInstructions && (
                <p className="mt-1 text-xs text-ink-muted">
                  Instructions: {customer.deliveryInstructions}
                </p>
              )}
              {customer.lat && customer.lng && (
                <a
                  href={`https://maps.google.com/?q=${customer.lat},${customer.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-fresh-blue hover:underline"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Open in Google Maps ({customer.lat}, {customer.lng})
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setAddressInput(customer.address);
                setLatLngInput(
                  customer.lat && customer.lng ? `${customer.lat}, ${customer.lng}` : '',
                );
                setLocationModal(true);
              }}
              className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-low"
            >
              Edit Location
            </button>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
            <div>
              <p className="text-xs text-ink-muted">Assigned Rider</p>
              <p className="text-sm font-semibold text-ink">
                {customer.riderName || 'Unassigned'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedRider(String(customer.riderId || riders[0]?.id || ''));
                setRiderModal(true);
              }}
              className="rounded-lg bg-fresh-blue-soft px-3 py-1.5 text-xs font-semibold text-fresh-blue hover:bg-fresh-blue/15"
            >
              Assign Rider
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface p-5">
          <p className="text-xs font-medium text-ink-muted">Wallet Balance</p>
          <p className="mt-1 text-3xl font-bold text-ink tabular-nums">
            {formatCurrency(customer.walletBalance)}
          </p>
          <div className="mt-5 flex gap-2">
            <button
              type="button"
              onClick={() => setWalletModal('CREDIT')}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-success px-3 py-2 text-xs font-semibold text-white hover:bg-success-bright"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              Add Credit
            </button>
            <button
              type="button"
              onClick={() => setWalletModal('DEBIT')}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-error px-3 py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              <MinusCircle className="h-3.5 w-3.5" />
              Add Debit
            </button>
          </div>
        </div>
      </div>

      <section className="mt-6 rounded-xl border border-border bg-surface p-5">
        <h2 className="mb-3 text-sm font-semibold text-ink">Active Subscriptions</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(customer?.subscriptions ?? []).map((sub) => (
            <div
              key={sub.id}
              className="flex items-center justify-between rounded-lg border border-border bg-surface-low p-3.5"
            >
              <div>
                <p className="text-sm font-medium text-ink">{sub.productName}</p>
                <p className="text-xs text-ink-muted">
                  Qty: {sub.qty} • {sub.frequency}
                </p>
              </div>
              <StatusBadge
                label={sub.status}
                variant={sub.status === 'ACTIVE' ? 'success' : 'warning'}
              />
            </div>
          ))}
        </div>
      </section>

      <section className="mt-6">
        <h2 className="mb-3 text-sm font-semibold text-ink">Wallet Statement / Ledger</h2>
        <Table columns={ledgerColumns} data={customer?.ledger ?? []} rowKey={(r) => String(r.id)} loading={loading} />
      </section>

      <Modal
        open={walletModal !== null}
        onClose={() => setWalletModal(null)}
        title={walletModal === 'CREDIT' ? 'Add Wallet Credit' : 'Add Wallet Debit'}
      >
        <form onSubmit={handleWalletSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-ink">Amount (₹)</label>
            <input
              type="number"
              min="1"
              step="0.01"
              value={walletAmount}
              onChange={(e) => setWalletAmount(e.target.value)}
              required
              className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm tabular-nums focus:border-fresh-blue focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink">Reason (Required)</label>
            <input
              type="text"
              value={walletReason}
              onChange={(e) => setWalletReason(e.target.value)}
              placeholder="e.g., Missed delivery refund"
              required
              className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-fresh-blue focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-primary py-2 text-sm font-semibold text-white hover:bg-fresh-blue"
          >
            Confirm {walletModal === 'CREDIT' ? 'Credit' : 'Debit'}
          </button>
        </form>
      </Modal>

      <Modal
        open={locationModal}
        onClose={() => setLocationModal(false)}
        title="Edit Customer Location"
      >
        <form onSubmit={handleLocationSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-ink">Full Address</label>
            <textarea
              rows={3}
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              required
              className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-fresh-blue focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink">
              Paste Coordinates ("lat, lng")
            </label>
            <input
              type="text"
              value={latLngInput}
              onChange={(e) => setLatLngInput(e.target.value)}
              placeholder="12.9716, 77.6412"
              className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm tabular-nums focus:border-fresh-blue focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-primary py-2 text-sm font-semibold text-white hover:bg-fresh-blue"
          >
            Save Location
          </button>
        </form>
      </Modal>

      <Modal
        open={riderModal}
        onClose={() => setRiderModal(false)}
        title="Assign Rider"
      >
        <form onSubmit={handleAssignRider} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-ink">Select Rider</label>
            <select
              value={selectedRider}
              onChange={(e) => setSelectedRider(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm focus:border-fresh-blue focus:outline-none"
            >
              {riders.map((r) => (
                <option key={String(r.id)} value={String(r.id)}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-primary py-2 text-sm font-semibold text-white hover:bg-fresh-blue"
          >
            Save Assignment
          </button>
        </form>
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
