import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { AdminLayout } from '../../common/Sidebar';
import { StatusBadge } from '../../common/StatusBadge';
import { Modal } from '../../common/Modal';
import { Toast, type ToastState } from '../../common/Toast';
import { get } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import { formatCurrency, formatIST } from '../../utils/formatDate';

interface OrderDetailData {
  id: string;
  orderId: string;
  deliveryId: string;
  stopSequence: number;
  deliveryDate: string;
  status: 'delivered' | 'not_delivered' | 'pending';
  rawStatus: string;
  isSubscription: boolean;
  subscriptionId: string | null;
  customer: {
    id: string;
    name: string;
    phone: string;
    email: string | null;
    address: string;
    deliveryInstructions: string | null;
  };
  rider: {
    id: string;
    name: string;
    phone: string;
  } | null;
  proofOfDeliveryUrl: string | null;
  reason: string | null;
  notes: string | null;
  items: Array<{
    productId: string;
    productName: string;
    unit: string;
    quantity: number;
    pricePaise: number;
  }>;
  totalAmountPaise: number;
  deliveredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function OrderDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [order, setOrder] = useState<OrderDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const loadOrder = useCallback(() => {
    if (!id) {
      setError('Missing order ID.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    setImgError(false);
    get<OrderDetailData>(CRM_ENDPOINTS.ORDER_DETAILS(id))
      .then((res) => {
        setOrder(res);
      })
      .catch((err: unknown) => {
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load order details.';
        setError(msg);
        setToast({ message: msg, type: 'error' });
      })
      .finally(() => {
        setLoading(false);
      });
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  return (
    <AdminLayout
      title={order ? `Order / Stop #${order.stopSequence}` : 'Order Details'}
      subtitle={order ? `Delivery Date: ${order.deliveryDate}` : ''}
      actions={
        <button
          type="button"
          onClick={() => navigate('/orders')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-low"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Orders
        </button>
      }
    >
      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-ink-muted">
          Loading order details...
        </div>
      ) : error || !order ? (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error ?? 'Order not found.'}</span>
          <button
            type="button"
            onClick={loadOrder}
            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-xl border border-border bg-surface p-5 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-ink">Order & Stop Info</h2>
                <StatusBadge
                  label={
                    order.status === 'delivered'
                      ? 'Delivered'
                      : order.status === 'not_delivered'
                        ? 'Not Delivered'
                        : 'Pending'
                  }
                  variant={
                    order.status === 'delivered'
                      ? 'success'
                      : order.status === 'not_delivered'
                        ? 'error'
                        : 'warning'
                  }
                />
              </div>
              <p className="text-xs text-ink-muted">ID: {order.id}</p>
              <p className="text-xs text-ink-muted">
                Source: {order.isSubscription ? 'Subscription' : 'One-Time Order'}
              </p>
              <p className="text-xs text-ink-muted">Created: {formatIST(order.createdAt)}</p>
              {order.deliveredAt && (
                <p className="text-xs text-success">Delivered: {formatIST(order.deliveredAt)}</p>
              )}
              {order.reason && (
                <div className="rounded-lg bg-red-50 p-2.5 text-xs text-error">
                  <strong>Reason:</strong> {order.reason}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-border bg-surface p-5 space-y-2 text-sm">
              <h2 className="font-semibold text-ink">Customer</h2>
              <p className="font-medium text-ink">{order.customer?.name}</p>
              <p className="text-xs text-ink-muted">{order.customer?.phone}</p>
              <p className="text-xs text-ink-muted">{order.customer?.address || '—'}</p>
              {order.customer?.deliveryInstructions && (
                <p className="text-xs text-ink-muted">
                  Instructions: {order.customer.deliveryInstructions}
                </p>
              )}
              <h2 className="pt-2 font-semibold text-ink">Assigned Rider</h2>
              {order.rider ? (
                <p className="text-xs text-ink">
                  {order.rider.name} ({order.rider.phone})
                </p>
              ) : (
                <p className="text-xs text-ink-muted">Unassigned</p>
              )}
            </div>

            <div className="rounded-xl border border-border bg-surface p-5 space-y-2 text-sm">
              <h2 className="font-semibold text-ink">Proof of Delivery</h2>
              {order.proofOfDeliveryUrl && !imgError ? (
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="block w-full overflow-hidden rounded-lg border border-border"
                >
                  <img
                    src={order.proofOfDeliveryUrl}
                    alt="Proof of delivery"
                    onError={() => setImgError(true)}
                    className="h-44 w-full object-cover"
                  />
                </button>
              ) : (
                <div className="flex h-44 items-center justify-center rounded-lg border border-dashed border-border bg-surface-low text-xs text-ink-muted">
                  No proof of delivery image uploaded
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-5">
            <h2 className="mb-3 text-sm font-semibold text-ink">Items Breakdown</h2>
            <table className="min-w-full divide-y divide-border text-left text-sm">
              <thead>
                <tr className="text-xs uppercase text-ink-muted">
                  <th className="py-2">Product</th>
                  <th className="py-2">Unit</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">Unit Price</th>
                  <th className="py-2 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(order.items ?? []).map((it, idx) => (
                  <tr key={`${it.productId}-${idx}`}>
                    <td className="py-2.5 font-medium text-ink">{it.productName}</td>
                    <td className="py-2.5 text-ink-muted">{it.unit}</td>
                    <td className="py-2.5 text-right tabular-nums">{it.quantity}</td>
                    <td className="py-2.5 text-right tabular-nums">
                      {formatCurrency(Math.round((it.pricePaise ?? 0) / 100))}
                    </td>
                    <td className="py-2.5 text-right font-semibold tabular-nums">
                      {formatCurrency(Math.round(((it.pricePaise ?? 0) * it.quantity) / 100))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-3 flex justify-end border-t border-border pt-3 text-sm font-bold text-ink">
              Total: {formatCurrency(Math.round((order.totalAmountPaise ?? 0) / 100))}
            </div>
          </div>
        </div>
      )}

      <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} title="Proof of Delivery">
        {order?.proofOfDeliveryUrl && (
          <img
            src={order.proofOfDeliveryUrl}
            alt="Proof of delivery full preview"
            className="max-h-[70vh] w-full rounded-lg object-contain"
          />
        )}
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AdminLayout>
  );
}
