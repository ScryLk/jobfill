import { z } from 'zod';
import { ApplicationHistorySchema } from './schemas';
import type { ApplicationHistory } from '@/types';

const STORAGE_KEY = 'history';
const HistoryArraySchema = z.array(ApplicationHistorySchema);

export async function getHistory(): Promise<ApplicationHistory[]> {
  const raw = await chrome.storage.local.get(STORAGE_KEY);
  const parsed = HistoryArraySchema.safeParse(raw[STORAGE_KEY] ?? []);
  return parsed.success ? parsed.data : [];
}

export async function appendHistory(entry: ApplicationHistory): Promise<void> {
  const current = await getHistory();
  const parsed = ApplicationHistorySchema.parse(entry);
  current.unshift(parsed);
  await chrome.storage.local.set({ [STORAGE_KEY]: current });
}

export async function clearHistory(): Promise<void> {
  await chrome.storage.local.remove(STORAGE_KEY);
}
