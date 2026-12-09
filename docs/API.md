# MorningPail API contract

Owner: the **backend agent**. It is the only one that edits this file. The CRM
and mobile agents read it. If you need a change, add it to
`docs/API_REQUESTS.md`.

Base URL: `{API_BASE}/api` (local: `http://localhost:8000/api`, hosted: the
HTTPS Render URL). Paths below are relative to `/api`. Keep the route prefixes
the backend already uses. If an endpoint already exists under another path,
document the real path here instead of renaming it.

## 1. Conventions

- JSON keys are camelCase. Database columns are snake_case.
- Money is an integer in **paise** everywhere (`pricePaise`, `amountPaise`).
  Apps format it as Rs.
- Dates are `YYYY-MM-DD` in IST. Timestamps are ISO 8601 with `+05:30`.
- Success: `{ "success": true, "message": "...", "data": ... }`
- Paginated list: `data = { "items": [], "page": 1, "limit": 20, "total": 0 }`,
  query `?page=&limit=&search=`.
- Error: `{ "success": false, "message": "...", "code": "SOME_CODE" }`
- Validation error (400): adds `"errors": { "fieldName": "message" }`.
- Auth: `Authorization: Bearer <jwt>`. Admin routes live under `/admin/*`.
  A 401 means the token is missing or expired.

## 2. Contract for the design changes (required)

### 2.1 Server time

`GET /time` (no auth)

```json
{ "success": true, "data": { "serverTime": "2026-12-10T06:42:10+05:30", "timezone": "Asia/Kolkata" } }
```

The rider app stores `offsetMs = serverTime - deviceNow` whenever it is online.

### 2.2 Admin products

`GET /admin/products` (list), `GET /admin/products/:id`,
`POST /admin/products`, `PATCH /admin/products/:id`

```json
{
  "id": 1,
  "name": "Cow Milk",
  "category": "Milk",
  "unit": "500 ml",
  "pricePaise": 6000,
  "description": "Fresh cow milk",
  "imageUrl": "https://...",
  "active": true,
  "allowOneTime": true,
  "allowSubscription": true,
  "subscriptionFrequencies": ["daily", "alternate", "weekdays"],
  "subscriptionPlanDays": [7, 14, 28, 30]
}
```

Rules:

- `allowOneTime` or `allowSubscription` must be true.
- If `allowSubscription` is true, `subscriptionFrequencies` and
  `subscriptionPlanDays` must both be non-empty. If false, both are stored empty.
- Violations return 400 `VALIDATION_ERROR` with `errors` per field.
- Existing subscriptions keep working if an option is later removed. The option
  only disappears for new subscriptions.

### 2.3 Admin offers

`GET /admin/offers?page&limit&search&status`, `GET /admin/offers/:id`,
`POST /admin/offers`, `PATCH /admin/offers/:id`

```json
{
  "id": 3,
  "title": "5% recharge bonus",
  "description": "Get 5% extra credit when you recharge Rs 2,000 or more",
  "type": "recharge_bonus",
  "discountType": "percent",
  "value": 5,
  "maxDiscountPaise": 20000,
  "minAmountPaise": 200000,
  "trialDays": null,
  "trialPricePaise": null,
  "freeDays": null,
  "planDays": null,
  "eligibility": "all",
  "startsAt": "2026-12-10T00:00:00+05:30",
  "endsAt": "2026-12-31T23:59:00+05:30",
  "perCustomerLimit": 1,
  "totalLimit": null,
  "active": true,
  "status": "active",
  "usedCount": 12,
  "totalDiscountPaise": 84000
}
```

- `type`: `recharge_bonus` | `subscription_discount` | `trial_price` | `free_days`
- `discountType`: `percent` | `flat` | `null` (null for trial_price and free_days)
- `value`: a percent number (5 means 5%) when `discountType` is `percent`, or
  paise when `flat`.
- `eligibility`: `all` | `new` | `existing`. "New" means no delivered delivery
  and no earlier paid payment.
- `status` is computed: `scheduled` | `active` | `expired` | `off`.
- `usedCount` and `totalDiscountPaise` are computed from `offer_usage`.

Effect rules (all calculated on the server, in paise, percent rounded down and
capped by `maxDiscountPaise`):

| Type | Applies to | Effect |
|---|---|---|
| `recharge_bonus` | `recharge` lines with amount >= `minAmountPaise` | `bonusPaise` credited to the wallet on top of the amount paid |
| `subscription_discount` | subscription lines whose plan amount >= `minAmountPaise` | `discountPaise` reduces what the customer pays. The wallet is credited the full plan amount. |
| `trial_price` | subscription lines | first `trialDays` deliveries are priced at `trialPricePaise`. The line total is lower and the wallet credit equals the line total. |
| `free_days` | subscription lines with `planDays` equal to the offer's `planDays` | `freeDays` deliveries are credited as `bonusPaise` (free days x price per delivery) |

- At most one offer per type per checkout. If several qualify, use the one with
  the largest saving.
- Limits use `offer_usage`: `perCustomerLimit` per customer and `totalLimit`
  overall. A repeated verify or webhook must never record usage twice.

### 2.4 Customer catalogue and home

`GET /products` (active products only, same fields as 2.2 minus admin-only ones)

Home offers (inside the home response):

```json
"offers": [
  { "id": 3, "title": "5% recharge bonus", "type": "recharge_bonus",
    "discountType": "percent", "value": 5,
    "displayText": "5% bonus on Rs 2,000+ (up to Rs 200)" }
]
```

`displayText` is built by the server so every app shows the same wording.

### 2.5 Cart preview

`POST /cart/preview`

Request:

```json
{
  "lines": [
    { "type": "subscription", "productId": 1, "qty": 1,
      "frequency": "daily", "weekdays": null, "planDays": 28 },
    { "type": "one_time", "productId": 4, "qty": 1 },
    { "type": "recharge", "amountPaise": 200000 }
  ]
}
```

- `frequency`: `daily` | `alternate` | `weekdays`. `weekdays` is an array of
  1 to 7 (Monday = 1) and only used for `weekdays`.
- `qty` is 1 to 10.
- The server rejects a line that does not match the product's flags,
  frequencies or plan durations (400 `OPTION_NOT_ALLOWED`).

Response (example for one subscription line and one one-time line):

```json
{
  "success": true,
  "data": {
    "lines": [
      { "type": "subscription", "productId": 1, "qty": 1, "deliveries": 28,
        "unitPricePaise": 6000, "linePaise": 168000,
        "effectiveFrom": "2026-12-10", "message": null },
      { "type": "one_time", "productId": 4, "qty": 1,
        "unitPricePaise": 9000, "linePaise": 9000,
        "effectiveFrom": "2026-12-10", "message": null }
    ],
    "subscriptionTotalPaise": 168000,
    "oneTimeTotalPaise": 9000,
    "rechargeTotalPaise": 0,
    "discountPaise": 0,
    "bonusPaise": 10000,
    "payablePaise": 177000,
    "walletCreditPaise": 178000,
    "nudges": [
      { "offerId": 3, "message": "Add Rs 200 more to get a Rs 100 bonus",
        "amountNeededPaise": 20000 }
    ]
  }
}
```

- `payablePaise = subscription + oneTime + recharge - discount`
- `walletCreditPaise = subscription (after trial pricing) + recharge + bonus`
- One-time lines are never part of `walletCreditPaise`.
- After the 8:00 PM cutoff, `effectiveFrom` is the day after tomorrow and
  `message` explains why, for example
  "Orders after 8:00 PM start the day after tomorrow".
- `nudges`: at most one, for the nearest offer the customer does not yet
  qualify for.

### 2.6 Checkout

`POST /checkout/create-order`

```json
{ "lines": [ ...same as preview... ], "expectedPayablePaise": 177000 }
```

Returns:

```json
{ "success": true, "data": { "paymentId": 41, "orderId": "order_Xyz",
  "amountPaise": 177000, "currency": "INR", "keyId": "rzp_test_..." } }
```

- The server recomputes everything and charges ITS amount, never the app's.
- 409 `PRICE_CHANGED` with `data.preview` (same shape as 2.5) if
  `expectedPayablePaise` differs from the server amount.
- 422 `LOCATION_REQUIRED` if the customer has no saved address and confirmed
  location.
- 400 if `payablePaise` is below 100 paise.

`POST /checkout/verify`

```json
{ "paymentId": 41, "razorpayOrderId": "order_Xyz",
  "razorpayPaymentId": "pay_Abc", "razorpaySignature": "..." }
```

Returns `{ "status": "paid", "walletCreditPaise": 178000 }`. A bad signature
returns 400 `BAD_SIGNATURE` and credits nothing.

`GET /checkout/status/:paymentId` returns
`{ "status": "pending" | "paid" | "failed" }`.

`POST /webhooks/razorpay` (raw body, `X-Razorpay-Signature`) calls the same
`creditPayment` function as verify.

On a verified payment, in ONE transaction with `razorpay_payment_id` UNIQUE:
credit the wallet (subscription amount, recharge, bonus), activate the
subscriptions, create the paid one-time orders, record offer usage. A repeat call
changes nothing.

### 2.7 Rider route and actions

`GET /rider/route` (today's stops, created lazily for today if missing)

```json
{ "success": true, "data": {
  "date": "2026-12-10", "lockoutTime": "07:00", "serverTime": "2026-12-10T06:10:00+05:30",
  "loadSummary": [ { "productName": "Cow Milk", "unit": "500 ml", "totalQty": 18 } ],
  "stops": [
    { "stopId": 501, "order": 1, "status": "pending",
      "customer": { "name": "Priya Sharma", "phone": "9900000001",
        "address": "12, 5th Cross, Indiranagar", "lat": 12.9784, "lng": 77.6408,
        "instructions": "Hang the bag on the gate" },
      "items": [ { "productName": "Cow Milk", "unit": "500 ml", "qty": 1,
                   "source": "subscription" } ],
      "deliveredAt": null }
  ] } }
```

`PUT /rider/route/order` with `{ "stopIds": [503, 501, 502] }` saves today's
pending order (latest wins). Delivered stops are ignored.

One request per queued action. Same path for both, differing by `type`:

`POST /rider/actions`

```json
{ "clientActionId": "uuid", "stopId": 501, "type": "delivered",
  "photoBase64": "...", "lat": 12.9784, "lng": 77.6408,
  "gpsTime": "2026-12-10T06:41:55+05:30",
  "deviceTime": "2026-12-10T06:42:00+05:30", "offsetMs": 1200 }
```

```json
{ "clientActionId": "uuid", "stopId": 502, "type": "not_delivered",
  "reason": "customer_unavailable", "lat": null, "lng": null,
  "deviceTime": "2026-12-10T06:50:00+05:30", "offsetMs": 1200 }
```

Returns:

```json
{ "success": true, "data": { "result": "accepted", "reason": null, "stopStatus": "delivered" } }
```

- `result`: `accepted` | `duplicate` | `rejected`. A repeated `clientActionId`
  returns `duplicate` and changes nothing.
- `reason` for not delivered: `customer_unavailable` | `gate_locked` |
  `address_not_found`.
- Delivered requires `photoBase64` (JPEG or PNG, decoded size at most 1.5 MB;
  JSON limit 2 MB). `lat`, `lng`, `gpsTime` are optional but stored.
- Accept a late Delivered only if `deviceTime + offsetMs` is before that day's
  lockout, and the GPS time (if present) agrees. Judge by action time, never by
  upload time. Otherwise the stop becomes `not_delivered` with
  "missed delivery window".
- A rider can only act on their own stops. A reassigned stop returns
  `rejected` with `reason: "reassigned"`.
- Delivered debits the wallet for subscription items only, once, using the
  idempotency key `delivery:{deliveryId}`. One-time items need no debit.

### 2.8 Error codes

| Code | HTTP | Meaning |
|---|---|---|
| `VALIDATION_ERROR` | 400 | field errors in `errors` |
| `OPTION_NOT_ALLOWED` | 400 | frequency, duration or purchase type not enabled on the product |
| `BAD_SIGNATURE` | 400 | Razorpay signature mismatch |
| `UNAUTHORIZED` | 401 | missing or expired token |
| `FORBIDDEN` | 403 | wrong role, or not your stop |
| `PRICE_CHANGED` | 409 | app total differs from the server total |
| `LOCATION_REQUIRED` | 422 | no confirmed delivery location |

## 3. Inventory of existing endpoints

| Group | Method | Path | Auth | Notes |
|---|---|---|---|---|
| Health | GET | `/health` | none | Root health check |
| Auth | POST | `/api/auth/login` | none | OTP login (`phone`, `otp`, `role`) |
| Auth | GET | `/api/auth/me` | bearer | Current user profile |
| Auth | POST | `/api/admin/auth/login` | none | Admin email + password login |
| Admin Dashboard | GET | `/api/admin/dashboard` | admin | Stats & today's rider routes |
| Admin Demand | GET | `/api/admin/demand/tomorrow` | admin | Live pre-cutoff or locked post-cutoff |
| Admin Customers | GET | `/api/admin/customers` | admin | Paginated list (`?page&limit&search`) |
| Admin Customers | GET | `/api/admin/customers/:id` | admin | Customer details, wallet, subscriptions |
| Admin Customers | POST | `/api/admin/customers/:id/wallet` | admin | Wallet credit/debit (`type`, `amount`, `reason`) |
| Admin Customers | PATCH | `/api/admin/customers/:id/location` | admin | Update `address`, `lat`, `lng` |
| Admin Customers | PATCH | `/api/admin/customers/:id/rider` | admin | Assign/unassign `riderId` |
| Admin Riders | GET | `/api/admin/riders` | admin | Paginated list (`?page&limit&search`) |
| Admin Riders | GET | `/api/admin/riders/:id` | admin | Rider details & assigned customers |
| Admin Riders | POST | `/api/admin/riders` | admin | Add rider (`name`, `phone`, `address?`) |
| Admin Riders | PATCH | `/api/admin/riders/:id/route-order` | admin | Update `customerIds[]` order |
| Admin Products | GET | `/api/admin/products` | admin | List all products |
| Admin Products | POST | `/api/admin/products` | admin | Create product (see 2.2) |
| Admin Products | PATCH | `/api/admin/products/:id` | admin | Update product |
| Admin Products | DELETE | `/api/admin/products/:id` | admin | Soft-delete/deactivate product |
| Admin Offers | GET | `/api/admin/offers` | admin | List offers |
| Admin Offers | POST | `/api/admin/offers` | admin | Create offer (see 2.3) |
| Admin Offers | PATCH | `/api/admin/offers/:id` | admin | Update offer |
| Admin Offers | DELETE | `/api/admin/offers/:id` | admin | Delete/deactivate offer |
| Admin Payments | GET | `/api/admin/payments` | admin | Paginated payments (`?page&limit&status`) |
| Admin Settings | GET | `/api/admin/settings` | admin | `{ order_cutoff_ist, rider_lockout_ist }` |
| Admin Settings | PUT | `/api/admin/settings` | admin | Update cutoff/lockout `HH:mm` |
| Customer Products | GET | `/api/products` | none | Active products |
| Customer Offers | GET | `/api/offers` | none | Active offers |
| Customer Streak | GET | `/api/streak` | customer | Delivery streak |
| Customer Checkout | POST | `/api/checkout/create-order` | customer | Create Razorpay order |
| Customer Checkout | POST | `/api/checkout/verify` | customer | Verify Razorpay payment |
| Customer Wallet | GET | `/api/wallet` | customer | Wallet balance |
| Customer Wallet | GET | `/api/wallet/ledger` | customer | Wallet transactions |
| Customer Subscriptions | GET/POST | `/api/subscriptions` | customer | List / create subscription |
| Customer Subscriptions | POST | `/api/subscriptions/:id/skip` | customer | Skip delivery date |
| Customer Subscriptions | POST | `/api/subscriptions/:id/pause` | customer | Pause subscription |
| Customer Subscriptions | POST | `/api/subscriptions/:id/cancel` | customer | Cancel subscription |
| Customer Orders | GET | `/api/orders` | customer | List one-time orders |
| Customer Orders | POST | `/api/orders/:id/cancel` | customer | Cancel before cutoff -> wallet refund |
| Rider | GET | `/api/rider/route` | rider | Today's stops (lazy-created) |
| Rider | POST | `/api/rider/sync` | rider | Idempotent stop action sync |
| Webhooks / Jobs | POST | `/api/webhooks/razorpay` | hmac | Razorpay webhook |
| Webhooks / Jobs | POST | `/api/internal/jobs/tick` | secret | `x-internal-secret` cron tick |
