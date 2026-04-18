import { describe, it, expect, beforeEach } from 'vitest';
import {
  addCustomAnswer,
  bumpCustomAnswerUsage,
  getProfile,
  removeCustomAnswer,
  saveProfile,
  updateCustomAnswer,
  createEmptyProfile,
} from '@/storage/profile-store';

function installStorageMock() {
  const store = new Map<string, unknown>();
  const api = {
    async get(keys?: string | string[] | null) {
      if (keys == null) return Object.fromEntries(store.entries());
      if (typeof keys === 'string')
        return store.has(keys) ? { [keys]: store.get(keys) } : {};
      const out: Record<string, unknown> = {};
      for (const k of keys) if (store.has(k)) out[k] = store.get(k);
      return out;
    },
    async set(items: Record<string, unknown>) {
      for (const [k, v] of Object.entries(items)) store.set(k, v);
    },
    async remove(keys: string | string[]) {
      const arr = Array.isArray(keys) ? keys : [keys];
      for (const k of arr) store.delete(k);
    },
    onChanged: { addListener() {}, removeListener() {} },
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any).chrome = {
    storage: { local: api, onChanged: { addListener() {}, removeListener() {} } },
  };
  return store;
}

async function seedProfile() {
  const empty = createEmptyProfile();
  const filled = {
    ...empty,
    personal: {
      ...empty.personal,
      fullName: 'Fulano',
      email: 'x@y.com',
      phone: '11999',
      cpf: '123',
    },
  };
  await saveProfile(filled);
}

describe('Custom Answers CRUD', () => {
  beforeEach(() => {
    installStorageMock();
  });

  it('addCustomAnswer adiciona com id único + timestamps', async () => {
    await seedProfile();
    const profile = await addCustomAnswer({
      question: 'Por que você?',
      answer: 'Sou demais.',
      tags: ['motivação'],
    });
    expect(profile.customAnswers).toHaveLength(1);
    expect(profile.customAnswers[0].id).toBeTruthy();
    expect(profile.customAnswers[0].question).toBe('Por que você?');
    expect(profile.customAnswers[0].tags).toEqual(['motivação']);
    expect(profile.customAnswers[0].timesUsed).toBe(0);
    expect(profile.customAnswers[0].createdAt).toBeTruthy();
  });

  it('updateCustomAnswer mescla patch + atualiza updatedAt', async () => {
    await seedProfile();
    const p1 = await addCustomAnswer({ question: 'Q1', answer: 'A1' });
    const id = p1.customAnswers[0].id;
    const before = p1.customAnswers[0].updatedAt;
    await new Promise((r) => setTimeout(r, 10));
    const p2 = await updateCustomAnswer(id, { answer: 'A1 refinada', tags: ['x'] });
    const updated = p2.customAnswers[0];
    expect(updated.answer).toBe('A1 refinada');
    expect(updated.tags).toEqual(['x']);
    expect(updated.question).toBe('Q1');
    expect(updated.updatedAt).not.toBe(before);
  });

  it('removeCustomAnswer apaga por id', async () => {
    await seedProfile();
    const p1 = await addCustomAnswer({ question: 'Q1', answer: 'A1' });
    const id = p1.customAnswers[0].id;
    await addCustomAnswer({ question: 'Q2', answer: 'A2' });
    const p3 = await removeCustomAnswer(id);
    expect(p3.customAnswers).toHaveLength(1);
    expect(p3.customAnswers[0].question).toBe('Q2');
  });

  it('bumpCustomAnswerUsage incrementa timesUsed', async () => {
    await seedProfile();
    const p1 = await addCustomAnswer({ question: 'Q1', answer: 'A1' });
    const id = p1.customAnswers[0].id;
    await bumpCustomAnswerUsage(id);
    await bumpCustomAnswerUsage(id);
    const p = await getProfile();
    expect(p?.customAnswers[0].timesUsed).toBe(2);
  });

  it('adiciona no topo (ordem mais recente primeiro)', async () => {
    await seedProfile();
    await addCustomAnswer({ question: 'Primeira', answer: 'A1' });
    await addCustomAnswer({ question: 'Segunda', answer: 'A2' });
    const p = await getProfile();
    expect(p?.customAnswers[0].question).toBe('Segunda');
    expect(p?.customAnswers[1].question).toBe('Primeira');
  });
});
