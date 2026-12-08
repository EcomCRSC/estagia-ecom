import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  HeadingLevel,
  Header,
  Footer,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  ShadingType,
  ImageRun,
} from 'docx';
import { saveAs } from 'file-saver';
import JSZip from 'jszip';
import {
  FormatType,
  DocumentFormatting,
  Goal2027,
  ActivityRecord2027,
  ExtraordinaryDemand2027,
} from '../types';
import { FORMAT_METADATA } from '../constants/defaultKnowledgeBase';
import {
  IndividualReportExportParams,
  buildIndividualReportBaseFilename,
} from './pdfExportService';
import { parseCerimonialDocument } from '../utils/cerimonialParser';
import {
  fetchOfficialLetterhead,
  fitDimensionsProportional,
  LetterheadImageData,
  OFFICIAL_FOOTER_LINES,
} from '../utils/letterheadUtils';

const OFFICIAL_DOCX_FONT = 'Arial';
const OFFICIAL_FOOTER_FONT = 'Verdana';

const OFFICIAL_DOCX_MARGINS_STANDARD = {
  top: 1500,
  bottom: 1300,
  left: 1440,
  right: 1440,
  header: 400,
  footer: 400,
};

const OFFICIAL_DOCX_MARGINS_REPORT = {
  top: 1500,
  bottom: 1300,
  left: 1134,
  right: 1134,
  header: 400,
  footer: 400,
};

function buildOfficialDocumentStyles(paragraphSpacing?: { line?: number; after?: number }) {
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

function buildOfficialHeader(letterhead: LetterheadImageData | null): Header {
  if (!letterhead) {
    return new Header({ children: [] });
  }

  const dims = fitDimensionsProportional(letterhead.width, letterhead.height, 540, 68);

  return new Header({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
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

function buildOfficialFooter(): Footer {
  return new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 0, line: 200 },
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
              font: OFFICIAL_FOOTER_FONT,
              size: 16, // 8pt
              color: '000000',
              bold: line.bold,
              break: idx > 0 ? 1 : undefined,
            })
        ),
      }),
    ],
  });
}

/**
 * Parses inline markdown (**bold**, *italic*) into Word TextRuns
 */
function parseInlineRuns(
  text: string,
  defaultFont: string,
  defaultSizeHalfPt: number,
  defaultColor = '000000',
  forceBold = false,
  forceItalics = false
): TextRun[] {
  const runs: TextRun[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|[^*]+)/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const chunk = match[0];
    if (chunk.startsWith('**') && chunk.endsWith('**') && chunk.length >= 4) {
      runs.push(
        new TextRun({
          text: chunk.slice(2, -2),
          bold: true,
          italics: forceItalics,
          font: defaultFont,
          size: defaultSizeHalfPt,
          color: defaultColor,
        })
      );
    } else if (chunk.startsWith('*') && chunk.endsWith('*') && chunk.length >= 2) {
      runs.push(
        new TextRun({
          text: chunk.slice(1, -1),
          italics: true,
          bold: forceBold,
          font: defaultFont,
          size: defaultSizeHalfPt,
          color: defaultColor,
        })
      );
    } else {
      runs.push(
        new TextRun({
          text: chunk,
          bold: forceBold,
          italics: forceItalics,
          font: defaultFont,
          size: defaultSizeHalfPt,
          color: defaultColor,
        })
      );
    }
  }

  if (runs.length === 0) {
    runs.push(
      new TextRun({
        text,
        bold: forceBold,
        italics: forceItalics,
        font: defaultFont,
        size: defaultSizeHalfPt,
        color: defaultColor,
      })
    );
  }

  return runs;
}

/**
 * Parses inline Cerimonial runs:
 * - [BRACKETED RUBRICS] -> Arial 10pt (20), italic, UPPERCASE, red (#B91C1C)
 * - MC / MC: / MC – -> Arial 16pt (32), bold, Word Accent 1 Blue (#4472C4)
 * - **Bold Authorities / Attention Points** -> Arial 16pt (32), bold, black (#000000)
 * - Regular speech text -> Arial 16pt (32), normal (or bold when forceBold), black (#000000)
 */
function parseCerimonialInlineRuns(
  text: string,
  font: string,
  speechSizeHalfPt: number,
  rubricSizeHalfPt: number,
  forceBold = false
): TextRun[] {
  const normalized = text.replace(/\*\*MC(\s*[:–-])?\*\*/g, 'MC$1');
  const runs: TextRun[] = [];
  const regex = /(\[[^\]]+\]|\*\*[^*]+\*\*|\*[^*]+\*|\bMC(?:\s*[:–-])?)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      const plain = normalized.slice(lastIndex, match.index);
      runs.push(
        new TextRun({
          text: plain,
          font,
          size: speechSizeHalfPt,
          bold: forceBold,
          italics: false,
          color: '000000',
        })
      );
    }

    const chunk = match[0];
    if (chunk.startsWith('[') && chunk.endsWith(']')) {
      runs.push(
        new TextRun({
          text: chunk.toUpperCase(),
          font,
          size: rubricSizeHalfPt,
          bold: false,
          italics: true,
          color: 'B91C1C',
        })
      );
    } else if (/^MC(?:\s*[:–-])?$/.test(chunk)) {
      runs.push(
        new TextRun({
          text: chunk,
          font,
          size: speechSizeHalfPt,
          bold: true,
          italics: false,
          color: '4472C4',
        })
      );
    } else if (chunk.startsWith('**') && chunk.endsWith('**') && chunk.length >= 4) {
      const inner = chunk.slice(2, -2);
      const innerParts = inner.split(/(\[[^\]]+\])/g);
      for (const innerPart of innerParts) {
        if (!innerPart) continue;
        if (innerPart.startsWith('[') && innerPart.endsWith(']')) {
          runs.push(
            new TextRun({
              text: innerPart.toUpperCase(),
              font,
              size: rubricSizeHalfPt,
              bold: false,
              italics: true,
              color: 'B91C1C',
            })
          );
        } else {
          runs.push(
            new TextRun({
              text: innerPart,
              font,
              size: speechSizeHalfPt,
              bold: true,
              italics: false,
              color: '000000',
            })
          );
        }
      }
    } else if (chunk.startsWith('*') && chunk.endsWith('*') && chunk.length >= 2) {
      runs.push(
        new TextRun({
          text: chunk.slice(1, -1),
          font,
          size: speechSizeHalfPt,
          bold: forceBold,
          italics: true,
          color: '000000',
        })
      );
    }

    lastIndex = match.index + chunk.length;
  }

  if (lastIndex < normalized.length) {
    runs.push(
      new TextRun({
        text: normalized.slice(lastIndex),
        font,
        size: speechSizeHalfPt,
        bold: forceBold,
        italics: false,
        color: '000000',
      })
    );
  }

  if (runs.length === 0) {
    runs.push(
      new TextRun({
        text: normalized,
        font,
        size: speechSizeHalfPt,
        bold: forceBold,
        italics: false,
        color: '000000',
      })
    );
  }

  return runs;
}

/**
 * Checks if a line is a standalone italic subtitle (*Linha fina...*)
 */
function isStandaloneItalicLine(trimmed: string): boolean {
  return (
    trimmed.startsWith('*') &&
    !trimmed.startsWith('**') &&
    !trimmed.startsWith('* ') &&
    trimmed.endsWith('*') &&
    trimmed.length > 2 &&
    !trimmed.slice(1, -1).includes('*')
  );
}

/**
 * Builds a Word (.docx) Blob strictly following CRSC/Ecom formatting rules:
 * - Notícia & Release: Arial, line 276 (1.15), after 160, Justified; Title (#) 14pt bold; Linha fina (*...*) 12pt italic after 200; Intertítulos (##) 12pt bold before 160 after 80; no empty paragraphs
 * - Cerimonial: Centered 3-line bold header (18pt / 14pt / 12pt) + 1 blank line; Arial, line 360 (1.5); MC in 16pt bold #4472C4; Rubrics ([...]) 10pt italic UPPERCASE #B91C1C; Speech 16pt left-aligned; 2 blank lines between consecutive authorities
 */
export async function createDocxBlob(
  text: string,
  formatType: FormatType,
  _customFormatting?: DocumentFormatting,
  preloadedLetterhead?: LetterheadImageData | null
): Promise<Blob> {
  const letterhead =
    preloadedLetterhead !== undefined ? preloadedLetterhead : await fetchOfficialLetterhead();
  const isCerimonial = formatType === 'cerimonial';
  const bodyFont = OFFICIAL_DOCX_FONT;
  const bodySizeHalfPt = isCerimonial ? 32 : 24; // Cerimonial speech 16pt (32), Notícia/Release 12pt (24)
  const titleSizeHalfPt = isCerimonial ? 36 : 28; // Cerimonial Doc Title 18pt (36), Notícia/Release 14pt (28)
  const rubricSizeHalfPt = 20; // Cerimonial Rubrics 10pt (20)
  const lineSpacingTwips = isCerimonial ? 360 : 276; // 1.5 -> 360, 1.15 -> 276
  const defaultAfterTwips = isCerimonial ? 200 : 160;
  const bodyAlignment = isCerimonial ? AlignmentType.LEFT : AlignmentType.JUSTIFIED;

  const paragraphs: Paragraph[] = [];

  if (isCerimonial) {
    const { header, blocks } = parseCerimonialDocument(text);

    // 1. Cabeçalho Centralizado (18pt / 14pt / 12pt em negrito)
    paragraphs.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { line: lineSpacingTwips, after: 80 },
        children: [
          new TextRun({
            text: header.docTitle,
            font: bodyFont,
            size: 36, // 18pt
            bold: true,
            color: '000000',
          }),
        ],
      })
    );

    if (header.eventName) {
      paragraphs.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { line: lineSpacingTwips, after: 80 },
          children: [
            new TextRun({
              text: header.eventName,
              font: bodyFont,
              size: 28, // 14pt
              bold: true,
              color: '000000',
            }),
          ],
        })
      );
    }

    if (header.dateTime) {
      paragraphs.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { line: lineSpacingTwips, after: 0 },
          children: [
            new TextRun({
              text: header.dateTime,
              font: bodyFont,
              size: 24, // 12pt
              bold: true,
              color: '000000',
            }),
          ],
        })
      );
    }

    // Separação: 1 linha em branco (um parágrafo vazio) entre cabeçalho e corpo do roteiro
    paragraphs.push(
      new Paragraph({
        spacing: { line: lineSpacingTwips, after: 0 },
        children: [],
      })
    );

    // 2. Corpo do Roteiro de Cerimonial
    for (const block of blocks) {
      for (let b = 0; b < block.blankLinesBefore; b++) {
        paragraphs.push(
          new Paragraph({
            spacing: { line: lineSpacingTwips, after: 0 },
            children: [],
          })
        );
      }

      if (block.kind === 'rubric') {
        paragraphs.push(
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: {
              line: lineSpacingTwips,
              before: 120,
              after: 120,
            },
            children: [
              new TextRun({
                text: block.text.toUpperCase(),
                font: bodyFont,
                size: rubricSizeHalfPt, // 10pt (20)
                bold: false,
                italics: true,
                color: 'B91C1C',
              }),
            ],
          })
        );
        continue;
      }

      if (block.kind === 'heading') {
        paragraphs.push(
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: {
              line: lineSpacingTwips,
              before: 120,
              after: 160,
            },
            children: [
              new TextRun({
                text: block.text.toUpperCase(),
                font: bodyFont,
                size: bodySizeHalfPt,
                bold: true,
                color: '000000',
              }),
            ],
          })
        );
        continue;
      }

      if (block.kind === 'speaker_mc_line') {
        paragraphs.push(
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: {
              line: lineSpacingTwips,
              before: 120,
              after: 80,
            },
            children: [
              new TextRun({
                text: block.text,
                font: bodyFont,
                size: bodySizeHalfPt, // 16pt (32)
                bold: true,
                color: '4472C4',
              }),
            ],
          })
        );
        continue;
      }

      if (block.kind === 'speaker_legacy') {
        paragraphs.push(
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: {
              line: lineSpacingTwips,
              before: 120,
              after: 80,
            },
            children: [
              new TextRun({
                text: block.text,
                font: bodyFont,
                size: bodySizeHalfPt,
                bold: true,
                color: '000000',
              }),
            ],
          })
        );
        continue;
      }

      if (block.kind === 'authority_item') {
        paragraphs.push(
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: {
              line: lineSpacingTwips,
              after: 0,
            },
            children: parseCerimonialInlineRuns(
              block.text,
              bodyFont,
              bodySizeHalfPt,
              rubricSizeHalfPt,
              true
            ),
          })
        );
        continue;
      }

      if (block.kind === 'bullet') {
        paragraphs.push(
          new Paragraph({
            bullet: { level: 0 },
            alignment: AlignmentType.LEFT,
            spacing: {
              line: lineSpacingTwips,
              after: 160,
            },
            children: parseCerimonialInlineRuns(
              block.text,
              bodyFont,
              bodySizeHalfPt,
              rubricSizeHalfPt,
              false
            ),
          })
        );
        continue;
      }

      paragraphs.push(
        new Paragraph({
          alignment: AlignmentType.LEFT,
          spacing: {
            line: lineSpacingTwips,
            after: defaultAfterTwips,
          },
          children: parseCerimonialInlineRuns(
            block.text,
            bodyFont,
            bodySizeHalfPt,
            rubricSizeHalfPt,
            false
          ),
        })
      );
    }
  } else {
    const nonEmptyLines = text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    for (let i = 0; i < nonEmptyLines.length; i++) {
      const trimmed = nonEmptyLines[i];

    // 1. Título (1ª linha / #): Arial 14pt (28), negrito, spacing after 120
    if (trimmed.startsWith('# ')) {
      const headingText = trimmed.replace(/^#\s+/, '').replace(/^\*\*|\*\*$/g, '').trim();
      paragraphs.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          alignment: AlignmentType.LEFT,
          spacing: { line: lineSpacingTwips, after: 120 },
          children: [
            new TextRun({
              text: headingText,
              font: bodyFont,
              size: titleSizeHalfPt,
              bold: true,
              italics: false,
              color: '000000',
            }),
          ],
        })
      );
      continue;
    }

    // 2. Linha fina (2ª linha / *...* ou legado ## *...*): Arial 12pt (24), itálico, spacing after 200
    if (
      isStandaloneItalicLine(trimmed) ||
      (i === 1 && trimmed.startsWith('## '))
    ) {
      const subText = trimmed
        .replace(/^##\s+/, '')
        .replace(/^[\*_]+|[\*_]+$/g, '')
        .trim();
      paragraphs.push(
        new Paragraph({
          alignment: bodyAlignment,
          spacing: { line: lineSpacingTwips, after: 200 },
          children: [
            new TextRun({
              text: subText,
              font: bodyFont,
              size: bodySizeHalfPt,
              bold: false,
              italics: true,
              color: '000000',
            }),
          ],
        })
      );
      continue;
    }

    // 3. Intertítulos (## ou ### legado): Arial 12pt (24), negrito, before 160, after 80
    if (trimmed.startsWith('## ') || trimmed.startsWith('### ')) {
      const interText = trimmed
        .replace(/^#{2,3}\s+/, '')
        .replace(/^\*\*|\*\*$/g, '')
        .trim();
      paragraphs.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          alignment: AlignmentType.LEFT,
          spacing: { line: lineSpacingTwips, before: 160, after: 80 },
          children: [
            new TextRun({
              text: interText,
              font: bodyFont,
              size: bodySizeHalfPt,
              bold: true,
              italics: false,
              color: '000000',
            }),
          ],
        })
      );
      continue;
    }

    // 4. Assinatura institucional: Equipe de Comunicação/CRSC em negrito
    if (
      trimmed.includes('Equipe de Comunicação/CRSC') ||
      trimmed.includes('Equipe de Comunicação / CRSC')
    ) {
      const cleanSig = trimmed.replace(/^\*\*|\*\*$/g, '').trim();
      paragraphs.push(
        new Paragraph({
          alignment: bodyAlignment,
          spacing: { line: lineSpacingTwips, after: defaultAfterTwips },
          children: [
            new TextRun({
              text: cleanSig,
              font: bodyFont,
              size: bodySizeHalfPt,
              bold: true,
              italics: false,
              color: '000000',
            }),
          ],
        })
      );
      continue;
    }

    // 5. Bullet items
    if (trimmed.startsWith('• ') || trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      const bulletText = trimmed.replace(/^[•\-*]\s+/, '');
      paragraphs.push(
        new Paragraph({
          bullet: { level: 0 },
          alignment: bodyAlignment,
          spacing: {
            line: lineSpacingTwips,
            after: defaultAfterTwips,
          },
          children: parseInlineRuns(bulletText, bodyFont, bodySizeHalfPt, '000000'),
        })
      );
      continue;
    }

    // 6. Corpo do texto normal: Arial 12pt (24), line 276 (1.15), after 160, Justificado
    paragraphs.push(
      new Paragraph({
        alignment: bodyAlignment,
        spacing: {
          line: lineSpacingTwips,
          after: defaultAfterTwips,
        },
        children: parseInlineRuns(trimmed, bodyFont, bodySizeHalfPt, '000000'),
      })
    );
    }
  }

  const doc = new Document({
    styles: buildOfficialDocumentStyles({
      line: lineSpacingTwips,
      after: defaultAfterTwips,
    }),
    sections: [
      {
        properties: {
          page: {
            margin: OFFICIAL_DOCX_MARGINS_STANDARD,
          },
        },
        headers: {
          default: buildOfficialHeader(letterhead),
        },
        footers: {
          default: buildOfficialFooter(),
        },
        children: paragraphs,
      },
    ],
  });

  return await Packer.toBlob(doc);
}

export async function exportToDocx(
  text: string,
  formatType: FormatType,
  customFormatting?: DocumentFormatting,
  titleOverride?: string
): Promise<void> {
  const safeBase = (titleOverride || `CRSC_Ecom_${formatType}_${new Date().toISOString().slice(0, 10)}`)
    .replace(/[/\\?%*:|"<>]/g, '_')
    .slice(0, 80);
  const blob = await createDocxBlob(text, formatType, customFormatting);
  saveAs(blob, `${safeBase}.docx`);
}

export interface BatchDocxItem {
  formatType: FormatType;
  content: string;
  customFormatting?: DocumentFormatting;
}

const FORMAT_FILE_PREFIX: Record<FormatType, string> = {
  noticia: 'Noticia',
  release: 'Release',
  cerimonial: 'Cerimonial',
};

function sanitizeZipSlug(raw: string): string {
  return raw
    .replace(/^#+\s*/, '')
    .replace(/\.pdf$/i, '')
    .replace(/[/\\?%*:|"<>]/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50);
}

export async function exportBatchToZip(
  items: BatchDocxItem[],
  demandName?: string
): Promise<void> {
  const validItems = items.filter((item) => item.content.trim().length > 0);
  if (validItems.length === 0) return;

  const zip = new JSZip();

  let baseSlug = demandName ? sanitizeZipSlug(demandName) : '';
  if (!baseSlug) {
    const firstHeading = validItems[0].content
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.startsWith('# '));
    baseSlug = firstHeading ? sanitizeZipSlug(firstHeading) : 'Evento_CRSC';
  }
  if (!baseSlug) {
    baseSlug = 'Evento_CRSC';
  }

  const letterhead = await fetchOfficialLetterhead();

  for (const item of validItems) {
    const blob = await createDocxBlob(
      item.content,
      item.formatType,
      item.customFormatting || FORMAT_METADATA[item.formatType].defaultFormatting,
      letterhead
    );
    const fileName = `${FORMAT_FILE_PREFIX[item.formatType]}_${baseSlug}.docx`;
    zip.file(fileName, blob);
  }

  const zipBlob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const zipFileName = baseSlug.toLowerCase().includes('crsc')
    ? `${baseSlug}_Documentos.zip`
    : `${baseSlug}_CRSC_Documentos.zip`;

  saveAs(zipBlob, zipFileName);
}

export interface ManagementReportParams {
  periodLabel: string;
  goalFilterLabel: string;
  goals: Goal2027[];
  activities: ActivityRecord2027[];
  extraordinaryDemands: ExtraordinaryDemand2027[];
  summaryStats: {
    totalGoals: number;
    actionsInProgress: number;
    actionsAwaiting?: number;
    actionsCompleted: number;
    actionsDelayed: number;
    demandsStarted?: number;
    registeredDeliveries: number;
    extraordinaryCount: number;
  };
}

export async function exportManagementReportDocx(
  params: ManagementReportParams
): Promise<void> {
  const {
    periodLabel,
    goalFilterLabel,
    goals,
    activities,
    extraordinaryDemands,
    summaryStats,
  } = params;

  const letterhead = await fetchOfficialLetterhead();
  const font = OFFICIAL_DOCX_FONT;
  const cellBorders = {
    top: { style: BorderStyle.SINGLE, size: 1, color: 'D6D3D1' },
    bottom: { style: BorderStyle.SINGLE, size: 1, color: 'D6D3D1' },
    left: { style: BorderStyle.SINGLE, size: 1, color: 'D6D3D1' },
    right: { style: BorderStyle.SINGLE, size: 1, color: 'D6D3D1' },
  };

  const makeCell = (text: string, bold = false, shaded = false) =>
    new TableCell({
      borders: cellBorders,
      shading: shaded ? { type: ShadingType.CLEAR, color: 'auto', fill: 'F8F7F6' } : undefined,
      margins: { top: 80, bottom: 80, left: 100, right: 100 },
      children: [
        new Paragraph({
          spacing: { line: 260, after: 0 },
          children: [
            new TextRun({
              text,
              font,
              size: 20, // 10pt for dense multi-column tables
              bold,
              color: '000000',
            }),
          ],
        }),
      ],
    });

  const children: Array<Paragraph | Table> = [];

  // Title & Metadata
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: 'Relatório Gerencial de Comunicação — Planejamento 2027',
          font,
          size: 28, // 14pt bold
          bold: true,
          color: '000000',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: 'Coordenadoria de Reintegração Social e Cidadania (CRSC) · Equipe de Comunicação (Ecom)',
          font,
          size: 24, // 12pt
          bold: true,
          color: '000000',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: `Recorte: ${periodLabel} · Filtro de Metas: ${goalFilterLabel} · Emitido em ${new Date().toLocaleDateString('pt-BR')}`,
          font,
          size: 24, // 12pt
          italics: true,
          color: '000000',
        }),
      ],
    })
  );

  // 1. Resumo dos Indicadores
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 120, after: 100 },
      children: [
        new TextRun({
          text: '1. Resumo Executivo dos Indicadores',
          font,
          size: 24,
          bold: true,
          color: '000000',
        }),
      ],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            makeCell('Indicador', true, true),
            makeCell('Total Apurado', true, true),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Total de Metas Estratégicas 2027'),
            makeCell(String(summaryStats.totalGoals), true),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Ações em Andamento / Aguardando'),
            makeCell(String(summaryStats.actionsInProgress), true),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Ações Concluídas'),
            makeCell(String(summaryStats.actionsCompleted), true),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Ações Atrasadas'),
            makeCell(String(summaryStats.actionsDelayed), true),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Demandas Iniciadas no Período'),
            makeCell(String(summaryStats.demandsStarted ?? 0), true),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Entregas Registradas no Período'),
            makeCell(String(summaryStats.registeredDeliveries), true),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Demandas Extraordinárias no Período'),
            makeCell(String(summaryStats.extraordinaryCount), true),
          ],
        }),
      ],
    })
  );

  // 2. Status das Metas e Ações
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 240, after: 100 },
      children: [
        new TextRun({
          text: '2. Acompanhamento das Metas e Ações',
          font,
          size: 24,
          bold: true,
          color: '000000',
        }),
      ],
    })
  );

  for (const goal of goals) {
    children.push(
      new Paragraph({
        spacing: { before: 160, after: 60 },
        children: [
          new TextRun({
            text: `${goal.number} — ${goal.title}`,
            font,
            size: 24,
            bold: true,
            color: '000000',
          }),
        ],
      })
    );

    if (goal.estimatedCost || goal.milestoneNote) {
      children.push(
        new Paragraph({
          spacing: { after: 80 },
          children: [
            new TextRun({
              text: [
                goal.estimatedCost ? `Custo previsto: ${goal.estimatedCost}` : '',
                goal.milestoneNote ? goal.milestoneNote : '',
              ]
                .filter(Boolean)
                .join(' · '),
              font,
              size: 22,
              italics: true,
              color: '000000',
            }),
          ],
        })
      );
    }

    const actionRows = [
      new TableRow({
        children: [
          makeCell('Ação', true, true),
          makeCell('Prazo', true, true),
          makeCell('Realizado / Meta', true, true),
          makeCell('Status', true, true),
        ],
      }),
      ...goal.actions.map((act) => {
        const pct =
          act.metaNumerica > 0
            ? Math.min(100, Math.round((act.realizadoAtual / act.metaNumerica) * 100))
            : 0;
        return new TableRow({
          children: [
            makeCell(`${act.code}: ${act.title}`),
            makeCell(act.deadlineLabel),
            makeCell(`${act.realizadoAtual} / ${act.metaNumerica} ${act.unitLabel} (${pct}%)`),
            makeCell(act.status, true),
          ],
        });
      }),
    ];

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: actionRows,
      })
    );
  }

  // 3. Entregas Realizadas com Links de Comprovação
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 260, after: 100 },
      children: [
        new TextRun({
          text: '3. Entregas Vinculadas e Evidências Registradas',
          font,
          size: 24,
          bold: true,
          color: '000000',
        }),
      ],
    })
  );

  if (activities.length === 0) {
    children.push(
      new Paragraph({
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: 'Nenhuma entrega vinculada registrada neste recorte.',
            font,
            size: 24,
            italics: true,
            color: '000000',
          }),
        ],
      })
    );
  } else {
    const goalMap = new Map(goals.map((g) => [g.id, g]));
    for (const item of activities) {
      const g = goalMap.get(item.goalId);
      const act = g?.actions.find((a) => a.id === item.actionId);
      const headerLine = `${item.date} · ${g?.number || 'META'} (${act?.code || 'Ação'}) · ${item.unitOrLocation} · Qtd: ${item.quantity} · ${item.validationStatus}`;
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 30 },
          children: [
            new TextRun({
              text: headerLine,
              font,
              size: 24,
              bold: true,
              color: '000000',
            }),
          ],
        })
      );
      if (item.title || item.observations) {
        children.push(
          new Paragraph({
            spacing: { after: 20 },
            children: [
              new TextRun({
                text: [item.title, item.observations].filter(Boolean).join(' — '),
                font,
                size: 24,
                color: '000000',
              }),
            ],
          })
        );
      }
      if (item.evidenceLink) {
        children.push(
          new Paragraph({
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: `Evidência: ${item.evidenceLink}`,
                font,
                size: 22,
                color: '000000',
              }),
            ],
          })
        );
      }
    }
  }

  // 4. Demandas Extraordinárias
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 260, after: 100 },
      children: [
        new TextRun({
          text: '4. Demandas Extraordinárias (Fora do Planejamento Original)',
          font,
          size: 24,
          bold: true,
          color: '000000',
        }),
      ],
    })
  );

  if (extraordinaryDemands.length === 0) {
    children.push(
      new Paragraph({
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: 'Nenhuma demanda extraordinária registrada neste recorte.',
            font,
            size: 24,
            italics: true,
            color: '000000',
          }),
        ],
      })
    );
  } else {
    for (const d of extraordinaryDemands) {
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 30 },
          children: [
            new TextRun({
              text: `${d.date} · Solicitante: ${d.requester} (${d.origin})`,
              font,
              size: 24,
              bold: true,
              color: '000000',
            }),
          ],
        }),
        new Paragraph({
          spacing: { after: d.evidenceLink ? 20 : 80 },
          children: [
            new TextRun({
              text: d.description,
              font,
              size: 24,
              color: '000000',
            }),
          ],
        })
      );
      if (d.evidenceLink) {
        children.push(
          new Paragraph({
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: `Evidência: ${d.evidenceLink}`,
                font,
                size: 22,
                color: '000000',
              }),
            ],
          })
        );
      }
    }
  }

  const doc = new Document({
    styles: buildOfficialDocumentStyles(),
    sections: [
      {
        properties: {
          page: {
            margin: OFFICIAL_DOCX_MARGINS_REPORT,
          },
        },
        headers: {
          default: buildOfficialHeader(letterhead),
        },
        footers: {
          default: buildOfficialFooter(),
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const slug = periodLabel
    .replace(/[/\\?%*:|"<>]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 40);
  saveAs(blob, `Relatorio_Gerencial_CRSC_2027_${slug}.docx`);
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64Part = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  const binary = atob(base64Part);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Exports an Individual / Circumstantiated Action Report as .docx
 * Filename strictly follows: Plan2027_ECOM_MetaXX_AçãoYY_Relatório_XYZW.docx
 */
export async function exportIndividualReportDocx(
  params: IndividualReportExportParams
): Promise<void> {
  const letterhead = await fetchOfficialLetterhead();
  const { goal, action, reportIdCode, headerType, bodyText, images, signature } = params;
  const font = OFFICIAL_DOCX_FONT;
  const bodySizeHalfPt = 24; // 12pt
  const lineSpacingTwips = 276; // 1.15

  const children: Paragraph[] = [];

  // 1. Formal Institutional Header
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: headerType,
          font,
          size: 28, // 14pt
          bold: true,
          color: '000000',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: 'Coordenadoria de Reintegração Social e Cidadania (CRSC) · Equipe de Comunicação (Ecom)',
          font,
          size: 24, // 12pt
          color: '000000',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [
        new TextRun({
          text: `Identificador: ${reportIdCode.trim() || '0001'} · Emitido em ${new Date().toLocaleDateString('pt-BR')}`,
          font,
          size: 24, // 12pt
          italics: true,
          color: '000000',
        }),
      ],
    })
  );

  // 2. Meta & Action Title in Bold
  children.push(
    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { before: 80, after: 80, line: lineSpacingTwips },
      children: [
        new TextRun({
          text: `${goal.number} - ${goal.title}`,
          font,
          size: bodySizeHalfPt,
          bold: true,
          color: '000000',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { after: 200, line: lineSpacingTwips },
      children: [
        new TextRun({
          text: `${action.code.toUpperCase()} – ${action.title}`,
          font,
          size: bodySizeHalfPt,
          bold: true,
          color: '000000',
        }),
      ],
    })
  );

  // 3. Body Paragraphs (Justified, Arial 12pt)
  const paragraphs = bodyText
    .split('\n')
    .map((p) => p.trim())
    .filter(Boolean);

  for (const para of paragraphs) {
    const cleanPara = para.replace(/^#+\s*/, '');
    children.push(
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { line: lineSpacingTwips, after: 140 },
        children: parseInlineRuns(cleanPara, font, bodySizeHalfPt, '000000'),
      })
    );
  }

  // 4. Centered Visual Evidence Images in Body
  if (images.length > 0) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 200, after: 120 },
        children: [
          new TextRun({
            text: 'Evidências Visuais Anexadas',
            font,
            size: bodySizeHalfPt,
            bold: true,
            color: '000000',
          }),
        ],
      })
    );

    const maxW = 480;
    const maxH = 340;

    for (const img of images) {
      const ratio = img.width > 0 && img.height > 0 ? img.width / img.height : 16 / 9;
      let drawW = maxW;
      let drawH = Math.round(drawW / ratio);
      if (drawH > maxH) {
        drawH = maxH;
        drawW = Math.round(drawH * ratio);
      }

      const imageBytes = dataUrlToUint8Array(img.dataUrl);

      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 100, after: 60 },
          children: [
            new ImageRun({
              type: img.mimeType === 'image/png' ? 'png' : 'jpg',
              data: imageBytes,
              transformation: {
                width: drawW,
                height: drawH,
              },
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 180 },
          children: [
            new TextRun({
              text: img.name,
              font,
              size: 20, // 10pt caption
              italics: true,
              color: '000000',
            }),
          ],
        })
      );
    }
  }

  // 5. Left-aligned Signature Block at End
  children.push(
    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { before: 420, after: 40 },
      children: [
        new TextRun({
          text: '________________________________________',
          font,
          size: bodySizeHalfPt,
          color: '000000',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { after: 40 },
      children: [
        new TextRun({
          text: signature.serverName.trim() || 'Servidor Responsável',
          font,
          size: bodySizeHalfPt,
          bold: true,
          color: '000000',
        }),
      ],
    })
  );

  if (signature.role.trim()) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.LEFT,
        spacing: { after: 40 },
        children: [
          new TextRun({
            text: signature.role.trim(),
            font,
            size: bodySizeHalfPt,
            color: '000000',
          }),
        ],
      })
    );
  }

  children.push(
    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: signature.sector.trim() || 'Equipe de Comunicação CRSC',
          font,
          size: bodySizeHalfPt,
          color: '000000',
        }),
      ],
    })
  );

  const doc = new Document({
    styles: buildOfficialDocumentStyles({
      line: lineSpacingTwips,
      after: 140,
    }),
    sections: [
      {
        properties: {
          page: {
            margin: OFFICIAL_DOCX_MARGINS_STANDARD,
          },
        },
        headers: {
          default: buildOfficialHeader(letterhead),
        },
        footers: {
          default: buildOfficialFooter(),
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const baseFilename = buildIndividualReportBaseFilename(goal, action, reportIdCode);
  saveAs(blob, `${baseFilename}.docx`);
}
