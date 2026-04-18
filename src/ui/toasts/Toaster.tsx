import type { FC } from 'react';
import { Toaster as SonnerToaster } from 'sonner';

type Position =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

/**
 * Toaster do JobFill — aplica tokens do design-system ao Sonner.
 * Default `top-right` em telas amplas (options/review); popup pode usar
 * `top-center` com offset menor.
 */
export const Toaster: FC<{ position?: Position }> = ({ position = 'top-right' }) => (
  <SonnerToaster
    position={position}
    expand={false}
    richColors={false}
    closeButton
    duration={4000}
    gap={8}
    visibleToasts={4}
    toastOptions={{
      className: 'jf-toast',
      classNames: {
        toast:
          'jf-toast !bg-surface !text-ink !border !border-edge !rounded-lg !shadow-md !font-sans',
        title: '!text-ink !text-[14px] !font-medium',
        description: '!text-ink-secondary !text-[13px]',
        actionButton:
          '!bg-brand !text-white hover:!bg-brand-hover !rounded-md !text-[12px] !font-medium',
        cancelButton:
          '!bg-transparent !text-ink-secondary hover:!text-ink !rounded-md !text-[12px]',
        closeButton:
          '!bg-transparent !border !border-edge !text-ink-tertiary hover:!text-ink',
        success: '!border-l-4 !border-l-success',
        info: '!border-l-4 !border-l-brand',
        warning: '!border-l-4 !border-l-warn',
        error: '!border-l-4 !border-l-danger',
      },
    }}
  />
);
