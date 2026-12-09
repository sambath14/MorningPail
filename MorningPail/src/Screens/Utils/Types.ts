export type UserRole = 'consumer' | 'rider';

export interface User {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
  address?: string;
  landmark?: string;
  latitude?: number;
  longitude?: number;
  locationConfirmed?: boolean;
  deliveryInstructions?: string;
  streakDays?: number;
  walletBalance?: number;
}

export type SubscriptionFrequency =
  | 'Daily'
  | 'Alternate'
  | 'Weekdays'
  | 'Weekends'
  | 'daily'
  | 'alternate'
  | 'weekdays';

export type SubscriptionDuration =
  | '1 week'
  | '2 weeks'
  | '1 month'
  | '3 months';

export interface Product {
  id: string;
  name: string;
  unit: string;
  price: number;
  pricePaise?: number;
  mrp?: number;
  category: string;
  imageUrl?: string;
  description?: string;
  subscribable: boolean;
  allowOneTime?: boolean;
  allowSubscription?: boolean;
  subscriptionFrequencies?: ('daily' | 'alternate' | 'weekdays')[];
  subscriptionPlanDays?: number[];
  enabledFrequencies?: SubscriptionFrequency[];
  enabledDurations?: SubscriptionDuration[];
  inStock: boolean;
  badge?: string;
}

export interface CartItem {
  id: string;
  product: Product;
  quantity: number;
  orderType: 'once' | 'subscribe';
  frequency?: SubscriptionFrequency;
  duration?: SubscriptionDuration;
  planDays?: number;
  weekdays?: number[];
}

export interface OfferBanner {
  id: string | number;
  title: string;
  type: 'recharge_bonus' | 'subscription_discount' | 'trial_price' | 'free_days';
  discountType?: 'percent' | 'flat' | null;
  value?: number;
  minAmountPaise?: number;
  maxDiscountPaise?: number | null;
  displayText: string;
}

export interface CartPreviewNudge {
  offerId: number | string;
  message: string;
  amountNeededPaise: number;
}

export interface CartPreviewResponse {
  lines: Array<{
    type: 'subscription' | 'one_time' | 'recharge';
    productId?: string | number;
    qty?: number;
    deliveries?: number;
    unitPricePaise?: number;
    linePaise: number;
    effectiveFrom?: string;
    message?: string | null;
  }>;
  subscriptionTotalPaise: number;
  oneTimeTotalPaise: number;
  rechargeTotalPaise: number;
  discountPaise: number;
  bonusPaise: number;
  payablePaise: number;
  walletCreditPaise: number;
  nudges: CartPreviewNudge[];
}

export interface PendingCheckout {
  paymentId: number | string;
  orderId: string;
  amountPaise: number;
  createdAt: string;
}

export interface Subscription {
  id: string;
  productId: string;
  productName: string;
  unit: string;
  pricePerUnit: number;
  quantity: number;
  frequency: SubscriptionFrequency;
  duration: SubscriptionDuration;
  status: 'active' | 'paused' | 'cancelled';
  nextDeliveryDate: string;
  skippedDates: string[];
}

export interface WalletTransaction {
  id: string;
  type: 'credit' | 'debit';
  amount: number;
  description: string;
  createdAt: string;
  referenceId?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  type: 'delivery' | 'wallet' | 'offer' | 'system';
}

export type StopStatus = 'pending' | 'delivered' | 'not_delivered';

export interface RiderStopItem {
  productName: string;
  unit: string;
  quantity: number;
}

export interface RiderStop {
  id: string;
  sequence: number;
  customerName: string;
  customerPhone: string;
  address: string;
  landmark?: string;
  deliveryInstructions?: string;
  latitude: number;
  longitude: number;
  items: RiderStopItem[];
  status: StopStatus;
  completedAt?: string;
  failureReason?: string;
  photoUri?: string;
}

export interface OfflineQueueAction {
  clientActionId: string;
  stopId: string;
  action: 'delivered' | 'not_delivered';
  latitude?: number;
  longitude?: number;
  photoUri?: string;
  reason?: string;
  createdAt: string;
  synced: boolean;
  attempts: number;
}

export type RootStackParamList = {
  SplashScreen: undefined;
  RoleSelect: undefined;
  Login: { role: UserRole };
  ConsumerTabs: undefined;
  ProductDetails: { product: Product };
  Cart: undefined;
  SubscriptionDetails: { subscriptionId: string };
  SkipPause: { subscriptionId: string };
  Profile: undefined;
  Notifications: undefined;
  Rewards: undefined;
  RiderRoute: undefined;
  StopDetails: { stopId: string };
  PhotoConfirm: { stopId: string; photoUri: string; latitude?: number; longitude?: number };
};

export type ConsumerTabParamList = {
  Home: undefined;
  Subscriptions: undefined;
  Wallet: undefined;
  Account: undefined;
};
