import {
  Frequency,
  PlanDays,
  Product,
  UserProfile,
} from '../../ApiClient/ApiTypes';
import { NavigatorScreenParams } from '@react-navigation/native';

export type UserRole = 'customer' | 'rider';

export type User = UserProfile;

export interface CartItem {
  id: string;
  product: Product;
  quantity: number;
  orderType: 'once' | 'subscribe';
  frequency?: Frequency;
  planDays?: PlanDays;
  weekdays?: number[];
}

export interface PendingCheckout {
  paymentId: string;
  orderId: string;
  amountPaise: number;
  createdAt: string;
}

export interface OfflineQueueAction {
  clientActionId: string;
  stopId: string;
  action: 'delivered' | 'not_delivered';
  lat?: number;
  lng?: number;
  photoBase64?: string;
  photoUri?: string;
  reason?: string;
  gpsTime?: string;
  deviceTime: string;
  offsetMs: number;
  createdAt: string;
  synced: boolean;
  attempts: number;
}

export type RootStackParamList = {
  SplashScreen: undefined;
  RoleSelect: undefined;
  Login: { role: UserRole };
  ConsumerTabs: NavigatorScreenParams<ConsumerTabParamList> | undefined;
  ProductDetails: { productId: string; product?: Product };
  Cart: undefined;
  SubscriptionDetails: { subscriptionId: string };
  SkipPause: { subscriptionId: string };
  Profile: undefined;
  Notifications: undefined;
  Rewards: undefined;
  RiderRoute: undefined;
  StopDetails: { stopId: string };
  PhotoConfirm: {
    stopId: string;
    photoUri: string;
    photoBase64?: string;
    lat?: number;
    lng?: number;
    gpsTime?: string;
  };
  IconGallery: undefined;
};

export type ConsumerTabParamList = {
  Home: undefined;
  Subscriptions: undefined;
  Orders: undefined;
  Wallet: undefined;
  Account: undefined;
};

export type RiderTabParamList = {
  Home: undefined;
  Delivery: undefined;
  Progress: undefined;
  Profile: undefined;
};
