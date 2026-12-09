export interface DashboardStats {
  totalRiders: number;
  totalCustomers: number;
  tomorrowOrders: number;
  todayDelivered: number;
  todayPending: number;
  todayNotDelivered: number;
  paymentsReceivedToday: number;
  totalWalletBalance: number;
  unassignedCustomers: number;
  todayRoutes: {
    riderId: string;
    riderName: string;
    area?: string;
    delivered: number;
    pending: number;
    notDelivered: number;
    total: number;
  }[];
}

export interface TomorrowDemandData {
  date: string;
  locked: boolean;
  cutoffTime: string;
  summary: { productId: string; productName: string; unit: string; totalQty: number }[];
  byRider: { riderId: string; riderName: string; items: { productName: string; unit: string; qty: number }[] }[];
  details: {
    customerId: string;
    customerName: string;
    address: string;
    riderName: string;
    productName: string;
    unit: string;
    qty: number;
    plan: string;
    source: 'subscription' | 'one_time';
    instructions?: string;
  }[];
}

export interface SettingsData {
  order_cutoff_ist?: string;
  rider_lockout_ist?: string;
  orderCutoff?: string;
  riderLockout?: string;
}
