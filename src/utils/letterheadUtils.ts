export interface LetterheadImageData {
  bytes: Uint8Array;
  dataUrl: string;
  mimeType: 'image/png' | 'image/jpeg';
  docxType: 'png' | 'jpg';
  pdfFormat: 'PNG' | 'JPEG';
  width: number;
  height: number;
}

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
    // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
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
  let width = maxWidth;
  let height = width / ratio;
  if (height > maxHeight) {
    height = maxHeight;
    width = height * ratio;
  }
  return { width, height };
}

/**
 * Loads the official letterhead header image from `${import.meta.env.BASE_URL}timbrado-topo.png`.
 * Protected by preventive try/catch and magic-byte validation so exports never fail
 * if the image is unavailable or returns an SPA HTML fallback.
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

    let dims = isPng ? parsePngDimensions(bytes) : parseJpegDimensions(bytes);
    if (!dims) {
      dims = await loadDimensionsViaBrowserImage(dataUrl);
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
