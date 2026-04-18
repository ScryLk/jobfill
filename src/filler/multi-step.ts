/**
 * Handler de formulários multi-step. Detecta botões "próximo" / "continuar"
 * e aguarda a próxima etapa renderizar antes de prosseguir com o preenchimento.
 *
 * Stub — Sprint 3/6.
 */

export interface StepHandle {
  next(): Promise<boolean>;
  isFinished(): boolean;
}

export function attachMultiStep(_form: HTMLFormElement): StepHandle {
  return {
    async next() {
      return false;
    },
    isFinished() {
      return true;
    },
  };
}
