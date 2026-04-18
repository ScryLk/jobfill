import { SettingsSchema, defaultSettings } from './schemas';
import type { Settings } from '@/types';

const STORAGE_KEY = 'settings';

export async function getSettings(): Promise<Settings> {
  const raw = await chrome.storage.local.get(STORAGE_KEY);
  const parsed = SettingsSchema.safeParse(raw[STORAGE_KEY]);
  return parsed.success ? parsed.data : defaultSettings();
}

export async function saveSettings(next: Settings): Promise<Settings> {
  const parsed = SettingsSchema.parse(next);
  await chrome.storage.local.set({ [STORAGE_KEY]: parsed });
  return parsed;
}

export async function patchSettings(patch: Partial<Settings>): Promise<Settings> {
  const current = await getSettings();
  return saveSettings({ ...current, ...patch });
}
