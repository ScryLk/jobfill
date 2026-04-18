/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { InlineEditor } from '@/options/review/InlineEditor';

describe('InlineEditor', () => {
  it('renderiza valor em modo view por padrão', () => {
    render(<InlineEditor value="joao@example.com" onChange={() => {}} />);
    expect(screen.getByText('joao@example.com')).toBeTruthy();
  });

  it('entra em modo edit ao clicar', () => {
    render(<InlineEditor value="hello" onChange={() => {}} />);
    fireEvent.click(screen.getByText('hello'));
    expect(document.querySelector('input')).toBeTruthy();
  });

  it('Enter salva novo valor', () => {
    const onChange = vi.fn();
    render(<InlineEditor value="old" onChange={onChange} />);
    fireEvent.click(screen.getByText('old'));
    const input = document.querySelector('input')!;
    fireEvent.change(input, { target: { value: 'novo' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('novo');
  });

  it('Esc cancela e reverte', () => {
    const onChange = vi.fn();
    render(<InlineEditor value="original" onChange={onChange} />);
    fireEvent.click(screen.getByText('original'));
    const input = document.querySelector('input')!;
    fireEvent.change(input, { target: { value: 'mudança' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onChange).not.toHaveBeenCalled();
    // Volta pra view mode com valor original
    expect(screen.getByText('original')).toBeTruthy();
  });

  it('blur salva automaticamente', () => {
    const onChange = vi.fn();
    render(<InlineEditor value="old" onChange={onChange} />);
    fireEvent.click(screen.getByText('old'));
    const input = document.querySelector('input')!;
    fireEvent.change(input, { target: { value: 'blurred' } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledWith('blurred');
  });

  it('não salva quando validação falha', () => {
    const onChange = vi.fn();
    render(
      <InlineEditor
        value="a"
        onChange={onChange}
        validate={(v) => (v.length < 3 ? 'muito curto' : null)}
      />,
    );
    fireEvent.click(screen.getByText('a'));
    const input = document.querySelector('input')!;
    fireEvent.change(input, { target: { value: 'xy' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('readOnly não entra em edit', () => {
    render(<InlineEditor value="readonly" onChange={() => {}} readOnly />);
    fireEvent.click(screen.getByText('readonly'));
    expect(document.querySelector('input')).toBeNull();
  });

  it('formatter aplica em view mode', () => {
    const formatter = (v: string) => `★ ${v} ★`;
    render(<InlineEditor value="hello" onChange={() => {}} formatter={formatter} />);
    expect(screen.getByText('★ hello ★')).toBeTruthy();
  });

  it('textarea usa Cmd+Enter pra salvar (não Enter)', () => {
    const onChange = vi.fn();
    render(<InlineEditor value="old" onChange={onChange} type="textarea" />);
    fireEvent.click(screen.getByText('old'));
    const textarea = document.querySelector('textarea')!;
    fireEvent.change(textarea, { target: { value: 'nova\nlinha' } });
    // Enter simples NÃO salva
    fireEvent.keyDown(textarea, { key: 'Enter' });
    expect(onChange).not.toHaveBeenCalled();
    // Cmd+Enter salva
    fireEvent.keyDown(textarea, { key: 'Enter', metaKey: true });
    expect(onChange).toHaveBeenCalledWith('nova\nlinha');
  });

  it('placeholder aparece quando valor vazio', () => {
    render(<InlineEditor value="" onChange={() => {}} placeholder="digite aqui" />);
    expect(screen.getByText('digite aqui')).toBeTruthy();
  });
});
