import * as settingsRepo from '../repositories/settings.repo';

export async function getSettings() {
  return settingsRepo.getAllSettings();
}

export async function updateSettings(updates: {
  order_cutoff_ist?: string;
  rider_lockout_ist?: string;
}) {
  if (updates.order_cutoff_ist !== undefined) {
    await settingsRepo.upsertSetting('order_cutoff_ist', updates.order_cutoff_ist);
  }
  if (updates.rider_lockout_ist !== undefined) {
    await settingsRepo.upsertSetting('rider_lockout_ist', updates.rider_lockout_ist);
  }
  return settingsRepo.getAllSettings();
}
