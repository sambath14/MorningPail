export const API_BASE_URL = (
  import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
).replace(/\/+$/, '');

export const CRM_ENDPOINTS = {
  AUTH_LOGIN: '/api/admin/auth/login',
  LOGIN: '/api/admin/auth/login',
  DASHBOARD: '/api/admin/dashboard',
  TOMORROW_DEMAND: '/api/admin/demand/tomorrow',
  CUSTOMERS: '/api/admin/customers',
  CUSTOMER_DETAILS: (id: string) => `/api/admin/customers/${id}`,
  CUSTOMER_LEDGER: (id: string) => `/api/admin/customers/${id}/ledger`,
  CUSTOMER_PAYMENTS: (id: string) => `/api/admin/customers/${id}/payments`,
  CUSTOMER_WALLET: (id: string) => `/api/admin/customers/${id}/wallet`,
  CUSTOMER_LOCATION: (id: string) => `/api/admin/customers/${id}/location`,
  CUSTOMER_RIDER: (id: string) => `/api/admin/customers/${id}/rider`,
  RIDERS: '/api/admin/riders',
  RIDER_DETAILS: (id: string) => `/api/admin/riders/${id}`,
  UNASSIGN_RIDER_CUSTOMER: (riderId: string, customerId: string) =>
    `/api/admin/riders/${riderId}/customers/${customerId}`,
  PRODUCTS: '/api/admin/products',
  PRODUCT_BY_ID: (id: string) => `/api/admin/products/${id}`,
  OFFERS: '/api/admin/offers',
  OFFER_BY_ID: (id: string) => `/api/admin/offers/${id}`,
  PAYMENTS: '/api/admin/payments',
  ORDERS: '/api/admin/orders',
  ORDER_DETAILS: (id: string) => `/api/admin/orders/${id}`,
  ORDER_DELIVERY_DATE: (id: string) => `/api/admin/orders/${id}/delivery-date`,
  ORDER_DELIVERY_DATE_BULK: '/api/admin/orders/delivery-date/bulk',
  SUBSCRIPTIONS: '/api/admin/subscriptions',
  SUBSCRIPTION_DETAILS: (id: string) => `/api/admin/subscriptions/${id}`,
  SUPPORT: '/api/admin/complaints',
  SUPPORT_BY_ID: (id: string) => `/api/admin/complaints/${id}`,
  SUPPORT_RESOLVE: (id: string) => `/api/admin/complaints/${id}/resolve`,
  SETTINGS: '/api/admin/settings',
} as const;

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: CRM_ENDPOINTS.LOGIN,
  },
  DASHBOARD: CRM_ENDPOINTS.DASHBOARD,
  DEMAND: {
    TOMORROW: CRM_ENDPOINTS.TOMORROW_DEMAND,
  },
  CUSTOMERS: {
    LIST: CRM_ENDPOINTS.CUSTOMERS,
    DETAIL: CRM_ENDPOINTS.CUSTOMER_DETAILS,
    WALLET: CRM_ENDPOINTS.CUSTOMER_WALLET,
    LOCATION: CRM_ENDPOINTS.CUSTOMER_LOCATION,
    RIDER: CRM_ENDPOINTS.CUSTOMER_RIDER,
  },
  RIDERS: {
    LIST: CRM_ENDPOINTS.RIDERS,
    DETAIL: CRM_ENDPOINTS.RIDER_DETAILS,
    UNASSIGN_CUSTOMER: CRM_ENDPOINTS.UNASSIGN_RIDER_CUSTOMER,
  },
  PRODUCTS: {
    LIST: CRM_ENDPOINTS.PRODUCTS,
    DETAIL: CRM_ENDPOINTS.PRODUCT_BY_ID,
  },
  OFFERS: {
    LIST: CRM_ENDPOINTS.OFFERS,
    DETAIL: CRM_ENDPOINTS.OFFER_BY_ID,
  },
  PAYMENTS: {
    LIST: CRM_ENDPOINTS.PAYMENTS,
  },
  SUPPORT: {
    LIST: CRM_ENDPOINTS.SUPPORT,
    DETAIL: CRM_ENDPOINTS.SUPPORT_BY_ID,
    RESOLVE: CRM_ENDPOINTS.SUPPORT_RESOLVE,
  },
  CONFIGURE: CRM_ENDPOINTS.SETTINGS,
} as const;
