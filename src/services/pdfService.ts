import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// Configure PDF.js worker for Vite / static SPA compatibility
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

import JSZip from 'jszip';

export interface PdfExtractionResult {
  text: string;
  pageCount: number;
}

/**
 * Extracts all plain text from a PDF file locally in the browser using pdfjs-dist.
 * Preserves line breaks based on Y coordinates so forms and tables remain legible.
 */
export async function extractTextFromPdf(file: File): Promise<PdfExtractionResult> {
  const arrayBuffer = await file.arrayBuffer();
  const uint8Array = new Uint8Array(arrayBuffer);

  const loadingTask = pdfjsLib.getDocument({
    data: uint8Array,
    useSystemFonts: true,
  });

  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;
  const pageTexts: string[] = [];

  for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();

    let lastY: number | null = null;
    let currentLine = '';
    const lines: string[] = [];

    for (const item of textContent.items) {
      if (!('str' in item)) continue;
      const textItem = item as {
        str: string;
        hasEOL?: boolean;
        transform?: number[];
      };

      const y = Array.isArray(textItem.transform) ? textItem.transform[5] : null;
      const str = textItem.str;

      if (lastY !== null && y !== null && Math.abs(y - lastY) > 3) {
        if (currentLine.trim()) {
          lines.push(currentLine.trim());
        }
        currentLine = str;
      } else {
        if (currentLine && str && !currentLine.endsWith(' ') && !str.startsWith(' ')) {
          currentLine += ' ' + str;
        } else {
          currentLine += str;
        }
      }

      if (textItem.hasEOL) {
        if (currentLine.trim()) {
          lines.push(currentLine.trim());
        }
        currentLine = '';
        lastY = null;
      } else if (y !== null) {
        lastY = y;
      }
    }

    if (currentLine.trim()) {
      lines.push(currentLine.trim());
    }

    const pageBody = lines.join('\n').trim();
    if (pageBody) {
      pageTexts.push(pageCount > 1 ? `[Página ${pageNum}]\n${pageBody}` : pageBody);
    }
  }

  return {
    text: pageTexts.join('\n\n').trim(),
    pageCount,
  };
}

/**
 * Extracts plain text from a .docx file locally in the browser using JSZip.
 */
export async function extractTextFromDocx(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);
  const docXml = await zip.file('word/document.xml')?.async('string');
  if (!docXml) return '';

  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(docXml, 'application/xml');
  const paragraphs = Array.from(xmlDoc.getElementsByTagName('w:p'));

  return paragraphs
    .map((p) => {
      const texts = Array.from(p.getElementsByTagName('w:t'));
      return texts.map((t) => t.textContent || '').join('');
    })
    .filter((line) => line.trim().length > 0)
    .join('\n');
}
