/**
 * Persistência do perfil do usuário em chrome.storage.local.
 * TUDO que entra/sai passa por Zod — nunca confiar em storage cru.
 */

import { nanoid } from 'nanoid';
import { z } from 'zod';
import { ProfileSchema } from './schemas';
import type { Profile } from '@/types';

const STORAGE_KEY = 'profile';

/** Estrutura vazia — usada quando o usuário abre options pela primeira vez. */
export function createEmptyProfile(): Profile {
  const now = new Date().toISOString();
  const draft: Profile = {
    id: crypto.randomUUID(),
    personal: {
      fullName: '',
      email: 'email@exemplo.com',
      phone: '',
      cpf: '',
      birthDate: '1990-01-01',
      nationality: 'Brasileira',
      address: {
        street: '',
        number: '',
        neighborhood: '',
        city: '',
        state: '',
        zip: '',
        country: 'Brasil',
      },
    },
    professional: {
      yearsOfExperience: 0,
      seniority: 'junior',
      salaryExpectationMin: 0,
      salaryExpectationMax: 0,
      salaryCurrency: 'BRL',
      availability: '30d',
      willingToRelocate: false,
      workModel: 'any',
      contractTypes: ['CLT'],
      pcd: { isPcd: false },
      travelAvailability: 'eventual',
    },
    experiences: [],
    education: [],
    languages: [],
    skills: [],
    certifications: [],
    customAnswers: [],
    documents: { cvs: [], coverLetterTemplates: [] },
    createdAt: now,
    updatedAt: now,
  };
  return draft;
}

export async function getProfile(): Promise<Profile | null> {
  const raw = await chrome.storage.local.get(STORAGE_KEY);
  const stored = raw[STORAGE_KEY];
  if (stored == null) return null;

  const parsed = ProfileSchema.safeParse(stored);
  if (!parsed.success) {
    // eslint-disable-next-line no-console
    console.warn('[JobFill] perfil corrompido no storage:', parsed.error.flatten());
    return null;
  }
  return parsed.data;
}

export async function saveProfile(profile: Profile): Promise<Profile> {
  const withTimestamp: Profile = {
    ...profile,
    updatedAt: new Date().toISOString(),
  };
  const parsed = ProfileSchema.parse(withTimestamp);
  await chrome.storage.local.set({ [STORAGE_KEY]: parsed });
  return parsed;
}

export async function patchProfile(patch: Partial<Profile>): Promise<Profile> {
  const current = (await getProfile()) ?? createEmptyProfile();
  const merged: Profile = { ...current, ...patch };
  return saveProfile(merged);
}

export async function clearProfile(): Promise<void> {
  await chrome.storage.local.remove(STORAGE_KEY);
}

// ========== Custom Answers CRUD ==========

export async function addCustomAnswer(input: {
  question: string;
  answer: string;
  tags?: string[];
}): Promise<Profile> {
  const current = (await getProfile()) ?? createEmptyProfile();
  const now = new Date().toISOString();
  const newAnswer = {
    id: nanoid(),
    question: input.question.trim(),
    answer: input.answer.trim(),
    tags: input.tags ?? [],
    createdAt: now,
    updatedAt: now,
    timesUsed: 0,
  };
  return saveProfile({
    ...current,
    customAnswers: [newAnswer, ...current.customAnswers],
  });
}

export async function updateCustomAnswer(
  id: string,
  patch: Partial<{ question: string; answer: string; tags: string[] }>,
): Promise<Profile> {
  const current = (await getProfile()) ?? createEmptyProfile();
  const now = new Date().toISOString();
  return saveProfile({
    ...current,
    customAnswers: current.customAnswers.map((a) =>
      a.id === id ? { ...a, ...patch, updatedAt: now } : a,
    ),
  });
}

export async function removeCustomAnswer(id: string): Promise<Profile> {
  const current = (await getProfile()) ?? createEmptyProfile();
  return saveProfile({
    ...current,
    customAnswers: current.customAnswers.filter((a) => a.id !== id),
  });
}

export async function bumpCustomAnswerUsage(id: string): Promise<void> {
  const current = await getProfile();
  if (!current) return;
  const next = {
    ...current,
    customAnswers: current.customAnswers.map((a) =>
      a.id === id ? { ...a, timesUsed: a.timesUsed + 1 } : a,
    ),
  };
  await saveProfile(next);
}

/** Helper pra adicionar item em uma coleção do perfil (experiências, educação, etc). */
export async function addCollectionItem<K extends keyof Profile>(
  key: K,
  item: Profile[K] extends Array<infer T> ? Omit<T, 'id'> & { id?: string } : never,
): Promise<Profile> {
  const current = (await getProfile()) ?? createEmptyProfile();
  const collection = current[key];
  if (!Array.isArray(collection)) {
    throw new Error(`profile.${String(key)} não é uma coleção`);
  }
  const withId = { ...(item as object), id: (item as { id?: string }).id ?? nanoid() };
  const next = {
    ...current,
    [key]: [...collection, withId],
  } as Profile;
  return saveProfile(next);
}

/** Observar mudanças (útil pro popup/options reagirem sem recarregar). */
export function onProfileChange(listener: (next: Profile | null) => void): () => void {
  const handler = (
    changes: { [key: string]: chrome.storage.StorageChange },
    area: chrome.storage.AreaName,
  ) => {
    if (area !== 'local' || !changes[STORAGE_KEY]) return;
    const parsed = ProfileSchema.safeParse(changes[STORAGE_KEY].newValue);
    listener(parsed.success ? parsed.data : null);
  };
  chrome.storage.onChanged.addListener(handler);
  return () => chrome.storage.onChanged.removeListener(handler);
}

/** Helper pro front: retorna erros de validação em formato `path[] -> mensagem`. */
export function validateProfileDraft(
  draft: unknown,
): { ok: true; data: Profile } | { ok: false; errors: z.ZodIssue[] } {
  const parsed = ProfileSchema.safeParse(draft);
  if (parsed.success) return { ok: true, data: parsed.data };
  return { ok: false, errors: parsed.error.issues };
}
