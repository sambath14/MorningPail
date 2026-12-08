import { Platform } from 'react-native';

const DEV_HOST = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';

export const BASE_URL = __DEV__
  ? `http://${DEV_HOST}:8000/api/v1`
  : 'https://api.morningpail.in/api/v1';

export const ENDPOINTS = {
  AUTH_LOGIN: '/auth/login',
  AUTH_VERIFY_OTP: '/auth/verify-otp',
  PROFILE: '/users/me',
  PRODUCTS: '/products',
  CART_CHECKOUT: '/orders/checkout',
  PAYMENT_VERIFY: '/payments/razorpay/verify',
  SUBSCRIPTIONS: '/subscriptions',
  SUBSCRIPTION_SKIP: (id: string) => `/subscriptions/${id}/skip`,
  SUBSCRIPTION_PAUSE: (id: string) => `/subscriptions/${id}/pause`,
  WALLET: '/wallet',
  WALLET_RECHARGE: '/wallet/recharge',
  NOTIFICATIONS: '/notifications',
  REWARDS: '/rewards',
  RIDER_ROUTE: '/rider/route',
  RIDER_STOP_DELIVERED: (id: string) => `/rider/stops/${id}/delivered`,
  RIDER_STOP_NOT_DELIVERED: (id: string) => `/rider/stops/${id}/not-delivered`,
  RIDER_SYNC: '/rider/sync',
} as const;
