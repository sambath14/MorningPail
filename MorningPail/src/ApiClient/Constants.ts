import { Platform } from 'react-native';

const DEV_HOST = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';

export const BASE_URL = __DEV__
  ? `http://${DEV_HOST}:8000/api`
  : 'https://api.morningpail.in/api';

export const ENDPOINTS = {
  AUTH_LOGIN: '/auth/login',
  AUTH_VERIFY_OTP: '/auth/verify-otp',
  PROFILE: '/auth/me',
  PRODUCTS: '/products',
  HOME: '/home',
  CART_PREVIEW: '/cart/preview',
  CART_CHECKOUT: '/checkout/create-order',
  PAYMENT_VERIFY: '/checkout/verify',
  CHECKOUT_STATUS: (paymentId: string | number) =>
    `/checkout/status/${paymentId}`,
  SUBSCRIPTIONS: '/subscriptions',
  SUBSCRIPTION_SKIP: (id: string) => `/subscriptions/${id}/skip`,
  SUBSCRIPTION_PAUSE: (id: string) => `/subscriptions/${id}/pause`,
  SUBSCRIPTION_CANCEL: (id: string) => `/subscriptions/${id}/cancel`,
  ORDERS: '/orders',
  ORDER_CANCEL: (id: string) => `/orders/${id}/cancel`,
  WALLET: '/wallet',
  WALLET_LEDGER: '/wallet/ledger',
  WALLET_RECHARGE: '/wallet/recharge',
  NOTIFICATIONS: '/notifications',
  REWARDS: '/rewards',
  RIDER_ROUTE: '/rider/route',
  RIDER_STOP_DELIVERED: (id: string) => `/rider/stops/${id}/delivered`,
  RIDER_STOP_NOT_DELIVERED: (id: string) => `/rider/stops/${id}/not-delivered`,
  RIDER_SYNC: '/rider/sync',
} as const;
