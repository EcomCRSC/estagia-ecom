import {
  AlignmentType,
  BorderStyle,
  Footer,
  Header,
  ImageRun,
  Paragraph,
  TextRun,
} from 'docx';
import { jsPDF } from 'jspdf';

export interface LetterheadImageData {
  bytes: Uint8Array;
  dataUrl: string;
  mimeType: 'image/png' | 'image/jpeg';
  docxType: 'png' | 'jpg';
  pdfFormat: 'PNG' | 'JPEG';
  width: number;
  height: number;
}

export const OFFICIAL_DOCX_FONT = 'Arial';
export const OFFICIAL_FOOTER_TEXT_COLOR = '000000'; // Preto sólido #000000
export const OFFICIAL_PDF_FOOTER_RGB: readonly [number, number, number] = [0, 0, 0];

export const OFFICIAL_DOCX_HEADER_MAX_HEIGHT_PX = 42;
export const OFFICIAL_DOCX_HEADER_MAX_WIDTH_PX = 540;
export const OFFICIAL_PDF_HEADER_MAX_HEIGHT_MM = 11;

export const OFFICIAL_DOCX_MARGINS_STANDARD = {
  top: 1400,
  bottom: 1300,
  left: 1440,
  right: 1440,
  header: 400,
  footer: 400,
};

export const OFFICIAL_DOCX_MARGINS_REPORT = {
  top: 1400,
  bottom: 1300,
  left: 1134,
  right: 1134,
  header: 400,
  footer: 400,
};

export const OFFICIAL_PDF_SAFE_MARGINS = {
  top: 28, // 28mm
  bottom: 25, // 25mm
};

export const OFFICIAL_FOOTER_LINES: ReadonlyArray<{ text: string; bold: boolean }> = [
  { text: 'Secretaria da Administração Penitenciária', bold: false },
  { text: 'Polícia Penal | Coordenadoria de Reintegração Social e Cidadania', bold: true },
  { text: 'Equipe de Comunicação', bold: true },
  { text: 'Av. Gal. Ataliba Leonel, 556 | Santana | São Paulo/SP', bold: false },
  { text: 'Fone: (11) 3107-1113 | E-mail: reintegracaosocial@sp.gov.br', bold: false },
];

function isPngBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 24 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  );
}

function isJpegBytes(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

function parsePngDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (!isPngBytes(bytes)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16, false);
  const height = view.getUint32(20, false);
  if (width > 0 && height > 0) {
    return { width, height };
  }
  return null;
}

function parseJpegDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (!isJpegBytes(bytes)) return null;
  let offset = 2;
  while (offset + 8 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset++;
      continue;
    }
    const marker = bytes[offset + 1];
    if (
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf)
    ) {
      const height = (bytes[offset + 5] << 8) | bytes[offset + 6];
      const width = (bytes[offset + 7] << 8) | bytes[offset + 8];
      if (width > 0 && height > 0) return { width, height };
      return null;
    }
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const segLen = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (segLen < 2) break;
    offset += 2 + segLen;
  }
  return null;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function loadDimensionsViaBrowserImage(
  dataUrl: string
): Promise<{ width: number; height: number } | null> {
  if (typeof Image === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
      } else {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

/**
 * Calculates exact proportional width from a fixed maximum height
 * using `width = height * (naturalWidth / naturalHeight)`, capping
 * proportionally only if the resulting width exceeds `maxWidth`.
 */
export function fitDimensionsProportional(
  naturalWidth: number,
  naturalHeight: number,
  maxWidth: number,
  maxHeight: number
): { width: number; height: number } {
  if (naturalWidth <= 0 || naturalHeight <= 0) {
    return { width: maxWidth, height: maxHeight };
  }
  const ratio = naturalWidth / naturalHeight;
  let height = maxHeight;
  let width = height * ratio;
  if (width > maxWidth) {
    width = maxWidth;
    height = width / ratio;
  }
  return { width, height };
}

/**
 * Loads the official letterhead image from `${import.meta.env.BASE_URL}timbrado-topo.png`
 * and reads its real natural dimensions via in-memory `new Image()` (with binary header fallback).
 */
export async function fetchOfficialLetterhead(): Promise<LetterheadImageData | null> {
  try {
    if (typeof fetch !== 'function') return null;

    const baseUrl =
      typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL
        ? import.meta.env.BASE_URL
        : '/';
    const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
    const url = `${normalizedBase}timbrado-topo.png`;

    const response = await fetch(url);
    if (!response.ok) return null;

    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    const isPng = isPngBytes(bytes);
    const isJpeg = !isPng && isJpegBytes(bytes);
    if (!isPng && !isJpeg) {
      return null;
    }

    const mimeType: 'image/png' | 'image/jpeg' = isPng ? 'image/png' : 'image/jpeg';
    const base64 = uint8ArrayToBase64(bytes);
    const dataUrl = `data:${mimeType};base64,${base64}`;

    // Primary measurement via in-memory Image element (`naturalWidth` & `naturalHeight`)
    let dims = await loadDimensionsViaBrowserImage(dataUrl);
    if (!dims) {
      dims = isPng ? parsePngDimensions(bytes) : parseJpegDimensions(bytes);
    }
    if (!dims) return null;

    return {
      bytes,
      dataUrl,
      mimeType,
      docxType: isPng ? 'png' : 'jpg',
      pdfFormat: isPng ? 'PNG' : 'JPEG',
      width: dims.width,
      height: dims.height,
    };
  } catch {
    return null;
  }
}

/**
 * Centralized global Word document styles (`Arial`, `12pt`, solid black `#000000`).
 */
export function buildOfficialDocxStyles(paragraphSpacing?: { line?: number; after?: number }) {
  return {
    default: {
      document: {
        run: {
          font: OFFICIAL_DOCX_FONT,
          size: 24, // 12pt
          color: '000000',
        },
        ...(paragraphSpacing ? { paragraph: { spacing: paragraphSpacing } } : {}),
      },
    },
  };
}

/**
 * Centralized Word header (`timbrado-topo.png` right-aligned, max height 42px, 100% proportional).
 */
export function createOfficialDocxHeader(letterhead: LetterheadImageData | null): Header {
  if (!letterhead) {
    return new Header({ children: [] });
  }

  const dims = fitDimensionsProportional(
    letterhead.width,
    letterhead.height,
    OFFICIAL_DOCX_HEADER_MAX_WIDTH_PX,
    OFFICIAL_DOCX_HEADER_MAX_HEIGHT_PX
  );

  return new Header({
    children: [
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        spacing: { before: 0, after: 0 },
        children: [
          new ImageRun({
            type: letterhead.docxType,
            data: letterhead.bytes,
            transformation: {
              width: Math.max(1, Math.round(dims.width)),
              height: Math.max(1, Math.round(dims.height)),
            },
          }),
        ],
      }),
    ],
  });
}

/**
 * Centralized Word footer (native editable text, right-aligned, thin light-gray top border,
 * Arial 8pt, solid black #000000, strictly single line spacing 1.0).
 */
export function createOfficialDocxFooter(): Footer {
  return new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        spacing: { line: 240, before: 0, after: 0 },
        border: {
          top: {
            style: BorderStyle.SINGLE,
            size: 4,
            color: 'D1D5DB',
            space: 4,
          },
        },
        children: OFFICIAL_FOOTER_LINES.map(
          (line, idx) =>
            new TextRun({
              text: line.text,
              font: OFFICIAL_DOCX_FONT,
              size: 16, // 8pt
              color: OFFICIAL_FOOTER_TEXT_COLOR,
              bold: line.bold,
              break: idx > 0 ? 1 : undefined,
            })
        ),
      }),
    ],
  });
}

/**
 * Single centralized Word header + footer bundle for 100% of exported .docx documents.
 */
export function createOfficialDocxHeaderAndFooter(letterhead: LetterheadImageData | null): {
  headers: { default: Header };
  footers: { default: Footer };
} {
  return {
    headers: { default: createOfficialDocxHeader(letterhead) },
    footers: { default: createOfficialDocxFooter() },
  };
}

/**
 * Single centralized PDF header + footer applier across all pages of a jsPDF A4 document:
 * - Header image flush right (`pageWidth - marginRight - imgWidthMm`), max height 11mm, exact aspect ratio
 * - Native right-aligned 5-line institutional footer (`Arial`/`helvetica` 8pt, `#000000`, single spacing 1.0) with light-gray top rule
 */
export function applyOfficialPdfLetterhead(
  doc: jsPDF,
  letterhead: LetterheadImageData | null,
  marginHorizontalMm: number
): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - marginHorizontalMm * 2;
  const totalPages = doc.getNumberOfPages();

  const headerDims = letterhead
    ? fitDimensionsProportional(
        letterhead.width,
        letterhead.height,
        contentWidth,
        OFFICIAL_PDF_HEADER_MAX_HEIGHT_MM
      )
    : null;

  const footerLineY = pageHeight - 22;

  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);

    // Top right-aligned header image (if loaded)
    if (letterhead && headerDims) {
      try {
        const xRight = pageWidth - marginHorizontalMm - headerDims.width;
        doc.addImage(
          letterhead.dataUrl,
          letterhead.pdfFormat,
          xRight,
          7,
          headerDims.width,
          headerDims.height
        );
      } catch {
        // Preventive fallback: skip corrupted image silently
      }
    }

    // Thin light-gray top divider above institutional footer
    doc.setDrawColor(209, 213, 219);
    doc.setLineWidth(0.3);
    doc.line(marginHorizontalMm, footerLineY, pageWidth - marginHorizontalMm, footerLineY);

    // 5-line native institutional footer (8pt solid black #000000, right-aligned, single spacing 1.0)
    doc.setTextColor(
      OFFICIAL_PDF_FOOTER_RGB[0],
      OFFICIAL_PDF_FOOTER_RGB[1],
      OFFICIAL_PDF_FOOTER_RGB[2]
    );
    doc.setFontSize(8);

    let lineY = footerLineY + 3.2;
    for (const line of OFFICIAL_FOOTER_LINES) {
      doc.setFont('helvetica', line.bold ? 'bold' : 'normal');
      doc.text(line.text, pageWidth - marginHorizontalMm, lineY, { align: 'right' });
      lineY += 2.85;
    }
  }
}
