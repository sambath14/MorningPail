import {
  calculateLineTotalPaise,
  countDeliveries,
  formatRupeesFromPaise,
} from '../src/Screens/Utils/Pricing';

describe('Pricing helpers', () => {
  it('calculates 7 days alternate = 4 deliveries', () => {
    expect(countDeliveries('alternate', 7)).toBe(4);
  });

  it('calculates 28 days daily = 28 deliveries', () => {
    expect(countDeliveries('daily', 28)).toBe(28);
  });

  it('calculates 14 days alternate = 7 deliveries', () => {
    expect(countDeliveries('alternate', 14)).toBe(7);
  });

  it('calculates weekdays deliveries accurately for a 7-day span', () => {
    // Mon(1), Wed(3), Fri(5) across any 7 consecutive days = 3 deliveries
    const monday = new Date('2026-12-07T06:00:00+05:30');
    expect(countDeliveries('weekdays', 7, [1, 3, 5], monday)).toBe(3);
  });

  it('computes line total in paise and formats rupees', () => {
    const deliveries = countDeliveries('daily', 28);
    const totalPaise = calculateLineTotalPaise(6000, 1, deliveries);
    expect(totalPaise).toBe(168000);
    expect(formatRupeesFromPaise(totalPaise)).toBe('₹1,680');
  });
});
