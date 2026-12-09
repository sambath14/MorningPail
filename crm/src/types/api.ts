export interface DashboardStats {
  totalRiders: number;
  totalCustomers: number;
  tomorrowOrders: number;
  todayDelivered: number;
  todayPending: number;
  todayNotDelivered: number;
  paymentsTodayPaise: number;
  totalWalletBalancePaise: number;
  unassignedCustomers: number;
  pendingBottleReturnsCount?: number;
  totalBottlesToCollect?: number;
  pickedUpBottleReturnsCount?: number;
  totalBottlesPickedUp?: number;
  totalBottlesPickedUpToday?: number;
  todayRoutes: {
    riderId: string;
    riderName: string;
    delivered: number;
    pending: number;
    notDelivered: number;
    lastUpdated: string | null;
  }[];
}

export interface TomorrowDemandDetail {
  customerId: string;
  customerName: string;
  address: string;
  riderName: string;
  productName: string;
  unit: string;
  qty: number;
  plan: string;
  source: 'subscription' | 'one_time';
  instructions?: string | null;
}

export interface TomorrowDemandData {
  date: string;
  locked: boolean;
  cutoffTime: string;
  summary: { productId: string; productName: string; unit: string; totalQty: number }[];
  byRider: { riderId: string; riderName: string; items: { productName: string; unit: string; qty: number }[] }[];
  details: TomorrowDemandDetail[];
}

export interface SettingsData {
  order_cutoff_ist?: string;
  rider_lockout_ist?: string;
  rider_start_time_ist?: string;
  orderCutoff?: string;
  riderLockout?: string;
  orderCutoffTimeIst?: string;
  riderLockoutTimeIst?: string;
  riderStartTimeIst?: string;
}
