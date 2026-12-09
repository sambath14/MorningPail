# MorningPail Mobile API & Domain Verification Matrix

| Area / Endpoint / Rule | Status | Evidence |
| --- | --- | --- |
| `GET /api/time` | PASS | ISO `+05:30`, `timezone: "Asia/Kolkata"` verified in `check:mobile` |
| `POST /api/auth/login` (customer + rider) | PASS | Verified in `api.test.ts` & `check:mobile` Flow A/D |
| `GET / PATCH /api/customer/profile` (+ `/location` alias) | PASS | Verified in `check:mobile` Flow A |
| `GET /api/products`, `/api/offers`, `/api/settings`, `/api/streak` | PASS | Verified in `api.test.ts` & `check:mobile` Flow A |
| `POST /api/cart/preview` | PASS | Verified in `api.test.ts` & `check:mobile` Flow A/C |
| `POST /api/checkout/create-order` (`409 PRICE_CHANGED`, `422 LOCATION_REQUIRED`) | PASS | Verified in `api.test.ts` & `domain.test.ts` |
| `POST /api/checkout/verify` & `GET /api/checkout/status/:paymentId` | PASS | Idempotent credit verified in `check:mobile` Flow A/B |
| `GET /api/customer/wallet` (with `lowBalance`) & `/ledger` | PASS | Verified in `api.test.ts` & `check:mobile` Flow A/B/D |
| `GET / POST /api/customer/subscriptions`, `/:id`, `/skip`, `/pause`, `/cancel` | PASS | Verified in `api.test.ts` & `check:mobile` Flow A/C |
| `GET /api/customer/calendar?month=YYYY-MM` | IMPLEMENTED NOW | Implemented in `subscription.service.ts` + `customer.routes.ts` |
| `GET /api/customer/orders` & `POST /:id/cancel` | PASS | Refund to wallet verified in `check:mobile` Flow B |
| `GET /api/customer/notifications` & `POST .../read` | IMPLEMENTED NOW | Paged, unread first, `unreadCount`, `notifications` table migrated |
| `GET / POST /api/customer/complaints` & `/api/rider/complaints` | IMPLEMENTED NOW | `complaints` table migrated, 1.5 MB photo guard |
| `GET /api/rider/route` & `PUT /api/rider/route/order` | PASS | `loadSummary`, `stops`, lazy creation + lazy missed-window close |
| `POST /api/rider/stops/:id/delivered`, `/not-delivered`, `/sync` | PASS | `offsetMs`, lockout check, `duplicate`, wrong-rider rejection in Flow D |
| Job (a): Cutoff tomorrow delivery creation & fund reservation | NOT IMPLEMENTED | Tomorrow deliveries are created lazily on `GET /api/rider/route` |
| Job (b): Post-lockout missed delivery window close & refund | IMPLEMENTED NOW | Runs lazily on `GET /api/rider/route` and in `POST /api/internal/jobs/tick` |
| Job (c): 08:00 low-balance notification (max 3 consecutive mornings) | NOT IMPLEMENTED | `lowBalance` is computed live on `GET /api/customer/wallet` |
