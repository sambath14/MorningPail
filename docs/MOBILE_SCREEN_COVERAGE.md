# MorningPail Mobile Screen & Icon Coverage

## 1. Screen & Route Coverage (`design/ stitch-v2` vs `MorningPail/src`)

| Design Folder (`stitch-v2`) | Route Name | File Path | Status | Notes / Differences |
|---|---|---|---|---|
| `consumer_splash` | `SplashScreen` | `src/Screens/SplashScreen/SplashScreen.tsx` | built | Syncs `/time` offset, routes by MMKV token + role |
| `consumer_role_select` | `RoleSelect` | `src/Screens/Auth/RoleSelect.tsx` | built | Customer / Rider role cards |
| `consumer_login_otp` | `Login` | `src/Screens/Auth/Login.tsx` | built | Phone + OTP login, `role: 'customer'`, waking-up hint |
| `consumer_home` | `ConsumerTabs -> Home` | `src/Screens/Consumer/Home/Home.tsx` | built | Streak, low-balance warning, cutoff banner, server offers (`displayText`), product rails |
| `consumer_product_details` | `ProductDetails` | `src/Screens/Consumer/ProductDetails/ProductDetails.tsx` | built | `Buy once \| Subscribe` tabs, product-driven frequencies/durations, weekday chips, summary card |
| `consumer_cart` | `Cart` | `src/Screens/Consumer/Cart/Cart.tsx` | built | Address strip + missing-location gate, Subscriptions + One-time sections, debounced `/cart/preview`, direct Razorpay `Pay` |
| `consumer_payment_success` | BottomSheet in `Cart` | `src/Screens/Consumer/Cart/Cart.tsx` | built | Shown after `/checkout/verify` |
| `consumer_payment_failed` | BottomSheet in `Cart` | `src/Screens/Consumer/Cart/Cart.tsx` | built | Shown on payment failure with Retry |
| `consumer_subscriptions` | `ConsumerTabs -> Subscriptions` | `src/Screens/Consumer/Subscriptions/Subscriptions.tsx` | built | Calendar strip + active/paused subscriptions list |
| `consumer_subscription_details` | `SubscriptionDetails` | `src/Screens/Consumer/SubscriptionDetails/SubscriptionDetails.tsx` | built | 14-day schedule (`nextDays`), Skip/Pause link, Cancel modal + refetch |
| `consumer_skip_pause` | `SkipPause` | `src/Screens/Consumer/SkipPause/SkipPause.tsx` | built | Date multi-select + `/customer/subscriptions/:id/skip` |
| `consumer_wallet` | `ConsumerTabs -> Wallet` | `src/Screens/Consumer/Wallet/Wallet.tsx` | built | Balance, server `displayText` bonus, recharge via Razorpay checkout |
| `consumer_account` | `ConsumerTabs -> Account` | `src/Screens/Consumer/Account/Account.tsx` | built | Profile, Notifications, Rewards links + Logout |
| `consumer_profile` | `Profile` | `src/Screens/Consumer/Profile/Profile.tsx` | built | Address, instructions, `Use my current location` via `useLocationPermission` |
| `consumer_notifications` | `Notifications` | `src/Screens/Consumer/Notifications/Notifications.tsx` | built | Paginated `/customer/notifications` via `getList` |
| `consumer_rewards` | `Rewards` | `src/Screens/Consumer/Rewards/Rewards.tsx` | built | Streak count + milestones from `/streak` |
| `rider_login` | `Login` | `src/Screens/Auth/Login.tsx` | built | Shared OTP login with `role: 'rider'` |
| `rider_location_permission` | First-open gate in `RiderRoute` | `src/Screens/Rider/LocationPermission/LocationPermission.tsx` | built | Uses `useLocationPermission` (`Allow location`, `Not now`, `Open settings`, `Turn on`) |
| `rider_route_home` | `RiderRoute` | `src/Screens/Rider/Route/Route.tsx` | built | Dark theme, display-only sync chip, load summary, pending/completed stops, Navigate |
| `rider_offline_window_closed` | Banners in `RiderRoute` | `src/Screens/Rider/Route/Route.tsx` | built | Offline banner + lockout countdown using `offsetMs` |
| `rider_stop_details` | `StopDetails` | `src/Screens/Rider/StopDetails/StopDetails.tsx` | built | `Location: Ready \| Locating... \| Off`, GPS-off banner, `useCameraPermission` before `launchCamera` |
| `rider_photo_confirm` | `PhotoConfirm` | `src/Screens/Rider/PhotoConfirm/PhotoConfirm.tsx` | built | Preview, coordinates + time chip, `Retake` / `Use photo` into MMKV queue |
| `rider_not_delivered_sheet` | BottomSheet in `StopDetails` | `src/Screens/Rider/StopDetails/StopDetails.tsx` | built | Reason selection queued offline with `clientActionId` |
| *(deleted)* `consumer_subscribe_setup` | *(removed)* | *(deleted)* | removed | Replaced by `ProductDetails` + `Cart` per `CHANGES.md` |
| *(dev-only)* `IconGallery` | `IconGallery` | `src/Screens/Dev/IconGallery.tsx` | built | Dev-only gallery rendering all mapped icons |

## 2. Icon Coverage Table (`src/Components/Icon/Icon.tsx`)

| Design Icon Name (`material-symbols`) | Mapped `lucide-react-native` Icon | Used In |
|---|---|---|
| `account_balance_wallet` | `Wallet` | `BottomNavigator` |
| `add` | `Plus` | `ProductDetails`, `Cart` |
| `arrow_back` | `ArrowLeft` | `Header` |
| `arrow_downward` | `ArrowDown` | `IconGallery` (mapped) |
| `arrow_upward` | `ArrowUp` | `IconGallery` (mapped) |
| `cancel` | `XCircle` | `IconGallery` (mapped) |
| `card_giftcard` | `Gift` | `Wallet` |
| `check_circle` | `CheckCircle2` | `Cart`, `Wallet`, `Route` |
| `chevron_right` | `ChevronRight` | `RoleSelect`, `Home`, `Account` |
| `close` | `X` | `BottomSheet` |
| `cloud_off` | `CloudOff` | `IconGallery` (mapped) |
| `dashboard` | `LayoutDashboard` | `IconGallery` (mapped) |
| `delete` | `Trash2` | `IconGallery` (mapped) |
| `drag_indicator` | `GripVertical` | `IconGallery` (mapped) |
| `emoji_events` | `Award` | `Account` |
| `error` | `AlertCircle` | `ErrorState`, `Home`, `Cart`, `Wallet` |
| `event_repeat` | `CalendarRepeat` | `BottomNavigator` |
| `expand_more` | `ChevronDown` | `IconGallery` (mapped) |
| `group` | `Users` | `IconGallery` (mapped) |
| `home` | `Home` | `BottomNavigator`, `RoleSelect` |
| `info` | `Info` | `IconGallery` (mapped) |
| `inventory_2` | `Package` | `EmptyState` |
| `local_fire_department` | `Flame` | `Home`, `Rewards` |
| `local_offer` | `Tag` | `Cart` |
| `location_off` | `MapPinOff` | `LocationPermission`, `Cart` |
| `location_on` | `MapPin` | `Cart`, `PhotoConfirm` |
| `lock` | `Lock` | `IconGallery` (mapped) |
| `lock_clock` | `Clock` | `IconGallery` (mapped) |
| `logout` | `LogOut` | `Account`, `Route` |
| `my_location` | `MapPin` | `LocationPermission` |
| `navigation` | `Navigation` | `Route` |
| `notifications` | `Bell` | `Header`, `Account` |
| `payments` | `CreditCard` | `IconGallery` (mapped) |
| `person` | `User` | `BottomNavigator`, `Account` |
| `person_add` | `UserPlus` | `IconGallery` (mapped) |
| `receipt_long` | `Receipt` | `IconGallery` (mapped) |
| `redeem` | `Gift` | `IconGallery` (mapped) |
| `remove` | `Minus` | `ProductDetails`, `Cart` |
| `schedule` | `Clock` | `Home`, `Route` |
| `search` | `Search` | `IconGallery` (mapped) |
| `settings` | `Settings` | `IconGallery` (mapped) |
| `shopping_bag` | `ShoppingBag` | `IconGallery` (mapped) |
| `shopping_cart` | `ShoppingCart` | `Header`, `Cart` |
| `support_agent` | `Headphones` | `IconGallery` (mapped) |
| `sync` | `RefreshCw` | `IconGallery` (mapped) |
| `two_wheeler` | `Bike` | `RoleSelect` |
| `verified` | `BadgeCheck` | `IconGallery` (mapped) |
| `warning` | `AlertTriangle` | `IconGallery` (mapped) |
| `water_drop` | `Droplet` | `SplashScreen`, `AppImage`, `ProductCard`, `ProductDetails` |
| `camera` *(alias)* | `Camera` | `PhotoConfirm` |
| `wifi_off` *(alias)* | `WifiOff` | `Home`, `Cart`, `Wallet`, `Route` |

## 3. Seeded Product `imageUrl` Audit (`GET https://morningpail.onrender.com/api/products`)

All 8 products returned by `GET /api/products` currently have `imageUrl: null` / empty:
- `A2 Buffalo Milk`, `Farm Fresh Cow Milk`, `Malai Paneer`, `Bilona Desi Ghee`, `Butter`, `Fresh Set Curd`, `Tender Coconut Water`, `test`.
- **Recommendation for Backend seed:** Populate HTTPS image URLs (with `200` + `image/jpeg` or `image/png` `Content-Type`) on each seeded product. Until then, `AppImage` renders bundled category PNG placeholders (`milk.png`, `curd_paneer.png`, `ghee_butter.png`, `generic_dairy.png`) with explicit dimensions and `onError` fallback.
