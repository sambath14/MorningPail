import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Tag } from 'lucide-react';
import { AdminLayout } from '../../common/Sidebar';
import { StatusBadge } from '../../common/StatusBadge';
import { Toast, type ToastState } from '../../common/Toast';
import { get, post, patch } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import { formatCurrency } from '../../utils/formatDate';

type OfferType = 'recharge_bonus' | 'subscription_discount' | 'trial_price' | 'free_days';
type DiscountType = 'percent' | 'flat';
type EligibilityType = 'all' | 'new' | 'existing';

interface OfferApiShape {
  id: number | string;
  title?: string;
  description?: string;
  type?: OfferType;
  discountType?: DiscountType | null;
  value?: number | null;
  maxDiscountPaise?: number | null;
  minAmountPaise?: number | null;
  trialDays?: number | null;
  trialPricePaise?: number | null;
  freeDays?: number | null;
  planDays?: number | null;
  eligibility?: EligibilityType;
  startsAt?: string;
  endsAt?: string;
  perCustomerLimit?: number | null;
  totalLimit?: number | null;
  active?: boolean;
  status?: string;
  usedCount?: number;
  totalDiscountPaise?: number;
}

function toDatetimeLocal(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toIsoIST(localVal: string): string {
  if (!localVal) return '';
  return localVal.length === 16 ? `${localVal}:00+05:30` : `${localVal}+05:30`;
}

export function OfferPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<OfferType>('recharge_bonus');
  const [discountType, setDiscountType] = useState<DiscountType>('percent');
  const [valueInput, setValueInput] = useState('');
  const [maxDiscountRs, setMaxDiscountRs] = useState('');
  const [minAmountRs, setMinAmountRs] = useState('');
  const [trialDays, setTrialDays] = useState('7');
  const [trialPriceRs, setTrialPriceRs] = useState('');
  const [freeDays, setFreeDays] = useState('2');
  const [planDays, setPlanDays] = useState('28');

  const [eligibility, setEligibility] = useState<EligibilityType>('all');
  const [startsAt, setStartsAt] = useState('2026-12-09T00:00');
  const [endsAt, setEndsAt] = useState('2026-12-31T23:59');
  const [perCustomerLimit, setPerCustomerLimit] = useState('1');
  const [totalLimit, setTotalLimit] = useState('');
  const [active, setActive] = useState(true);
  const [statusLabel, setStatusLabel] = useState('active');
  const [usedCount, setUsedCount] = useState(0);
  const [totalDiscountPaise, setTotalDiscountPaise] = useState(0);

  useEffect(() => {
    if (!isEdit || !id) {
      setLoading(false);
      return;
    }

    let mounted = true;
    setLoading(true);
    setLoadError('');

    get<OfferApiShape>(CRM_ENDPOINTS.OFFER_BY_ID(id))
      .then((res) => {
        if (!mounted || !res) return;
        setTitle(res.title ?? '');
        setDescription(res.description ?? '');
        const offerType = res.type ?? 'recharge_bonus';
        setType(offerType);
        const dType: DiscountType = res.discountType === 'flat' ? 'flat' : 'percent';
        setDiscountType(dType);
        if (typeof res.value === 'number') {
          setValueInput(dType === 'flat' ? String(res.value / 100) : String(res.value));
        }
        setMaxDiscountRs(
          typeof res.maxDiscountPaise === 'number' ? String(res.maxDiscountPaise / 100) : '',
        );
        setMinAmountRs(
          typeof res.minAmountPaise === 'number' ? String(res.minAmountPaise / 100) : '',
        );
        setTrialDays(res.trialDays != null ? String(res.trialDays) : '7');
        setTrialPriceRs(
          typeof res.trialPricePaise === 'number' ? String(res.trialPricePaise / 100) : '',
        );
        setFreeDays(res.freeDays != null ? String(res.freeDays) : '2');
        setPlanDays(res.planDays != null ? String(res.planDays) : '28');
        setEligibility(res.eligibility ?? 'all');
        setStartsAt(toDatetimeLocal(res.startsAt) || '2026-12-09T00:00');
        setEndsAt(toDatetimeLocal(res.endsAt) || '2026-12-31T23:59');
        setPerCustomerLimit(res.perCustomerLimit != null ? String(res.perCustomerLimit) : '1');
        setTotalLimit(res.totalLimit != null ? String(res.totalLimit) : '');
        setActive(res.active ?? true);
        setStatusLabel(res.status ?? 'active');
        setUsedCount(res.usedCount ?? 0);
        setTotalDiscountPaise(res.totalDiscountPaise ?? 0);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load offer details.';
        setLoadError(msg);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [id, isEdit]);

  const isPercentOrFlat = type === 'recharge_bonus' || type === 'subscription_discount';

  const buildPreviewText = (): string => {
    const minVal = Number(minAmountRs) || 0;
    const minPart = minVal > 0 ? ` on ${formatCurrency(minVal)}+` : '';
    if (type === 'recharge_bonus' || type === 'subscription_discount') {
      const noun = type === 'recharge_bonus' ? 'bonus' : 'off';
      const valNum = Number(valueInput) || 0;
      if (discountType === 'percent') {
        const cap = Number(maxDiscountRs) || 0;
        const capPart = cap > 0 ? ` (up to ${formatCurrency(cap)})` : '';
        return `${valNum}% ${noun}${minPart}${capPart}`;
      }
      return `${formatCurrency(valNum)} ${noun}${minPart}`;
    }
    if (type === 'trial_price') {
      return `First ${Number(trialDays) || 0} deliveries at ${formatCurrency(Number(trialPriceRs) || 0)} each`;
    }
    return `Get ${Number(freeDays) || 0} free days on ${Number(planDays) || 0}-day plans`;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};

    if (!title.trim()) errors.title = 'Offer name is required.';
    if (!startsAt) errors.startsAt = 'Start date & time is required.';
    if (!endsAt) errors.endsAt = 'End date & time is required.';
    if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) {
      errors.endsAt = 'End date must be after start date.';
    }

    if (isPercentOrFlat) {
      const v = Number(valueInput);
      if (!valueInput || Number.isNaN(v) || v <= 0) {
        errors.value = 'Enter a valid discount value.';
      }
      if (discountType === 'percent' && v > 100) {
        errors.value = 'Percentage cannot exceed 100%.';
      }
    } else if (type === 'trial_price') {
      if (!trialDays || Number(trialDays) <= 0) errors.trialDays = 'Enter valid trial days.';
      if (!trialPriceRs || Number(trialPriceRs) <= 0) {
        errors.trialPricePaise = 'Enter valid trial price in ₹.';
      }
    } else if (type === 'free_days') {
      if (!freeDays || Number(freeDays) <= 0) errors.freeDays = 'Enter valid free days.';
      if (!planDays || Number(planDays) <= 0) errors.planDays = 'Enter valid plan days.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setToast({ message: 'Please fix the highlighted fields.', type: 'error' });
      return;
    }

    setFieldErrors({});
    setSaving(true);

    const payload = {
      title: title.trim(),
      description: description.trim(),
      type,
      discountType: isPercentOrFlat ? discountType : null,
      value: isPercentOrFlat
        ? discountType === 'flat'
          ? Math.round(Number(valueInput) * 100)
          : Number(valueInput)
        : null,
      maxDiscountPaise:
        isPercentOrFlat && discountType === 'percent' && maxDiscountRs
          ? Math.round(Number(maxDiscountRs) * 100)
          : null,
      minAmountPaise:
        isPercentOrFlat && minAmountRs ? Math.round(Number(minAmountRs) * 100) : null,
      trialDays: type === 'trial_price' ? Number(trialDays) : null,
      trialPricePaise:
        type === 'trial_price' && trialPriceRs
          ? Math.round(Number(trialPriceRs) * 100)
          : null,
      freeDays: type === 'free_days' ? Number(freeDays) : null,
      planDays: type === 'free_days' ? Number(planDays) : null,
      eligibility,
      startsAt: toIsoIST(startsAt),
      endsAt: toIsoIST(endsAt),
      perCustomerLimit: Number(perCustomerLimit) || 1,
      totalLimit: totalLimit ? Number(totalLimit) : null,
      active,
    };

    try {
      if (isEdit && id) {
        await patch(CRM_ENDPOINTS.OFFER_BY_ID(id), payload);
        setToast({ message: 'Offer updated successfully.', type: 'success' });
      } else {
        await post(CRM_ENDPOINTS.OFFERS, payload);
        setToast({ message: 'Offer created successfully.', type: 'success' });
      }
      setTimeout(() => navigate('/offers'), 400);
    } catch (err: unknown) {
      const apiData = (err as { response?: { data?: { message?: string; errors?: Record<string, string> } } })
        ?.response?.data;
      if (apiData?.errors && typeof apiData.errors === 'object') {
        setFieldErrors(apiData.errors);
      }
      setToast({
        message: apiData?.message || 'Failed to save offer.',
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout
      title={isEdit ? `Edit ${title || 'Offer'}` : 'Create Offer'}
      subtitle="Configure promotional discounts, eligibility, and limits"
      actions={
        <button
          type="button"
          onClick={() => navigate('/offers')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-low"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Offers
        </button>
      }
    >
      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-ink-muted">
          Loading offer...
        </div>
      ) : loadError ? (
        <div className="rounded-xl border border-error/30 bg-error-container p-6 text-sm text-on-error-container">
          {loadError}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {/* Offer details */}
            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="mb-4 text-sm font-semibold text-ink">Offer details</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-ink">Offer Name</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="5% recharge bonus"
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-fresh-blue focus:outline-none"
                  />
                  {fieldErrors.title && (
                    <p className="mt-1 text-xs text-error">{fieldErrors.title}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink">
                    Description shown in the app
                  </label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Get 5% extra credit when you recharge ₹2,000 or more"
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-fresh-blue focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink">Offer Type</label>
                  <select
                    value={type}
                    onChange={(e) => {
                      setType(e.target.value as OfferType);
                      setFieldErrors({});
                    }}
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-fresh-blue focus:outline-none"
                  >
                    <option value="recharge_bonus">Recharge bonus</option>
                    <option value="subscription_discount">Subscription discount</option>
                    <option value="trial_price">Trial price</option>
                    <option value="free_days">Free days</option>
                  </select>
                </div>
              </div>
            </section>

            {/* Discount card (changes with type) */}
            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="mb-4 text-sm font-semibold text-ink">Discount</h2>

              {isPercentOrFlat && (
                <div className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-ink">
                      Discount Mode
                    </label>
                    <div className="inline-flex rounded-lg bg-surface-container p-1">
                      <button
                        type="button"
                        onClick={() => setDiscountType('percent')}
                        className={`rounded-md px-4 py-1.5 text-xs font-medium transition ${
                          discountType === 'percent'
                            ? 'bg-surface text-ink shadow-xs'
                            : 'text-ink-muted'
                        }`}
                      >
                        Percentage (%)
                      </button>
                      <button
                        type="button"
                        onClick={() => setDiscountType('flat')}
                        className={`rounded-md px-4 py-1.5 text-xs font-medium transition ${
                          discountType === 'flat'
                            ? 'bg-surface text-ink shadow-xs'
                            : 'text-ink-muted'
                        }`}
                      >
                        Flat amount (₹)
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-medium text-ink">
                        Value ({discountType === 'percent' ? '%' : '₹'})
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        value={valueInput}
                        onChange={(e) => setValueInput(e.target.value)}
                        placeholder={discountType === 'percent' ? '5' : '100'}
                        className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm tabular-nums focus:border-fresh-blue focus:outline-none"
                      />
                      {fieldErrors.value && (
                        <p className="mt-1 text-xs text-error">{fieldErrors.value}</p>
                      )}
                    </div>

                    {discountType === 'percent' && (
                      <div>
                        <label className="block text-xs font-medium text-ink">
                          Maximum discount (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={maxDiscountRs}
                          onChange={(e) => setMaxDiscountRs(e.target.value)}
                          placeholder="200"
                          className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm tabular-nums focus:border-fresh-blue focus:outline-none"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-medium text-ink">
                        Minimum amount (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={minAmountRs}
                        onChange={(e) => setMinAmountRs(e.target.value)}
                        placeholder="2000"
                        className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm tabular-nums focus:border-fresh-blue focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {type === 'trial_price' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-ink">Number of days</label>
                    <input
                      type="number"
                      min="1"
                      value={trialDays}
                      onChange={(e) => setTrialDays(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm tabular-nums focus:border-fresh-blue focus:outline-none"
                    />
                    {fieldErrors.trialDays && (
                      <p className="mt-1 text-xs text-error">{fieldErrors.trialDays}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink">
                      Price per delivery (₹)
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={trialPriceRs}
                      onChange={(e) => setTrialPriceRs(e.target.value)}
                      placeholder="30"
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm tabular-nums focus:border-fresh-blue focus:outline-none"
                    />
                    {fieldErrors.trialPricePaise && (
                      <p className="mt-1 text-xs text-error">{fieldErrors.trialPricePaise}</p>
                    )}
                  </div>
                </div>
              )}

              {type === 'free_days' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-ink">Free days</label>
                    <input
                      type="number"
                      min="1"
                      value={freeDays}
                      onChange={(e) => setFreeDays(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm tabular-nums focus:border-fresh-blue focus:outline-none"
                    />
                    {fieldErrors.freeDays && (
                      <p className="mt-1 text-xs text-error">{fieldErrors.freeDays}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink">On plans of (days)</label>
                    <input
                      type="number"
                      min="1"
                      value={planDays}
                      onChange={(e) => setPlanDays(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm tabular-nums focus:border-fresh-blue focus:outline-none"
                    />
                    {fieldErrors.planDays && (
                      <p className="mt-1 text-xs text-error">{fieldErrors.planDays}</p>
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* Eligibility and limits */}
            <section className="rounded-xl border border-border bg-surface p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-ink">Eligibility and limits</h2>
                <div className="flex items-center gap-3">
                  <StatusBadge
                    label={statusLabel.toUpperCase()}
                    variant={
                      statusLabel === 'active'
                        ? 'success'
                        : statusLabel === 'scheduled'
                          ? 'info'
                          : 'neutral'
                    }
                  />
                  <label className="flex items-center gap-2 text-xs font-medium text-ink">
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={(e) => setActive(e.target.checked)}
                      className="h-4 w-4 rounded border-border text-fresh-blue"
                    />
                    Active
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-ink">Eligibility</label>
                  <select
                    value={eligibility}
                    onChange={(e) => setEligibility(e.target.value as EligibilityType)}
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-fresh-blue focus:outline-none"
                  >
                    <option value="all">All customers</option>
                    <option value="new">New customers only</option>
                    <option value="existing">Existing customers only</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-ink">Per-customer limit</label>
                    <input
                      type="number"
                      min="1"
                      value={perCustomerLimit}
                      onChange={(e) => setPerCustomerLimit(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm tabular-nums focus:border-fresh-blue focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink">
                      Total limit (optional)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={totalLimit}
                      onChange={(e) => setTotalLimit(e.target.value)}
                      placeholder="Unlimited"
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm tabular-nums focus:border-fresh-blue focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink">Start Date & Time (IST)</label>
                  <input
                    type="datetime-local"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm tabular-nums focus:border-fresh-blue focus:outline-none"
                  />
                  {fieldErrors.startsAt && (
                    <p className="mt-1 text-xs text-error">{fieldErrors.startsAt}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink">End Date & Time (IST)</label>
                  <input
                    type="datetime-local"
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm tabular-nums focus:border-fresh-blue focus:outline-none"
                  />
                  {fieldErrors.endsAt && (
                    <p className="mt-1 text-xs text-error">{fieldErrors.endsAt}</p>
                  )}
                </div>
              </div>
            </section>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => navigate('/offers')}
                className="rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-low"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-fresh-blue disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save offer'}
              </button>
            </div>
          </div>

          {/* Right column: Customer preview + Usage (Edit mode) */}
          <div className="space-y-4">
            <section className="rounded-xl border border-border bg-surface p-5">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Customer preview
              </p>
              <div className="rounded-xl border border-fresh-blue/30 bg-fresh-blue-soft/60 p-4">
                <div className="flex items-center gap-2 text-fresh-blue">
                  <Tag className="h-4 w-4 shrink-0" />
                  <p className="text-xs font-semibold uppercase tracking-wide">
                    {title || 'Offer Title'}
                  </p>
                </div>
                <p className="mt-2 text-sm font-bold text-ink">{buildPreviewText()}</p>
                {description && (
                  <p className="mt-1 text-xs text-ink-muted">{description}</p>
                )}
              </div>
            </section>

            {isEdit && (
              <section className="rounded-xl border border-border bg-surface p-5">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Usage
                </p>
                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-ink-muted">Times used</span>
                    <span className="font-semibold text-ink tabular-nums">{usedCount}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-ink-muted">Total discount given</span>
                    <span className="font-semibold text-ink tabular-nums">
                      {formatCurrency(totalDiscountPaise / 100)}
                    </span>
                  </div>
                </div>
              </section>
            )}
          </div>
        </form>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
