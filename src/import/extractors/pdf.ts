/**
 * Extrator de texto de PDF usando pdf.js.
 *
 * Reconstrói o texto respeitando layout (colunas, quebras de linha) em vez
 * de simplesmente concatenar. Detecta PDFs escaneados (pouco ou nenhum texto)
 * para rotear pra tratamento com IA futuramente.
 */

import * as pdfjsLib from 'pdfjs-dist';
// Vite + @crxjs entrega como web-accessible resource no bundle final.
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export interface ExtractedText {
  text: string;
  pageCount: number;
  isScanned: boolean;
  warnings: string[];
}

interface TextItem {
  text: string;
  x: number;
  y: number;
  page: number;
  height: number;
}

const SCANNED_MIN_CHARS = 100;

export async function extractPdfText(file: File): Promise<ExtractedText> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const warnings: string[] = [];

  const items: TextItem[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    for (const item of content.items) {
      if (!('str' in item) || !item.str) continue;
      const transform = item.transform;
      items.push({
        text: item.str,
        x: transform[4],
        y: transform[5],
        page: pageNum,
        height: item.height ?? 0,
      });
    }
  }

  const joined = items.map((i) => i.text).join('').trim();
  if (joined.length < SCANNED_MIN_CHARS) {
    warnings.push('Pouco ou nenhum texto extraído — provável PDF escaneado.');
    return {
      text: '',
      pageCount: pdf.numPages,
      isScanned: true,
      warnings,
    };
  }

  const text = reconstructText(items);
  return {
    text,
    pageCount: pdf.numPages,
    isScanned: false,
    warnings,
  };
}

/**
 * Reconstrói o texto respeitando layout.
 * Heurística: agrupa itens por página e linha (com tolerância de Y), separa
 * linhas com `\n`. Mudança grande de Y vira `\n\n` (parágrafo).
 */
function reconstructText(items: TextItem[]): string {
  if (items.length === 0) return '';

  const byPage = new Map<number, TextItem[]>();
  for (const item of items) {
    if (!byPage.has(item.page)) byPage.set(item.page, []);
    byPage.get(item.page)!.push(item);
  }

  const pages: string[] = [];
  const sortedPageNumbers = [...byPage.keys()].sort((a, b) => a - b);

  for (const pageNum of sortedPageNumbers) {
    const pageItems = byPage.get(pageNum)!;
    // Ordena por Y desc (PDF coords são bottom-up), depois X asc
    pageItems.sort((a, b) => {
      if (Math.abs(a.y - b.y) > 2) return b.y - a.y;
      return a.x - b.x;
    });

    const lines: string[] = [];
    let currentY = pageItems[0].y;
    let currentLine = '';
    let lastX = -Infinity;
    let lastHeight = pageItems[0].height || 10;

    for (const item of pageItems) {
      const dy = Math.abs(item.y - currentY);
      // Linha nova: Y muda mais que ~60% da altura média de caractere
      if (dy > lastHeight * 0.6) {
        if (currentLine.trim()) lines.push(currentLine.trimEnd());
        // Parágrafo: gap > 1.5× altura — insere linha em branco
        if (dy > lastHeight * 1.5) lines.push('');
        currentLine = '';
        currentY = item.y;
        lastX = -Infinity;
      }
      // Mesma linha: se gap X for grande, separa com espaço
      const needSpace = lastX !== -Infinity && item.x - lastX > 2;
      if (needSpace && !currentLine.endsWith(' ')) currentLine += ' ';
      currentLine += item.text;
      lastX = item.x + (item.text.length * 4); // aproximação
      if (item.height) lastHeight = item.height;
    }
    if (currentLine.trim()) lines.push(currentLine.trimEnd());

    pages.push(lines.join('\n'));
  }

  return pages.join('\n\n').trim();
}
