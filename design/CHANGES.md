# MorningPail: design and flow changes (v2)

Second design pass. Screens are in `design/stitch-v2/<screen>/`.
Where `stitch-v2` and `stitch` differ, **stitch-v2 wins**. Behavior, numbers and
field names follow this file and `docs/API.md`. If something here conflicts with
existing code, change the code. If you think this file is wrong, say so in
`docs/API_REQUESTS.md` instead of silently deviating.

## Core rule

A SUBSCRIPTION amount is paid once, added to the customer's wallet and deducted
after each delivery. ONE-TIME items are paid directly through Razorpay and never
touch the wallet.

Sample numbers used in every design:

- Cow Milk 500 ml: Rs 60
- 4 weeks daily = 28 deliveries x Rs 60 = Rs 1,680
- 2 weeks alternate = 7 deliveries x Rs 60 = Rs 420
- Paneer 200 g: Rs 90, one-time only

Alternate days means every other day from the start date, so
deliveries = ceil(plan days / 2). "Chosen weekdays" is the third frequency.

## Screen map (suggested file paths)

| Stitch screen | App | File |
|---|---|---|
| crm_products | CRM | `src/screens/Products/Products.tsx` |
| crm_product_page | CRM | `src/screens/ProductPage/ProductPage.tsx` (Add, View, Edit) |
| crm_offers | CRM | `src/screens/Offers/Offers.tsx` |
| crm_offer_page | CRM | `src/screens/OfferPage/OfferPage.tsx` (Add, Edit) |
| consumer_product_details | Mobile | `src/Screens/Consumer/ProductDetails/ProductDetails.tsx` |
| consumer_cart | Mobile | `src/Screens/Consumer/Cart/Cart.tsx` |
| consumer_payment_success | Mobile | bottom sheet inside Cart.tsx |
| consumer_payment_failed | Mobile | bottom sheet inside Cart.tsx |
| consumer_home, consumer_wallet, consumer_subscriptions, consumer_skip_pause | Mobile | existing screens, updated |
| rider_location_permission | Mobile | `src/Screens/Rider/LocationPermission/LocationPermission.tsx` |
| rider_route_home | Mobile | `src/Screens/Rider/Route/Route.tsx` |
| rider_stop_details | Mobile | `src/Screens/Rider/StopDetails/StopDetails.tsx` |
| rider_photo_confirm | Mobile | `src/Screens/Rider/PhotoConfirm/PhotoConfirm.tsx` |
| consumer_subscribe_setup | Mobile | **DELETED**. Remove the screen and its route. |

One file per screen with state, handlers, JSX and styles together. Only shared
logic moves out (ApiClient, hooks, utils, shared components).

---

## A. Admin CRM (web, 1440 px)

### A1. Products list

- Remove the add/edit modal.
- Columns: name, unit, price, "One-time" badge, "Subscription" badge, plans
  summary (for example "Daily, Alternate | 1w, 2w, 4w"), active toggle.
- Row click opens the Product page in View mode (`#/products/:id`).
- "Add product" opens the same page in Add mode (`#/products/new`).

### A2. Product page (one page, three modes)

- Routes: `#/products/new`, `#/products/:id` (view, read only with an Edit
  button), `#/products/:id/edit`.
- Add and Edit have Cancel and Save product buttons.
- Card "Basic details": name, category (Milk, Curd & Paneer, Ghee & Butter),
  unit, price in Rs, description, image URL with preview, Active switch.
- Card "Availability": switch "Available for one-time purchase" and switch
  "Available for subscription".
- When Subscription is on, card "Subscription options":
  - "Delivery frequency customers can choose": Daily, Alternate days,
    Chosen weekdays (checkboxes)
  - "Plan duration customers can choose": 1 week, 2 weeks, 4 weeks, 30 days
    (multi-select chips)
  - Error text: "Choose at least one frequency and one duration"
- "Customer preview" card: mini product card with Buy once | Subscribe tabs and
  the selected chips. When Subscription is off, hide the options card and show
  Buy once only.
- Behavior: price is typed in Rs and sent as paise. At least one of one-time or
  subscription must be on. Show field errors returned by the API.

### A3. Offers list

- Keep the list. Add a Discount column showing "5%" or "Rs 100".
- Row click opens the Offer page. "Create offer" opens the same page. No modal.

### A4. Offer page (one page, Add and Edit)

- Routes: `#/offers/new`, `#/offers/:id/edit`. Buttons: Cancel, Save offer.
- Card "Offer details": name, description shown in the app, type dropdown
  (Recharge bonus, Subscription discount, Trial price, Free days).
- Card "Discount" changes with the type:
  - Recharge bonus and Subscription discount: segmented control
    Percentage | Flat amount (Rs), value with % or Rs suffix, "Maximum discount"
    (Percentage only), "Minimum amount".
  - Trial price: "Number of days", "Price per delivery (Rs)".
  - Free days: "Free days", "On plans of (days)".
- Card "Eligibility and limits": eligibility (All customers, New customers only,
  Existing customers only), start and end date-time, per-customer usage limit,
  total usage limit (optional), Active switch, status chip
  (Scheduled, Active, Expired).
- Card "Customer preview": how the offer reads in the app banner, cart nudge and
  wallet line, for example "5% bonus on Rs 2,000+ (up to Rs 200)" or
  "Rs 100 bonus on Rs 2,000+".
- Edit mode adds a Usage card: times used, total discount given.
- Behavior: Rs inputs convert to paise on submit and back for display. End date
  must be after start date.

---

## B. Consumer app (mobile, 390 x 844)

### B1. Removed

Delete the "Subscribe setup" screen and any separate payment summary screen.

### B2. Product details (three variants)

- **Subscribable product, "Buy once" tab:** image, name, unit, price, quantity
  stepper, "Delivery: tomorrow" line, total, Add to cart.
- **Same product, "Subscribe" tab:**
  - "How often?" chips show ONLY the frequencies the admin enabled. If Chosen
    weekdays is picked, show weekday chips M T W T F S S.
  - "For how long?" chips show ONLY the durations the admin enabled.
  - Quantity stepper.
  - Info line: "Starts tomorrow. Orders after 8:00 PM start the day after."
  - Summary card: "28 deliveries x Rs 60 = Rs 1,680", offer line
    "+Rs 100 bonus credit", note "Added to your wallet and deducted after each
    delivery".
  - Add to cart.
- **One-time-only product (Paneer):** no tabs, label "One-time purchase only".
- Tabs and chips come from the product fields, never hardcoded.

### B3. Home

- Product cards show a small "Subscribe" chip when the product is subscribable.
- Offer banners use the server's `displayText` (percentage or flat, as the admin
  set it).

### B4. Cart

- Address strip at the top: "Deliver to: Home, Indiranagar" with a Change link.
  Missing-location variant: "Add your delivery location to continue", with Pay
  disabled.
- Section "Subscriptions": product, frequency, duration, quantity stepper,
  "28 deliveries x Rs 60", line total, remove.
- Section "One-time items": product, quantity stepper, total, remove.
- Offer nudge card, for example "Add Rs 200 more to get a 5% bonus".
- Bill details:
  - Subscription amount Rs 1,680 (added to wallet)
  - Bonus credit +Rs 100
  - One-time items Rs 90 (paid directly)
  - To pay Rs 1,770
  - Wallet will receive Rs 1,780
- Sticky "Pay Rs 1,770" button. It opens Razorpay directly, with no extra screen.
- States: filled, empty, missing location.
- Totals are calculated locally for instant updates and verified by the server
  (`/cart/preview`, debounced). The server amount is the one charged.

### B5. Payment result

- Processing overlay: "Confirming your payment".
- Success sheet: "Payment successful. Wallet credited Rs 1,780" with a
  View subscriptions button.
- Failure sheet with Retry.
- Handle: user cancel (no message needed), 409 price changed (refresh totals and
  ask to confirm), 422 location required (go to Profile), app reopened
  mid-payment (check `/checkout/status/:paymentId`).

### B6. Wallet recharge and nudges

Recharge sheet and cart nudge show the bonus as "+5% bonus (Rs 100)" or
"+Rs 100 bonus", using the server's `displayText`.

---

## C. Rider app (mobile, dark theme)

### C1. Location permission

- Screen: icon, "Allow location access", text "We record your location when you
  mark a delivery. Used only while you are on a route.", buttons "Allow location"
  and "Not now".
- Variants: permission denied (button "Open settings"); red GPS-off banner
  "Location is off. Turn it on to record delivery locations" with a Turn on
  button on the Route and Stop screens.
- Ask at the first route open.

### C2. Route home

- NO "Sync now" button. Sync is automatic.
- The sync chip is display only: "All synced" (green), "Offline, 3 saved"
  (amber), "Uploading 2 of 3" (blue).
- Offline banner: "No internet. Deliveries are saved on this phone and upload
  automatically." No buttons.
- Completed cards show the time, "Location recorded" and a small sync icon
  (clock = waiting, tick = uploaded).

### C3. Stop details

- Row "Location: Ready" (green), "Locating..." or "Off".
- Delivered opens the camera only (no gallery). Capture, preview with Retake or
  Use photo, then the action is saved.

### C4. Photo confirm

A chip shows the captured coordinates and time.

### C5. Auto sync (behavior)

- Every action goes through the MMKV queue, even when online.
- Flush the queue immediately when NetInfo reports a connection, when the app
  returns to the foreground, and every 30 seconds while anything is pending.
- One request per action. Remove an action only after the server answers
  accepted, duplicate or rejected. Show the reason for a rejection.
- A 401 must never clear the queue. Block logout while the queue is not empty.
- True background sync (app closed) is optional and OS-controlled. Foreground
  auto sync is the required part.

---

## D. Core flows (every screen in these must exist and use consistent labels)

1. Admin marks Cow Milk subscribable (Daily, Alternate; 1w, 2w, 4w). The
   consumer's Subscribe tab shows exactly those chips.
2. Consumer: Home, Product, Subscribe (Daily, 4 weeks, qty 1), Add to cart,
   Cart, Pay, Success. Subscriptions shows it and Wallet shows Rs 1,680.
3. Consumer: Home, Skip tomorrow, confirmation with the 8:00 PM rule.
4. Rider: Route, Stop, Delivered, camera, confirm, chip "Offline, 1 saved",
   then chip "All synced".
5. Admin creates a percentage offer. It appears in the consumer slider and the
   cart nudge.

## E. Done means

- **CRM:** product and offer pages work in all modes against the real API, no
  modals left, the Puppeteer action script passes.
- **Consumer:** no SubscribeSetup, Buy once | Subscribe tabs come from product
  data, cart pays directly through Razorpay, success and failure sheets work.
- **Rider:** permission flow works, location is sent with each delivery, no sync
  button, airplane-mode test passes with no duplicates.
- `tsc` and the tests pass in every app you touched.
