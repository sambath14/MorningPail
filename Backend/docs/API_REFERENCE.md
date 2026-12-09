# MorningPail Backend — Complete API Reference

> **Base URL**: `https://<your-render-service>.onrender.com` (Local: `http://localhost:8000`)  
> **Money**: All monetary values are in **integer paise** (`100` paise = ₹1).  
> **Timezone**: All cutoff, lockout, and delivery-date logic runs in **IST (`Asia/Kolkata`, UTC+05:30)**.  
> **Auth**: Protected endpoints require `Authorization: Bearer <jwt_token>`.

### Standard Response Shape
```json
// Success
{ "success": true, "message": "...", "data": { ... } }

// Paginated Success
{ "success": true, "message": "...", "data": [ ... ], "page": 1, "limit": 20, "total": 45 }

// Error (400 / 401 / 403 / 404 / 409 / 422)
{ "success": false, "message": "...", "code": "OPTIONAL_ERROR_CODE", "errors": [ ... ] }
```

---

## 1. System & Health

| Method & Path | Screen / Caller | Purpose | What It Does |
| --- | --- | --- | --- |
| `GET /health` | Render Health Check / Monitoring | Service health check | Public (no auth). Returns `{ status: "ok", service: "morningpail-backend" }`. |

---

## 2. Authentication & Profile

| Method & Path | Screen / Caller | Auth / Role | Purpose | What It Does |
| --- | --- | --- | --- | --- |
| `POST /api/admin/auth/login`<br>*(alias: `POST /api/auth/admin/login`)* | **CRM — Login Screen** | Public | Admin sign-in | Validates `email` + `password` against `users` (`role = 'admin'`) via `bcrypt`, returns `{ token, user }`. Returns `401` on bad credentials. |
| `POST /api/auth/login` | **Consumer App — Login Screen**<br>**Rider App — Login Screen** | Public | Phone + OTP login | Accepts `{ phone, otp, role: "customer" \| "rider", name?, fcmToken? }`. Verifies `otp === MOCK_OTP`. Customer login registers an optional `fcmToken`, logs a `LOGIN` notification, and attempts a welcome push; push failures never block login. Rider behavior is unchanged. |
| `GET /api/auth/me` | **Consumer / Rider / CRM — App Bootstrap & Profile** | Any authenticated user | Fetch current user | Returns the logged-in user's `id`, `role`, `name`, `phone`, `email`, `address`, `lat`, `lng`. |
| `PATCH /api/customer/location`<br>*(alias: `PATCH /api/auth/location`)* | **Consumer App — Address / Map Pin Screen** | `customer` | Save confirmed delivery location | Accepts `{ address, lat, lng }` and updates the customer's location so checkout does not reject with `422 LOCATION_REQUIRED`. |
| `POST /api/auth/logout` | **Consumer / Rider — Logout** | Any authenticated user | Log out and remove customer device token | Customer accepts optional `{ fcmToken }` to remove that device, or omits it to remove all customer tokens. Rider/admin calls do not affect customer tokens. JWTs are stateless and expire normally. |
| `POST /api/auth/admin/riders` | **CRM — Riders Screen** | `admin` | Create rider account | Accepts `{ name, phone }` and creates a new `rider` user (`409` if phone already exists for `rider`). |

---

## 3. Consumer App APIs

### Home & Catalog
| Method & Path | Screen | Auth / Role | Purpose | What It Does |
| --- | --- | --- | --- | --- |
| `GET /api/products` | **Home / Catalog Screen** | Public | List active products | Filters `active = true` (optional `?category=...&featured=true`). Returns `{ id, name, category, unit, pricePaise, description, imageUrl, active, allowOneTime, allowSubscription, subscriptionFrequencies, subscriptionPlanDays, isFeatured }`. |
| `GET /api/offers` | **Home — Offers Banner / Carousel** | Public | List active home offers | Returns currently valid active offers as `[{ id, title, type, discountType, value, displayText }]` (server-built `displayText`, e.g. `"10% off on ₹100+ (up to ₹50)"`). |
| `GET /api/settings` | **Home / Cart — Cutoff Info** | Public | Read cutoff & lockout times | Returns `{ order_cutoff_ist, rider_lockout_ist }` (e.g. `"20:00"`, `"07:00"`). |
| `GET /api/streak` | **Home / Rewards — Streak Card** | `customer` | View delivery streak | Returns `{ current_streak, longest_streak, last_delivered_date, milestones }` (milestones at `7`, `30`, `90` days). |

### Customer Profile & Address
| Method & Path | Screen | Auth / Role | Purpose | What It Does |
| --- | --- | --- | --- | --- |
| `GET /api/customer/profile` | **Profile / Address Screen** | `customer` | Fetch profile and primary address | Returns a stable profile DTO; an unset primary address is `address: null`, `lat: null`, `lng: null`, `deliveryInstructions: null`, and `locationConfirmed: false`. |
| `PATCH /api/customer/profile` | **Profile Screen** | `customer` | Update profile/address fields | Accepts optional `name`, `address`, `lat`, `lng`, and `deliveryInstructions`; explicit `null` clears nullable address/location fields. Returns the complete saved profile DTO. Invalid values return `400 VALIDATION_ERROR`. |
| `PATCH /api/customer/location`<br>*(alias: `PATCH /api/auth/location`)* | **Address / Map Pin Screen** | `customer` | Save primary delivery address | Accepts `{ address, lat, lng }`, validates non-empty address and coordinate ranges, and returns the same complete profile DTO as `GET /api/customer/profile`. |

### Cart Preview & Checkout (Razorpay)
| Method & Path | Screen | Auth / Role | Purpose | What It Does |
| --- | --- | --- | --- | --- |
| `POST /api/cart/preview`<br>*(alias: `POST /api/checkout/preview`)* | **Cart / Subscribe Review Screen** | `customer` | Calculate totals & nudges | Accepts `{ lines, offerCode? }` where each line is `subscription`, `one_time`, or `recharge`. Validates product rules (`allowSubscription`, `subscriptionFrequencies`, `subscriptionPlanDays`), computes IST `effectiveFrom` (tomorrow before cutoff, day-after-tomorrow after cutoff), applies offer (`percent` rounded down in paise, capped by `maxDiscountPaise`), and returns `{ lines, subscriptionTotalPaise, bonusPaise, oneTimeTotalPaise, payablePaise, walletCreditPaise, nudges }`. |
| `POST /api/checkout/create-order` | **Cart — Pay Now** | `customer` | Create Razorpay order | Accepts `{ lines, expectedPayablePaise?, deliveryDate?, offerCode? }`. Rejects with **`422 LOCATION_REQUIRED`** if customer has no confirmed `address`/`lat`/`lng`. Recomputes preview and rejects with **`409 PRICE_CHANGED`** (with fresh `preview`) if `payablePaise !== expectedPayablePaise`. Creates `payment_transactions` row + Razorpay order and returns `{ paymentId, orderId, amountPaise, currency, keyId }`. |
| `POST /api/checkout/verify` | **Payment Callback Screen** | `customer` | Verify & settle Razorpay payment | Accepts `{ razorpayOrderId, razorpayPaymentId, razorpaySignature }`. Verifies HMAC-SHA256 using `crypto.timingSafeEqual` (`400` if invalid). Atomically credits wallet for subscription/recharge + bonus (idempotent on `razorpay_payment_id`), activates subscriptions, creates paid one-time orders, and records offer usage. Returns `{ status: "paid", walletCreditPaise }`. |
| `GET /api/checkout/status/:paymentId` | **Payment Polling / Recovery Screen** | `customer` | Check payment status | Returns `{ status: "pending" \| "paid" \| "failed" }` for the customer's payment transaction. |

### Wallet & Ledger
| Method & Path | Screen | Auth / Role | Purpose | What It Does |
| --- | --- | --- | --- | --- |
| `GET /api/customer/wallet`<br>*(alias: `GET /api/wallet`)* | **Wallet Screen** | `customer` | View wallet balance | Returns `{ balance, reserved, available, updated_at }` (in paise; `available = balance - reserved`). |
| `GET /api/customer/wallet/ledger`<br>*(alias: `GET /api/wallet/ledger`)* | **Wallet — Transaction History** | `customer` | View paginated ledger | Supports `?page=1&limit=20`. Returns credit/debit entries (`source`, `reason`, `amount`, `balance_after`, `created_at`). |

### Subscriptions
| Method & Path | Screen | Auth / Role | Purpose | What It Does |
| --- | --- | --- | --- | --- |
| `GET /api/customer/subscriptions`<br>*(alias: `GET /api/subscriptions`)* | **My Subscriptions Screen** | `customer` | List customer subscriptions | Returns all subscriptions with product name, unit, image, frequency, plan days, and status. |
| `POST /api/customer/subscriptions`<br>*(alias: `POST /api/subscriptions`)* | **Product Detail — Subscribe** | `customer` | Create pending subscription | Accepts `{ productId, quantity, frequency, planDays, startDate? }`. Validates product's `allow_subscription`, `subscription_frequencies`, `subscription_plan_days`, computes `total_deliveries * quantity * price` and `effectiveFrom`, and creates a `pending_payment` subscription. |
| `POST /api/customer/subscriptions/:id/skip`<br>*(alias: `POST /api/subscriptions/:id/skip`)* | **Subscription Calendar — Skip Day** | `customer` | Skip one delivery date | Accepts `{ skipDate }`. Rejects if `skipDate < effectiveFrom` (IST cutoff). Inserts into `subscription_skips`; does not shift `alternate` day pattern. |
| `POST /api/customer/subscriptions/:id/pause`<br>*(alias: `POST /api/subscriptions/:id/pause`)* | **Subscription Detail — Vacation Pause** | `customer` | Pause a date range | Accepts `{ pauseStart, pauseEnd }`. Rejects if `pauseStart < effectiveFrom`. Sets `status = 'paused'`; freezes streak. |
| `POST /api/customer/subscriptions/:id/cancel`<br>*(alias: `POST /api/subscriptions/:id/cancel`)* | **Subscription Detail — Cancel** | `customer` | Cancel subscription | Marks subscription `cancelled` effective from `effectiveFrom`. |

### One-Time Orders
| Method & Path | Screen | Auth / Role | Purpose | What It Does |
| --- | --- | --- | --- | --- |
| `GET /api/customer/orders`<br>*(alias: `GET /api/orders`)* | **My Orders Screen** | `customer` | List one-time orders | Returns all one-time orders for the logged-in customer. |
| `POST /api/customer/orders/:id/cancel`<br>*(alias: `POST /api/orders/:id/cancel`)* | **Order Detail — Cancel** | `customer` | Cancel & refund to wallet | Allowed only for `paid` orders scheduled `>= effectiveFrom` (before cutoff). Marks order `cancelled` and credits `total_amount` to customer's wallet via `applyWalletEntry` (`source: "refund"`, `idempotencyKey: "refund:<orderId>"`). |
| `GET /api/customer/notifications`<br>*(alias: `GET /api/notifications`)* | **Notifications Screen** | `customer` | List notifications and unread count | Returns a paged array in `data` and `notifications`, including an empty array and `unreadCount: 0` when none exist. Each item has `id`, `title`, `body`, `type`, `isRead`, `readAt`, `createdAt`, and `data`. |
| `POST /api/customer/notifications/read`<br>*(alias: `POST /api/notifications/read`)* | **Notifications Screen** | `customer` | Mark one or all notifications read | Accepts `{ id }` or `{ all: true }`; malformed payloads/IDs return `400`, missing or non-owned IDs return `404`. |

---

## 4. Rider App APIs

| Method & Path | Screen | Auth / Role | Purpose | What It Does |
| --- | --- | --- | --- | --- |
| `GET /api/rider/route` | **Rider — Today's Route Screen** | `rider` | Fetch today's delivery stops | Lazily creates today's `deliveries` rows for active (unskipped/unpaused) subscriptions and `paid` one-time orders assigned to this rider, then returns all stops with customer name, phone, address, `lat`/`lng`, product, and status. |
| `POST /api/rider/stops/:deliveryId/delivered` | **Rider — Stop Proof & Deliver** | `rider` | Mark single stop delivered | Accepts `{ clientActionId, photoBase64, lat?, lng?, gpsTime?, deviceTime, offsetMs }`. Verifies rider ownership, dedupes `clientActionId`, enforces `rider_lockout_ist`, debits wallet for `subscription` (`delivery:<id>`) or marks `one_time_orders` `delivered` (never touches wallet for one-time), saves `delivery_proofs`, updates streak, then logs and sends one `DELIVERY_COMPLETED` customer notification after commit. |
| `POST /api/rider/stops/:deliveryId/not-delivered` | **Rider — Mark Missed / Issue** | `rider` | Mark single stop not delivered | Accepts `{ clientActionId, reason, lat?, lng?, deviceTime, offsetMs }`. Refunds `one_time` orders to wallet (`refund:<orderId>`) and resets customer `current_streak` to `0`. Returns `{ result, reason?, stopStatus }`. |
| `POST /api/rider/sync` | **Rider — Offline Queue Sync** | `rider` | Batch sync queued actions | Accepts `{ actions: [...] }` (same rules as single-stop endpoints: dedupes `clientActionId`, checks rider ownership, rejects reassigned stops, checks lockout on `deviceTime + offsetMinutes` & `gpsTime`). An accepted delivered action logs and sends `DELIVERY_COMPLETED` only once; push failure does not alter the delivery result. |

---

## 5. Admin CRM APIs (`/api/admin/*`)

All endpoints below require `Authorization: Bearer <admin_jwt>` (`role = 'admin'`).

### Dashboard & Demand
| Method & Path | Screen | Purpose | What It Does |
| --- | --- | --- | --- |
| `GET /api/admin/dashboard` | **CRM — Dashboard** | KPI overview | Returns `{ riders, customers, unassignedCustomers, tomorrowOneTimeOrders, todayDelivered, todayPending, todayNotDelivered, paymentsToday, totalWalletBalance }`. |
| `GET /api/admin/demand/tomorrow` | **CRM — Tomorrow's Demand** | Procurement & route prep | Returns `{ tomorrowDate, cutoff, locked, productSummary, riderLoad, stops }`. `locked` is `true` after `order_cutoff_ist`. |

### Customers
| Method & Path | Screen | Purpose | What It Does |
| --- | --- | --- | --- |
| `GET /api/admin/customers` | **CRM — Customers List** | Browse & search customers | Supports `?page=1&limit=20&search=...` (name/phone). Returns paginated customer list with `wallet_balance` and `rider_name`. |
| `GET /api/admin/customers/:id` | **CRM — Customer Detail** | Full customer profile | Returns `{ customer, subscriptions, orders }`. Returns `400` on invalid UUID, `404` if not found. |
| `POST /api/admin/customers/:id/wallet`<br>*(alias: `POST /api/wallet/admin/adjust`)* | **CRM — Customer Wallet Modal** | Manual credit or debit | Accepts `{ type: "credit" \| "debit", amount (or amountPaise), reason, idempotencyKey? }`. Checks customer exists (`404`), checks `available` balance on debit (`400` if insufficient), and records idempotent `wallet_ledger` entry. |
| `PATCH /api/admin/customers/:id/location` | **CRM — Edit Customer Location** | Update address & pin | Accepts `{ address, lat, lng }` and updates customer's delivery coordinates. |
| `PATCH /api/admin/customers/:id/rider` | **CRM — Assign / Unassign Rider** | Route assignment | Accepts `{ riderId: uuid \| null, lockAssignment?: boolean }`. Enforces single rider per customer. |

### Riders
| Method & Path | Screen | Purpose | What It Does |
| --- | --- | --- | --- |
| `GET /api/admin/riders` | **CRM — Riders List** | List all riders | Returns all riders with `assigned_customers` count. |
| `GET /api/admin/riders/:id` | **CRM — Rider Detail & Route** | View rider's stops | Returns `{ rider, customers }` ordered by `route_order`. |
| `POST /api/admin/riders` | **CRM — Add Rider Modal** | Create rider | Accepts `{ name, phone, address?, lat?, lng? }` (`409` if phone already registered as rider). |
| `PATCH /api/admin/riders/:id/route-order` | **CRM — Reorder Rider Stops** | Save stop sequence | Accepts `{ customerIds: string[] }` and updates `route_order` (`1..N`) for customers assigned to that rider. |

### Products
| Method & Path | Screen | Purpose | What It Does |
| --- | --- | --- | --- |
| `GET /api/admin/products`<br>*(alias: `GET /api/products/admin/all`)* | **CRM — Products List** | List all products | Returns active and inactive products in camelCase DTO format. |
| `GET /api/admin/products/:id` | **CRM — Product Detail / Edit** | Fetch single product | Returns product DTO (`404` if not found). |
| `POST /api/admin/products`<br>*(alias: `POST /api/products/admin`)* | **CRM — Add Product** | Create product | Validates `allowOneTime \|\| allowSubscription` and non-empty `subscriptionFrequencies` & `subscriptionPlanDays` when `allowSubscription` is true (`400` otherwise). |
| `PATCH /api/admin/products/:id`<br>*(alias: `PATCH /api/products/admin/:id`)* | **CRM — Edit Product** | Update product | Updates fields while enforcing the same subscription/one-time rules. |
| `DELETE /api/admin/products/:id` | **CRM — Products List** | Deactivate product | Soft-deactivates product (`active = false`). |

### Offers
| Method & Path | Screen | Purpose | What It Does |
| --- | --- | --- | --- |
| `GET /api/admin/offers` | **CRM — Offers List** | List offers with stats | Returns all offers with `usedCount`, `totalDiscountPaise`, and computed `status` (`scheduled \| active \| expired \| off`). |
| `GET /api/admin/offers/:id` | **CRM — Offer Detail / Edit** | Fetch single offer | Returns offer DTO with usage stats (`404` if not found). |
| `POST /api/admin/offers` | **CRM — Create Offer** | Create offer | Supports `recharge_bonus`, `subscription_discount`, `trial_price`, `free_days`, `discountType` (`percent \| flat`), `maxDiscountPaise`, `minAmountPaise`, `perCustomerLimit`, `totalLimit`, `startsAt`, `endsAt`. |
| `PATCH /api/admin/offers/:id` | **CRM — Edit Offer** | Update offer | Updates offer configuration and returns updated DTO with stats. |
| `DELETE /api/admin/offers/:id` | **CRM — Offers List** | Deactivate offer | Soft-deactivates offer (`active = false`). |

### Payments & Settings
| Method & Path | Screen | Purpose | What It Does |
| --- | --- | --- | --- |
| `GET /api/admin/payments` | **CRM — Payments Screen** | Search & filter transactions | Supports `?page=1&limit=20&search=...&status=created\|paid\|failed`. Returns paginated `payment_transactions` with customer name & phone. |
| `GET /api/admin/settings` | **CRM — Settings Screen** | Read cutoff & lockout | Returns `{ order_cutoff_ist, rider_lockout_ist }`. |
| `PUT /api/admin/settings`<br>*(aliases: `PATCH /api/admin/settings`, `PATCH /api/settings/admin`)* | **CRM — Settings Screen** | Update cutoff & lockout | Accepts `order_cutoff_ist` / `order_cutoff` / `orderCutoff` and `rider_lockout_ist` / `rider_lockout` / `riderLockout` (`HH:MM`). |

---

## 6. External Webhooks & Internal Cron Jobs

| Method & Path | Caller | Auth / Security | Purpose | What It Does |
| --- | --- | --- | --- | --- |
| `POST /api/webhooks/razorpay` | **Razorpay Servers** | `x-razorpay-signature` HMAC-SHA256 (raw body) | Async payment settlement | Verifies raw body signature against `RAZORPAY_WEBHOOK_SECRET` using `crypto.timingSafeEqual`. On `payment.captured`, runs the same idempotent `settlePayment` transaction as `/checkout/verify`. |
| `POST /api/internal/jobs/tick` | **cron-job.org** (every 5 min) | `x-internal-secret: <JOB_SECRET>` header | Wallet warning + daily lifecycle tick | Checks active, currently running subscriptions on every tick; sends at most one low-wallet warning per customer per 24 hours. Daily lifecycle changes remain guarded by `(job = 'daily_tick', run_date = today_IST)` in `job_runs`. Daily cost in paise is `Σ(quantity × unit_price × frequency factor)`, with factors `daily=1`, `alternate=1/2`, and `weekdays=5/7`; paused, cancelled, inactive-customer, not-yet-started, and expired subscriptions are excluded. |
