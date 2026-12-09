const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function toISTDate(date: Date = new Date()): Date {
  return new Date(date.getTime() + IST_OFFSET_MS);
}

export function getISTDateString(date: Date = new Date()): string {
  const ist = toISTDate(date);
  return ist.toISOString().slice(0, 10);
}

export function getISTTimeString(date: Date = new Date()): string {
  const ist = toISTDate(date);
  return ist.toISOString().slice(11, 16);
}

export function getISTIsoString(date: Date = new Date()): string {
  const ist = toISTDate(date);
  return ist.toISOString().replace('Z', '+05:30');
}

export function addDaysIST(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function getDayOfWeekIST(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sun, 6 = Sat
}

export function daysBetweenIST(startDateStr: string, endDateStr: string): number {
  const [sy, sm, sd] = startDateStr.split('-').map(Number);
  const [ey, em, ed] = endDateStr.split('-').map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  return Math.round((endMs - startMs) / (24 * 60 * 60 * 1000));
}

export function isAfterCutoffIST(cutoffHHMM: string, now: Date = new Date()): boolean {
  const currentHHMM = getISTTimeString(now);
  return currentHHMM >= cutoffHHMM;
}
