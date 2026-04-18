/**
 * Upload programático via DataTransfer API.
 * Nem todos os sites aceitam — fallback para UX manual no Sprint 3.
 */

export function uploadFile(
  input: HTMLInputElement,
  file: File,
): { ok: boolean; reason?: string } {
  try {
    const dt = new DataTransfer();
    dt.items.add(file);
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'falha desconhecida',
    };
  }
}

export function base64ToFile(base64: string, name: string, mimeType: string): File {
  const bin = atob(base64.split(',').pop() ?? base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], name, { type: mimeType });
}
