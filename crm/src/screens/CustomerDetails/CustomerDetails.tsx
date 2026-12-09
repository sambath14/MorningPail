import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, PlusCircle, MinusCircle, ExternalLink, RefreshCw } from 'lucide-react';
import { AdminLayout } from '../../common/Sidebar';
import { StatusBadge } from '../../common/StatusBadge';
import { Modal } from '../../common/Modal';
import { Toast, type ToastState } from '../../common/Toast';
import { Table, type Column } from '../../common/Table';
import { get, getList, post, patch } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import { formatCurrency, formatIST } from '../../utils/formatDate';
import type {
  CustomerDetailResponse,
  CustomerSummary,
  CustomerSubscription,
  WalletLedgerEntry,
} from '../../types/crm';

interface RiderOption {
  id: string | number;
  name?: string;
}

export function CustomerDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [data, setData] = useState<CustomerDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [riders, setRiders] = useState<RiderOption[]>([]);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Wallet modal
  const [walletModal, setWalletModal] = useState<'CREDIT' | 'DEBIT' | null>(null);
  const [walletAmount, setWalletAmount] = useState('');
  const [walletReason, setWalletReason] = useState('');
  const [walletIdempotencyKey, setWalletIdempotencyKey] = useState('');
  const [walletSubmitting, setWalletSubmitting] = useState(false);
  const [ledger, setLedger] = useState<WalletLedgerEntry[]>([]);

  // Location modal
  const [locationModal, setLocationModal] = useState(false);
  const [addressInput, setAddressInput] = useState('');
  const [latLngInput, setLatLngInput] = useState('');

  // Assign rider modal
  const [riderModal, setRiderModal] = useState(false);
  const [selectedRider, setSelectedRider] = useState('');

  const fetchCustomer = useCallback(() => {
    if (!id) {
      setLoadError('Missing customer ID.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError('');
    Promise.all([
      get<CustomerDetailResponse>(CRM_ENDPOINTS.CUSTOMER_DETAILS(id)),
      getList<WalletLedgerEntry>(CRM_ENDPOINTS.CUSTOMER_LEDGER(id), { params: { limit: 50 } }),
    ])
      .then(([res, ledgerRes]) => {
        if (!res) {
          setLoadError('Customer not found.');
          return;
        }
        setData(res);
        setLedger(ledgerRes.items);
      })
      .catch((err: unknown) => {
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load customer details.';
        setLoadError(msg);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [id]);

  useEffect(() => {
    fetchCustomer();
    get<{ items?: RiderOption[] } | RiderOption[]>(CRM_ENDPOINTS.RIDERS)
      .then((res) => {
        const list = Array.isArray(res) ? res : (res?.items ?? []);
        setRiders(list);
      })
      .catch(() => {
        // non-blocking
      });
  }, [fetchCustomer]);

  const customer: CustomerSummary | null = data ? (data.customer ?? data) : null;
  const subscriptions: CustomerSubscription[] = data?.subscriptions ?? [];

  const walletBalanceRs =
    typeof customer?.walletBalancePaise === 'number'
      ? customer.walletBalancePaise / 100
      : (customer?.walletBalance ?? 0);

  const handleWalletSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    const amt = Number(walletAmount);
    if (!amt || amt <= 0 || !walletReason.trim() || !walletModal) return;
    const amountPaise = Math.round(amt * 100);
    setWalletSubmitting(true);

    try {
      await post(CRM_ENDPOINTS.CUSTOMER_WALLET(id), {
        type: walletModal.toLowerCase(),
        amountPaise,
        reason: walletReason.trim(),
        idempotencyKey: walletIdempotencyKey || crypto.randomUUID(),
      });
      setToast({
        message: `Wallet ${walletModal.toLowerCase()}ed by ${formatCurrency(amt)}.`,
        type: 'success',
      });
      setWalletModal(null);
      setWalletAmount('');
      setWalletReason('');
      fetchCustomer();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to update wallet.';
      setToast({ message: msg, type: 'error' });
    } finally {
      setWalletSubmitting(false);
    }
  };

  const handleLocationSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    const parts = latLngInput.split(',').map((s) => Number(s.trim()));
    const lat = !Number.isNaN(parts[0]) ? parts[0] : (customer?.lat ?? undefined);
    const lng = !Number.isNaN(parts[1]) ? parts[1] : (customer?.lng ?? undefined);

    try {
      await patch(CRM_ENDPOINTS.CUSTOMER_LOCATION(id), {
        address: addressInput,
        lat,
        lng,
      });
      setToast({ message: 'Customer location updated.', type: 'success' });
      setLocationModal(false);
      fetchCustomer();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to update customer location.';
      setToast({ message: msg, type: 'error' });
    }
  };

  const handleAssignRider = async (e: FormEvent) => {
    e.preventDefault();
    if (!id || !selectedRider) return;
    try {
      await patch(CRM_ENDPOINTS.CUSTOMER_RIDER(id), { riderId: selectedRider });
      const matched = riders.find((r) => String(r.id) === String(selectedRider));
      setToast({
        message: `Assigned to ${matched?.name ?? 'rider'}.`,
        type: 'success',
      });
      setRiderModal(false);
      fetchCustomer();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to assign rider.';
      setToast({ message: msg, type: 'error' });
    }
  };

  const ledgerColumns: Column<WalletLedgerEntry>[] = [
    {
      key: 'date',
      header: 'Date (IST)',
      render: (r) => <span className="text-xs tabular-nums">{formatIST(r.date ?? r.createdAt)}</span>,
    },
    {
      key: 'type',
      header: 'Type',
      render: (r) => {
        const t = (r.type ?? 'CREDIT').toUpperCase();
        return <StatusBadge label={t} variant={t === 'CREDIT' ? 'success' : 'error'} />;
      },
    },
    { key: 'reason', header: 'Reason', render: (r) => r.reason ?? r.description ?? '—' },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (r) => {
        const isCredit = (r.type ?? 'CREDIT').toUpperCase() === 'CREDIT';
        const rs = typeof r.amountPaise === 'number' ? r.amountPaise / 100 : (r.amount ?? 0);
        return (
          <span className={`font-semibold tabular-nums ${isCredit ? 'text-success' : 'text-error'}`}>
            {isCredit ? '+' : '-'}
            {formatCurrency(rs)}
          </span>
        );
      },
    },
    {
      key: 'balance',
      header: 'Balance After',
      align: 'right',
      render: (r) => {
        const rs =
          typeof r.balanceAfterPaise === 'number'
            ? r.balanceAfterPaise / 100
            : (r.balanceAfter ?? 0);
        return <span className="font-medium tabular-nums">{formatCurrency(rs)}</span>;
      },
    },
  ];

  return (
    <AdminLayout
      title={customer?.name ?? 'Customer Details'}
      subtitle={
        customer
          ? `${customer.mobile ?? customer.phone ?? '—'} • ${customer.streakDays ?? 0}-day delivery streak`
          : 'Loading customer profile'
      }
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
      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-ink-muted">
          Loading customer details...
        </div>
      ) : loadError || !customer ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-error/30 bg-error-container p-6 text-center">
          <p className="text-sm font-medium text-on-error-container">
            {loadError || 'Customer not found.'}
          </p>
          <button
            type="button"
            onClick={fetchCustomer}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-fresh-blue"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-xl border border-border bg-surface p-5 lg:col-span-2">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-ink">Profile & Delivery Address</h2>
                  <p className="mt-2 text-sm text-ink">{customer.address ?? 'No address saved'}</p>
                  {customer.deliveryInstructions && (
                    <p className="mt-1 text-xs text-ink-muted">
                      Instructions: {customer.deliveryInstructions}
                    </p>
                  )}
                  {customer.lat != null && customer.lng != null && (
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
                    setAddressInput(customer.address ?? '');
                    setLatLngInput(
                      customer.lat != null && customer.lng != null
                        ? `${customer.lat}, ${customer.lng}`
                        : '',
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
                    setSelectedRider(String(customer.riderId ?? riders[0]?.id ?? ''));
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
                {formatCurrency(walletBalanceRs)}
              </p>
              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setWalletIdempotencyKey(crypto.randomUUID());
                    setWalletModal('CREDIT');
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-success px-3 py-2 text-xs font-semibold text-white hover:bg-success-bright"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  Add Credit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWalletIdempotencyKey(crypto.randomUUID());
                    setWalletModal('DEBIT');
                  }}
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
            {subscriptions.length === 0 ? (
              <p className="text-xs text-ink-muted">No active subscriptions.</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {subscriptions.map((sub) => (
                  <div
                    key={String(sub.id)}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface-low p-3.5"
                  >
                    <div>
                      <p className="text-sm font-medium text-ink">
                        {sub.productName ?? sub.product?.name ?? 'Product'}
                      </p>
                      <p className="text-xs text-ink-muted">
                        Qty: {sub.qty ?? sub.quantity ?? 1} • {sub.frequency ?? 'Daily'}
                      </p>
                    </div>
                    <StatusBadge
                      label={(sub.status ?? 'ACTIVE').toUpperCase()}
                      variant={(sub.status ?? 'ACTIVE').toUpperCase() === 'ACTIVE' ? 'success' : 'warning'}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="mt-6">
            <h2 className="mb-3 text-sm font-semibold text-ink">Wallet Statement / Ledger</h2>
            <Table columns={ledgerColumns} data={ledger} rowKey={(r) => String(r.id)} />
          </section>
        </>
      )}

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
            disabled={walletSubmitting}
            className="w-full rounded-lg bg-primary py-2 text-sm font-semibold text-white hover:bg-fresh-blue disabled:opacity-50"
          >
            {walletSubmitting ? 'Submitting...' : `Confirm ${walletModal === 'CREDIT' ? 'Credit' : 'Debit'}`}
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
              {riders.length === 0 && <option value="">No riders available</option>}
              {riders.map((r) => (
                <option key={String(r.id)} value={String(r.id)}>
                  {r.name ?? `Rider #${r.id}`}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={!selectedRider}
            className="w-full rounded-lg bg-primary py-2 text-sm font-semibold text-white hover:bg-fresh-blue disabled:opacity-50"
          >
            Save Assignment
          </button>
        </form>
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
