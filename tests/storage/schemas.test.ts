import { describe, it, expect } from 'vitest';
import { ProfileSchema, SettingsSchema, defaultSettings } from '@/storage/schemas';
import { createEmptyProfile } from '@/storage/profile-store';

describe('schemas', () => {
  it('Settings aceita objeto vazio via defaults', () => {
    const parsed = SettingsSchema.safeParse({});
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.ai.provider).toBe('none');
  });

  it('defaultSettings retorna instância válida', () => {
    const s = defaultSettings();
    expect(s.behavior.autoFillThreshold).toBe(0.8);
  });

  it('createEmptyProfile é válido (campos vazios aceitos como rascunho)', () => {
    const empty = createEmptyProfile();
    const parsed = ProfileSchema.safeParse(empty);
    expect(parsed.success).toBe(true);
  });

  it('ProfileSchema aceita perfil preenchido', () => {
    const empty = createEmptyProfile();
    const filled = {
      ...empty,
      personal: {
        ...empty.personal,
        fullName: 'Fulano da Silva',
        phone: '(11) 98765-4321',
        cpf: '123.456.789-00',
        address: {
          ...empty.personal.address,
          street: 'Av. Paulista',
          number: '1000',
          neighborhood: 'Bela Vista',
          city: 'São Paulo',
          state: 'SP',
          zip: '01310-100',
        },
      },
    };
    const parsed = ProfileSchema.safeParse(filled);
    expect(parsed.success).toBe(true);
  });

  it('WorkExperience deriva current=true quando endDate ausente', () => {
    const empty = createEmptyProfile();
    const withExp = {
      ...empty,
      experiences: [
        {
          id: 'exp-1',
          company: 'Acme',
          role: 'Engineer',
          startDate: '2022-01-01',
          current: false, // inconsistente — transform deve corrigir
          description: '',
          achievements: [],
        },
      ],
    };
    const parsed = ProfileSchema.parse(withExp);
    expect(parsed.experiences[0].current).toBe(true);
  });

  it('ProfileSchema aceita ids não-UUID (nanoid)', () => {
    const empty = createEmptyProfile();
    const withNanoid = {
      ...empty,
      experiences: [
        {
          id: 'V1StGXR8_Z5jdHi6B-myT',
          company: 'Acme',
          role: 'Engineer',
          startDate: '2022-01-01',
          current: true,
          description: '',
          achievements: [],
        },
      ],
    };
    const parsed = ProfileSchema.safeParse(withNanoid);
    expect(parsed.success).toBe(true);
  });
});
