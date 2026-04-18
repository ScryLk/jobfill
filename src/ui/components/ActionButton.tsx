/**
 * ActionButton — botão com semântica visual explícita.
 *
 * As 6 variants mapeiam intenção do usuário em cor:
 * - `primary`: ação construtiva (Aceitar, Usar importado, Adicionar ao perfil)
 * - `primary-emphasis`: ação terminal do fluxo (Salvar, Confirmar e salvar)
 * - `secondary`: ação conservadora (Manter, Ignorar, Voltar e ajustar)
 * - `tertiary`: ação modificadora (Editar, Mesclar, + Adicionar manualmente)
 * - `danger`: ação destrutiva
 * - `ghost`: ação contextual de baixa ênfase (Voltar, Cancelar, Desfazer)
 *
 * Regras de uso: ver `scripts/design-system.md` §Botões.
 */

import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ActionButtonVariant =
  | 'primary'
  | 'primary-emphasis'
  | 'secondary'
  | 'tertiary'
  | 'danger'
  | 'ghost';

export type ActionButtonSize = 'sm' | 'md' | 'lg';

export interface ActionButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  variant: ActionButtonVariant;
  size?: ActionButtonSize;
  loading?: boolean;
  icon?: ReactNode;
  iconPosition?: 'left' | 'right';
  fullWidth?: boolean;
  type?: 'button' | 'submit' | 'reset';
}

const BASE_CLASSES = [
  'inline-flex items-center justify-center gap-2',
  'rounded-md font-medium whitespace-nowrap',
  'transition-colors duration-fast ease-craft',
  'focus:outline-none',
  'focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
  'disabled:cursor-not-allowed',
].join(' ');

const VARIANT_CLASSES: Record<ActionButtonVariant, string> = {
  primary: [
    'bg-button-primary text-button-primary-text border border-transparent',
    'hover:bg-button-primary-hover active:bg-button-primary-active',
    'disabled:bg-button-primary-disabled',
  ].join(' '),

  'primary-emphasis': [
    'bg-button-primary-emphasis text-button-primary-emphasis-text border border-transparent shadow-sm',
    'hover:bg-button-primary-emphasis-hover hover:shadow-md',
    'active:bg-button-primary-emphasis-active',
    'disabled:bg-button-primary-emphasis-disabled disabled:shadow-none',
  ].join(' '),

  secondary: [
    'bg-transparent text-button-secondary-text border border-button-secondary-border',
    'hover:bg-button-secondary-hover hover:text-button-secondary-text-hover',
    'active:bg-button-secondary-active',
    'disabled:opacity-50',
  ].join(' '),

  tertiary: [
    'bg-transparent text-button-tertiary-text border border-button-tertiary-border',
    'hover:bg-button-tertiary-hover hover:text-button-tertiary-text-hover',
    'active:bg-button-tertiary-active',
    'disabled:opacity-50',
  ].join(' '),

  danger: [
    'bg-button-danger text-button-danger-text border border-transparent',
    'hover:bg-button-danger-hover active:bg-button-danger-active',
    'disabled:bg-button-danger-disabled',
  ].join(' '),

  ghost: [
    'bg-transparent text-button-ghost-text border border-transparent',
    'hover:bg-button-ghost-hover hover:text-button-ghost-text-hover',
    'active:bg-button-ghost-active',
    'disabled:opacity-50',
  ].join(' '),
};

const SIZE_CLASSES: Record<ActionButtonSize, string> = {
  sm: 'h-btn-sm px-3 text-[13px]',
  md: 'h-btn-md px-4 text-sm',
  lg: 'h-btn-lg px-5 text-[15px]',
};

function Spinner({ size }: { size: ActionButtonSize }) {
  const dim = size === 'sm' ? 12 : size === 'lg' ? 18 : 14;
  return (
    <svg
      className="animate-spin"
      width={dim}
      height={dim}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <circle
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="3"
        opacity="0.25"
      />
      <path
        d="M12 2a10 10 0 0 1 10 10"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ActionButton({
  variant,
  size = 'md',
  loading = false,
  icon,
  iconPosition = 'left',
  fullWidth = false,
  type = 'button',
  disabled,
  className,
  children,
  'aria-label': ariaLabel,
  ...rest
}: ActionButtonProps) {
  const isDisabled = disabled || loading;
  const widthClass = fullWidth ? 'w-full' : '';
  const classes = [
    BASE_CLASSES,
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    widthClass,
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      aria-disabled={isDisabled || undefined}
      aria-label={ariaLabel}
      className={classes}
      {...rest}
    >
      {loading && <Spinner size={size} />}
      {!loading && icon && iconPosition === 'left' && (
        <span className="shrink-0" aria-hidden>
          {icon}
        </span>
      )}
      <span>{children}</span>
      {!loading && icon && iconPosition === 'right' && (
        <span className="shrink-0" aria-hidden>
          {icon}
        </span>
      )}
    </button>
  );
}
