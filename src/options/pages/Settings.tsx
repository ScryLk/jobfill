import { useEffect, useState, type FC } from 'react';
import { getSettings, saveSettings } from '@/storage/settings-store';
import type { Settings } from '@/types';
import { SectionCard } from '../components/SectionCard';
import { CheckboxField, TextField } from '../components/Field';
import { Dropdown } from '../components/Dropdown';
import { AIStatsCard } from '../components/AIStatsCard';

export const SettingsPage: FC = () => {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [saved, setSaved] = useState<Settings | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    getSettings().then((s) => {
      setSettings(s);
      setSaved(s);
    });
  }, []);

  if (!settings) {
    return (
      <div className="jf-section-card">
        <p className="jf-section-desc">Carregando…</p>
      </div>
    );
  }

  const dirty = saved !== null && JSON.stringify(saved) !== JSON.stringify(settings);

  async function handleSave() {
    if (!settings) return;
    setSaving(true);
    try {
      const parsed = await saveSettings(settings);
      setSettings(parsed);
      setSaved(parsed);
      setSavedAt(new Date().toLocaleTimeString('pt-BR'));
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    if (saved) setSettings(saved);
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="jf-page-header">
        <nav className="jf-breadcrumb" aria-label="Breadcrumb">
          <span className="jf-breadcrumb-current">Configurações</span>
        </nav>
      </div>

      <p className="jf-page-intro">
        <strong>Como o JobFill se comporta.</strong> Chave de API, thresholds e comportamento
        durante o preenchimento.
      </p>

      <div className="jf-grid-2 mb-8">
        <SectionCard
          title="IA (Gemini)"
          description="Usada para gerar respostas dissertativas em primeira pessoa."
        >
          <div className="jf-field-grid-single">
            <Dropdown
              label="Provider"
              value={settings.ai.provider}
              onChange={(next) =>
                setSettings({
                  ...settings,
                  ai: {
                    ...settings.ai,
                    provider: next as 'gemini' | 'none',
                  },
                })
              }
              options={[
                { value: 'none', label: 'Desativado' },
                { value: 'gemini', label: 'Google Gemini', hint: '2.5 Flash' },
              ]}
            />
            <TextField
              label="Chave da API"
              type="password"
              value={settings.ai.geminiApiKey ?? ''}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  ai: { ...settings.ai, geminiApiKey: e.target.value },
                })
              }
              hint="Fica só neste navegador. Usada só em chamadas diretas para o Google."
              autoComplete="off"
            />
            <div className="jf-field-grid">
              <TextField
                label="Modelo"
                value={settings.ai.model}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    ai: { ...settings.ai, model: e.target.value },
                  })
                }
              />
              <TextField
                label="Temperatura"
                type="number"
                step="0.1"
                min={0}
                max={2}
                value={settings.ai.temperature}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    ai: { ...settings.ai, temperature: Number(e.target.value) },
                  })
                }
              />
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Comportamento"
          description="Quando a extensão age por conta própria."
        >
          <div className="flex flex-col gap-4">
            <div>
              <span className="jf-label">
                Threshold de auto-preenchimento (
                {Math.round(settings.behavior.autoFillThreshold * 100)}%)
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.behavior.autoFillThreshold}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    behavior: {
                      ...settings.behavior,
                      autoFillThreshold: Number(e.target.value),
                    },
                  })
                }
                className="w-full accent-brand"
              />
              <p className="jf-hint">
                Abaixo desse valor, o JobFill pede confirmação antes de preencher.
              </p>
            </div>
            <CheckboxField
              label="Pedir confirmação antes de preencher"
              checked={settings.behavior.requireConfirmationBeforeFill}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  behavior: {
                    ...settings.behavior,
                    requireConfirmationBeforeFill: e.target.checked,
                  },
                })
              }
            />
            <CheckboxField
              label="Mostrar badges coloridas nos campos"
              checked={settings.behavior.showBadges}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  behavior: {
                    ...settings.behavior,
                    showBadges: e.target.checked,
                  },
                })
              }
            />
            <CheckboxField
              label="Modo debug (logs detalhados)"
              checked={settings.behavior.debugMode}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  behavior: {
                    ...settings.behavior,
                    debugMode: e.target.checked,
                  },
                })
              }
            />
          </div>
        </SectionCard>
      </div>

      <div className="mb-8">
        <AIStatsCard />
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
          disabled={!dirty || saving}
          className="jf-btn jf-btn-primary"
        >
          {saving ? 'Salvando…' : 'Salvar'}
        </button>
      </div>
    </div>
  );
};
