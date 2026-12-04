import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  HeadingLevel,
  Footer,
  PageNumber,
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

/**
 * Parses inline markdown (**bold**, *italic*) into Word TextRuns
 */
function parseInlineRuns(
  text: string,
  defaultFont: string,
  defaultSizeHalfPt: number,
  defaultColor = '1C1917',
  forceBold = false
): TextRun[] {
  const runs: TextRun[] = [];
  const regex = /(\*\*.*?\*\*|\*.*?\*|[^*]+)/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const chunk = match[0];
    if (chunk.startsWith('**') && chunk.endsWith('**') && chunk.length >= 4) {
      runs.push(
        new TextRun({
          text: chunk.slice(2, -2),
          bold: true,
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
        font: defaultFont,
        size: defaultSizeHalfPt,
        color: defaultColor,
      })
    );
  }

  return runs;
}

function mapAlignment(align?: 'left' | 'justify' | 'center') {
  if (align === 'center') return AlignmentType.CENTER;
  if (align === 'justify') return AlignmentType.JUSTIFIED;
  return AlignmentType.LEFT;
}

/**
 * Checks if a cerimonial line is a stage rubric ([PALCO], [HINO]) or speaker marker (MESTRE DE CERIMÔNIAS:)
 */
function isCerimonialRubricOrSpeaker(trimmed: string): boolean {
  if (trimmed.startsWith('[') && trimmed.includes(']')) return true;
  if (/^[A-ZÀ-Ú0-9\s/().-]{3,45}:$/.test(trimmed)) return true;
  if (/^(MESTRE DE CERIMÔNIAS|CERIMONIALISTA|LOCUTOR|APRESENTADOR)\s*:/i.test(trimmed)) return true;
  return false;
}

/**
 * Builds a Word (.docx) Blob strictly following CRSC/Ecom formatting rules:
 * - Notícia & Release: Arial 12pt, line spacing 1.15, justified, bold title 14pt
 * - Cerimonial: Arial 16pt, line spacing 1.5, stage cues & speaker cues in BOLD UPPERCASE
 */
export async function createDocxBlob(
  text: string,
  formatType: FormatType,
  customFormatting?: DocumentFormatting
): Promise<Blob> {
  const defaultFmt = FORMAT_METADATA[formatType].defaultFormatting;
  const formatting: DocumentFormatting = {
    ...defaultFmt,
    ...(customFormatting || {}),
  };

  const isCerimonial = formatType === 'cerimonial';
  const bodyFont = formatting.fontFamily || 'Arial';
  const bodySizePt = formatting.fontSizePt || (isCerimonial ? 16 : 12);
  const bodySizeHalfPt = Math.round(bodySizePt * 2);

  // For Notícia & Release, title is strictly 14pt bold (28 half-pts). For Cerimonial, 18pt bold.
  const titleSizeHalfPt = isCerimonial ? bodySizeHalfPt + 4 : 28;

  // Line spacing in twips: 1.15 -> 276, 1.5 -> 360
  const lineSpacingTwips = Math.round((formatting.lineSpacing || (isCerimonial ? 1.5 : 1.15)) * 240);
  const paragraphSpacingAfter = Math.round(bodySizePt * 12);
  const alignment = isCerimonial ? AlignmentType.LEFT : mapAlignment(formatting.alignment);

  const lines = text.split('\n');
  const paragraphs: Paragraph[] = [];

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      paragraphs.push(
        new Paragraph({
          spacing: { after: Math.round(paragraphSpacingAfter * 0.5) },
          children: [],
        })
      );
      continue;
    }

    // 1. TÍTULO: em negrito (14pt para Notícia/Release)
    if (trimmed.startsWith('# ')) {
      const headingText = trimmed.replace(/^#\s+/, '').replace(/^\*\*|\*\*$/g, '');
      paragraphs.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          alignment: AlignmentType.LEFT,
          spacing: { before: 120, after: 120, line: lineSpacingTwips },
          children: [
            new TextRun({
              text: isCerimonial ? headingText.toUpperCase() : headingText,
              font: bodyFont,
              size: titleSizeHalfPt,
              bold: true,
              color: '1C1917',
            }),
          ],
        })
      );
      continue;
    }

    // 2. LINHA-FINA (SUBTÍTULO): em itálico
    if (trimmed.startsWith('## ')) {
      const subText = trimmed.replace(/^##\s+/, '').replace(/^[\*_]|[\*_]$/g, '');
      paragraphs.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          alignment: alignment,
          spacing: { before: 40, after: 120, line: lineSpacingTwips },
          children: [
            new TextRun({
              text: subText,
              font: bodyFont,
              size: bodySizeHalfPt,
              bold: false,
              italics: true,
              color: '44403C',
            }),
          ],
        })
      );
      continue;
    }

    // 3. ASSINATURA: Equipe de Comunicação/CRSC em negrito
    if (
      trimmed.includes('Equipe de Comunicação/CRSC') ||
      trimmed.includes('Equipe de Comunicação / CRSC')
    ) {
      const cleanSig = trimmed.replace(/^\*\*|\*\*$/g, '').trim();
      paragraphs.push(
        new Paragraph({
          alignment: AlignmentType.LEFT,
          spacing: { before: 40, after: 180, line: lineSpacingTwips },
          children: [
            new TextRun({
              text: cleanSig,
              font: bodyFont,
              size: bodySizeHalfPt,
              bold: true,
              color: '1C1917',
            }),
          ],
        })
      );
      continue;
    }

    // 4. INTERTÍTULO: em negrito
    if (trimmed.startsWith('### ')) {
      const interText = trimmed.replace(/^###\s+/, '').replace(/^\*\*|\*\*$/g, '');
      paragraphs.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          alignment: AlignmentType.LEFT,
          spacing: { before: 200, after: 80, line: lineSpacingTwips },
          children: [
            new TextRun({
              text: interText,
              font: bodyFont,
              size: bodySizeHalfPt + 2,
              bold: true,
              color: '1C1917',
            }),
          ],
        })
      );
      continue;
    }

    // 5. CERIMONIAL: Rubricas, instruções de palco [PALCO] e marcadores de fala em NEGRITO E CAIXA ALTA
    if (isCerimonial && isCerimonialRubricOrSpeaker(trimmed)) {
      paragraphs.push(
        new Paragraph({
          alignment: AlignmentType.LEFT,
          spacing: {
            line: lineSpacingTwips,
            before: 160,
            after: 120,
          },
          children: [
            new TextRun({
              text: trimmed.replace(/\*\*/g, '').toUpperCase(),
              font: bodyFont,
              size: bodySizeHalfPt,
              bold: true,
              color: '4C1D24',
            }),
          ],
        })
      );
      continue;
    }

    // 6. Bullet items
    if (trimmed.startsWith('• ') || trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      const bulletText = trimmed.replace(/^[•\-*]\s+/, '');
      paragraphs.push(
        new Paragraph({
          bullet: { level: 0 },
          alignment,
          spacing: {
            line: lineSpacingTwips,
            after: 80,
          },
          children: parseInlineRuns(bulletText, bodyFont, bodySizeHalfPt, '1C1917'),
        })
      );
      continue;
    }

    // 7. Corpo do texto normal
    paragraphs.push(
      new Paragraph({
        alignment,
        spacing: {
          line: lineSpacingTwips,
          after: paragraphSpacingAfter,
        },
        children: parseInlineRuns(trimmed, bodyFont, bodySizeHalfPt, '1C1917'),
      })
    );
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1440,
              bottom: 1440,
              left: 1440,
              right: 1440,
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: 'Página ',
                    font: bodyFont,
                    size: 16,
                    color: '78716C',
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    font: bodyFont,
                    size: 16,
                    color: '78716C',
                  }),
                  new TextRun({
                    text: ' de ',
                    font: bodyFont,
                    size: 16,
                    color: '78716C',
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    font: bodyFont,
                    size: 16,
                    color: '78716C',
                  }),
                ],
              }),
            ],
          }),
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

  for (const item of validItems) {
    const blob = await createDocxBlob(
      item.content,
      item.formatType,
      item.customFormatting || FORMAT_METADATA[item.formatType].defaultFormatting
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

  const font = 'Arial';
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
              size: 20, // 10pt for dense tables
              bold,
              color: '1C1917',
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
          color: '4C1D24',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: `Coordenadoria de Reintegração Social e Cidadania (CRSC) · Equipe de Comunicação (Ecom)`,
          font,
          size: 22,
          bold: true,
          color: '1C1917',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: `Recorte: ${periodLabel} · Filtro de Metas: ${goalFilterLabel} · Emitido em ${new Date().toLocaleDateString('pt-BR')}`,
          font,
          size: 20,
          italics: true,
          color: '57534E',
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
          color: '1C1917',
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
          color: '1C1917',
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
            size: 22,
            bold: true,
            color: '4C1D24',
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
              size: 19,
              italics: true,
              color: '57534E',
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
          color: '1C1917',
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
            size: 22,
            italics: true,
            color: '57534E',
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
              size: 20,
              bold: true,
              color: '1C1917',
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
                size: 20,
                color: '1C1917',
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
                size: 19,
                color: '854D0E',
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
          color: '1C1917',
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
            size: 22,
            italics: true,
            color: '57534E',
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
              size: 20,
              bold: true,
              color: '1C1917',
            }),
          ],
        }),
        new Paragraph({
          spacing: { after: d.evidenceLink ? 20 : 80 },
          children: [
            new TextRun({
              text: d.description,
              font,
              size: 20,
              color: '1C1917',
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
                size: 19,
                color: '854D0E',
              }),
            ],
          })
        );
      }
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: 'estag.IA_ecom · CRSC · Página ',
                    font,
                    size: 16,
                    color: '78716C',
                  }),
                  new TextRun({ children: [PageNumber.CURRENT], font, size: 16, color: '78716C' }),
                  new TextRun({ text: ' de ', font, size: 16, color: '78716C' }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], font, size: 16, color: '78716C' }),
                ],
              }),
            ],
          }),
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
  const { goal, action, reportIdCode, headerType, bodyText, images, signature } = params;
  const font = 'Arial';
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
          color: '4C1D24',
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
          size: 20, // 10pt
          color: '57534E',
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
          size: 19,
          italics: true,
          color: '57534E',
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
          color: '1C1917',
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
          color: '1C1917',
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
        children: parseInlineRuns(cleanPara, font, bodySizeHalfPt, '1C1917'),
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
            size: 22,
            bold: true,
            color: '4C1D24',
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
              size: 18,
              italics: true,
              color: '57534E',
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
          size: 20,
          color: '78716C',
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
          color: '1C1917',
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
            size: 21,
            color: '44403C',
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
          size: 21,
          color: '44403C',
        }),
      ],
    })
  );

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: 'estag.IA_ecom · CRSC · Página ',
                    font,
                    size: 16,
                    color: '78716C',
                  }),
                  new TextRun({ children: [PageNumber.CURRENT], font, size: 16, color: '78716C' }),
                  new TextRun({ text: ' de ', font, size: 16, color: '78716C' }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], font, size: 16, color: '78716C' }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const baseFilename = buildIndividualReportBaseFilename(goal, action, reportIdCode);
  saveAs(blob, `${baseFilename}.docx`);
}
