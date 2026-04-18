import { useEffect, useState, type FC } from 'react';
import { nanoid } from 'nanoid';
import {
  createEmptyProfile,
  getProfile,
  onProfileChange,
  saveProfile,
  validateProfileDraft,
} from '@/storage/profile-store';
import type {
  Certification,
  Education,
  Language,
  Profile,
  WorkExperience,
} from '@/types';
import { CheckboxField, TextAreaField, TextField } from '../components/Field';
import { Dropdown } from '../components/Dropdown';
import { SectionCard } from '../components/SectionCard';
import { IconFileText, IconPlus, IconTrash } from '../components/Icons';
import { ImportModal } from '../review/ImportModal';

// ===== Sub-tabs =====

export type ProfileSubTab = 'pessoais' | 'profissional' | 'formacao' | 'preferencias';

export const profileSubTabs: { key: ProfileSubTab; label: string }[] = [
  { key: 'pessoais', label: 'Dados Pessoais' },
  { key: 'profissional', label: 'Profissional' },
  { key: 'formacao', label: 'Formação' },
  { key: 'preferencias', label: 'Preferências' },
];

// ===== Opções reutilizáveis =====

const seniorityOptions = [
  { value: 'estagio', label: 'Estágio' },
  { value: 'junior', label: 'Júnior' },
  { value: 'pleno', label: 'Pleno' },
  { value: 'senior', label: 'Sênior' },
  { value: 'staff', label: 'Staff' },
  { value: 'principal', label: 'Principal' },
];

const availabilityOptions = [
  { value: 'imediata', label: 'Imediata' },
  { value: '15d', label: '15 dias' },
  { value: '30d', label: '30 dias' },
  { value: '60d', label: '60 dias' },
  { value: '90d', label: '90 dias' },
];

const workModelOptions = [
  { value: 'remote', label: 'Remoto' },
  { value: 'hybrid', label: 'Híbrido' },
  { value: 'onsite', label: 'Presencial' },
  { value: 'any', label: 'Qualquer' },
];

const currencyOptions = [
  { value: 'BRL', label: 'BRL (R$)' },
  { value: 'USD', label: 'USD ($)' },
  { value: 'EUR', label: 'EUR (€)' },
  { value: 'GBP', label: 'GBP (£)' },
];

const genderOptions = [
  { value: '', label: 'Prefiro não informar' },
  { value: 'feminino', label: 'Feminino', hint: 'ela/dela' },
  { value: 'masculino', label: 'Masculino', hint: 'ele/dele' },
  { value: 'nao-binario', label: 'Não-binário', hint: 'elu/delu' },
  { value: 'outro', label: 'Outro' },
];

const travelOptions = [
  { value: 'nunca', label: 'Não posso viajar' },
  { value: 'eventual', label: 'Eventualmente' },
  { value: 'frequente', label: 'Frequentemente' },
];

const languageLevels = [
  { value: 'basico', label: 'Básico' },
  { value: 'intermediario', label: 'Intermediário' },
  { value: 'avancado', label: 'Avançado' },
  { value: 'fluente', label: 'Fluente' },
  { value: 'nativo', label: 'Nativo' },
];

const contractTypes = ['CLT', 'PJ', 'Estagio', 'Temporario', 'Freelancer'] as const;

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

// ===== Tipos =====

type ErrorMap = Record<string, string>;
type Mutator = (next: (d: Profile) => Profile) => void;

interface TabProps {
  profile: Profile;
  update: Mutator;
  errors: ErrorMap;
}

interface Props {
  subTab: ProfileSubTab;
  onSubTabChange(next: ProfileSubTab): void;
}

// ===== Página =====

export const ProfilePage: FC<Props> = ({ subTab, onSubTabChange }) => {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [saved, setSaved] = useState<Profile | null>(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<ErrorMap>({});
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const loaded = await getProfile();
      if (cancelled) return;
      const initial = loaded ?? createEmptyProfile();
      setProfile(initial);
      setSaved(initial);
    })();
    // Sincroniza quando o storage muda fora da página (ex: após aplicar
    // uma importação via ReviewScreen).
    const off = onProfileChange((next) => {
      if (!next) return;
      setProfile(next);
      setSaved(next);
      setErrors({});
    });
    return () => {
      cancelled = true;
      off();
    };
  }, []);

  if (!profile) {
    return (
      <div className="jf-section-card">
        <p className="jf-section-desc">Carregando perfil…</p>
      </div>
    );
  }

  const update: Mutator = (mutator) => setProfile((prev) => (prev ? mutator(prev) : prev));

  const dirty = saved !== null && JSON.stringify(saved) !== JSON.stringify(profile);

  async function handleSave() {
    if (!profile) return;
    setSaving(true);
    setErrors({});
    const result = validateProfileDraft(profile);
    if (!result.ok) {
      const map: ErrorMap = {};
      for (const issue of result.errors) map[issue.path.join('.')] = issue.message;
      setErrors(map);
      setSaving(false);
      return;
    }
    try {
      const persisted = await saveProfile(result.data);
      setProfile(persisted);
      setSaved(persisted);
      setSavedAt(new Date().toLocaleTimeString('pt-BR'));
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    if (saved) setProfile(saved);
    setErrors({});
  }

  const currentSub = profileSubTabs.find((t) => t.key === subTab)?.label ?? 'Dados Pessoais';

  return (
    <div className="flex flex-1 flex-col">
      <div className="jf-page-header">
        <nav className="jf-breadcrumb" aria-label="Breadcrumb">
          <span>Perfil</span>
          <span aria-hidden>›</span>
          <span className="jf-breadcrumb-current">{currentSub}</span>
        </nav>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="jf-btn jf-btn-secondary jf-btn-sm"
            onClick={() => setImportOpen(true)}
          >
            <IconFileText />
            Importar perfil
          </button>
        </div>
      </div>

      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} />

      <p className="jf-page-intro">
        <strong>Seu perfil.</strong> Esses dados são usados para preencher formulários
        automaticamente. Tudo fica neste navegador.
      </p>

      <div
        className="jf-tabs jf-tabs-spacing"
        role="tablist"
        aria-label="Seções do perfil"
      >
        {profileSubTabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`profile-tab-${t.key}`}
            aria-controls={`profile-panel-${t.key}`}
            aria-selected={subTab === t.key}
            tabIndex={subTab === t.key ? 0 : -1}
            onClick={() => onSubTabChange(t.key)}
            className={`jf-tab ${subTab === t.key ? 'is-active' : ''}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {Object.keys(errors).length > 0 && (
        <div
          role="alert"
          className="mb-5 rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
        >
          {Object.keys(errors).length} campo(s) com erro. Corrija antes de salvar.
        </div>
      )}

      <div
        role="tabpanel"
        id={`profile-panel-${subTab}`}
        aria-labelledby={`profile-tab-${subTab}`}
        className="jf-grid-2 mb-8"
      >
        {subTab === 'pessoais' && (
          <DadosPessoaisTab profile={profile} update={update} errors={errors} />
        )}
        {subTab === 'profissional' && (
          <ProfissionalTab profile={profile} update={update} errors={errors} />
        )}
        {subTab === 'formacao' && (
          <FormacaoTab profile={profile} update={update} errors={errors} />
        )}
        {subTab === 'preferencias' && (
          <PreferenciasTab profile={profile} update={update} errors={errors} />
        )}
      </div>

      <div className="jf-action-bar">
        {savedAt && <span className="text-xs text-ink-tertiary">Salvo às {savedAt}</span>}
        <button
          type="button"
          onClick={handleCancel}
          disabled={!dirty || saving}
          className="jf-btn jf-btn-secondary"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !dirty}
          className="jf-btn jf-btn-primary"
        >
          {saving ? 'Salvando…' : 'Salvar'}
        </button>
      </div>
    </div>
  );
};

// ================== Sub-tabs ==================

const DadosPessoaisTab: FC<TabProps> = ({ profile, update, errors }) => {
  const err = (p: string) => errors[p];
  return (
    <>
      <SectionCard title="Identidade" description="Como você é chamado e dados básicos.">
        <div className="jf-field-grid">
          <TextField
            full
            label="Nome completo"
            value={profile.personal.fullName}
            onChange={(e) =>
              update((d) => ({ ...d, personal: { ...d.personal, fullName: e.target.value } }))
            }
            error={err('personal.fullName')}
          />
          <TextField
            label="Nome preferido"
            value={profile.personal.preferredName ?? ''}
            onChange={(e) =>
              update((d) => ({
                ...d,
                personal: { ...d.personal, preferredName: e.target.value || undefined },
              }))
            }
          />
          <TextField
            label="Data de nascimento"
            type="date"
            value={profile.personal.birthDate}
            onChange={(e) =>
              update((d) => ({ ...d, personal: { ...d.personal, birthDate: e.target.value } }))
            }
            error={err('personal.birthDate')}
          />
          <Dropdown
            full
            label="Gênero"
            value={profile.personal.gender ?? ''}
            onChange={(next) =>
              update((d) => ({
                ...d,
                personal: {
                  ...d.personal,
                  gender: (next || undefined) as Profile['personal']['gender'],
                },
              }))
            }
            options={genderOptions}
          />
        </div>
      </SectionCard>

      <SectionCard title="Contato" description="Por onde empresas falam com você.">
        <div className="jf-field-grid-single">
          <TextField
            label="E-mail"
            type="email"
            value={profile.personal.email}
            onChange={(e) =>
              update((d) => ({ ...d, personal: { ...d.personal, email: e.target.value } }))
            }
            error={err('personal.email')}
          />
          <TextField
            label="Telefone"
            type="tel"
            value={profile.personal.phone}
            onChange={(e) =>
              update((d) => ({ ...d, personal: { ...d.personal, phone: e.target.value } }))
            }
            error={err('personal.phone')}
          />
          <TextField
            label="Telefone alternativo"
            type="tel"
            value={profile.personal.alternatePhone ?? ''}
            hint="Opcional — útil para recrutadores que insistem por WhatsApp."
            onChange={(e) =>
              update((d) => ({
                ...d,
                personal: {
                  ...d.personal,
                  alternatePhone: e.target.value || undefined,
                },
              }))
            }
          />
        </div>
      </SectionCard>

      <SectionCard title="Documentos" description="CPF, RG e nacionalidade.">
        <div className="jf-field-grid">
          <TextField
            label="CPF"
            placeholder="000.000.000-00"
            value={profile.personal.cpf}
            onChange={(e) =>
              update((d) => ({ ...d, personal: { ...d.personal, cpf: e.target.value } }))
            }
            error={err('personal.cpf')}
          />
          <TextField
            label="RG"
            value={profile.personal.rg ?? ''}
            onChange={(e) =>
              update((d) => ({
                ...d,
                personal: { ...d.personal, rg: e.target.value || undefined },
              }))
            }
          />
          <TextField
            full
            label="Nacionalidade"
            value={profile.personal.nationality}
            onChange={(e) =>
              update((d) => ({
                ...d,
                personal: { ...d.personal, nationality: e.target.value },
              }))
            }
          />
        </div>
      </SectionCard>

      <SectionCard
        title="Links"
        description="Seus perfis online. A gente detecta automaticamente."
      >
        <div className="jf-field-grid-single">
          <TextField
            label="LinkedIn"
            type="url"
            placeholder="linkedin.com/in/seu-usuario"
            value={profile.personal.linkedIn ?? ''}
            onChange={(e) =>
              update((d) => ({
                ...d,
                personal: { ...d.personal, linkedIn: e.target.value || undefined },
              }))
            }
            error={err('personal.linkedIn')}
          />
          <TextField
            label="GitHub"
            type="url"
            placeholder="github.com/seu-usuario"
            value={profile.personal.github ?? ''}
            onChange={(e) =>
              update((d) => ({
                ...d,
                personal: { ...d.personal, github: e.target.value || undefined },
              }))
            }
            error={err('personal.github')}
          />
          <TextField
            label="Portfolio"
            type="url"
            value={profile.personal.portfolio ?? ''}
            onChange={(e) =>
              update((d) => ({
                ...d,
                personal: { ...d.personal, portfolio: e.target.value || undefined },
              }))
            }
            error={err('personal.portfolio')}
          />
          <TextField
            label="Site pessoal"
            type="url"
            value={profile.personal.website ?? ''}
            onChange={(e) =>
              update((d) => ({
                ...d,
                personal: { ...d.personal, website: e.target.value || undefined },
              }))
            }
            error={err('personal.website')}
          />
        </div>
      </SectionCard>

      <SectionCard full title="Endereço" description="Onde você mora hoje.">
        <div className="grid grid-cols-6 gap-3">
          <div className="col-span-4">
            <TextField
              label="Logradouro"
              value={profile.personal.address.street}
              onChange={(e) =>
                update((d) => ({
                  ...d,
                  personal: {
                    ...d.personal,
                    address: { ...d.personal.address, street: e.target.value },
                  },
                }))
              }
              error={err('personal.address.street')}
            />
          </div>
          <div className="col-span-1">
            <TextField
              label="Número"
              value={profile.personal.address.number}
              onChange={(e) =>
                update((d) => ({
                  ...d,
                  personal: {
                    ...d.personal,
                    address: { ...d.personal.address, number: e.target.value },
                  },
                }))
              }
              error={err('personal.address.number')}
            />
          </div>
          <div className="col-span-1">
            <TextField
              label="Complemento"
              value={profile.personal.address.complement ?? ''}
              onChange={(e) =>
                update((d) => ({
                  ...d,
                  personal: {
                    ...d.personal,
                    address: {
                      ...d.personal.address,
                      complement: e.target.value || undefined,
                    },
                  },
                }))
              }
            />
          </div>
          <div className="col-span-2">
            <TextField
              label="Bairro"
              value={profile.personal.address.neighborhood}
              onChange={(e) =>
                update((d) => ({
                  ...d,
                  personal: {
                    ...d.personal,
                    address: { ...d.personal.address, neighborhood: e.target.value },
                  },
                }))
              }
              error={err('personal.address.neighborhood')}
            />
          </div>
          <div className="col-span-2">
            <TextField
              label="Cidade"
              value={profile.personal.address.city}
              onChange={(e) =>
                update((d) => ({
                  ...d,
                  personal: {
                    ...d.personal,
                    address: { ...d.personal.address, city: e.target.value },
                  },
                }))
              }
              error={err('personal.address.city')}
            />
          </div>
          <div className="col-span-1">
            <TextField
              label="UF"
              maxLength={2}
              value={profile.personal.address.state}
              onChange={(e) =>
                update((d) => ({
                  ...d,
                  personal: {
                    ...d.personal,
                    address: {
                      ...d.personal.address,
                      state: e.target.value.toUpperCase(),
                    },
                  },
                }))
              }
              error={err('personal.address.state')}
            />
          </div>
          <div className="col-span-1">
            <TextField
              label="CEP"
              value={profile.personal.address.zip}
              onChange={(e) =>
                update((d) => ({
                  ...d,
                  personal: {
                    ...d.personal,
                    address: { ...d.personal.address, zip: e.target.value },
                  },
                }))
              }
              error={err('personal.address.zip')}
            />
          </div>
          <div className="col-span-2">
            <TextField
              label="País"
              value={profile.personal.address.country}
              onChange={(e) =>
                update((d) => ({
                  ...d,
                  personal: {
                    ...d.personal,
                    address: { ...d.personal.address, country: e.target.value },
                  },
                }))
              }
            />
          </div>
        </div>
      </SectionCard>
    </>
  );
};

const ProfissionalTab: FC<TabProps> = ({ profile, update, errors }) => {
  return (
    <>
      <SectionCard title="Situação atual" description="O que você faz hoje.">
        <div className="jf-field-grid">
          <TextField
            full
            label="Cargo atual"
            value={profile.professional.currentRole ?? ''}
            onChange={(e) =>
              update((d) => ({
                ...d,
                professional: {
                  ...d.professional,
                  currentRole: e.target.value || undefined,
                },
              }))
            }
          />
          <Dropdown
            label="Senioridade"
            value={profile.professional.seniority}
            onChange={(next) =>
              update((d) => ({
                ...d,
                professional: {
                  ...d.professional,
                  seniority: next as Profile['professional']['seniority'],
                },
              }))
            }
            options={seniorityOptions}
          />
          <TextField
            label="Anos de experiência"
            type="number"
            min={0}
            value={profile.professional.yearsOfExperience}
            onChange={(e) =>
              update((d) => ({
                ...d,
                professional: {
                  ...d.professional,
                  yearsOfExperience: Math.max(0, Number(e.target.value)),
                },
              }))
            }
          />
        </div>
      </SectionCard>

      <SectionCard title="Remuneração" description="Sua faixa aceitável.">
        <div className="jf-field-grid">
          <TextField
            label="Pretensão mínima"
            type="number"
            min={0}
            value={profile.professional.salaryExpectationMin}
            onChange={(e) =>
              update((d) => ({
                ...d,
                professional: {
                  ...d.professional,
                  salaryExpectationMin: Number(e.target.value),
                },
              }))
            }
          />
          <TextField
            label="Pretensão máxima"
            type="number"
            min={0}
            value={profile.professional.salaryExpectationMax}
            onChange={(e) =>
              update((d) => ({
                ...d,
                professional: {
                  ...d.professional,
                  salaryExpectationMax: Number(e.target.value),
                },
              }))
            }
          />
          <Dropdown
            full
            label="Moeda"
            value={profile.professional.salaryCurrency}
            onChange={(next) =>
              update((d) => ({
                ...d,
                professional: {
                  ...d.professional,
                  salaryCurrency: next as Profile['professional']['salaryCurrency'],
                },
              }))
            }
            options={currencyOptions}
          />
        </div>
      </SectionCard>

      <SectionCard
        full
        title="Experiências"
        description="Histórico profissional relevante."
        trailing={
          <button
            type="button"
            onClick={() =>
              update((d) => ({
                ...d,
                experiences: [
                  ...d.experiences,
                  {
                    id: nanoid(),
                    company: '',
                    role: '',
                    startDate: new Date().toISOString().slice(0, 10),
                    current: true,
                    description: '',
                    achievements: [],
                  } satisfies WorkExperience,
                ],
              }))
            }
            className="jf-btn jf-btn-secondary jf-btn-sm"
          >
            <IconPlus />
            Adicionar
          </button>
        }
      >
        {profile.experiences.length === 0 ? (
          <p className="jf-section-desc">
            Nada por aqui ainda. Adicione sua primeira experiência.
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {profile.experiences.map((exp, index) => (
              <ExperienceItem
                key={exp.id}
                index={index}
                exp={exp}
                onChange={(next) =>
                  update((d) => ({
                    ...d,
                    experiences: d.experiences.map((x) =>
                      x.id === exp.id ? next : x,
                    ),
                  }))
                }
                onRemove={() =>
                  update((d) => ({
                    ...d,
                    experiences: d.experiences.filter((x) => x.id !== exp.id),
                  }))
                }
                errors={errors}
              />
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard
        full
        title="Skills"
        description="Tecnologias e habilidades — separe por vírgulas."
      >
        <TextAreaField
          label="Skills"
          rows={3}
          value={profile.skills.join(', ')}
          onChange={(e) =>
            update((d) => ({
              ...d,
              skills: e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            }))
          }
        />
      </SectionCard>

      <SectionCard
        full
        title="Certificações"
        trailing={
          <button
            type="button"
            onClick={() =>
              update((d) => ({
                ...d,
                certifications: [
                  ...d.certifications,
                  {
                    id: nanoid(),
                    name: '',
                    issuer: '',
                    date: new Date().toISOString().slice(0, 10),
                  } satisfies Certification,
                ],
              }))
            }
            className="jf-btn jf-btn-secondary jf-btn-sm"
          >
            <IconPlus />
            Adicionar
          </button>
        }
      >
        {profile.certifications.length === 0 ? (
          <p className="jf-section-desc">Sem certificações cadastradas.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {profile.certifications.map((cert) => (
              <div
                key={cert.id}
                className="grid grid-cols-[1fr_1fr_160px_auto] items-end gap-3"
              >
                <TextField
                  label="Nome"
                  value={cert.name}
                  onChange={(e) =>
                    update((d) => ({
                      ...d,
                      certifications: d.certifications.map((x) =>
                        x.id === cert.id ? { ...x, name: e.target.value } : x,
                      ),
                    }))
                  }
                />
                <TextField
                  label="Emissor"
                  value={cert.issuer}
                  onChange={(e) =>
                    update((d) => ({
                      ...d,
                      certifications: d.certifications.map((x) =>
                        x.id === cert.id ? { ...x, issuer: e.target.value } : x,
                      ),
                    }))
                  }
                />
                <TextField
                  label="Data"
                  type="date"
                  value={cert.date}
                  onChange={(e) =>
                    update((d) => ({
                      ...d,
                      certifications: d.certifications.map((x) =>
                        x.id === cert.id ? { ...x, date: e.target.value } : x,
                      ),
                    }))
                  }
                />
                <button
                  type="button"
                  onClick={() =>
                    update((d) => ({
                      ...d,
                      certifications: d.certifications.filter((x) => x.id !== cert.id),
                    }))
                  }
                  className="jf-btn jf-btn-danger jf-btn-sm"
                  aria-label="Remover certificação"
                >
                  <IconTrash />
                </button>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard
        full
        title="Currículos"
        description="Faça upload de um ou mais PDFs. Um deles é marcado como padrão."
        trailing={
          <label className="jf-btn jf-btn-secondary jf-btn-sm cursor-pointer">
            <IconPlus />
            Adicionar CV
            <input
              type="file"
              accept="application/pdf"
              multiple
              className="hidden"
              onChange={async (e) => {
                const files = Array.from(e.target.files ?? []);
                const encoded = await Promise.all(
                  files.map(async (f) => ({
                    id: nanoid(),
                    name: f.name,
                    file: await fileToBase64(f),
                    mimeType: f.type || 'application/pdf',
                    uploadedAt: new Date().toISOString(),
                    isDefault: false,
                  })),
                );
                update((d) => {
                  const existingDefault = d.documents.cvs.some((c) => c.isDefault);
                  const withFlags = encoded.map((c, i) => ({
                    ...c,
                    isDefault: !existingDefault && i === 0 ? true : c.isDefault,
                  }));
                  return {
                    ...d,
                    documents: {
                      ...d.documents,
                      cvs: [...d.documents.cvs, ...withFlags],
                    },
                  };
                });
                e.target.value = '';
              }}
            />
          </label>
        }
      >
        {profile.documents.cvs.length === 0 ? (
          <p className="jf-section-desc">Nenhum currículo enviado.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {profile.documents.cvs.map((cv) => (
              <li
                key={cv.id}
                className="flex items-center justify-between rounded-md border border-edge bg-surface p-3 text-sm"
              >
                <div>
                  <p className="font-medium text-ink">
                    {cv.name}
                    {cv.isDefault && (
                      <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand">
                        Padrão
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-ink-tertiary">
                    Enviado em {new Date(cv.uploadedAt).toLocaleString('pt-BR')}
                  </p>
                </div>
                <div className="flex gap-2">
                  {!cv.isDefault && (
                    <button
                      type="button"
                      onClick={() =>
                        update((d) => ({
                          ...d,
                          documents: {
                            ...d.documents,
                            cvs: d.documents.cvs.map((x) => ({
                              ...x,
                              isDefault: x.id === cv.id,
                            })),
                          },
                        }))
                      }
                      className="jf-btn jf-btn-ghost jf-btn-sm"
                    >
                      Marcar padrão
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      update((d) => ({
                        ...d,
                        documents: {
                          ...d.documents,
                          cvs: d.documents.cvs.filter((x) => x.id !== cv.id),
                        },
                      }))
                    }
                    className="jf-btn jf-btn-danger jf-btn-sm"
                    aria-label="Remover currículo"
                  >
                    <IconTrash />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </>
  );
};

interface ExperienceItemProps {
  index: number;
  exp: WorkExperience;
  errors: ErrorMap;
  onChange(next: WorkExperience): void;
  onRemove(): void;
}

const ExperienceItem: FC<ExperienceItemProps> = ({ index, exp, onChange, onRemove }) => (
  <div className="rounded-md border border-edge bg-surface p-4">
    <div className="mb-3 flex items-center justify-between">
      <p className="text-caption uppercase text-ink-tertiary">Experiência #{index + 1}</p>
      <button
        type="button"
        onClick={onRemove}
        className="jf-btn jf-btn-danger jf-btn-sm"
        aria-label="Remover experiência"
      >
        <IconTrash />
        Remover
      </button>
    </div>
    <div className="jf-field-grid">
      <TextField
        label="Empresa"
        value={exp.company}
        onChange={(e) => onChange({ ...exp, company: e.target.value })}
      />
      <TextField
        label="Cargo"
        value={exp.role}
        onChange={(e) => onChange({ ...exp, role: e.target.value })}
      />
      <TextField
        label="Início"
        type="date"
        value={exp.startDate}
        onChange={(e) => onChange({ ...exp, startDate: e.target.value })}
      />
      <TextField
        label="Fim"
        type="date"
        disabled={exp.current}
        value={exp.endDate ?? ''}
        onChange={(e) => onChange({ ...exp, endDate: e.target.value || undefined })}
      />
    </div>
    <div className="mt-3">
      <CheckboxField
        label="Trabalho atual"
        checked={exp.current}
        onChange={(e) =>
          onChange({
            ...exp,
            current: e.target.checked,
            endDate: e.target.checked ? undefined : exp.endDate,
          })
        }
      />
    </div>
    <div className="mt-3 grid grid-cols-1 gap-3">
      <TextAreaField
        label="Descrição"
        rows={3}
        value={exp.description}
        onChange={(e) => onChange({ ...exp, description: e.target.value })}
      />
      <TextAreaField
        label="Conquistas (uma por linha)"
        rows={3}
        value={exp.achievements.join('\n')}
        onChange={(e) =>
          onChange({
            ...exp,
            achievements: e.target.value
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean),
          })
        }
      />
    </div>
  </div>
);

const FormacaoTab: FC<TabProps> = ({ profile, update }) => (
  <>
    <SectionCard
      full
      title="Educação"
      trailing={
        <button
          type="button"
          onClick={() =>
            update((d) => ({
              ...d,
              education: [
                ...d.education,
                {
                  id: nanoid(),
                  institution: '',
                  degree: '',
                  field: '',
                  startDate: new Date().toISOString().slice(0, 10),
                  current: false,
                } satisfies Education,
              ],
            }))
          }
          className="jf-btn jf-btn-secondary jf-btn-sm"
        >
          <IconPlus />
          Adicionar
        </button>
      }
    >
      {profile.education.length === 0 ? (
        <p className="jf-section-desc">
          Nada por aqui ainda. Adicione sua formação.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {profile.education.map((ed, i) => (
            <div key={ed.id} className="rounded-md border border-edge bg-surface p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-caption uppercase text-ink-tertiary">Formação #{i + 1}</p>
                <button
                  type="button"
                  onClick={() =>
                    update((d) => ({
                      ...d,
                      education: d.education.filter((x) => x.id !== ed.id),
                    }))
                  }
                  className="jf-btn jf-btn-danger jf-btn-sm"
                >
                  <IconTrash />
                  Remover
                </button>
              </div>
              <div className="jf-field-grid">
                <TextField
                  label="Instituição"
                  value={ed.institution}
                  onChange={(e) =>
                    update((d) => ({
                      ...d,
                      education: d.education.map((x) =>
                        x.id === ed.id ? { ...x, institution: e.target.value } : x,
                      ),
                    }))
                  }
                />
                <TextField
                  label="Grau"
                  placeholder="Bacharelado, Técnico, MBA…"
                  value={ed.degree}
                  onChange={(e) =>
                    update((d) => ({
                      ...d,
                      education: d.education.map((x) =>
                        x.id === ed.id ? { ...x, degree: e.target.value } : x,
                      ),
                    }))
                  }
                />
                <TextField
                  label="Curso / Área"
                  value={ed.field}
                  onChange={(e) =>
                    update((d) => ({
                      ...d,
                      education: d.education.map((x) =>
                        x.id === ed.id ? { ...x, field: e.target.value } : x,
                      ),
                    }))
                  }
                />
                <div className="flex items-end pb-2">
                  <CheckboxField
                    label="Em andamento"
                    checked={ed.current}
                    onChange={(e) =>
                      update((d) => ({
                        ...d,
                        education: d.education.map((x) =>
                          x.id === ed.id
                            ? {
                                ...x,
                                current: e.target.checked,
                                endDate: e.target.checked ? undefined : x.endDate,
                              }
                            : x,
                        ),
                      }))
                    }
                  />
                </div>
                <TextField
                  label="Início"
                  type="date"
                  value={ed.startDate}
                  onChange={(e) =>
                    update((d) => ({
                      ...d,
                      education: d.education.map((x) =>
                        x.id === ed.id ? { ...x, startDate: e.target.value } : x,
                      ),
                    }))
                  }
                />
                <TextField
                  label="Fim"
                  type="date"
                  disabled={ed.current}
                  value={ed.endDate ?? ''}
                  onChange={(e) =>
                    update((d) => ({
                      ...d,
                      education: d.education.map((x) =>
                        x.id === ed.id ? { ...x, endDate: e.target.value || undefined } : x,
                      ),
                    }))
                  }
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </SectionCard>

    <SectionCard
      full
      title="Idiomas"
      trailing={
        <button
          type="button"
          onClick={() =>
            update((d) => ({
              ...d,
              languages: [
                ...d.languages,
                { id: nanoid(), name: '', level: 'intermediario' } satisfies Language,
              ],
            }))
          }
          className="jf-btn jf-btn-secondary jf-btn-sm"
        >
          <IconPlus />
          Adicionar
        </button>
      }
    >
      {profile.languages.length === 0 ? (
        <p className="jf-section-desc">Nenhum idioma cadastrado.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {profile.languages.map((lang) => (
            <div
              key={lang.id}
              className="grid grid-cols-[1fr_1fr_auto] items-end gap-3 rounded-md border border-edge bg-surface p-3"
            >
              <TextField
                label="Idioma"
                value={lang.name}
                onChange={(e) =>
                  update((d) => ({
                    ...d,
                    languages: d.languages.map((x) =>
                      x.id === lang.id ? { ...x, name: e.target.value } : x,
                    ),
                  }))
                }
              />
              <Dropdown
                label="Nível"
                value={lang.level}
                onChange={(next) =>
                  update((d) => ({
                    ...d,
                    languages: d.languages.map((x) =>
                      x.id === lang.id
                        ? { ...x, level: next as Language['level'] }
                        : x,
                    ),
                  }))
                }
                options={languageLevels}
              />
              <button
                type="button"
                onClick={() =>
                  update((d) => ({
                    ...d,
                    languages: d.languages.filter((x) => x.id !== lang.id),
                  }))
                }
                className="jf-btn jf-btn-danger jf-btn-sm"
                aria-label="Remover idioma"
              >
                <IconTrash />
              </button>
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  </>
);

const PreferenciasTab: FC<TabProps> = ({ profile, update }) => (
  <>
    <SectionCard title="Modelo de trabalho" description="Como você prefere trabalhar.">
      <div className="jf-field-grid-single">
        <Dropdown
          label="Preferência"
          value={profile.professional.workModel}
          onChange={(next) =>
            update((d) => ({
              ...d,
              professional: {
                ...d.professional,
                workModel: next as Profile['professional']['workModel'],
              },
            }))
          }
          options={workModelOptions}
        />
        <Dropdown
          label="Disponibilidade para começar"
          value={profile.professional.availability}
          onChange={(next) =>
            update((d) => ({
              ...d,
              professional: {
                ...d.professional,
                availability: next as Profile['professional']['availability'],
              },
            }))
          }
          options={availabilityOptions}
        />
        <TextField
          label="Aviso prévio (dias)"
          type="number"
          min={0}
          value={profile.professional.noticePeriod ?? ''}
          onChange={(e) =>
            update((d) => ({
              ...d,
              professional: {
                ...d.professional,
                noticePeriod: e.target.value ? Number(e.target.value) : undefined,
              },
            }))
          }
        />
      </div>
    </SectionCard>

    <SectionCard title="Mobilidade" description="Mudar de cidade, país, viajar.">
      <div className="jf-field-grid-single">
        <CheckboxField
          label="Disponível para mudar de cidade/país"
          checked={profile.professional.willingToRelocate}
          onChange={(e) =>
            update((d) => ({
              ...d,
              professional: {
                ...d.professional,
                willingToRelocate: e.target.checked,
              },
            }))
          }
        />
        <Dropdown
          label="Viagens a trabalho"
          value={profile.professional.travelAvailability}
          onChange={(next) =>
            update((d) => ({
              ...d,
              professional: {
                ...d.professional,
                travelAvailability: next as Profile['professional']['travelAvailability'],
              },
            }))
          }
          options={travelOptions}
        />
      </div>
    </SectionCard>

    <SectionCard
      full
      title="Tipos de contrato"
      description="Quais formatos você aceita."
    >
      <div className="flex flex-wrap gap-4">
        {contractTypes.map((ct) => {
          const checked = profile.professional.contractTypes.includes(ct);
          return (
            <CheckboxField
              key={ct}
              label={ct}
              checked={checked}
              onChange={(e) => {
                const isOn = e.target.checked;
                update((d) => ({
                  ...d,
                  professional: {
                    ...d.professional,
                    contractTypes: isOn
                      ? [...d.professional.contractTypes, ct]
                      : d.professional.contractTypes.filter((c) => c !== ct),
                  },
                }));
              }}
            />
          );
        })}
      </div>
    </SectionCard>

    <SectionCard
      full
      title="PCD"
      description="Informe se é pessoa com deficiência — ajuda em vagas afirmativas."
    >
      <div className="jf-field-grid">
        <CheckboxField
          label="Sou PCD"
          checked={profile.professional.pcd.isPcd}
          onChange={(e) =>
            update((d) => ({
              ...d,
              professional: {
                ...d.professional,
                pcd: { ...d.professional.pcd, isPcd: e.target.checked },
              },
            }))
          }
        />
        {profile.professional.pcd.isPcd && (
          <TextField
            label="Código CID (opcional)"
            value={profile.professional.pcd.cidCode ?? ''}
            onChange={(e) =>
              update((d) => ({
                ...d,
                professional: {
                  ...d.professional,
                  pcd: {
                    ...d.professional.pcd,
                    cidCode: e.target.value || undefined,
                  },
                },
              }))
            }
          />
        )}
      </div>
    </SectionCard>
  </>
);
