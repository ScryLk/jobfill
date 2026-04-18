import type { FC } from 'react';

export type BadgeState = 'auto' | 'learned' | 'suggested' | 'ai' | 'empty';

const color: Record<BadgeState, string> = {
  auto: 'bg-success',
  learned: 'bg-success/40 border border-success border-dashed',
  suggested: 'bg-warn',
  ai: 'bg-info',
  empty: 'bg-fg-subtle',
};

export const FieldBadge: FC<{ state: BadgeState; title?: string }> = ({ state, title }) => (
  <span
    title={title}
    className={`inline-block h-2.5 w-2.5 rounded-full ${color[state]}`}
    aria-hidden
  />
);
