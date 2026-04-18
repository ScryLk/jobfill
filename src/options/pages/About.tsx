import type { FC } from 'react';
import { SectionCard } from '../components/SectionCard';

export const AboutPage: FC = () => (
  <div>
    <div className="jf-page-header">
      <nav className="jf-breadcrumb" aria-label="Breadcrumb">
        <span className="jf-breadcrumb-current">Sobre</span>
      </nav>
    </div>

    <p className="jf-page-intro">
      <strong>JobFill</strong> — extensão Chrome que preenche cadastros em sites de vagas
      automaticamente. Versão 0.1.0 (MVP local).
    </p>

    <div className="jf-grid-2">
      <SectionCard title="Privacidade" description="Onde seus dados moram.">
        <p className="text-sm text-ink-secondary">
          Tudo fica neste navegador, em <code className="rounded bg-surface-3 px-1 py-0.5 text-[12px]">chrome.storage.local</code>.
          Nenhuma telemetria, nenhum servidor intermediário. A chave do Gemini, quando você
          fornece, é usada apenas para chamadas diretas do seu navegador para a API do Google.
        </p>
      </SectionCard>

      <SectionCard title="Roadmap" description="Por onde a gente anda.">
        <ul className="space-y-1.5 text-sm text-ink-secondary">
          <li>✅ Esqueleto — Vite, schemas, storage, perfil</li>
          <li>⏳ Detecção — matchers + aggregator</li>
          <li>⏳ Preenchimento — badges + overlay</li>
          <li>⏳ Aprendizado — cache hierárquico por site</li>
          <li>⏳ IA — Gemini + respostas reutilizáveis</li>
        </ul>
      </SectionCard>
    </div>
  </div>
);
