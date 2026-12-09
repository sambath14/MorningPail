import { assertSafeRequestUrl } from '../src/ApiClient/ApiClient';
import {
  ApiPaginatedSuccess,
  ApiSuccess,
  CartPreviewResponse,
  CheckoutVerifyResponse,
  HomeOffer,
  LoginResponse,
  NotificationItem,
  Product,
  RiderRouteResponse,
  ServerTimeResponse,
  StreakResponse,
  UserProfile,
  WalletResponse,
} from '../src/ApiClient/ApiTypes';

function assertKeys(obj: Record<string, unknown>, keys: string[]) {
  for (const k of keys) {
    expect(Object.prototype.hasOwnProperty.call(obj, k)).toBe(true);
  }
}

describe('MOBILE_API.md fixture contract & URL guard', () => {
  it('validates ServerTimeResponse fixture keys', () => {
    const raw: ApiSuccess<ServerTimeResponse> = JSON.parse(
      `{"success":true,"message":"Server time fetched","data":{"serverTime":"2026-12-09T17:20:00.000+05:30","timezone":"Asia/Kolkata"}}`,
    );
    expect(raw.success).toBe(true);
    assertKeys(raw.data as unknown as Record<string, unknown>, [
      'serverTime',
      'timezone',
    ]);
  });

  it('validates LoginResponse and UserProfile fixture keys', () => {
    const raw: ApiSuccess<LoginResponse> = JSON.parse(
      `{"success":true,"message":"Logged in successfully","data":{"token":"eyJhbG...","user":{"id":"b1a7...","role":"customer","name":"Test Mobile A","phone":"9999000011","email":null,"address":null,"lat":null,"lng":null,"deliveryInstructions":null,"locationConfirmed":false}}}`,
    );
    assertKeys(raw.data as unknown as Record<string, unknown>, [
      'token',
      'user',
    ]);
    assertKeys(raw.data.user as unknown as Record<string, unknown>, [
      'id',
      'role',
      'name',
      'phone',
      'email',
      'address',
      'lat',
      'lng',
      'deliveryInstructions',
      'locationConfirmed',
    ]);
  });

  it('validates CartPreviewResponse fixture keys', () => {
    const raw: ApiSuccess<CartPreviewResponse> = JSON.parse(
      `{"success":true,"message":"Cart preview calculated","data":{"lines":[{"type":"subscription","productId":"p1","productName":"Farm Fresh Cow Milk","productUnit":"500ml","qty":1,"deliveries":28,"frequency":"daily","planDays":28,"unitPricePaise":3200,"linePaise":89600,"effectiveFrom":"2026-12-10"}],"subscriptionTotalPaise":89600,"bonusPaise":0,"oneTimeTotalPaise":0,"payablePaise":89600,"walletCreditPaise":89600,"nudges":[]}}`,
    );
    assertKeys(raw.data as unknown as Record<string, unknown>, [
      'lines',
      'subscriptionTotalPaise',
      'bonusPaise',
      'oneTimeTotalPaise',
      'payablePaise',
      'walletCreditPaise',
      'nudges',
    ]);
    assertKeys(raw.data.lines[0] as unknown as Record<string, unknown>, [
      'type',
      'productId',
      'qty',
      'unitPricePaise',
      'linePaise',
      'effectiveFrom',
    ]);
  });

  it('validates WalletResponse, CheckoutVerifyResponse, HomeOffer, StreakResponse, and paginated list fixtures', () => {
    const wallet: ApiSuccess<WalletResponse> = JSON.parse(
      `{"success":true,"message":"Wallet fetched","data":{"balancePaise":89600,"reservedPaise":0,"availablePaise":89600,"updatedAt":"2026-12-09T11:50:12.345Z","lowBalance":{"isLow":false,"coveredDays":14,"suggestedAmountPaise":0}}}`,
    );
    assertKeys(wallet.data as unknown as Record<string, unknown>, [
      'balancePaise',
      'reservedPaise',
      'availablePaise',
      'updatedAt',
      'lowBalance',
    ]);

    const verify: ApiSuccess<CheckoutVerifyResponse> = JSON.parse(
      `{"success":true,"message":"Verified","data":{"status":"paid","walletCreditPaise":89600}}`,
    );
    assertKeys(verify.data as unknown as Record<string, unknown>, [
      'status',
      'walletCreditPaise',
    ]);

    const offers: HomeOffer[] = JSON.parse(
      `[{"id":"o1","title":"10% Off First Order","type":"subscription_discount","discountType":"percent","value":10,"displayText":"10% off on ₹100+ (up to ₹50)"}]`,
    );
    assertKeys(offers[0] as unknown as Record<string, unknown>, [
      'id',
      'title',
      'type',
      'discountType',
      'value',
      'displayText',
    ]);

    const streak: StreakResponse = JSON.parse(
      `{"current":0,"longest":0,"lastDeliveredDate":null,"milestones":[{"days":7,"title":"7-Day Morning Streak","bonusPaise":2000}]}`,
    );
    assertKeys(streak as unknown as Record<string, unknown>, [
      'current',
      'longest',
      'lastDeliveredDate',
      'milestones',
    ]);

    const paged: ApiPaginatedSuccess<NotificationItem> = JSON.parse(
      `{"success":true,"message":"ok","data":[{"id":"n1","title":"t","body":"b","type":"delivery","readAt":null,"createdAt":"2026-12-09T06:00:00Z"}],"page":1,"limit":20,"total":1}`,
    );
    assertKeys(paged as unknown as Record<string, unknown>, [
      'data',
      'page',
      'limit',
      'total',
    ]);

    const product: Product = JSON.parse(
      `{"id":"p1","name":"Cow Milk","category":"Milk","unit":"500 ml","pricePaise":6000,"description":null,"imageUrl":null,"active":true,"allowOneTime":true,"allowSubscription":true,"subscriptionFrequencies":["daily","alternate"],"subscriptionPlanDays":[7,14,28],"isFeatured":true}`,
    );
    assertKeys(product as unknown as Record<string, unknown>, [
      'id',
      'name',
      'category',
      'unit',
      'pricePaise',
      'allowOneTime',
      'allowSubscription',
      'subscriptionFrequencies',
      'subscriptionPlanDays',
      'isFeatured',
    ]);

    const route: RiderRouteResponse = JSON.parse(
      `{"date":"2026-12-09","lockoutTime":"07:00","serverTime":"2026-12-09T06:10:00+05:30","loadSummary":[{"productName":"Cow Milk","unit":"500 ml","totalQty":2}],"stops":[{"stopId":"s1","order":1,"status":"pending","deliveredAt":null,"notDeliveredReason":null,"customer":{"name":"Ananya","phone":"9999000011","address":"100 Indiranagar","lat":12.97,"lng":77.64,"instructions":null},"items":[{"productName":"Cow Milk","unit":"500 ml","qty":2,"source":"subscription"}]}]}`,
    );
    assertKeys(route as unknown as Record<string, unknown>, [
      'date',
      'lockoutTime',
      'serverTime',
      'loadSummary',
      'stops',
    ]);
    assertKeys(route.stops[0] as unknown as Record<string, unknown>, [
      'stopId',
      'order',
      'status',
      'customer',
      'items',
    ]);
    const userCheck: UserProfile = JSON.parse(
      `{"id":"u1","role":"customer","name":"A","phone":null,"email":null,"address":null,"lat":null,"lng":null,"deliveryInstructions":null,"locationConfirmed":false}`,
    );
    expect(userCheck.id).toBe('u1');
  });

  it('assertSafeRequestUrl throws in dev for malformed URLs and allows valid ones', () => {
    expect(() =>
      assertSafeRequestUrl('https://morningpail.onrender.com/api/products'),
    ).not.toThrow();
    expect(() =>
      assertSafeRequestUrl(
        'https://morningpail.onrender.com/api/customer/subscriptions/undefined',
      ),
    ).toThrow();
    expect(() =>
      assertSafeRequestUrl('https://morningpail.onrender.com/api/null'),
    ).toThrow();
    expect(() =>
      assertSafeRequestUrl('https://morningpail.onrender.com/api/[object Object]'),
    ).toThrow();
    expect(() =>
      assertSafeRequestUrl('https://morningpail.onrender.com/api//products'),
    ).toThrow();
  });
});
