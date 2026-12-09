import { Platform } from 'react-native';

const DEV_HOST = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';

const HOSTED_URL = 'https://morningpail.onrender.com/api';
const LOCAL_URL = `http://${DEV_HOST}:8000/api`;
const USE_HOSTED = true; // set false only when testing against a local server

export const BASE_URL = __DEV__ && !USE_HOSTED ? LOCAL_URL : HOSTED_URL;

export const ENDPOINTS = {
  TIME: '/time',
  AUTH_LOGIN: '/auth/login',
  AUTH_LOGOUT: '/auth/logout',
  CUSTOMER_PROFILE: '/customer/profile',
  CUSTOMER_LOCATION: '/customer/location',
  PRODUCTS: '/products',
  OFFERS: '/offers',
  SETTINGS: '/settings',
  STREAK: '/streak',
  CART_PREVIEW: '/cart/preview',
  CHECKOUT_CREATE_ORDER: '/checkout/create-order',
  CHECKOUT_VERIFY: '/checkout/verify',
  CHECKOUT_STATUS: (paymentId: string) => `/checkout/status/${paymentId}`,
  CUSTOMER_WALLET: '/customer/wallet',
  CUSTOMER_WALLET_LEDGER: '/customer/wallet/ledger',
  CUSTOMER_SUBSCRIPTIONS: '/customer/subscriptions',
  CUSTOMER_SUBSCRIPTION_BY_ID: (id: string) => `/customer/subscriptions/${id}`,
  CUSTOMER_SUBSCRIPTION_SKIP: (id: string) => `/customer/subscriptions/${id}/skip`,
  CUSTOMER_SUBSCRIPTION_PAUSE: (id: string) =>
    `/customer/subscriptions/${id}/pause`,
  CUSTOMER_SUBSCRIPTION_CANCEL: (id: string) =>
    `/customer/subscriptions/${id}/cancel`,
  CUSTOMER_CALENDAR: (month: string) => `/customer/calendar?month=${month}`,
  CUSTOMER_ORDERS: '/customer/orders',
  CUSTOMER_ORDER_CANCEL: (id: string) => `/customer/orders/${id}/cancel`,
  CUSTOMER_BOTTLE_RETURNS: '/customer/bottle-returns',
  CUSTOMER_NOTIFICATIONS: '/customer/notifications',
  CUSTOMER_NOTIFICATIONS_READ: '/customer/notifications/read',
  CUSTOMER_COMPLAINTS: '/customer/complaints',
  RIDER_ROUTE: '/rider/route',
  RIDER_ROUTE_ORDER: '/rider/route/order',
  RIDER_STOPS_REORDER: '/rider/stops/reorder',
  RIDER_PROGRESS: '/rider/progress',
  RIDER_PROFILE: '/rider/profile',
  RIDER_STOP_DELIVERED: (deliveryId: string) =>
    `/rider/stops/${deliveryId}/delivered`,
  RIDER_STOP_NOT_DELIVERED: (deliveryId: string) =>
    `/rider/stops/${deliveryId}/not-delivered`,
  RIDER_SYNC: '/rider/sync',
  RIDER_BOTTLE_PICKUP: (stopId: string) => `/rider/stops/${stopId}/bottle-pickup`,
  RIDER_BOTTLE_PICKUP_CONFIRM: (id: string) =>
    `/rider/bottle-pickups/${id}/confirm`,
  RIDER_COMPLAINTS: '/rider/complaints',
} as const;
