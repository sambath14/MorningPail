import * as settingsRepo from '../repositories/settings.repo';

export async function getSettings() {
  const raw = await settingsRepo.getAllSettings();
  const orderCutoff = raw.order_cutoff_ist ?? '20:00';
  const riderLockout = raw.rider_lockout_ist ?? '10:00';
  const riderStartTime = raw.rider_start_time_ist ?? '05:00';
  return {
    orderCutoff,
    riderLockout,
    orderCutoffTimeIst: orderCutoff,
    riderLockoutTimeIst: riderLockout,
    riderStartTimeIst: riderStartTime,
  };
}

export async function updateSettings(updates: {
  order_cutoff_ist?: string;
  rider_lockout_ist?: string;
  rider_start_time_ist?: string;
}) {
  if (updates.order_cutoff_ist !== undefined) {
    await settingsRepo.upsertSetting('order_cutoff_ist', updates.order_cutoff_ist);
  }
  if (updates.rider_lockout_ist !== undefined) {
    await settingsRepo.upsertSetting('rider_lockout_ist', updates.rider_lockout_ist);
  }
  if (updates.rider_start_time_ist !== undefined) {
    await settingsRepo.upsertSetting('rider_start_time_ist', updates.rider_start_time_ist);
  }
  return getSettings();
}
