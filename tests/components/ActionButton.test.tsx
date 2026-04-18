/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ActionButton } from '@/ui/components/ActionButton';

describe('ActionButton', () => {
  it('renderiza o label e dispara onClick', () => {
    const onClick = vi.fn();
    render(
      <ActionButton variant="primary" onClick={onClick}>
        Aceitar
      </ActionButton>,
    );
    const btn = screen.getByRole('button', { name: 'Aceitar' });
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('aplica classes base + variant primary', () => {
    render(<ActionButton variant="primary">Primary</ActionButton>);
    const btn = screen.getByRole('button');
    expect(btn.className).toContain('bg-button-primary');
    expect(btn.className).toContain('text-button-primary-text');
  });

  it('cada variant aplica sua classe de fundo específica', () => {
    const variants = [
      { v: 'primary', cls: 'bg-button-primary' },
      { v: 'primary-emphasis', cls: 'bg-button-primary-emphasis' },
      { v: 'secondary', cls: 'text-button-secondary-text' },
      { v: 'tertiary', cls: 'text-button-tertiary-text' },
      { v: 'danger', cls: 'bg-button-danger' },
      { v: 'ghost', cls: 'text-button-ghost-text' },
    ] as const;
    for (const { v, cls } of variants) {
      const { unmount } = render(
        <ActionButton variant={v} data-testid={`btn-${v}`}>
          X
        </ActionButton>,
      );
      const btn = screen.getByTestId(`btn-${v}`);
      expect(btn.className).toContain(cls);
      unmount();
    }
  });

  it('size aplica a altura correspondente', () => {
    const { rerender } = render(
      <ActionButton variant="primary" size="sm">
        Sm
      </ActionButton>,
    );
    expect(screen.getByRole('button').className).toContain('h-btn-sm');
    rerender(
      <ActionButton variant="primary" size="md">
        Md
      </ActionButton>,
    );
    expect(screen.getByRole('button').className).toContain('h-btn-md');
    rerender(
      <ActionButton variant="primary" size="lg">
        Lg
      </ActionButton>,
    );
    expect(screen.getByRole('button').className).toContain('h-btn-lg');
  });

  it('disabled bloqueia clique e seta aria-disabled', () => {
    const onClick = vi.fn();
    render(
      <ActionButton variant="primary" disabled onClick={onClick}>
        Disabled
      </ActionButton>,
    );
    const btn = screen.getByRole('button');
    expect(btn.hasAttribute('disabled')).toBe(true);
    expect(btn.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('loading renderiza spinner + aria-busy + bloqueia clique', () => {
    const onClick = vi.fn();
    render(
      <ActionButton variant="primary" loading onClick={onClick}>
        Salvando…
      </ActionButton>,
    );
    const btn = screen.getByRole('button');
    expect(btn.getAttribute('aria-busy')).toBe('true');
    expect(btn.hasAttribute('disabled')).toBe(true);
    expect(btn.querySelector('svg')).toBeTruthy();
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('icon à esquerda por default', () => {
    render(
      <ActionButton variant="primary" icon={<span data-testid="icon">✓</span>}>
        Aceitar
      </ActionButton>,
    );
    const btn = screen.getByRole('button');
    const icon = screen.getByTestId('icon');
    // Icon aparece antes do span de texto
    const children = Array.from(btn.children);
    const iconWrapper = children.find((c) => c.contains(icon));
    const labelWrapper = children.find((c) => c.textContent === 'Aceitar');
    expect(iconWrapper).toBeTruthy();
    expect(labelWrapper).toBeTruthy();
    expect(children.indexOf(iconWrapper!)).toBeLessThan(
      children.indexOf(labelWrapper!),
    );
  });

  it('iconPosition=right coloca ícone depois do texto', () => {
    render(
      <ActionButton
        variant="primary"
        icon={<span data-testid="icon">→</span>}
        iconPosition="right"
      >
        Avançar
      </ActionButton>,
    );
    const btn = screen.getByRole('button');
    const icon = screen.getByTestId('icon');
    const children = Array.from(btn.children);
    const labelWrapper = children.find((c) => c.textContent === 'Avançar');
    const iconWrapper = children.find((c) => c.contains(icon));
    expect(children.indexOf(iconWrapper!)).toBeGreaterThan(
      children.indexOf(labelWrapper!),
    );
  });

  it('loading esconde ícone custom e mostra apenas spinner', () => {
    render(
      <ActionButton
        variant="primary"
        loading
        icon={<span data-testid="icon">✓</span>}
      >
        Carregando…
      </ActionButton>,
    );
    expect(screen.queryByTestId('icon')).toBeNull();
    expect(document.querySelector('svg')).toBeTruthy();
  });

  it('fullWidth adiciona w-full', () => {
    render(
      <ActionButton variant="primary" fullWidth>
        Full
      </ActionButton>,
    );
    expect(screen.getByRole('button').className).toContain('w-full');
  });

  it('aria-label propagado', () => {
    render(
      <ActionButton variant="primary" aria-label="Aceitar valor importado">
        Aceitar
      </ActionButton>,
    );
    expect(screen.getByLabelText('Aceitar valor importado')).toBeTruthy();
  });

  it('type=submit funciona', () => {
    render(
      <ActionButton variant="primary" type="submit">
        Enviar
      </ActionButton>,
    );
    expect(screen.getByRole('button').getAttribute('type')).toBe('submit');
  });
});
