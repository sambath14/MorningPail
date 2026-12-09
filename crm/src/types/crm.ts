export interface CustomerSummary {
  id?: number | string;
  name?: string;
  mobile?: string;
  phone?: string;
  address?: string;
  deliveryInstructions?: string | null;
  lat?: number | null;
  lng?: number | null;
  riderId?: number | string | null;
  riderName?: string | null;
  walletBalance?: number;
  walletBalancePaise?: number;
  streakDays?: number;
  activeSubscriptions?: number;
}

export interface CustomerSubscription {
  id: number | string;
  productName?: string;
  product?: { name?: string; unit?: string };
  qty?: number;
  quantity?: number;
  frequency?: string;
  status?: string;
}

export interface WalletLedgerEntry {
  id: number | string;
  date?: string;
  createdAt?: string;
  type?: string;
  amount?: number;
  amountPaise?: number;
  reason?: string;
  description?: string;
  balanceAfter?: number;
  balanceAfterPaise?: number;
}

export interface CustomerDetailResponse {
  customer?: CustomerSummary;
  subscriptions?: CustomerSubscription[];
  orders?: Array<{ id: number | string; status?: string; totalPaise?: number; createdAt?: string }>;
  ledger?: WalletLedgerEntry[];
  // Flat fallback if API returns customer fields at top level
  id?: number | string;
  name?: string;
  mobile?: string;
  phone?: string;
  address?: string;
  deliveryInstructions?: string | null;
  lat?: number | null;
  lng?: number | null;
  riderId?: number | string | null;
  riderName?: string | null;
  walletBalance?: number;
  walletBalancePaise?: number;
  streakDays?: number;
}

export interface RiderCustomerStop {
  id: number | string;
  name?: string;
  address?: string;
  todayStatus?: string;
  status?: string;
}

export interface RiderDetailResponse {
  rider?: {
    id: number | string;
    name?: string;
    mobile?: string;
    phone?: string;
    delivered?: number;
    pending?: number;
    notDelivered?: number;
  };
  customers?: RiderCustomerStop[];
  // Flat fallback
  id?: number | string;
  name?: string;
  mobile?: string;
  phone?: string;
  delivered?: number;
  pending?: number;
  notDelivered?: number;
}

export interface ProductDetailResponse {
  id: number | string;
  name?: string;
  category?: string;
  unit?: string;
  pricePaise?: number;
  price?: number;
  description?: string | null;
  imageUrl?: string | null;
  active?: boolean;
  allowOneTime?: boolean;
  allow_one_time?: boolean;
  allowSubscription?: boolean;
  allow_subscription?: boolean;
  subscriptionFrequencies?: Array<'daily' | 'alternate' | 'weekdays'>;
  subscriptionPlanDays?: number[];
}

export interface OfferDetailResponse {
  id: number | string;
  title?: string;
  description?: string;
  type?: 'recharge_bonus' | 'subscription_discount' | 'trial_price' | 'free_days';
  discountType?: 'percent' | 'flat' | null;
  value?: number | null;
  maxDiscountPaise?: number | null;
  minAmountPaise?: number | null;
  trialDays?: number | null;
  trialPricePaise?: number | null;
  freeDays?: number | null;
  planDays?: number | null;
  eligibility?: 'all' | 'new' | 'existing';
  startsAt?: string;
  endsAt?: string;
  perCustomerLimit?: number | null;
  totalLimit?: number | null;
  active?: boolean;
  status?: string;
  usedCount?: number;
  totalDiscountPaise?: number;
}

export interface ComplaintDetailResponse {
  id: number | string;
  reporterName?: string;
  source?: string;
  subject?: string;
  description?: string;
  imageUrl?: string | null;
  status?: string;
  createdAt?: string;
  resolutionMessage?: string | null;
}
