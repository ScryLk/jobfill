import type { FC } from 'react';

interface Props {
  onGoToProfile(): void;
}

export const HomePage: FC<Props> = ({ onGoToProfile }) => (
  <div>
    <div className="jf-page-header">
      <nav className="jf-breadcrumb">
        <span className="jf-breadcrumb-current">Início</span>
      </nav>
    </div>

    <p className="jf-page-intro">
      <strong>Bem-vindo ao JobFill.</strong> Preencha seu perfil uma vez e deixe a
      extensão cuidar dos formulários repetitivos nos sites de vagas.
    </p>

    <div className="jf-grid-2">
      <section className="jf-section-card">
        <div className="jf-section-header">
          <h2 className="jf-section-title">Comece pelo perfil</h2>
          <p className="jf-section-desc">
            Quanto mais completo, mais campos a extensão consegue preencher sozinha.
          </p>
        </div>
        <button type="button" onClick={onGoToProfile} className="jf-btn jf-btn-primary">
          Preencher perfil
        </button>
      </section>

      <section className="jf-section-card">
        <div className="jf-section-header">
          <h2 className="jf-section-title">Privacidade</h2>
          <p className="jf-section-desc">
            Seus dados ficam só neste navegador. Nenhum servidor nosso vê seu perfil.
          </p>
        </div>
      </section>
    </div>
  </div>
);
