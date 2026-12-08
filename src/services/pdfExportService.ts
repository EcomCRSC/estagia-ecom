import { jsPDF } from 'jspdf';
import {
  Goal2027,
  GoalAction2027,
  IndividualReportHeaderType,
  ReportEvidenceImage,
  ReportSignatureConfig,
  PendingRequestItem,
} from '../types';
import {
  fetchOfficialLetterhead,
  fitDimensionsProportional,
  LetterheadImageData,
  OFFICIAL_FOOTER_LINES,
} from '../utils/letterheadUtils';

export interface IndividualReportExportParams {
  goal: Goal2027;
  action: GoalAction2027;
  reportIdCode: string; // XYZW
  headerType: IndividualReportHeaderType;
  bodyText: string;
  images: ReportEvidenceImage[];
  signature: ReportSignatureConfig;
}

const PDF_TOP_START_Y_MM = 29;
const PDF_BOTTOM_SAFE_LIMIT_OFFSET_MM = 27;

/**
 * Draws the official letterhead header image and native 5-line institutional footer
 * on every page of a jsPDF A4 document without overlapping body content.
 */
function applyOfficialPdfLetterhead(
  doc: jsPDF,
  letterhead: LetterheadImageData | null,
  marginX: number
): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - marginX * 2;
  const totalPages = doc.getNumberOfPages();

  const headerDims = letterhead
    ? fitDimensionsProportional(letterhead.width, letterhead.height, contentWidth, 18)
    : null;

  const footerLineY = pageHeight - 23;

  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);

    // Top centered header image (if loaded)
    if (letterhead && headerDims) {
      try {
        const xCentered = (pageWidth - headerDims.width) / 2;
        doc.addImage(
          letterhead.dataUrl,
          letterhead.pdfFormat,
          xCentered,
          6.5,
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
    doc.line(marginX, footerLineY, pageWidth - marginX, footerLineY);

    // 5-line native institutional footer (8pt solid black, centered)
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(8);

    let lineY = footerLineY + 4;
    for (const line of OFFICIAL_FOOTER_LINES) {
      doc.setFont('helvetica', line.bold ? 'bold' : 'normal');
      doc.text(line.text, pageWidth / 2, lineY, { align: 'center' });
      lineY += 3.4;
    }
  }
}

/**
 * Generates the mandatory exact filename base:
 * Plan2027_ECOM_MetaXX_AçãoYY_Relatório_XYZW
 */
export function buildIndividualReportBaseFilename(
  goal: Goal2027,
  action: GoalAction2027,
  reportIdCode: string
): string {
  const goalMatch = goal.number.match(/(\d+)/);
  const goalNum = (goalMatch ? goalMatch[1] : '01').padStart(2, '0');

  const actionMatch = action.code.match(/(\d+)/);
  const actionNum = (actionMatch ? actionMatch[1] : '01').padStart(2, '0');

  const cleanCode =
    (reportIdCode || '0001')
      .trim()
      .replace(/[/\\?%*:|"<>]/g, '')
      .replace(/\s+/g, '_') || '0001';

  return `Plan2027_ECOM_Meta${goalNum}_Ação${actionNum}_Relatório_${cleanCode}`;
}

/**
 * Exports an Individual / Circumstantiated Action Report as a clean institutional PDF using jsPDF.
 */
export async function exportIndividualReportPdf(
  params: IndividualReportExportParams
): Promise<void> {
  const { goal, action, reportIdCode, headerType, bodyText, images, signature } = params;
  const letterhead = await fetchOfficialLetterhead();

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const marginX = 22;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - PDF_BOTTOM_SAFE_LIMIT_OFFSET_MM;
  let y = PDF_TOP_START_Y_MM;

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > bottomLimit) {
      doc.addPage();
      y = PDF_TOP_START_Y_MM;
    }
  };

  // 1. Formal Institutional Title Block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(0, 0, 0);
  doc.text(headerType, pageWidth / 2, y, { align: 'center' });
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(0, 0, 0);
  doc.text(
    'Coordenadoria de Reintegração Social e Cidadania (CRSC) · Equipe de Comunicação (Ecom)',
    pageWidth / 2,
    y,
    { align: 'center', maxWidth: contentWidth }
  );
  y += 6;

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);
  doc.text(
    `Identificador: ${reportIdCode.trim() || '0001'} · Emitido em ${new Date().toLocaleDateString('pt-BR')}`,
    pageWidth / 2,
    y,
    { align: 'center' }
  );
  y += 5;

  // Divider line
  doc.setDrawColor(209, 213, 219);
  doc.setLineWidth(0.4);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 8;

  // 2. Meta & Action Title in Bold
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(0, 0, 0);

  const metaLine = `${goal.number} - ${goal.title}`;
  const metaLines = doc.splitTextToSize(metaLine, contentWidth);
  ensureSpace(metaLines.length * 5.5 + 4);
  doc.text(metaLines, marginX, y);
  y += metaLines.length * 5.5 + 2;

  const actionLine = `${action.code.toUpperCase()} – ${action.title}`;
  const actionLines = doc.splitTextToSize(actionLine, contentWidth);
  ensureSpace(actionLines.length * 5.5 + 6);
  doc.text(actionLines, marginX, y);
  y += actionLines.length * 5.5 + 6;

  // 3. Body Paragraphs (Justified, 12pt solid black)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(0, 0, 0);

  const paragraphs = bodyText
    .split('\n')
    .map((p) => p.trim())
    .filter(Boolean);

  for (const para of paragraphs) {
    const cleanPara = para.replace(/^#+\s*/, '').replace(/\*\*/g, '');
    const wrapped = doc.splitTextToSize(cleanPara, contentWidth);
    const lineHeight = 5.6;

    for (let i = 0; i < wrapped.length; i++) {
      ensureSpace(lineHeight + 2);
      const isLastLine = i === wrapped.length - 1;
      if (!isLastLine && wrapped.length > 1) {
        doc.text(wrapped[i], marginX, y, {
          align: 'justify',
          maxWidth: contentWidth,
        });
      } else {
        doc.text(wrapped[i], marginX, y, { align: 'left' });
      }
      y += lineHeight;
    }
    y += 3.5;
  }

  // 4. Centered Visual Evidence Images
  if (images.length > 0) {
    y += 4;
    ensureSpace(12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);
    doc.text('Evidências Visuais Anexadas', pageWidth / 2, y, { align: 'center' });
    y += 6;

    const maxImgWidthMm = 140;
    const maxImgHeightMm = 105;

    for (const img of images) {
      const ratio = img.width > 0 && img.height > 0 ? img.width / img.height : 16 / 9;
      let drawW = maxImgWidthMm;
      let drawH = drawW / ratio;
      if (drawH > maxImgHeightMm) {
        drawH = maxImgHeightMm;
        drawW = drawH * ratio;
      }

      ensureSpace(drawH + 14);
      const xCentered = (pageWidth - drawW) / 2;
      const format = img.mimeType === 'image/png' ? 'PNG' : 'JPEG';

      doc.addImage(img.dataUrl, format, xCentered, y, drawW, drawH);
      y += drawH + 4;

      doc.setFont('helvetica', 'italic');
      doc.setFontSize(10);
      doc.setTextColor(0, 0, 0);
      doc.text(img.name, pageWidth / 2, y, { align: 'center' });
      y += 8;
    }
  }

  // 5. Left-aligned Signature Block at End
  y += 10;
  ensureSpace(32);

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.3);
  doc.line(marginX, y, marginX + 78, y);
  y += 5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(0, 0, 0);
  doc.text(signature.serverName.trim() || 'Servidor Responsável', marginX, y);
  y += 5.2;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(0, 0, 0);
  if (signature.role.trim()) {
    doc.text(signature.role.trim(), marginX, y);
    y += 5.2;
  }
  doc.text(signature.sector.trim() || 'Equipe de Comunicação CRSC', marginX, y);

  // Apply official letterhead image + institutional footer across all pages
  applyOfficialPdfLetterhead(doc, letterhead, marginX);

  const baseFilename = buildIndividualReportBaseFilename(goal, action, reportIdCode);
  doc.save(`${baseFilename}.pdf`);
}

/**
 * Sanitizes the request title for safe OS file naming while preserving
 * institutional prefixes like "[estag.IA-Forms] Sugestão de pauta - Nome da Pauta".
 */
export function buildPendingRequestPdfFilename(subject: string): string {
  const sanitized = (subject || 'Solicitacao_CRSC')
    .replace(/\.pdf$/i, '')
    .replace(/[/\\?%*:|"<>]/g, '-')
    .replace(/[\x00-\x1f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 180)
    .trim();

  return `${sanitized || 'Solicitacao_CRSC'}.pdf`;
}

function formatDateTimeForPdf(dataRecebimento?: string): string {
  const trimmed = typeof dataRecebimento === 'string' ? dataRecebimento.trim() : '';
  return trimmed || 'Data não informada';
}

/**
 * Exports a Pending / Archived Request item as a clean institutional PDF using jsPDF.
 */
export async function exportPendingRequestPdf(item: PendingRequestItem): Promise<void> {
  const letterhead = await fetchOfficialLetterhead();

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 20;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - PDF_BOTTOM_SAFE_LIMIT_OFFSET_MM;
  let y = PDF_TOP_START_Y_MM;

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > bottomLimit) {
      doc.addPage();
      y = PDF_TOP_START_Y_MM;
    }
  };

  // Institutional CRSC Title Block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(0, 0, 0);
  doc.text('COORDENADORIA DE REINTEGRAÇÃO SOCIAL E CIDADANIA (CRSC)', pageWidth / 2, y, {
    align: 'center',
  });
  y += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);
  doc.text(
    'Equipe de Comunicação (Ecom) · Registro de Solicitação de Comunicação',
    pageWidth / 2,
    y,
    { align: 'center' }
  );
  y += 5;

  doc.setDrawColor(209, 213, 219);
  doc.setLineWidth(0.4);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 8;

  // Request Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(0, 0, 0);
  const titleLines = doc.splitTextToSize(item.subject || 'Solicitação de Comunicação', contentWidth);
  ensureSpace(titleLines.length * 6 + 6);
  doc.text(titleLines, marginX, y);
  y += titleLines.length * 6 + 3;

  // Metadata block (Type, Received Date, Requester)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);
  const metaParts = [
    `Tipo: ${item.type}`,
    `Recebido em: ${formatDateTimeForPdf(item.dataRecebimento)}`,
  ];
  if (item.requester?.trim()) {
    metaParts.push(`Solicitante: ${item.requester.trim()}`);
  }
  const metaLines = doc.splitTextToSize(metaParts.join('  ·  '), contentWidth);
  ensureSpace(metaLines.length * 5.2 + 6);
  doc.text(metaLines, marginX, y);
  y += metaLines.length * 5.2 + 5;

  doc.setDrawColor(209, 213, 219);
  doc.setLineWidth(0.3);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 7;

  // Full Form Content
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(0, 0, 0);

  const rawLines = (item.content || '(Sem conteúdo textual informado)')
    .replace(/\r\n/g, '\n')
    .split('\n');

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (!trimmed) {
      y += 3.5;
      continue;
    }
    const wrapped = doc.splitTextToSize(trimmed, contentWidth);
    const lineHeight = 5.6;
    for (const wLine of wrapped) {
      ensureSpace(lineHeight + 2);
      doc.text(wLine, marginX, y, { align: 'left' });
      y += lineHeight;
    }
    y += 1.4;
  }

  // Apply official letterhead image + institutional footer across all pages
  applyOfficialPdfLetterhead(doc, letterhead, marginX);

  doc.save(buildPendingRequestPdfFilename(item.subject));
}
