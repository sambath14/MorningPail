export type PlanFrequency = 'daily' | 'alternate' | 'weekdays';

/**
 * Counts the number of deliveries in a subscription plan.
 * - daily: planDays
 * - alternate: ceil(planDays / 2)
 * - weekdays: number of days in [1..planDays] matching ISO weekday (1=Mon .. 7=Sun)
 */
export const countDeliveries = (
  frequency: PlanFrequency,
  planDays: number,
  weekdays: number[] = [],
  startDate: Date = new Date(Date.now() + 86400000),
): number => {
  if (planDays <= 0) {
    return 0;
  }
  if (frequency === 'daily') {
    return planDays;
  }
  if (frequency === 'alternate') {
    return Math.ceil(planDays / 2);
  }
  if (frequency === 'weekdays') {
    if (!weekdays || weekdays.length === 0) {
      return 0;
    }
    const allowed = new Set(weekdays);
    let count = 0;
    for (let i = 0; i < planDays; i += 1) {
      const d = new Date(startDate.getTime() + i * 86400000);
      const jsDay = d.getDay(); // 0=Sun .. 6=Sat
      const isoDay = jsDay === 0 ? 7 : jsDay; // 1=Mon .. 7=Sun
      if (allowed.has(isoDay)) {
        count += 1;
      }
    }
    return count;
  }
  return planDays;
};

export const calculateLineTotalPaise = (
  unitPricePaise: number,
  qty: number,
  deliveries: number,
): number => {
  return Math.max(0, Math.round(unitPricePaise * qty * deliveries));
};

export const formatRupeesFromPaise = (paise: number): string => {
  const rupees = Math.round(paise / 100);
  return `₹${rupees.toLocaleString('en-IN')}`;
};
