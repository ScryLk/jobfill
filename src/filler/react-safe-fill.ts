/**
 * Preenchimento seguro para React/Vue/Angular.
 * Usa o nativeInputValueSetter para que frameworks que monitoram set
 * percebam a mudança e atualizem seu estado interno.
 */

export function fillInput(
  element: HTMLInputElement | HTMLTextAreaElement,
  value: string,
): void {
  const proto =
    element.tagName === 'TEXTAREA'
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;

  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (!setter) return;

  setter.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
  element.dispatchEvent(new Event('blur', { bubbles: true }));
}

export function fillCheckbox(element: HTMLInputElement, checked: boolean): void {
  if (element.checked === checked) return;
  element.click();
  element.dispatchEvent(new Event('change', { bubbles: true }));
}

export function fillRadio(
  container: HTMLElement,
  name: string,
  value: string,
): boolean {
  const radio = container.querySelector<HTMLInputElement>(
    `input[type="radio"][name="${CSS.escape(name)}"][value="${CSS.escape(value)}"]`,
  );
  if (!radio) return false;
  radio.click();
  radio.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}
