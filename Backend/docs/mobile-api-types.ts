export interface ApiSuccess<T> {
  success: true;
  message: string;
  data: T;
}

export interface ApiPaginatedSuccess<T> {
  success: true;
  message: string;
  data: T[];
  page: number;
  limit: number;
  total: number;
}

export interface ApiError {
  success: false;
  message: string;
  code: string;
  errors?: Array<{ path: string; message: string }>;
}

export type Role = 'customer' | 'rider' | 'admin';
export type Frequency = 'daily' | 'alternate' | 'weekdays';
export type PlanDays = 7 | 14 | 28 | 30;

export interface UserProfile {
  id: string;
  role: Role;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  deliveryInstructions: string | null;
  locationConfirmed: boolean;
}

export interface LoginRequest {
  phone: string;
  otp: string;
  role: 'customer' | 'rider';
  name?: string;
}

export interface LoginResponse {
  token: string;
  user: UserProfile;
}

export interface UpdateProfileRequest {
  name?: string;
  address?: string;
  lat?: number;
  lng?: number;
  deliveryInstructions?: string | null;
}

export interface ServerTimeResponse {
  serverTime: string;
  timezone: 'Asia/Kolkata';
}

export interface AppSettings {
  orderCutoff: string;
  riderLockout: string;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  unit: string;
  pricePaise: number;
  description: string | null;
  imageUrl: string | null;
  active: boolean;
  allowOneTime: boolean;
  allowSubscription: boolean;
  subscriptionFrequencies: Frequency[];
  subscriptionPlanDays: PlanDays[];
  isFeatured: boolean;
}

export interface HomeOffer {
  id: string;
  title: string;
  type: 'recharge_bonus' | 'subscription_discount' | 'trial_price' | 'free_days';
  discountType: 'percent' | 'flat' | null;
  value: number;
  displayText: string;
}

export interface StreakResponse {
  current: number;
  longest: number;
  lastDeliveredDate: string | null;
  milestones: Array<{
    days: number;
    title: string;
    bonusPaise: number;
  }>;
}

export type CartLineInput =
  | {
      type: 'subscription';
      productId: string;
      qty: number;
      frequency: Frequency;
      weekdays?: number[];
      planDays: PlanDays;
    }
  | {
      type: 'one_time';
      productId: string;
      qty: number;
    }
  | {
      type: 'recharge';
      amountPaise: number;
    };

export interface CartPreviewRequest {
  lines: CartLineInput[];
  offerCode?: string;
}

export interface CartPreviewLine {
  type: 'subscription' | 'one_time' | 'recharge';
  productId?: string;
  productName?: string;
  productUnit?: string;
  qty: number;
  deliveries?: number;
  frequency?: Frequency;
  planDays?: PlanDays;
  unitPricePaise: number;
  linePaise: number;
  effectiveFrom: string;
  message?: string;
}

export interface CartPreviewResponse {
  lines: CartPreviewLine[];
  subscriptionTotalPaise: number;
  bonusPaise: number;
  oneTimeTotalPaise: number;
  payablePaise: number;
  walletCreditPaise: number;
  nudges: Array<{
    offerId: string;
    message: string;
    amountNeededPaise: number;
  }>;
}

export interface CheckoutCreateOrderRequest {
  lines: CartLineInput[];
  expectedPayablePaise?: number;
  deliveryDate?: string;
  offerCode?: string;
}

export interface CheckoutCreateOrderResponse {
  paymentId: string;
  orderId: string;
  amountPaise: number;
  currency: 'INR';
  keyId: string;
}

export interface CheckoutVerifyRequest {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export interface CheckoutVerifyResponse {
  status: 'paid';
  walletCreditPaise: number;
}

export interface CheckoutStatusResponse {
  status: 'pending' | 'paid' | 'failed';
}

export interface WalletResponse {
  balancePaise: number;
  reservedPaise: number;
  availablePaise: number;
  updatedAt: string;
  lowBalance: {
    isLow: boolean;
    coveredDays: number;
    suggestedAmountPaise: number;
  };
}

export interface WalletLedgerItem {
  id: string;
  type: 'credit' | 'debit';
  amountPaise: number;
  source: string;
  reason: string;
  balanceAfterPaise: number;
  createdAt: string;
}

export interface Subscription {
  id: string;
  productId: string;
  productName: string;
  productUnit: string;
  productImage: string | null;
  quantity: number;
  frequency: Frequency;
  planDays: PlanDays;
  startDate: string;
  endDate: string;
  unitPricePaise: number;
  pricePerDeliveryPaise: number;
  totalDeliveries: number;
  totalAmountPaise: number;
  status: 'pending_payment' | 'active' | 'paused' | 'cancelled' | 'completed';
  pauseStart: string | null;
  pauseEnd: string | null;
  skippedDates: string[];
  createdAt: string;
  nextDays?: Array<{
    date: string;
    status: 'scheduled' | 'skipped' | 'paused' | 'delivered' | 'not_delivered';
  }>;
}

export interface OneTimeOrder {
  id: string;
  deliveryDate: string;
  items: Array<{
    productId: string;
    name: string;
    unit: string;
    quantity: number;
    unitPricePaise: number;
  }>;
  totalAmountPaise: number;
  status: 'pending_payment' | 'paid' | 'delivered' | 'not_delivered' | 'cancelled' | 'refunded';
  createdAt: string;
}

export interface CalendarResponse {
  month: string;
  days: Array<{
    date: string;
    status: string;
    items: Array<{
      productName: string;
      unit: string;
      qty: number;
      source: 'subscription' | 'one_time';
      status: string;
    }>;
  }>;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
  data: Record<string, string> | null;
}

export interface NotificationsResponse extends ApiPaginatedSuccess<NotificationItem> {
  notifications: NotificationItem[];
  unreadCount: number;
}

export interface ComplaintItem {
  id: string;
  type: string;
  text: string;
  photoBase64: string | null;
  status: 'open' | 'in_progress' | 'resolved';
  createdAt: string;
}

export interface RiderStop {
  stopId: string;
  order: number;
  status: 'pending' | 'delivered' | 'not_delivered' | 'skipped';
  deliveredAt: string | null;
  notDeliveredReason: string | null;
  customer: {
    name: string;
    phone: string | null;
    address: string | null;
    lat: number | null;
    lng: number | null;
    instructions: string | null;
  };
  items: Array<{
    productName: string;
    unit: string;
    qty: number;
    source: 'subscription' | 'one_time';
  }>;
}

export interface RiderRouteResponse {
  date: string;
  lockoutTime: string;
  serverTime: string;
  loadSummary: Array<{
    productName: string;
    unit: string;
    totalQty: number;
  }>;
  stops: RiderStop[];
}

export interface RiderActionResult {
  result: 'accepted' | 'duplicate' | 'rejected';
  reason: string | null;
  stopStatus: string | null;
}
