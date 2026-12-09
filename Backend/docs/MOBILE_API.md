# MorningPail Mobile API Integration Guide (Consumer + Rider)

> **Types**: See [`mobile-api-types.ts`](./mobile-api-types.ts) for exact TypeScript interfaces.  
> **Envelope**: `{ "success": true, "message": "...", "data": ... }`  
> **Paginated Lists**: `{ "success": true, "message": "...", "data": [...], "page": 1, "limit": 20, "total": 45 }`  
> **Errors**: `{ "success": false, "message": "...", "code": "VALIDATION_ERROR", "errors": [...] }`

---

## Business Rules
- **Money**: All money fields are integer paise and end with `Paise`.
- **Time & Cutoff**: All dates are `YYYY-MM-DD` in IST (`Asia/Kolkata`). After `orderCutoff` (default `20:00`), skips, pauses, cancels, and new orders take effect from the day after tomorrow (`effectiveFrom`).
- **Subscriptions**: `alternate` delivers every other day anchored to `startDate` (`ceil(planDays / 2)`). Skips/pauses do not shift the pattern. Wallet is debited **only** when a delivery is marked `delivered` (`delivery:{id}`).
- **One-Time Orders**: Paid via Razorpay; never touch the wallet on payment or normal delivery. Cancelled before cutoff or marked `not_delivered` refunds once to wallet (`refund:{orderId}`).
- **Checkout**: `payablePaise = subscription + oneTime + recharge - discount`. `walletCreditPaise = subscription + recharge + bonus`. Minimum `100` paise. Returns `422 LOCATION_REQUIRED` without confirmed location, and `409 PRICE_CHANGED` if `expectedPayablePaise` differs.
- **Rider Lockout & Proof**: Server enforces `riderLockout` (`07:00`). Late syncs check `deviceTime + offsetMs` and `gpsTime`. `delivered` requires JPEG/PNG `photoBase64` (decoded `<= 1.5 MB`; `express.json` limit `2 MB`, `413 PAYLOAD_TOO_LARGE` above).

## Client Rules
1. All `id` and `stopId` fields are UUID strings.
2. Read **only** the documented camelCase keys.
3. Never compute wallet balances or totals except the local cart estimate; always use server `payablePaise` / `walletCreditPaise`.
4. Always refetch wallet, subscriptions, or route after mutations.
5. Handle `null` cleanly for optional fields (`address`, `pauseStart`, `deliveredAt`, etc.).
6. Display backend `message` (especially cutoff `effectiveFrom` messages and `409`/`422` errors).

---

## Endpoints

### 1. `GET /api/time`
- **Auth**: Public | **Screen**: App Bootstrap
- **Response**:
```json
{
  "success": true,
  "message": "Server time fetched",
  "data": { "serverTime": "2026-12-09T17:20:00.000+05:30", "timezone": "Asia/Kolkata" }
}
```

### 2. `POST /api/auth/login`
- **Auth**: Public | **Screen**: Consumer & Rider Login
- **Request**: `{ "phone": "9999000011" (required), "otp": "123456" (required), "role": "customer" | "rider" (required), "name"?: string, "fcmToken"?: string }`
- For customer sign-in, an optional `fcmToken` is registered before the welcome push is sent. It is ignored for rider sign-in. Missing or invalid Firebase configuration never blocks login.
- **Response**:
```json
{
  "success": true,
  "message": "Logged in successfully",
  "data": {
    "token": "eyJhbG...",
    "user": {
      "id": "b1a7...",
      "role": "customer",
      "name": "Test Mobile A",
      "phone": "9999000011",
      "email": null,
      "address": null,
      "lat": null,
      "lng": null,
      "deliveryInstructions": null,
      "locationConfirmed": false
    }
  }
}
```
- **Errors**: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED` (bad OTP), `404 NOT_FOUND` (unregistered rider).

- **Push data** values are strings. Supported notification `type` values are `LOGIN`, `DELIVERY_COMPLETED` (includes `deliveryId` and optional `orderId`), `PAYMENT_SUCCESS` / `PAYMENT_FAILED` (includes `orderId` and an optional `paymentId`), and `LOW_WALLET_BALANCE`. Payment notifications are sent after the payment state commits and only on its first transition.
- The FCM registration token must come from the same Firebase project configured by the backend service account. FCM includes a `notification` payload for background delivery; while the app is in the foreground, the mobile app must handle the FCM foreground callback and display the notification itself.

### 2a. `POST /api/auth/logout`
- **Auth**: Any authenticated user.
- **Request**: `{ "fcmToken"?: "<this device's FCM registration token>" }`
- **Behavior**: Customer logout removes the supplied token for that customer; if omitted, it removes all their tokens. Rider/admin logout does not affect customer tokens. The API uses stateless JWTs, so this endpoint removes push delivery association but does not revoke already-issued bearer tokens.
- **Response**: `{ "success": true, "message": "Logged out successfully", "data": { "loggedOut": true } }`

### 3. `GET /api/customer/profile` & `PATCH /api/customer/profile`
- **Auth**: `customer` | **Screen**: Profile & Address Pin (`PATCH /api/customer/location` alias)
- **PATCH Request**: `{ "name"?: string, "address"?: string | null, "lat"?: number | null, "lng"?: number | null, "deliveryInstructions"?: string | null }`
- **Empty state**: Profile returns `address`, `lat`, `lng`, and `deliveryInstructions` explicitly as `null`, plus `locationConfirmed: false`. The backend stores one primary delivery location rather than an address collection.
- `PATCH /api/customer/location` accepts `{ "address": string, "lat": number, "lng": number }`; invalid addresses or coordinates return `400 VALIDATION_ERROR`. Successful updates return the same complete profile shape as `GET /api/customer/profile`.
- **Response**:
```json
{
  "success": true,
  "message": "Profile updated",
  "data": {
    "id": "b1a7...",
    "role": "customer",
    "name": "Test Mobile A",
    "phone": "9999000011",
    "email": null,
    "address": "100 Indiranagar, Bengaluru",
    "lat": 12.9784,
    "lng": 77.6408,
    "deliveryInstructions": "Ring bell",
    "locationConfirmed": true
  }
}
```

### 4. `GET /api/products`, `GET /api/offers`, `GET /api/settings`, `GET /api/streak`
- **Screen**: Consumer Home & Catalog
- **`GET /api/settings` Response**: `{ "orderCutoff": "20:00", "riderLockout": "07:00" }`
- **`GET /api/streak` (`customer`) Response**: `{ "current": 0, "longest": 0, "lastDeliveredDate": null, "milestones": [{ "days": 7, "title": "7-Day Morning Streak", "bonusPaise": 2000 }] }`
- **`GET /api/offers` Response**: `[{ "id": "...", "title": "10% Off First Order", "type": "subscription_discount", "discountType": "percent", "value": 10, "displayText": "10% off on ₹100+ (up to ₹50)" }]`

### 5. `POST /api/cart/preview`
- **Auth**: `customer` | **Screen**: Cart Review
- **Request**: `{ "lines": CartLineInput[] (required), "offerCode"?: string }`
- **Response**:
```json
{
  "success": true,
  "message": "Cart preview calculated",
  "data": {
    "lines": [{ "type": "subscription", "productId": "...", "productName": "Farm Fresh Cow Milk", "productUnit": "500ml", "qty": 1, "deliveries": 28, "frequency": "daily", "planDays": 28, "unitPricePaise": 3200, "linePaise": 89600, "effectiveFrom": "2026-12-10" }],
    "subscriptionTotalPaise": 89600,
    "bonusPaise": 0,
    "oneTimeTotalPaise": 0,
    "payablePaise": 89600,
    "walletCreditPaise": 89600,
    "nudges": []
  }
}
```
- **Errors**: `400 OPTION_NOT_ALLOWED`, `400 VALIDATION_ERROR`.

### 6. `POST /api/checkout/create-order`, `POST /api/checkout/verify`, `GET /api/checkout/status/:paymentId`
- **Auth**: `customer` | **Screen**: Checkout & Razorpay Payment
- **Errors**: `422 LOCATION_REQUIRED`, `409 PRICE_CHANGED` (includes `{ preview }`), `400 BAD_REQUEST` (bad HMAC signature).
- **`verify` Response**: `{ "status": "paid", "walletCreditPaise": 89600 }` (idempotent).

### 7. `GET /api/customer/wallet` & `GET /api/customer/wallet/ledger`
- **Auth**: `customer` | **Screen**: Wallet & History
- **`wallet` Response**:
```json
{
  "success": true,
  "message": "Wallet fetched",
  "data": {
    "balancePaise": 89600,
    "reservedPaise": 0,
    "availablePaise": 89600,
    "updatedAt": "2026-12-09T11:50:12.345Z",
    "lowBalance": { "isLow": false, "coveredDays": 14, "suggestedAmountPaise": 0 }
  }
}
```

### 8. Subscriptions & Calendar
- `GET /api/customer/subscriptions`, `GET /api/customer/subscriptions/:id` (includes `nextDays` 14 entries), `POST /api/customer/subscriptions`, `POST .../skip`, `POST .../pause`, `POST .../cancel`.
- `GET /api/customer/calendar?month=YYYY-MM` -> `{ month, days: [{ date, status, items }] }`.

### 9. One-Time Orders, Notifications & Complaints
- `GET /api/customer/orders`, `POST /api/customer/orders/:id/cancel`
- `GET /api/customer/notifications` (also `GET /api/notifications`) returns paged notifications in `data` and `notifications`, plus `unreadCount`. Items contain `id`, `title`, `body`, `type`, `isRead`, `readAt`, `createdAt`, and `data` (`null` until notification-specific data is persisted).
- `POST /api/customer/notifications/read` (also `POST /api/notifications/read`) accepts `{ "id": "<uuid>" }` or `{ "all": true }`; malformed payload/IDs return `400`, and missing or another customer's notification returns `404`.
- `GET /api/customer/complaints`, `POST /api/customer/complaints` (`{ type, text, photoBase64? }`)

### 10. Rider Endpoints (`role = "rider"`)
- `GET /api/rider/route` -> `{ date, lockoutTime, serverTime, loadSummary, stops }`
- `PUT /api/rider/route/order` -> `{ stopIds }` (today's pending stops only)
- `POST /api/rider/stops/:deliveryId/delivered` -> `{ clientActionId, photoBase64, lat?, lng?, gpsTime?, deviceTime, offsetMs }`
- `POST /api/rider/stops/:deliveryId/not-delivered` -> `{ clientActionId, reason, lat?, lng?, deviceTime, offsetMs }`
- `POST /api/rider/sync` -> `{ actions: [...] }`
- `GET /api/rider/complaints`, `POST /api/rider/complaints`
