import type { FC, ReactNode } from 'react';

interface Props {
  title: string;
  description?: string;
  trailing?: ReactNode;
  full?: boolean;
  children: ReactNode;
}

export const SectionCard: FC<Props> = ({
  title,
  description,
  trailing,
  full,
  children,
}) => (
  <section className={`jf-section-card ${full ? 'jf-grid-2-full' : ''}`}>
    <header className="jf-section-header flex items-start justify-between gap-4">
      <div>
        <h2 className="jf-section-title">{title}</h2>
        {description && <p className="jf-section-desc">{description}</p>}
      </div>
      {trailing}
    </header>
    {children}
  </section>
);
