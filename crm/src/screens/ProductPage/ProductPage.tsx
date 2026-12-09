import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Milk, Check } from 'lucide-react';
import { AdminLayout } from '../../common/Sidebar';
import { StatusBadge } from '../../common/StatusBadge';
import { Toast, type ToastState } from '../../common/Toast';
import { get, post, patch } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import { formatCurrency } from '../../utils/formatDate';
import type { ProductDetailResponse } from '../../types/crm';

type FrequencyKey = 'daily' | 'alternate' | 'weekdays';

const CATEGORIES = ['Milk', 'Curd & Paneer', 'Ghee & Butter'] as const;

const FREQUENCY_OPTIONS: { key: FrequencyKey; label: string }[] = [
  { key: 'daily', label: 'Daily' },
  { key: 'alternate', label: 'Alternate days' },
  { key: 'weekdays', label: 'Chosen weekdays' },
];

const DURATION_OPTIONS: { days: number; label: string }[] = [
  { days: 7, label: '1 week' },
  { days: 14, label: '2 weeks' },
  { days: 28, label: '4 weeks' },
  { days: 30, label: '30 days' },
];

export function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const isNew = !id || location.pathname.endsWith('/new');
  const isEdit = Boolean(id && location.pathname.endsWith('/edit'));
  const isView = Boolean(id && !isNew && !isEdit);
  const readOnly = isView;

  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('Milk');
  const [unit, setUnit] = useState('500 ml');
  const [priceRs, setPriceRs] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [active, setActive] = useState(true);
  const [allowOneTime, setAllowOneTime] = useState(true);
  const [allowSubscription, setAllowSubscription] = useState(false);
  const [frequencies, setFrequencies] = useState<FrequencyKey[]>(['daily', 'alternate']);
  const [planDays, setPlanDays] = useState<number[]>([7, 14, 28]);
  const [previewTab, setPreviewTab] = useState<'one_time' | 'subscribe'>('one_time');

  useEffect(() => {
    if (isNew || !id) {
      setLoading(false);
      return;
    }

    let mounted = true;
    setLoading(true);
    setLoadError('');

    get<ProductDetailResponse>(CRM_ENDPOINTS.PRODUCT_BY_ID(id))
      .then((res) => {
        if (!mounted || !res) return;
        setName(res.name ?? '');
        setCategory(res.category ?? 'Milk');
        setUnit(res.unit ?? '');
        const paise = res.pricePaise ?? (typeof res.price === 'number' ? res.price * 100 : 0);
        setPriceRs(paise > 0 ? String(paise / 100) : '');
        setDescription(res.description ?? '');
        setImageUrl(res.imageUrl ?? '');
        setActive(res.active ?? true);
        const oneTime = res.allowOneTime ?? res.allow_one_time ?? true;
        const sub = res.allowSubscription ?? res.allow_subscription ?? false;
        setAllowOneTime(oneTime);
        setAllowSubscription(sub);
        setFrequencies(
          Array.isArray(res.subscriptionFrequencies) && res.subscriptionFrequencies.length > 0
            ? res.subscriptionFrequencies
            : ['daily'],
        );
        setPlanDays(
          Array.isArray(res.subscriptionPlanDays) && res.subscriptionPlanDays.length > 0
            ? res.subscriptionPlanDays
            : [28],
        );
        setPreviewTab(sub ? 'subscribe' : 'one_time');
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load product details.';
        setLoadError(msg);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [id, isNew, retryKey]);

  const toggleFrequency = (key: FrequencyKey) => {
    if (readOnly) return;
    setFrequencies((prev) =>
      prev.includes(key) ? prev.filter((f) => f !== key) : [...prev, key],
    );
    setFieldErrors((prev) => ({ ...prev, subscriptionOptions: '', subscriptionFrequencies: '' }));
  };

  const togglePlanDays = (days: number) => {
    if (readOnly) return;
    setPlanDays((prev) =>
      prev.includes(days) ? prev.filter((d) => d !== days) : [...prev, days].sort((a, b) => a - b),
    );
    setFieldErrors((prev) => ({ ...prev, subscriptionOptions: '', subscriptionPlanDays: '' }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (readOnly) return;

    const errors: Record<string, string> = {};
    if (!name.trim()) errors.name = 'Product name is required.';
    if (!unit.trim()) errors.unit = 'Unit is required.';
    const parsedRs = Number(priceRs);
    if (!priceRs || Number.isNaN(parsedRs) || parsedRs <= 0) {
      errors.pricePaise = 'Enter a valid price in ₹.';
    }
    if (!allowOneTime && !allowSubscription) {
      errors.availability = 'Enable at least one purchase option (One-time or Subscription).';
    }
    if (allowSubscription && (frequencies.length === 0 || planDays.length === 0)) {
      errors.subscriptionOptions = 'Choose at least one frequency and one duration';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setToast({ message: 'Please fix the highlighted fields.', type: 'error' });
      return;
    }

    setFieldErrors({});
    setSaving(true);

    const payload = {
      name: name.trim(),
      category,
      unit: unit.trim(),
      pricePaise: Math.round(parsedRs * 100),
      description: description.trim() || null,
      imageUrl: imageUrl.trim() || null,
      active,
      allowOneTime,
      allowSubscription,
      subscriptionFrequencies: allowSubscription ? frequencies : [],
      subscriptionPlanDays: allowSubscription ? planDays : [],
    };

    try {
      if (isEdit && id) {
        await patch(CRM_ENDPOINTS.PRODUCT_BY_ID(id), payload);
        setToast({ message: 'Product updated successfully.', type: 'success' });
        setTimeout(() => navigate('/products'), 400);
      } else {
        await post(CRM_ENDPOINTS.PRODUCTS, payload);
        setToast({ message: 'Product created successfully.', type: 'success' });
        setTimeout(() => navigate('/products'), 400);
      }
    } catch (err: unknown) {
      const apiData = (err as { response?: { data?: { message?: string; errors?: Record<string, string> } } })
        ?.response?.data;
      if (apiData?.errors && typeof apiData.errors === 'object') {
        setFieldErrors(apiData.errors);
      }
      setToast({
        message: apiData?.message || 'Failed to save product.',
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const pageTitle = isNew ? 'Add Product' : isEdit ? `Edit ${name || 'Product'}` : name || 'Product Details';
  const previewPrice = Number(priceRs) > 0 ? Number(priceRs) : 0;

  return (
    <AdminLayout
      title={pageTitle}
      subtitle={isView ? 'Read-only product configuration' : 'Configure pricing, availability, and subscription plans'}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/products')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-low"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Products
          </button>
          {isView && id && (
            <button
              type="button"
              onClick={() => navigate(`/products/${id}/edit`)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-fresh-blue"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit Product
            </button>
          )}
        </div>
      }
    >
      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-ink-muted">
          Loading product...
        </div>
      ) : loadError ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-error/30 bg-error-container p-6 text-center">
          <p className="text-sm font-medium text-on-error-container">{loadError}</p>
          <button
            type="button"
            onClick={() => setRetryKey((k) => k + 1)}
            className="mt-3 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-fresh-blue"
          >
            Retry
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {/* Basic details card */}
            <section className="rounded-xl border border-border bg-surface p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-ink">Basic details</h2>
                <label className="flex items-center gap-2 text-xs font-medium text-ink">
                  <input
                    type="checkbox"
                    disabled={readOnly}
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="h-4 w-4 rounded border-border text-fresh-blue"
                  />
                  Active
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-ink">Product Name</label>
                  <input
                    type="text"
                    disabled={readOnly}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Cow Milk"
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-fresh-blue focus:outline-none disabled:bg-surface-low"
                  />
                  {fieldErrors.name && (
                    <p className="mt-1 text-xs text-error">{fieldErrors.name}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink">Category</label>
                  <select
                    disabled={readOnly}
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-fresh-blue focus:outline-none disabled:bg-surface-low"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink">Unit</label>
                  <input
                    type="text"
                    disabled={readOnly}
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="500 ml"
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-fresh-blue focus:outline-none disabled:bg-surface-low"
                  />
                  {fieldErrors.unit && (
                    <p className="mt-1 text-xs text-error">{fieldErrors.unit}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink">Price (₹)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    disabled={readOnly}
                    value={priceRs}
                    onChange={(e) => setPriceRs(e.target.value)}
                    placeholder="60"
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink tabular-nums focus:border-fresh-blue focus:outline-none disabled:bg-surface-low"
                  />
                  {fieldErrors.pricePaise && (
                    <p className="mt-1 text-xs text-error">{fieldErrors.pricePaise}</p>
                  )}
                </div>
              </div>

              <div className="mt-4">
                <label className="block text-xs font-medium text-ink">Description</label>
                <textarea
                  rows={2}
                  disabled={readOnly}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Fresh farm cow milk delivered every morning"
                  className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-fresh-blue focus:outline-none disabled:bg-surface-low"
                />
              </div>

              <div className="mt-4">
                <label className="block text-xs font-medium text-ink">Image URL</label>
                <div className="mt-1 flex items-center gap-3">
                  <input
                    type="url"
                    disabled={readOnly}
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://example.com/milk.jpg"
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-fresh-blue focus:outline-none disabled:bg-surface-low"
                  />
                  {imageUrl && (
                    <img
                      src={imageUrl}
                      alt={name || 'Product'}
                      className="h-10 w-10 shrink-0 rounded-lg border border-border object-cover"
                    />
                  )}
                </div>
              </div>
            </section>

            {/* Availability card */}
            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="mb-3 text-sm font-semibold text-ink">Availability</h2>
              <div className="space-y-3">
                <label className="flex items-center justify-between rounded-lg border border-border bg-surface-low px-4 py-3 text-sm text-ink">
                  <span>Available for one-time purchase</span>
                  <input
                    type="checkbox"
                    disabled={readOnly}
                    checked={allowOneTime}
                    onChange={(e) => {
                      setAllowOneTime(e.target.checked);
                      setFieldErrors((prev) => ({ ...prev, availability: '' }));
                    }}
                    className="h-4 w-4 rounded border-border text-fresh-blue"
                  />
                </label>

                <label className="flex items-center justify-between rounded-lg border border-border bg-surface-low px-4 py-3 text-sm text-ink">
                  <span>Available for subscription</span>
                  <input
                    type="checkbox"
                    disabled={readOnly}
                    checked={allowSubscription}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setAllowSubscription(next);
                      setPreviewTab(next ? 'subscribe' : 'one_time');
                      setFieldErrors((prev) => ({ ...prev, availability: '', subscriptionOptions: '' }));
                    }}
                    className="h-4 w-4 rounded border-border text-fresh-blue"
                  />
                </label>
              </div>
              {fieldErrors.availability && (
                <p className="mt-2 text-xs text-error">{fieldErrors.availability}</p>
              )}
            </section>

            {/* Subscription options card (only when allowSubscription is on) */}
            {allowSubscription && (
              <section className="rounded-xl border border-border bg-surface p-5">
                <h2 className="mb-4 text-sm font-semibold text-ink">Subscription options</h2>

                <div>
                  <p className="mb-2 text-xs font-medium text-ink">
                    Delivery frequency customers can choose
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {FREQUENCY_OPTIONS.map((opt) => (
                      <label
                        key={opt.key}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                          frequencies.includes(opt.key)
                            ? 'border-fresh-blue bg-fresh-blue-soft text-fresh-blue'
                            : 'border-border bg-surface text-ink-muted'
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={readOnly}
                          checked={frequencies.includes(opt.key)}
                          onChange={() => toggleFrequency(opt.key)}
                          className="h-3.5 w-3.5 rounded border-border text-fresh-blue"
                        />
                        {opt.label}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="mt-5">
                  <p className="mb-2 text-xs font-medium text-ink">
                    Plan duration customers can choose
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {DURATION_OPTIONS.map((opt) => {
                      const selected = planDays.includes(opt.days);
                      return (
                        <button
                          key={opt.days}
                          type="button"
                          disabled={readOnly}
                          onClick={() => togglePlanDays(opt.days)}
                          className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                            selected
                              ? 'bg-fresh-blue text-white'
                              : 'border border-border bg-surface text-ink-muted hover:text-ink'
                          }`}
                        >
                          {selected && <Check className="h-3 w-3" />}
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {(fieldErrors.subscriptionOptions ||
                  fieldErrors.subscriptionFrequencies ||
                  fieldErrors.subscriptionPlanDays) && (
                  <p className="mt-3 text-xs font-medium text-error">
                    {fieldErrors.subscriptionOptions ||
                      fieldErrors.subscriptionFrequencies ||
                      fieldErrors.subscriptionPlanDays}
                  </p>
                )}
              </section>
            )}

            {!readOnly && (
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => navigate(isEdit && id ? `/products/${id}` : '/products')}
                  className="rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-low"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-fresh-blue disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save product'}
                </button>
              </div>
            )}
          </div>

          {/* Customer preview card */}
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-surface p-5">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Customer preview
              </p>

              <div className="rounded-xl border border-border bg-surface-low p-4">
                <div className="flex items-center gap-3">
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt={name || 'Product'}
                      className="h-14 w-14 rounded-lg border border-border object-cover"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-fresh-blue-soft text-fresh-blue">
                      <Milk className="h-6 w-6" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">
                      {name || 'Product Name'}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {unit || 'Unit'} • {category}
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-ink tabular-nums">
                      {formatCurrency(previewPrice)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex rounded-lg bg-surface-container p-1 text-xs font-medium">
                  {allowOneTime && (
                    <button
                      type="button"
                      onClick={() => setPreviewTab('one_time')}
                      className={`flex-1 rounded-md py-1.5 transition ${
                        previewTab === 'one_time' || !allowSubscription
                          ? 'bg-surface text-ink shadow-xs'
                          : 'text-ink-muted'
                      }`}
                    >
                      Buy once
                    </button>
                  )}
                  {allowSubscription && (
                    <button
                      type="button"
                      onClick={() => setPreviewTab('subscribe')}
                      className={`flex-1 rounded-md py-1.5 transition ${
                        previewTab === 'subscribe' || !allowOneTime
                          ? 'bg-surface text-ink shadow-xs'
                          : 'text-ink-muted'
                      }`}
                    >
                      Subscribe
                    </button>
                  )}
                </div>

                {allowSubscription && (previewTab === 'subscribe' || !allowOneTime) ? (
                  <div className="mt-3 space-y-2.5 text-xs">
                    <div>
                      <p className="text-ink-muted">How often?</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {frequencies.length > 0 ? (
                          frequencies.map((f) => (
                            <StatusBadge
                              key={f}
                              label={FREQUENCY_OPTIONS.find((o) => o.key === f)?.label ?? f}
                              variant="info"
                            />
                          ))
                        ) : (
                          <span className="text-error">No frequencies selected</span>
                        )}
                      </div>
                    </div>
                    <div>
                      <p className="text-ink-muted">Plan duration</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {planDays.length > 0 ? (
                          planDays.map((d) => (
                            <StatusBadge
                              key={d}
                              label={DURATION_OPTIONS.find((o) => o.days === d)?.label ?? `${d}d`}
                              variant="neutral"
                            />
                          ))
                        ) : (
                          <span className="text-error">No durations selected</span>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-ink-muted">
                    Delivery: tomorrow morning
                  </p>
                )}
              </div>
            </div>
          </div>
        </form>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
