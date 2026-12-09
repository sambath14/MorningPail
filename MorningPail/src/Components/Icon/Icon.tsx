import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Award,
  BadgeCheck,
  Bell,
  Bike,
  CalendarDays,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  CloudOff,
  CreditCard,
  Droplet,
  Flame,
  Gift,
  GripVertical,
  Headphones,
  HelpCircle,
  Home,
  Info,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  MapPinOff,
  Minus,
  Navigation,
  Package,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Trash2,
  User,
  UserPlus,
  Users,
  Wallet,
  WifiOff,
  X,
  XCircle,
} from 'lucide-react-native';

export type LucideComponent = React.ComponentType<{
  size?: number;
  color?: string;
  strokeWidth?: number;
}>;

export const ICON_MAP: Record<string, LucideComponent> = {
  account_balance_wallet: Wallet,
  add: Plus,
  arrow_back: ArrowLeft,
  arrow_downward: ArrowDown,
  arrow_upward: ArrowUp,
  cancel: XCircle,
  card_giftcard: Gift,
  check_circle: CheckCircle2,
  chevron_right: ChevronRight,
  close: X,
  cloud_off: CloudOff,
  dashboard: LayoutDashboard,
  delete: Trash2,
  drag_indicator: GripVertical,
  emoji_events: Award,
  error: AlertCircle,
  event_repeat: CalendarDays,
  expand_more: ChevronDown,
  group: Users,
  home: Home,
  info: Info,
  inventory_2: Package,
  local_fire_department: Flame,
  local_offer: Tag,
  location_off: MapPinOff,
  location_on: MapPin,
  lock: Lock,
  lock_clock: Clock,
  logout: LogOut,
  my_location: MapPin,
  navigation: Navigation,
  notifications: Bell,
  payments: CreditCard,
  person: User,
  person_add: UserPlus,
  receipt_long: Receipt,
  redeem: Gift,
  remove: Minus,
  schedule: Clock,
  search: Search,
  settings: Settings,
  shopping_bag: ShoppingBag,
  shopping_cart: ShoppingCart,
  support_agent: Headphones,
  sync: RefreshCw,
  two_wheeler: Bike,
  verified: BadgeCheck,
  warning: AlertTriangle,
  water_drop: Droplet,
  // App convenience aliases
  camera: Camera,
  wifi_off: WifiOff,
  help: HelpCircle,
  local_shipping: Bike,
  trending_up: Flame,
  recycling: RefreshCw,
};

export interface IconProps {
  name: string;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

const Icon: React.FC<IconProps> = ({
  name,
  size = 22,
  color = '#0F172A',
  strokeWidth = 2,
}) => {
  const Component = ICON_MAP[name];

  if (!Component) {
    if (__DEV__) {
      console.warn(`[Icon] Unmapped icon name: "${name}"`);
    }
    return (
      <View
        style={[
          styles.fallback,
          { width: size, height: size, borderColor: color },
        ]}
      >
        <Text style={[styles.fallbackText, { color, fontSize: size * 0.55 }]}>
          ?
        </Text>
      </View>
    );
  }

  return <Component size={size} color={color} strokeWidth={strokeWidth} />;
};

const styles = StyleSheet.create({
  fallback: {
    borderWidth: 1,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackText: {
    fontWeight: '700',
  },
});

export default Icon;
