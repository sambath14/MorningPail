# CRM API Matrix

| Screen | Method | Path | Request Body / Query | Fields Read by CRM | Status |
|---|---|---|---|---|---|
| Login | POST | `/api/admin/auth/login` | `{ email, password }` | `token, user{id,name,email,role}` | PASS |
| Dashboard | GET | `/api/admin/dashboard` | — | `totalRiders, totalCustomers, tomorrowOrders, todayDelivered, todayPending, todayNotDelivered, paymentsTodayPaise, totalWalletBalancePaise, unassignedCustomers, todayRoutes[]` | PASS |
| TomorrowDemand | GET | `/api/admin/demand/tomorrow` | — | `date, locked, cutoffTime, summary[], byRider[], details[]` | PASS |
| Customers | GET | `/api/admin/customers` | `?page&limit&search&filter` | `items[]{id,name,phone,address,walletBalancePaise,riderName,assignedRiderId,active}`, `page, limit, total` | PASS |
| CustomerDetails | GET | `/api/admin/customers/:id` | — | `id, name, phone, address, lat, lng, walletBalancePaise, reservedPaise, streak, rider, subscriptions[]` | PASS |
| CustomerDetails | GET | `/api/admin/customers/:id/ledger` | `?page&limit` | `items[]{id,type,source,reason,amountPaise,balanceAfterPaise,adminName,createdAt}`, `page, limit, total` | PASS |
| CustomerDetails | GET | `/api/admin/customers/:id/payments` | `?page&limit` | `items[]{id,purpose,method,razorpayPaymentId,status,amountPaise,createdAt}`, `page, limit, total` | PASS |
| CustomerDetails | POST | `/api/admin/customers/:id/wallet` | `{ type, amountPaise, reason, idempotencyKey }` | `applied, balancePaise` | PASS |
| CustomerDetails | PATCH | `/api/admin/customers/:id/location` | `{ address, lat, lng }` | `id, address, lat, lng` | PASS |
| CustomerDetails | PATCH | `/api/admin/customers/:id/rider` | `{ riderId, lockAssignment }` | `id, assignedRiderId` | PASS |
| Riders | GET | `/api/admin/riders` | `?page&limit&search` | `items[]{id,name,phone,active,deliveredCount,notDeliveredCount,pendingToday,customerCount,activeSince}`, `page, limit, total` | PASS |
| Riders | POST | `/api/admin/riders` | `{ name, phone }` | `id, name, phone, active` | PASS |
| RiderDetails | GET | `/api/admin/riders/:id` | — | `id, name, phone, active, deliveredCount, notDeliveredCount, pendingToday, customerCount, activeSince, customers[]` | PASS |
| RiderDetails | PATCH | `/api/admin/riders/:id/route-order` | `{ customerIds }` | `updated` | PASS |
| Products | GET | `/api/admin/products` | — | `items[]{id,name,category,unit,pricePaise,active,allowOneTime,allowSubscription,subscriptionFrequencies,subscriptionPlanDays}` | PASS |
| ProductPage | GET | `/api/admin/products/:id` | — | `id, name, category, unit, pricePaise, description, imageUrl, active, allowOneTime, allowSubscription, subscriptionFrequencies, subscriptionPlanDays` | PASS |
| ProductPage | POST | `/api/admin/products` | product payload | `id, name, ...` | PASS |
| ProductPage | PATCH | `/api/admin/products/:id` | partial product payload | `id, name, ...` | PASS |
| Offers | GET | `/api/admin/offers` | `?page&limit&search&status` | `items[]{id,code,title,description,type,discountType,value,minAmountPaise,maxDiscountPaise,perCustomerLimit,active,startsAt,endsAt}` | PASS |
| OfferPage | GET | `/api/admin/offers/:id` | — | offer object | PASS |
| OfferPage | POST | `/api/admin/offers` | offer payload (IST ISO + paise) | offer object | PASS |
| OfferPage | PATCH | `/api/admin/offers/:id` | partial offer payload | offer object | PASS |
| Payments | GET | `/api/admin/payments` | `?page&limit&status` | `items[]{id,customerName,amountPaise,purpose,method,razorpayPaymentId,status,createdAt}`, `page, limit, total` | PASS |
| Subscriptions | GET | `/api/admin/subscriptions` | `?page&limit&search&status&frequency` | `items[]{id,customerName,productName,qty,frequency,planDays,pricePerDeliveryPaise,status}`, `page, limit, total` | PASS |
| Subscriptions | GET | `/api/admin/subscriptions/:id` | — | `id, items, schedule, pauseRange, skippedDates, nextDeliveryDate, perDeliveryPaise, perDayPaise, monthlyCostPaise, walletDaysOfCover` | PASS |
| Support | GET | `/api/admin/complaints` | `?role&status&page&limit` | `items[]{id,role,raisedBy,type,text,imageUrl,status,adminMessage,refundAmountPaise,createdAt,resolvedAt}`, `page, limit, total` | PASS |
| ComplaintDetails | GET | `/api/admin/complaints/:id` | — | complaint object | PASS |
| ComplaintDetails | POST | `/api/admin/complaints/:id/resolve` | `{ message, refundAmountPaise? }` | resolved complaint object | PASS |
| Configure | GET | `/api/admin/settings` | — | `{ orderCutoff, riderLockout }` | PASS |
| Configure | PATCH | `/api/admin/settings` | `{ orderCutoff, riderLockout }` | `{ orderCutoff, riderLockout }` | PASS |
