import {
  FormatType,
  KnowledgeBaseSection,
  CerimonialSubtype,
  UploadedReferenceFile,
  GeminiModelId,
  GeminiModelSelection,
  AITaskContext,
  Goal2027,
  GoalAction2027,
  KnowledgeBase,
  IndividualReportHeaderType,
  DesignStudioOutput,
  KnowledgeRuleFieldKey,
} from '../types';
import { formatAuthorityLine, parseAuthorityEntries } from '../utils/authoritiesUtils';
import {
  KNOWLEDGE_RULE_FIELDS,
  getKnowledgeRuleFieldLabel,
  isValidKnowledgeRuleFieldKey,
} from '../constants/knowledgeRuleFields';

export interface ExtractedDocumentInput {
  name: string;
  text: string;
}

export interface GenerateRequestPayload {
  formatType: FormatType;
  cerimonialSubtype?: CerimonialSubtype;
  extractedDocuments?: ExtractedDocumentInput[];
  rawInputText?: string;
  extraNotes?: string;
  // Camada 1: Manual Geral
  manualGeral?: string;
  generalRules?: string;
  // Camada 2: Especialidade (apenas do formato selecionado)
  sectionConfig: KnowledgeBaseSection;
  subtypeConfig?: KnowledgeBaseSection & { title?: string };
  referenceFiles?: UploadedReferenceFile[];
  // Camada 3: Bases Compartilhadas
  organogramaCrsc?: string;
  autoridadesCrscRaw?: string;
  autoridadesOficialRaw?: string;
  authoritiesCRSC?: string;
  authoritiesOfficial?: string;
  legislacaoGeral?: string;
  // Camada 4 / Demanda e Opções
  cerimonialAuthoritiesText?: string;
  generatePhotoCaptions?: boolean;
  authorCreditName?: string;
  // Exclusive Google Gemini Configuration
  modelSelection?: GeminiModelSelection;
  geminiKey?: string;
  onFallbackNotice?: (message: string) => void;
}

export interface GenerateTextResult {
  text: string;
  modelUsed: string;
}

export interface ServerStatus {
  online: boolean;
  hasEnvKey: boolean;
  mode: 'server' | 'static';
}

export const GEMINI_MODEL_OPTIONS: Array<{
  id: GeminiModelSelection;
  label: string;
  description: string;
}> = [
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite',
    description: 'Padrão global · Ágil e econômico',
  },
  {
    id: 'gemini-3.8-flash',
    label: 'Gemini 3.8 Flash',
    description: 'Equilíbrio avançado',
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    description: 'Máxima capacidade editorial',
  },
  {
    id: 'auto',
    label: 'Automático (Cascata)',
    description: 'Inicia em 3.5 Flash-Lite com fallback',
  },
];

export const GEMINI_MODEL_LABELS: Record<GeminiModelId, string> = {
  'gemini-4-hydrogen': 'Gemini 4 Hydrogen',
  'gemini-3.8-flash': 'Gemini 3.8 Flash',
  'gemini-3.5-flash-lite': 'Gemini 3.5 Flash-Lite',
};

export const EDITORIAL_GEMINI_CASCADE: GeminiModelId[] = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-4-hydrogen',
];

export const ADMIN_GEMINI_CASCADE: GeminiModelId[] = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-4-hydrogen',
];

export function getGeminiModelLabel(modelId?: string): string {
  if (!modelId) return 'Google Gemini';
  if (modelId in GEMINI_MODEL_LABELS) {
    return GEMINI_MODEL_LABELS[modelId as GeminiModelId];
  }
  return modelId;
}

export function resolveGeminiModelsToTry(
  context: AITaskContext,
  selection?: GeminiModelSelection
): GeminiModelId[] {
  if (selection && selection !== 'auto' && selection in GEMINI_MODEL_LABELS) {
    return [selection];
  }
  return context === 'editorial' ? EDITORIAL_GEMINI_CASCADE : ADMIN_GEMINI_CASCADE;
}

class GeminiCallError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'GeminiCallError';
    this.status = status;
  }
}

const GOOGLE_GEMINI_API_BASE =
  'https://generativelanguage.googleapis.com/v1beta/models';

/**
 * Static mode status helper (kept for compatibility; no /api/health request is made).
 */
export async function checkServerStatus(): Promise<ServerStatus> {
  return {
    online: false,
    hasEnvKey: false,
    mode: 'static',
  };
}

/**
 * Reads text content from a text or markdown file locally in the browser
 */
export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(reader.result as string);
    };
    reader.onerror = (error) => reject(error);
    reader.readAsText(file);
  });
}

function buildSharedBasesSection(params: {
  organogramaCrsc?: string;
  autoridadesCrscRaw?: string;
  autoridadesOficialRaw?: string;
  authoritiesCRSC?: string;
  authoritiesOfficial?: string;
  legislacaoGeral?: string;
  fallbackLegislation?: string;
}): string {
  const parts: string[] = [];

  const crscListEntries = parseAuthorityEntries(params.autoridadesCrscRaw);
  const crscSubParts: string[] = [];
  if (params.organogramaCrsc?.trim()) {
    crscSubParts.push(
      `[Estrutura Administrativa e Organograma da CRSC]:\n${params.organogramaCrsc.trim()}`
    );
  }
  if (crscListEntries.length > 0) {
    crscSubParts.push(
      `[Quadro de Autoridades da CRSC]:\n${crscListEntries
        .map((item) => `• ${formatAuthorityLine(item)}`)
        .join('\n')}`
    );
  }
  if (params.authoritiesCRSC?.trim()) {
    crscSubParts.push(`[Notas Complementares — CRSC]:\n${params.authoritiesCRSC.trim()}`);
  }
  if (crscSubParts.length > 0) {
    parts.push(`--- 3.1. AUTORIDADES E ESTRUTURA DA CRSC ---\n${crscSubParts.join('\n\n')}`);
  }

  const oficialListEntries = parseAuthorityEntries(params.autoridadesOficialRaw);
  const extSubParts: string[] = [];
  if (oficialListEntries.length > 0) {
    extSubParts.push(
      `[Quadro de Autoridades Externas (PPESP, SAP e Órgãos)]:\n${oficialListEntries
        .map((item) => `• ${formatAuthorityLine(item)}`)
        .join('\n')}`
    );
  }
  if (params.authoritiesOfficial?.trim()) {
    extSubParts.push(
      `[Notas Complementares — Autoridades Externas]:\n${params.authoritiesOfficial.trim()}`
    );
  }
  if (extSubParts.length > 0) {
    parts.push(
      `--- 3.2. AUTORIDADES EXTERNAS (PPESP, SAP E ÓRGÃOS) ---\n${extSubParts.join('\n\n')}`
    );
  }

  const legislacaoText = params.legislacaoGeral?.trim() || params.fallbackLegislation?.trim();
  if (legislacaoText) {
    parts.push(`--- 3.3. LEGISLAÇÃO E NORMAS ---\n${legislacaoText}`);
  }

  parts.push(
    `REGRA DE INTEGRIDADE DAS BASES COMPARTILHADAS: Utilize exclusivamente os nomes, cargos, siglas organizacionais e dispositivos legais constantes nestas Bases Compartilhadas ou informados explicitamente na demanda. NUNCA invente nomes, cargos, títulos ou normas ausentes.`
  );

  return parts.join('\n\n');
}

function resolveFormatLayerFields(
  kb: Partial<KnowledgeBase>,
  format: FormatType,
  cerimonialSubtype?: CerimonialSubtype
): {
  manual: string;
  formatting: string;
  examples: string;
  referenceFiles: UploadedReferenceFile[];
} {
  const baseSection = kb[format];
  const subtypeCfg =
    format === 'cerimonial' && cerimonialSubtype
      ? kb.cerimonialSubtypesConfig?.[cerimonialSubtype]
      : undefined;

  let manual = '';
  let formatting = '';
  let examples = '';

  if (format === 'noticia') {
    manual = kb.noticia_manual?.trim() || baseSection?.rules?.trim() || '';
    formatting = kb.noticia_formatacao?.trim() || baseSection?.formatting?.trim() || '';
    examples = kb.noticia_exemplos?.trim() || baseSection?.examples?.trim() || '';
  } else if (format === 'release') {
    manual = kb.release_manual?.trim() || baseSection?.rules?.trim() || '';
    formatting = kb.release_formatacao?.trim() || baseSection?.formatting?.trim() || '';
    examples = kb.release_exemplos?.trim() || baseSection?.examples?.trim() || '';
  } else {
    const mainManual = kb.cerimonial_manual?.trim() || baseSection?.rules?.trim() || '';
    const subManual = subtypeCfg?.rules?.trim();
    manual =
      subManual && subManual !== mainManual
        ? `${mainManual}\n\n[PROTOCOLO ESPECÍFICO DA MODALIDADE: ${subtypeCfg?.title || cerimonialSubtype}]\n${subManual}`
        : mainManual;

    formatting = kb.cerimonial_formatacao?.trim() || baseSection?.formatting?.trim() || '';

    const mainExamples = kb.cerimonial_exemplos?.trim() || baseSection?.examples?.trim() || '';
    const subExamples = subtypeCfg?.examples?.trim();
    examples =
      subExamples && subExamples !== mainExamples
        ? `${mainExamples}\n\n[EXEMPLO COMPLEMENTAR DA MODALIDADE: ${subtypeCfg?.title || cerimonialSubtype}]\n${subExamples}`
        : mainExamples;
  }

  const refMap = new Map<string, UploadedReferenceFile>();
  for (const f of baseSection?.referenceFiles || []) {
    if (f.extractedText?.trim()) refMap.set(f.id, f);
  }
  for (const f of subtypeCfg?.referenceFiles || []) {
    if (f.extractedText?.trim()) refMap.set(f.id, f);
  }

  return {
    manual,
    formatting,
    examples,
    referenceFiles: Array.from(refMap.values()),
  };
}

/**
 * Builds systemInstruction and userPromptText strictly following the 4-layer hierarchy:
 * Layer 1 (Base): Manual Geral de Redação Institucional
 * Layer 2 (Specialty): Manual Específico + Formatação Padrão + Exemplos de Referência (ONLY selected format)
 * Layer 3 (Shared Bases): Autoridades da CRSC + Autoridades Externas + Legislação e Normas
 * Layer 4 (Demand): Extracted PDFs, form text, event authorities, complementary notes
 */
function buildPrompts(payload: GenerateRequestPayload): {
  systemInstruction: string;
  userPromptText: string;
} {
  const docs = (payload.extractedDocuments || []).filter((d) => d.text && d.text.trim());
  const formatLabels: Record<FormatType, string> = {
    noticia: 'Notícia Institucional',
    release: 'Release para Imprensa',
    cerimonial: 'Roteiro de Cerimonial',
  };

  // =========================================================================
  // SYSTEM INSTRUCTION: CAMADAS 1, 2 E 3 EM ORDEM OBRIGATÓRIA DE CONSULTA
  // =========================================================================
  const systemParts: string[] = [
    `Você é o Redator da Equipe de Comunicação (Ecom) da Coordenadoria de Reintegração Social e Cidadania (CRSC).`,
    `ORDEM OBRIGATÓRIA DE CONSULTA E HIERARQUIA DE INSTRUÇÕES:\nAntes de redigir, consulte e obedeça rigorosamente às 4 camadas abaixo, nesta exata ordem:\n1) Camada 1 (Base): Manual Geral de Redação Institucional;\n2) Camada 2 (Especialidade): Manual Específico, Formatação Padrão e Exemplos apenas do formato selecionado (${formatLabels[payload.formatType]});\n3) Camada 3 (Bases Compartilhadas): Autoridades da CRSC, Autoridades Externas e Legislação e Normas;\n4) Camada 4 (Demanda): Dados extraídos do pedido, autoridades do evento e notas complementares.`,
  ];

  // CAMADA 1 (BASE): Manual Geral de Redação Institucional
  const manualGeralText = payload.manualGeral?.trim() || payload.generalRules?.trim();
  if (manualGeralText) {
    systemParts.push(
      `=== CAMADA 1 (BASE): MANUAL GERAL DE REDAÇÃO INSTITUCIONAL ===\n${manualGeralText}`
    );
  }

  // CAMADA 2 (ESPECIALIDADE): APENAS O FORMATO SELECIONADO
  const layer2Parts: string[] = [];
  const mainRules = payload.sectionConfig.rules?.trim();
  const subRules = payload.subtypeConfig?.rules?.trim();
  const combinedManual =
    mainRules && subRules && subRules !== mainRules
      ? `${mainRules}\n\n[PROTOCOLO DA MODALIDADE: ${payload.subtypeConfig?.title || payload.cerimonialSubtype}]\n${subRules}`
      : mainRules || subRules || '';

  if (combinedManual) {
    layer2Parts.push(`[2.1. MANUAL ESPECÍFICO — ${formatLabels[payload.formatType].toUpperCase()}]\n${combinedManual}`);
  }

  const formatacaoPadrao = payload.sectionConfig.formatting?.trim();
  if (formatacaoPadrao) {
    layer2Parts.push(`[2.2. FORMATAÇÃO PADRÃO DO DOCUMENTO — ${formatLabels[payload.formatType].toUpperCase()}]\n${formatacaoPadrao}`);
  }

  // Regras técnicas inegociáveis para compatibilidade do exportador Word (.docx)
  if (payload.formatType === 'cerimonial') {
    layer2Parts.push(
      `[REGRAS TÉCNICAS DE MARCAÇÃO PARA EXPORTAÇÃO WORD (.docx) — CERIMONIAL]\n` +
        `- Não faça menção a Governo do Estado, SAP ou Polícia Penal no cabeçalho;\n` +
        `- Inicie obrigatoriamente com 3 linhas de cabeçalho: (1) ROTEIRO DO MESTRE DE CERIMÔNIAS, (2) Nome do Evento extraído do pedido, (3) Data por extenso e horário (ex: 04 de dezembro de 2026 – 8h30), seguidas de 1 linha em branco;\n` +
        `- Inicie cada fala do Mestre de Cerimônias com MC: (nunca use "MESTRE DE CERIMÔNIAS:" no corpo);\n` +
        `- Rubricas e orientações técnicas devem vir em linha própria entre colchetes e em CAIXA ALTA (ex: [INÍCIO DA SOLENIDADE], [EXECUÇÃO DO HINO NACIONAL]);\n` +
        `- Marque em **negrito** na locução todos os nomes e cargos de autoridades/pessoas e pontos importantes do evento (unidade/equipamento inaugurado, descerramento de placa, assinatura de termos, entregas simbólicas e alertas operacionais);\n` +
        `- Na composição de mesa / chamada de autoridades, liste exatamente as autoridades informadas para o evento colocando cada autoridade em linha própria em **negrito** (- **Nome Completo – Cargo/Instituição**) com exatamente 2 linhas em branco entre uma autoridade e a próxima; no restante do roteiro, não insira linhas em branco extras.`
    );
  } else {
    const cleanNoticiaAuthor = payload.authorCreditName?.trim();
    const bylineLabel =
      payload.formatType === 'noticia' && cleanNoticiaAuthor
        ? `**${cleanNoticiaAuthor}**`
        : '**Equipe de Comunicação/CRSC**';

    layer2Parts.push(
      `[REGRAS TÉCNICAS DE MARCAÇÃO PARA EXPORTAÇÃO WORD (.docx) — ${payload.formatType.toUpperCase()}]\n` +
        `- Não faça menção a Governo do Estado, SAP ou Polícia Penal nos cabeçalhos;\n` +
        `- NÃO insira linhas em branco extras (Enter duplo / \\n\\n) entre parágrafos, títulos ou intertítulos; separe cada linha ou parágrafo por apenas UMA quebra de linha (\\n);\n` +
        `- 1ª linha: # Título da Matéria;\n` +
        `- 2ª linha: *Linha fina ou subtítulo completo em itálico*;\n` +
        `- 3ª linha (${
          payload.formatType === 'noticia' && cleanNoticiaAuthor
            ? 'autoria da notícia — uso obrigatório deste nome'
            : 'assinatura institucional'
        }): ${bylineLabel};\n` +
        `- Intertítulos ao longo do texto (quando houver): ## Intertítulo da Seção;\n` +
        `- Corpo do texto: parágrafos diretos sem negrito ou itálico desnecessário.`
    );
  }

  const mainExamples = payload.sectionConfig.examples?.trim();
  const subExamples = payload.subtypeConfig?.examples?.trim();
  const combinedExamples =
    mainExamples && subExamples && subExamples !== mainExamples
      ? `${mainExamples}\n\n[EXEMPLO COMPLEMENTAR DA MODALIDADE]\n${subExamples}`
      : mainExamples || subExamples || '';
  if (combinedExamples) {
    layer2Parts.push(`[2.3. EXEMPLOS DE REFERÊNCIA — ${formatLabels[payload.formatType].toUpperCase()}]\n${combinedExamples}`);
  }

  const refFiles = [
    ...(payload.referenceFiles || payload.sectionConfig.referenceFiles || []),
    ...(payload.subtypeConfig?.referenceFiles || []),
  ];
  const seenRefIds = new Set<string>();
  const textExamples = refFiles
    .filter((r) => {
      if (!r.extractedText?.trim() || seenRefIds.has(r.id)) return false;
      seenRefIds.add(r.id);
      return true;
    })
    .map((r) => `[ARQUIVO MODELO ANEXO: ${r.name}]:\n${r.extractedText.trim()}`);
  if (textExamples.length > 0) {
    layer2Parts.push(`[2.4. ARQUIVOS MODELO DE REFERÊNCIA]\n${textExamples.join('\n\n---\n\n')}`);
  }

  if (layer2Parts.length > 0) {
    systemParts.push(
      `=== CAMADA 2 (ESPECIALIDADE — SOMENTE ${formatLabels[payload.formatType].toUpperCase()}) ===\n${layer2Parts.join('\n\n')}`
    );
  }

  // CAMADA 3 (BASES COMPARTILHADAS)
  systemParts.push(
    `=== CAMADA 3 (BASES COMPARTILHADAS — FONTE OFICIAL DE CONSULTA) ===\n${buildSharedBasesSection({
      organogramaCrsc: payload.organogramaCrsc,
      autoridadesCrscRaw: payload.autoridadesCrscRaw,
      autoridadesOficialRaw: payload.autoridadesOficialRaw,
      authoritiesCRSC: payload.authoritiesCRSC,
      authoritiesOfficial: payload.authoritiesOfficial,
      legislacaoGeral: payload.legislacaoGeral,
      fallbackLegislation: payload.sectionConfig.legislation,
    })}`
  );

  const systemInstruction = systemParts.join('\n\n');

  // =========================================================================
  // USER PROMPT: CAMADA 4 (DEMANDA ATUAL)
  // =========================================================================
  let userPromptText = `=== CAMADA 4 (DEMANDA): DADOS DA SOLICITAÇÃO ATUAL ===\nFormato solicitado: ${formatLabels[payload.formatType]}`;
  if (payload.formatType === 'cerimonial' && payload.cerimonialSubtype) {
    userPromptText += `\nModalidade de Cerimonial: ${payload.subtypeConfig?.title || payload.cerimonialSubtype}`;
  }
  userPromptText += `\n\n`;

  if (docs.length > 1) {
    userPromptText += `[DOCUMENTOS ANEXOS DA SOLICITAÇÃO (${docs.length} ARQUIVOS EXTRAÍDOS LOCALMENTE)]:\n`;
    userPromptText += `Realize o cruzamento detalhado de todos os fatos, nomes, locais, dados numéricos e objetivos abaixo:\n\n`;
    docs.forEach((doc, idx) => {
      userPromptText += `--- DOCUMENTO ${idx + 1}: ${doc.name} ---\n${doc.text.trim()}\n\n`;
    });
  } else if (docs.length === 1) {
    userPromptText += `[DOCUMENTO ANEXO DA SOLICITAÇÃO (${docs[0].name})]:\n${docs[0].text.trim()}\n\n`;
  }

  if (payload.rawInputText && payload.rawInputText.trim()) {
    userPromptText += `[DADOS DO FORMULÁRIO EM TEXTO]:\n${payload.rawInputText.trim()}\n\n`;
  }

  if (payload.extraNotes && payload.extraNotes.trim()) {
    userPromptText += `[NOTAS COMPLEMENTARES / APURAÇÃO / FALAS EXTRAS]:\n${payload.extraNotes.trim()}\n\n`;
  }

  if (payload.formatType === 'cerimonial') {
    const authoritiesListText = payload.cerimonialAuthoritiesText?.trim();
    if (authoritiesListText) {
      userPromptText += `[AUTORIDADES SELECIONADAS PARA O EVENTO — INCLUSÃO OBRIGATÓRIA]:\n`;
      userPromptText += `As autoridades abaixo foram definidas pela equipe da CRSC para este evento e DEVEM constar exatamente na composição de mesa / chamada de autoridades do roteiro, respeitando a ordem e a grafia informadas (com 2 linhas em branco entre cada autoridade):\n`;
      userPromptText += `${authoritiesListText}\n\n`;
    } else {
      userPromptText += `[AUTORIDADES SELECIONADAS PARA O EVENTO]:\n(Nenhuma lista avulsa informada no seletor; utilize estritamente as autoridades confirmadas no formulário/solicitação em conformidade com as Bases Compartilhadas.)\n\n`;
    }
  }

  if (payload.generatePhotoCaptions && payload.formatType === 'noticia') {
    userPromptText += `[INSTRUÇÃO ADICIONAL]: Ao final da matéria, crie a seção "## Sugestões de Legendas para Fotos" com 3 a 5 legendas contextualizadoras (resumindo passagens do texto e ressaltando o impacto pedagógico/social, nunca meramente descritivas), sem linhas em branco extras.\n\n`;
  }

  userPromptText += `Entregue apenas o texto final pronto para revisão e exportação, obedecendo integralmente às Camadas 1, 2 e 3 acima e sem inventar nenhum nome, cargo ou norma ausente.`;

  return { systemInstruction, userPromptText };
}

export interface WebChatPromptParams {
  selectedFormats: FormatType[];
  cerimonialSubtype?: CerimonialSubtype;
  cerimonialAuthoritiesText?: string;
  extractedDocuments: ExtractedDocumentInput[];
  rawInputText?: string;
  extraNotes?: string;
  knowledgeBase: Partial<KnowledgeBase> & {
    noticia: KnowledgeBaseSection;
    release: KnowledgeBaseSection;
    cerimonial: KnowledgeBaseSection;
  };
  generatePhotoCaptions: boolean;
  authorCreditName?: string;
}

/**
 * Combines all Knowledge Base layers in the mandatory 4-layer hierarchy
 * into a single self-contained prompt ready to paste into a Web Chat.
 */
export function buildCompleteWebChatPrompt(params: WebChatPromptParams): string {
  const {
    selectedFormats,
    cerimonialSubtype,
    cerimonialAuthoritiesText,
    extractedDocuments,
    rawInputText,
    extraNotes,
    knowledgeBase,
    generatePhotoCaptions,
    authorCreditName,
  } = params;

  const docs = (extractedDocuments || []).filter((d) => d.text && d.text.trim());
  const formatLabels: Record<FormatType, string> = {
    noticia: 'Notícia Institucional',
    release: 'Release para Imprensa',
    cerimonial: 'Roteiro de Cerimonial',
  };

  const sections: string[] = [];

  sections.push(
    `Você é o Redator da Equipe de Comunicação (Ecom) da Coordenadoria de Reintegração Social e Cidadania (CRSC).\n` +
      `FORMATOS SOLICITADOS NESTE PEDIDO: ${selectedFormats.map((f) => formatLabels[f]).join(' + ')}` +
      (selectedFormats.includes('cerimonial') && cerimonialSubtype
        ? ` (Modalidade de Cerimonial: ${
            knowledgeBase.cerimonialSubtypesConfig?.[cerimonialSubtype]?.title || cerimonialSubtype
          })`
        : '') +
      `\n\nORDEM OBRIGATÓRIA DE CONSULTA:\n` +
      `Antes de redigir, consulte e obedeça estritamente às 4 camadas abaixo nesta exata sequência: Camada 1 (Manual Geral) -> Camada 2 (Especialidade apenas dos formatos selecionados) -> Camada 3 (Bases Compartilhadas) -> Camada 4 (Demanda atual).`
  );

  // CAMADA 1 (BASE): Manual Geral de Redação Institucional
  const manualGeral =
    knowledgeBase.manual_geral?.trim() || knowledgeBase.generalRules?.trim();
  if (manualGeral) {
    sections.push(
      `=== CAMADA 1 (BASE): MANUAL GERAL DE REDAÇÃO INSTITUCIONAL (100% DAS GERAÇÕES) ===\n${manualGeral}`
    );
  }

  // CAMADA 2 (ESPECIALIDADE): APENAS OS FORMATOS SELECIONADOS
  const formatBlocks: string[] = [];
  for (const fmt of selectedFormats) {
    const resolved = resolveFormatLayerFields(knowledgeBase, fmt, cerimonialSubtype);
    const parts: string[] = [`--- FORMATO SELECIONADO: ${formatLabels[fmt].toUpperCase()} ---`];

    if (resolved.manual) {
      parts.push(`[Manual Específico de Redação]\n${resolved.manual}`);
    }
    if (resolved.formatting) {
      parts.push(`[Formatação Padrão do Documento]\n${resolved.formatting}`);
    }
    if (resolved.examples) {
      parts.push(`[Exemplos de Referência]\n${resolved.examples}`);
    }
    if (resolved.referenceFiles.length > 0) {
      const refTexts = resolved.referenceFiles.map(
        (r) => `[Arquivo Modelo Anexo: ${r.name}]\n${r.extractedText.trim()}`
      );
      parts.push(`[Arquivos Modelo Anexos]\n${refTexts.join('\n\n')}`);
    }
    formatBlocks.push(parts.join('\n\n'));
  }

  if (formatBlocks.length > 0) {
    sections.push(
      `=== CAMADA 2 (ESPECIALIDADE — APENAS FORMATOS SELECIONADOS) ===\n${formatBlocks.join('\n\n')}`
    );
  }

  // CAMADA 3 (BASES COMPARTILHADAS)
  sections.push(
    `=== CAMADA 3 (BASES COMPARTILHADAS — FONTE OFICIAL DE CONSULTA) ===\n${buildSharedBasesSection({
      organogramaCrsc: knowledgeBase.organograma_crsc,
      autoridadesCrscRaw: knowledgeBase.autoridades_crsc,
      autoridadesOficialRaw: knowledgeBase.autoridades_oficial,
      authoritiesCRSC: knowledgeBase.authoritiesCRSC,
      authoritiesOfficial: knowledgeBase.authoritiesOfficial,
      legislacaoGeral: knowledgeBase.legislacao_geral,
      fallbackLegislation:
        knowledgeBase.cerimonial?.legislation ||
        knowledgeBase.noticia?.legislation ||
        knowledgeBase.release?.legislation,
    })}`
  );

  // CAMADA 4 (DEMANDA)
  const inputBlocks: string[] = [];
  if (docs.length > 0) {
    docs.forEach((doc, idx) => {
      inputBlocks.push(
        `[TEXTO EXTRAÍDO DO PDF ${docs.length > 1 ? `${idx + 1} ` : ''}- ${doc.name}]\n${doc.text.trim()}`
      );
    });
  }
  if (rawInputText?.trim()) {
    inputBlocks.push(`[DADOS DO FORMULÁRIO EM TEXTO]\n${rawInputText.trim()}`);
  }
  if (extraNotes?.trim()) {
    inputBlocks.push(`[NOTAS COMPLEMENTARES DE APURAÇÃO / FALAS EXTRAS]\n${extraNotes.trim()}`);
  }
  if (selectedFormats.includes('cerimonial')) {
    const cleanCerimonialAuth = cerimonialAuthoritiesText?.trim();
    if (cleanCerimonialAuth) {
      inputBlocks.push(
        `[AUTORIDADES SELECIONADAS PARA O EVENTO (USO OBRIGATÓRIO NA COMPOSIÇÃO DE MESA / CHAMADA)]\n` +
          `As autoridades listadas abaixo DEVEM constar exatamente na composição de mesa / chamada de autoridades do roteiro, em negrito (Arial 16) e separadas por 2 linhas em branco:\n` +
          cleanCerimonialAuth
      );
    } else {
      inputBlocks.push(
        `[AUTORIDADES SELECIONADAS PARA O EVENTO]\n` +
          `(Nenhuma autoridade específica inserida no seletor; utilizar estritamente as autoridades constantes da solicitação em conformidade com as Bases Compartilhadas.)`
      );
    }
  }

  sections.push(
    `=== CAMADA 4 (DEMANDA): DADOS DA SOLICITAÇÃO ATUAL ===\n${
      inputBlocks.length > 0 ? inputBlocks.join('\n\n') : '(Nenhum texto adicional fornecido.)'
    }`
  );

  // REGRAS FINAIS DE SAÍDA E MARCAÇÃO
  const delimiterMap: Record<FormatType, string> = {
    noticia: '=== NOTÍCIA ===',
    release: '=== RELEASE ===',
    cerimonial: '=== CERIMONIAL ===',
  };

  const outputInstructions: string[] = [
    `=== INSTRUÇÕES FINAIS DE ENTREGA ===`,
    `- Produza na íntegra: ${selectedFormats.map((f) => formatLabels[f]).join(', ')}.`,
  ];

  if (selectedFormats.length > 1) {
    outputInstructions.push(
      `- IMPORTANTE (ENTREGA MULTI-FORMATO): Como foram solicitados múltiplos formatos na mesma demanda, entregue cada peça separada exatamente pelos seguintes marcadores em linha própria, mantendo todas as regras específicas de cada formato:\n` +
        selectedFormats
          .map((f) => `  • Para ${formatLabels[f]}, inicie com a linha exata: ${delimiterMap[f]}`)
          .join('\n')
    );
  }

  if (selectedFormats.includes('noticia')) {
    const cleanNoticiaAuthor = authorCreditName?.trim();
    const noticiaByline = cleanNoticiaAuthor
      ? `**${cleanNoticiaAuthor}**`
      : '**Equipe de Comunicação/CRSC**';
    outputInstructions.push(
      `- Para Notícia, siga estritamente esta estrutura de marcação (sem linhas vazias intercaladas — separe todos os blocos por apenas UMA quebra de linha simples \\n):\n` +
        `  1. 1ª linha: # Título da Matéria\n` +
        `  2. 2ª linha: *Linha fina ou subtítulo completo em itálico*\n` +
        `  3. 3ª linha (${
          cleanNoticiaAuthor ? 'autoria da notícia — use exatamente este crédito' : 'assinatura'
        }): ${noticiaByline}\n` +
        `  4. Intertítulos ao longo do texto (quando houver): ## Intertítulo da Seção\n` +
        `  5. Corpo do texto: Parágrafos diretos separados por apenas uma quebra de linha (\\n), sem negrito ou itálico desnecessário.\n` +
        `- NÃO faça menção a Governo do Estado, SAP ou Polícia Penal nos cabeçalhos; comece direto na 1ª linha pelo título (# Título).`
    );
  }

  if (selectedFormats.includes('release')) {
    outputInstructions.push(
      `- Para Release, siga estritamente esta estrutura de marcação (sem linhas vazias intercaladas — separe todos os blocos por apenas UMA quebra de linha simples \\n):\n` +
        `  1. 1ª linha: # Título da Matéria\n` +
        `  2. 2ª linha: *Linha fina ou subtítulo completo em itálico*\n` +
        `  3. 3ª linha (assinatura institucional): **Equipe de Comunicação/CRSC**\n` +
        `  4. Intertítulos ao longo do texto (quando houver): ## Intertítulo da Seção\n` +
        `  5. Corpo do texto: Parágrafos diretos separados por apenas uma quebra de linha (\\n), sem negrito ou itálico desnecessário.\n` +
        `- NÃO faça menção a Governo do Estado, SAP ou Polícia Penal nos cabeçalhos; comece direto na 1ª linha pelo título (# Título).`
    );
  }

  if (selectedFormats.includes('cerimonial')) {
    outputInstructions.push(
      `- Para Roteiro de Cerimonial, siga rigorosamente esta estrutura:\n` +
        `  1. Cabeçalho nas 3 primeiras linhas (sem cabeçalhos de Governo/SAP/Polícia Penal):\n` +
        `     • 1ª linha: ROTEIRO DO MESTRE DE CERIMÔNIAS\n` +
        `     • 2ª linha: Nome oficial do evento extraído do pedido\n` +
        `     • 3ª linha: Data por extenso e horário (ex: 04 de dezembro de 2026 – 8h30 ou 8h)\n` +
        `     • Insira exatamente 1 linha em branco separando o cabeçalho do corpo do roteiro.\n` +
        `  2. Corpo do roteiro:\n` +
        `     • Início das falas do Mestre de Cerimônias com a marcação exata: MC: (ou MC –).\n` +
        `     • Rubricas e orientações técnicas sempre em linha própria ou bloco isolado entre colchetes e em CAIXA ALTA (ex: [INÍCIO DA SOLENIDADE], [EXECUÇÃO DO HINO NACIONAL]).\n` +
        `     • Marque em **negrito** na locução todos os nomes e cargos de autoridades/pessoas mencionadas e pontos importantes do evento.\n` +
        `  3. Listagem de composição de mesa / chamada de autoridades:\n` +
        `     • Liste exatamente as autoridades informadas na seção [AUTORIDADES SELECIONADAS PARA O EVENTO] (quando preenchida), respeitando a ordem e a grafia.\n` +
        `     • Coloque cada autoridade em linha própria em **negrito** (- **Nome Completo – Cargo/Instituição**), para renderização em Arial 16 negrito, com exatamente 2 linhas em branco entre uma autoridade e a próxima para anotações manuais no evento.\n` +
        `     • No restante do texto corrido do roteiro, não insira linhas em branco extras entre os parágrafos.`
    );
  }

  if (generatePhotoCaptions && selectedFormats.includes('noticia')) {
    outputInstructions.push(
      `- Ao final da Notícia Institucional, inclua a seção "## Sugestões de Legendas para Fotos" com 3 a 5 legendas SEMPRE contextualizadoras (resumindo passagens do texto e o impacto social/pedagógico, nunca meramente descritivas).`
    );
  }

  outputInstructions.push(
    `- Utilize exclusivamente os nomes, cargos e dispositivos legais constantes nas Bases Compartilhadas (Camada 3) ou nos dados da Demanda (Camada 4). Nunca invente informações ausentes.`
  );

  sections.push(outputInstructions.join('\n'));

  return sections.join('\n\n');
}

function extractHttpStatus(error: unknown): number | undefined {
  const err = error as any;
  if (typeof err?.status === 'number') return err.status;
  if (typeof err?.code === 'number') return err.code;

  const statusStr = String(err?.status || '').toUpperCase();
  if (statusStr === 'INVALID_ARGUMENT') return 400;
  if (statusStr === 'PERMISSION_DENIED') return 403;
  if (statusStr === 'NOT_FOUND') return 404;
  if (statusStr === 'RESOURCE_EXHAUSTED') return 429;
  if (statusStr === 'UNAVAILABLE') return 503;

  const msg = String(err?.message || '');
  const codeMatch = msg.match(/\b(400|403|404|429|503)\b/);
  if (codeMatch) return Number(codeMatch[1]);

  const lower = msg.toLowerCase();
  if (lower.includes('permission_denied')) return 403;
  if (lower.includes('not_found') || lower.includes('not found')) return 404;
  if (lower.includes('resource_exhausted') || lower.includes('quota') || lower.includes('rate limit')) {
    return 429;
  }
  if (lower.includes('unavailable') || lower.includes('high demand') || lower.includes('overloaded')) {
    return 503;
  }
  return undefined;
}

/**
 * Determines whether a Gemini model error should trigger fallback to the next model in the cascade
 * (HTTP 400, 403, 404, 429, 503 — excluding explicit malformed/invalid/missing API key rejections).
 */
function shouldCascadeToNextModel(error: unknown): boolean {
  const status = extractHttpStatus(error);
  const msg = String((error as any)?.message || '').toLowerCase();

  if (
    status === 401 ||
    msg.includes('api key not valid') ||
    msg.includes('api_key_invalid') ||
    msg.includes('api key expired') ||
    msg.includes('chave de api do gemini inválida') ||
    msg.includes('nenhuma chave da api') ||
    msg.includes('não configurada')
  ) {
    return false;
  }

  if (status === 400 || status === 403 || status === 404 || status === 429 || status === 503) {
    return true;
  }

  const fallbackKeywords = [
    'invalid_argument',
    'permission_denied',
    'not_found',
    'resource_exhausted',
    'unavailable',
    'quota',
    'rate limit',
    'rate_limit',
    'high demand',
    'overloaded',
    'billing',
    'paid',
  ];

  return fallbackKeywords.some((kw) => msg.includes(kw));
}

async function callSingleGeminiModel(params: {
  model: GeminiModelId;
  apiKey?: string;
  systemInstruction: string;
  userPromptText: string;
  responseMimeType?: 'application/json' | 'text/plain';
}): Promise<GenerateTextResult> {
  const cleanApiKey = params.apiKey?.trim() || '';
  if (!cleanApiKey) {
    throw new GeminiCallError(
      401,
      'Nenhuma chave da API Google Gemini configurada. Acesse Configurações e Sincronização e informe a chave em config.gemini_key (ou sincronize com o Google Sheets).'
    );
  }

  const endpoint = `${GOOGLE_GEMINI_API_BASE}/${encodeURIComponent(params.model)}:generateContent`;
  const requestBody: Record<string, unknown> = {
    contents: [
      {
        role: 'user',
        parts: [{ text: params.userPromptText }],
      },
    ],
  };

  if (params.systemInstruction && params.systemInstruction.trim()) {
    requestBody.system_instruction = {
      parts: [{ text: params.systemInstruction }],
    };
  }

  if (params.responseMimeType) {
    requestBody.generationConfig = {
      responseMimeType: params.responseMimeType,
    };
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cleanApiKey,
      },
      body: JSON.stringify(requestBody),
    });
  } catch (networkErr: any) {
    throw new GeminiCallError(
      0,
      `Falha de conexão com a API oficial do Google Gemini (${networkErr?.message || 'erro de rede'}). Verifique sua conexão com a internet.`
    );
  }

  const rawBody = await response.text();
  let parsed: any = null;
  try {
    parsed = rawBody.trim() ? JSON.parse(rawBody) : null;
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const apiErrorObj =
      parsed?.error && typeof parsed.error === 'object' ? parsed.error : null;
    const apiErrorMessage =
      (typeof apiErrorObj?.message === 'string' && apiErrorObj.message.trim()) ||
      (typeof parsed?.error === 'string' && parsed.error.trim()) ||
      (typeof parsed?.message === 'string' && parsed.message.trim()) ||
      rawBody.trim() ||
      `Erro HTTP ${response.status} na API do Google Gemini.`;
    const apiErrorStatus =
      typeof apiErrorObj?.status === 'string' && apiErrorObj.status.trim()
        ? ` (${apiErrorObj.status.trim()})`
        : '';

    throw new GeminiCallError(
      response.status || 500,
      `Erro ${response.status}${apiErrorStatus} na API Google Gemini: ${apiErrorMessage}`
    );
  }

  const candidate = Array.isArray(parsed?.candidates) ? parsed.candidates[0] : null;
  const parts = Array.isArray(candidate?.content?.parts) ? candidate.content.parts : [];
  const generatedText = parts
    .map((part: any) => (typeof part?.text === 'string' ? part.text : ''))
    .join('')
    .trim();

  if (generatedText) {
    return {
      text: generatedText,
      modelUsed: params.model,
    };
  }

  const blockReason = parsed?.promptFeedback?.blockReason;
  const finishReason = candidate?.finishReason;
  throw new GeminiCallError(
    500,
    blockReason
      ? `Solicitação bloqueada pela API Google Gemini (${blockReason}).`
      : finishReason && finishReason !== 'STOP'
      ? `A API Google Gemini encerrou a geração sem conteúdo (${finishReason}).`
      : 'A API Google Gemini retornou uma resposta vazia.'
  );
}

async function runGeminiWithCascade(params: {
  context: AITaskContext;
  apiKey?: string;
  modelSelection?: GeminiModelSelection;
  systemInstruction: string;
  userPromptText: string;
  responseMimeType?: 'application/json' | 'text/plain';
  onFallbackNotice?: (message: string) => void;
}): Promise<GenerateTextResult> {
  const modelsToTry = resolveGeminiModelsToTry(params.context, params.modelSelection);
  let lastError: unknown = null;

  for (let i = 0; i < modelsToTry.length; i++) {
    const currentModel = modelsToTry[i];
    const nextModel = i < modelsToTry.length - 1 ? modelsToTry[i + 1] : null;

    try {
      return await callSingleGeminiModel({
        model: currentModel,
        apiKey: params.apiKey,
        systemInstruction: params.systemInstruction,
        userPromptText: params.userPromptText,
        responseMimeType: params.responseMimeType,
      });
    } catch (err: any) {
      lastError = err;

      if (nextModel && shouldCascadeToNextModel(err)) {
        params.onFallbackNotice?.(
          `${getGeminiModelLabel(currentModel)} indisponível ou com limite atingido. Alternando automaticamente para ${getGeminiModelLabel(nextModel)}.`
        );
        continue;
      }

      throw err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Não foi possível gerar a resposta com os modelos Google Gemini disponíveis.');
}

/**
 * Ensures News ('noticia') carries the author's credit signature on line 3
 * (using nomeCreditos when provided, or nomeCompleto fallback).
 */
export function applyNoticiaAuthorCredit(
  rawText: string,
  authorCreditName?: string
): string {
  const cleanAuthor = authorCreditName?.trim();
  if (!cleanAuthor || !rawText.trim()) return rawText;

  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return rawText;

  const formattedAuthorLine = `**${cleanAuthor}**`;
  const isGenericInstitutionalByline = (line: string): boolean => {
    const stripped = line.replace(/^\*\*|\*\*$/g, '').trim().toLowerCase();
    return (
      stripped === 'equipe de comunicação/crsc' ||
      stripped === 'equipe de comunicação / crsc' ||
      stripped === 'por equipe de comunicação/crsc' ||
      stripped === 'por equipe de comunicação / crsc' ||
      stripped === 'equipe de comunicação (ecom)' ||
      stripped === 'equipe de comunicação'
    );
  };

  const topGenericIdx = lines.findIndex(
    (line, idx) => idx <= 3 && isGenericInstitutionalByline(line)
  );
  if (topGenericIdx !== -1) {
    lines[topGenericIdx] = formattedAuthorLine;
    return lines.join('\n');
  }

  if (lines.length >= 3) {
    const line3Stripped = lines[2].replace(/^\*\*|\*\*$/g, '').trim().toLowerCase();
    if (
      line3Stripped === cleanAuthor.toLowerCase() ||
      line3Stripped === `por ${cleanAuthor.toLowerCase()}`
    ) {
      lines[2] = formattedAuthorLine;
      return lines.join('\n');
    }

    const hasTitle = lines[0].startsWith('# ');
    const isShortBoldByline =
      lines[2].startsWith('**') &&
      lines[2].endsWith('**') &&
      !lines[2].slice(2, -2).includes('**') &&
      lines[2].length <= 120;

    if (hasTitle && !isShortBoldByline) {
      lines.splice(2, 0, formattedAuthorLine);
      return lines.join('\n');
    }
  } else if (lines.length === 2 && lines[0].startsWith('# ')) {
    lines.push(formattedAuthorLine);
    return lines.join('\n');
  }

  return lines.join('\n');
}

/**
 * Module 1 Editorial Generation (Notícias, Releases e Roteiros de Cerimonial).
 * In 'auto' mode, starts at gemini-3.5-flash-lite and cascades up to gemini-4-hydrogen.
 */
export async function generateInstitutionalText(
  payload: GenerateRequestPayload
): Promise<GenerateTextResult> {
  const { systemInstruction, userPromptText } = buildPrompts(payload);
  const result = await runGeminiWithCascade({
    context: 'editorial',
    apiKey: payload.geminiKey,
    modelSelection: payload.modelSelection || 'gemini-3.5-flash-lite',
    systemInstruction,
    userPromptText,
    onFallbackNotice: payload.onFallbackNotice,
  });

  if (payload.formatType === 'noticia' && payload.authorCreditName?.trim()) {
    return {
      ...result,
      text: applyNoticiaAuthorCredit(result.text, payload.authorCreditName),
    };
  }
  return result;
}

export interface DiaryClassificationResult {
  goalId: string;
  actionId: string;
  rationale: string;
  modelUsed: string;
}

/**
 * Classifies a short daily diary description against the 10 Goals & Actions of 2027.
 * Module 2 Administrative Cascade in 'auto' mode: gemini-3.5-flash-lite -> gemini-3.8-flash -> gemini-4-hydrogen.
 */
export async function classifyDiaryEntryWithAI(params: {
  description: string;
  goals: Goal2027[];
  knowledgeBase: KnowledgeBase;
  modelSelection?: GeminiModelSelection;
  onFallbackNotice?: (msg: string) => void;
}): Promise<DiaryClassificationResult> {
  const { description, goals, knowledgeBase, modelSelection, onFallbackNotice } =
    params;

  const catalog = goals
    .map(
      (g) =>
        `${g.id} (${g.number} - ${g.title}):\n` +
        g.actions.map((a) => `  - ${a.id} (${a.code}): ${a.title}`).join('\n')
    )
    .join('\n');

  const systemInstruction =
    'Você é um assistente de planejamento estratégico da Equipe de Comunicação (Ecom/CRSC). ' +
    'Classifique a atividade informada na Meta e Ação mais compatível dentre as 10 Metas de 2027. ' +
    'Responda ESTRITAMENTE em JSON válido com as chaves: {"goalId":"...","actionId":"...","rationale":"frase curta em português"}.';

  const userPromptText =
    `DESCRIÇÃO DA ATIVIDADE DO DIA:\n"${description.trim()}"\n\n` +
    `CATÁLOGO RESUMIDO DAS 10 METAS E AÇÕES 2027:\n${catalog}\n\n` +
    `Retorne apenas o objeto JSON com goalId, actionId e rationale.`;

  const res = await runGeminiWithCascade({
    context: 'administrative',
    apiKey: knowledgeBase.gemini_key,
    modelSelection: modelSelection || knowledgeBase.defaultAdminModel || 'gemini-3.5-flash-lite',
    systemInstruction,
    userPromptText,
    responseMimeType: 'application/json',
    onFallbackNotice,
  });

  const jsonMatch = res.text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('O Gemini não retornou uma classificação estruturada válida.');
  }

  let parsed: any;
  try {
    parsed = JSON.parse(jsonMatch[0]);
  } catch {
    throw new Error('Falha ao interpretar a sugestão de Meta retornada pelo Gemini.');
  }

  const matchedGoal = goals.find((g) => g.id === parsed.goalId) || goals[0];
  const matchedAction =
    matchedGoal.actions.find((a) => a.id === parsed.actionId) || matchedGoal.actions[0];

  return {
    goalId: matchedGoal.id,
    actionId: matchedAction.id,
    rationale: String(parsed.rationale || 'Classificação sugerida com base no escopo da meta.'),
    modelUsed: res.modelUsed,
  };
}

export interface BatchDiaryClassificationItem {
  id: string;
  goalId: string;
  actionId: string;
  rationale: string;
  modelUsed: string;
}

/**
 * Classifies one or multiple selected diary items against the 10 Goals & Actions of 2027 in a single batch prompt.
 */
export async function classifyDiaryBatchWithAI(params: {
  items: Array<{ id: string; description: string }>;
  goals: Goal2027[];
  knowledgeBase: KnowledgeBase;
  modelSelection?: GeminiModelSelection;
  onFallbackNotice?: (msg: string) => void;
}): Promise<BatchDiaryClassificationItem[]> {
  const { items, goals, knowledgeBase, modelSelection, onFallbackNotice } =
    params;

  if (items.length === 0) return [];
  if (items.length === 1) {
    const single = await classifyDiaryEntryWithAI({
      description: items[0].description,
      goals,
      knowledgeBase,
      modelSelection,
      onFallbackNotice,
    });
    return [
      {
        id: items[0].id,
        goalId: single.goalId,
        actionId: single.actionId,
        rationale: single.rationale,
        modelUsed: single.modelUsed,
      },
    ];
  }

  const catalog = goals
    .map(
      (g) =>
        `${g.id} (${g.number} - ${g.title}):\n` +
        g.actions.map((a) => `  - ${a.id} (${a.code}): ${a.title}`).join('\n')
    )
    .join('\n');

  const systemInstruction =
    'Você é um assistente de planejamento estratégico da Equipe de Comunicação (Ecom/CRSC). ' +
    'Classifique cada atividade listada na Meta e Ação mais compatível dentre as 10 Metas de 2027. ' +
    'Responda ESTRITAMENTE em JSON válido no formato de array: ' +
    '[{"id":"...","goalId":"...","actionId":"...","rationale":"frase curta em português"}].';

  const itemsText = items
    .map((it, idx) => `${idx + 1}. [id: ${it.id}] "${it.description.trim()}"`)
    .join('\n');

  const userPromptText =
    `ATIVIDADES SELECIONADAS PARA CLASSIFICAÇÃO:\n${itemsText}\n\n` +
    `CATÁLOGO RESUMIDO DAS 10 METAS E AÇÕES 2027:\n${catalog}\n\n` +
    `Retorne apenas o array JSON com um objeto para cada id informado.`;

  const res = await runGeminiWithCascade({
    context: 'administrative',
    apiKey: knowledgeBase.gemini_key,
    modelSelection: modelSelection || knowledgeBase.defaultAdminModel || 'gemini-3.5-flash-lite',
    systemInstruction,
    userPromptText,
    responseMimeType: 'application/json',
    onFallbackNotice,
  });

  const arrayMatch = res.text.match(/\[[\s\S]*\]/);
  if (!arrayMatch) {
    throw new Error('O Gemini não retornou uma lista JSON estruturada válida.');
  }

  let parsedList: any[];
  try {
    parsedList = JSON.parse(arrayMatch[0]);
  } catch {
    throw new Error('Falha ao interpretar as classificações retornadas pelo Gemini.');
  }

  return items.map((item) => {
    const found = Array.isArray(parsedList)
      ? parsedList.find((p) => String(p?.id) === item.id)
      : undefined;
    const matchedGoal = goals.find((g) => g.id === found?.goalId) || goals[0];
    const matchedAction =
      matchedGoal.actions.find((a) => a.id === found?.actionId) || matchedGoal.actions[0];
    return {
      id: item.id,
      goalId: matchedGoal.id,
      actionId: matchedAction.id,
      rationale: String(
        found?.rationale || 'Classificação sugerida com base no escopo da meta.'
      ),
      modelUsed: res.modelUsed,
    };
  });
}

export function buildIndividualReportWebChatPrompt(params: {
  goal: Goal2027;
  action: GoalAction2027;
  headerType: IndividualReportHeaderType;
  reportIdCode: string;
  rawTopics: string;
  knowledgeBase?: KnowledgeBase;
}): string {
  const { goal, action, headerType, reportIdCode, rawTopics, knowledgeBase } = params;
  const manualGeral =
    knowledgeBase?.manual_geral?.trim() || knowledgeBase?.generalRules?.trim();
  const sharedBases = knowledgeBase
    ? buildSharedBasesSection({
        organogramaCrsc: knowledgeBase.organograma_crsc,
        autoridadesCrscRaw: knowledgeBase.autoridades_crsc,
        autoridadesOficialRaw: knowledgeBase.autoridades_oficial,
        authoritiesCRSC: knowledgeBase.authoritiesCRSC,
        authoritiesOfficial: knowledgeBase.authoritiesOfficial,
        legislacaoGeral: knowledgeBase.legislacao_geral,
      })
    : '';

  const parts: string[] = [
    `Você é o redator administrativo oficial da Equipe de Comunicação (Ecom) da Coordenadoria de Reintegração Social e Cidadania (CRSC).`,
    `TAREFA: Redigir um ${headerType} formal, impessoal, objetivo e fiel aos fatos, seguindo o padrão oficial da administração pública paulista para prestação de contas institucional e arquivamento de metas.`,
  ];

  if (manualGeral) {
    parts.push(
      `=== CAMADA 1 (BASE): MANUAL GERAL DE REDAÇÃO INSTITUCIONAL ===\n${manualGeral}`
    );
  }
  if (sharedBases) {
    parts.push(`=== CAMADA 3 (BASES COMPARTILHADAS) ===\n${sharedBases}`);
  }

  parts.push(
    `=== CAMADA 4 (DEMANDA): DADOS DA META E APONTAMENTOS ===\n` +
      `- Tipo de Documento: ${headerType}\n` +
      `- Identificador: ${reportIdCode || '0001'}\n` +
      `- ${goal.number}: ${goal.title}\n` +
      `- ${action.code}: ${action.title} (Prazo: ${action.deadlineLabel})\n\n` +
      `APONTAMENTOS / TÓPICOS BRUTOS FORNECIDOS PELO SERVIDOR:\n${rawTopics.trim()}\n\n` +
      `REGRAS DE REDAÇÃO:\n` +
      `- Utilize linguagem administrativa formal, impessoal (3ª pessoa ou voz passiva analítica), clara e objetiva.\n` +
      `- NÃO invente datas, nomes, valores, cargos ou dispositivos legais ausentes dos apontamentos ou das Bases Compartilhadas.\n` +
      `- NÃO insira cabeçalhos de outros órgãos (Governo do Estado, SAP, Polícia Penal etc.) nem bloco de assinatura no corpo do texto, pois o sistema já monta o cabeçalho e a assinatura na exportação.\n` +
      `- Entregue apenas os parágrafos do corpo do relatório prontos para revisão.`
  );

  return parts.join('\n\n');
}

/**
 * Drafts formal administrative prose for an Individual / Circumstantiated Action Report.
 * Module 2 Administrative Cascade in 'auto' mode: gemini-3.5-flash-lite -> gemini-3.8-flash -> gemini-4-hydrogen.
 */
export async function draftIndividualActionReportWithAI(params: {
  goal: Goal2027;
  action: GoalAction2027;
  headerType: IndividualReportHeaderType;
  reportIdCode: string;
  rawTopics: string;
  knowledgeBase: KnowledgeBase;
  modelSelection?: GeminiModelSelection;
  onFallbackNotice?: (msg: string) => void;
}): Promise<GenerateTextResult> {
  const manualGeral =
    params.knowledgeBase.manual_geral?.trim() || params.knowledgeBase.generalRules?.trim();
  const systemParts = [
    'Você é especialista em redação oficial da administração pública (Manual de Redação da Presidência / Padrão Administrativo CRSC). ' +
      'Escreva de forma estritamente impessoal, formal, concisa e objetiva, sem inventar fatos e sem incluir cabeçalhos externos ou assinaturas.',
  ];
  if (manualGeral) {
    systemParts.push(
      `=== CAMADA 1 (BASE): MANUAL GERAL DE REDAÇÃO INSTITUCIONAL ===\n${manualGeral}`
    );
  }
  systemParts.push(
    `=== CAMADA 3 (BASES COMPARTILHADAS) ===\n${buildSharedBasesSection({
      organogramaCrsc: params.knowledgeBase.organograma_crsc,
      autoridadesCrscRaw: params.knowledgeBase.autoridades_crsc,
      autoridadesOficialRaw: params.knowledgeBase.autoridades_oficial,
      authoritiesCRSC: params.knowledgeBase.authoritiesCRSC,
      authoritiesOfficial: params.knowledgeBase.authoritiesOfficial,
      legislacaoGeral: params.knowledgeBase.legislacao_geral,
    })}`
  );

  const userPromptText =
    `=== CAMADA 4 (DEMANDA): DADOS DA META E APONTAMENTOS ===\n` +
    `- Tipo de Documento: ${params.headerType}\n` +
    `- Identificador: ${params.reportIdCode || '0001'}\n` +
    `- ${params.goal.number}: ${params.goal.title}\n` +
    `- ${params.action.code}: ${params.action.title} (Prazo: ${params.action.deadlineLabel})\n\n` +
    `APONTAMENTOS / TÓPICOS BRUTOS FORNECIDOS PELO SERVIDOR:\n${params.rawTopics.trim()}\n\n` +
    `Entregue apenas os parágrafos do corpo do relatório prontos para revisão.`;

  return runGeminiWithCascade({
    context: 'administrative',
    apiKey: params.knowledgeBase.gemini_key,
    modelSelection: params.modelSelection || params.knowledgeBase.defaultAdminModel || 'gemini-3.5-flash-lite',
    systemInstruction: systemParts.join('\n\n'),
    userPromptText,
    onFallbackNotice: params.onFallbackNotice,
  });
}

// ============================================================================
// MÓDULO 1: ESTÚDIO CRIATIVO (DESIGN) - DIREÇÃO CRIATIVA E BRIEFING TÉCNICO
// ============================================================================

export interface DesignStudioResult {
  output: DesignStudioOutput;
  modelUsed: string;
}

function buildDesignStudioPrompts(params: {
  briefingText: string;
  knowledgeBase: KnowledgeBase;
}): { systemInstruction: string; userPromptText: string } {
  const { briefingText, knowledgeBase } = params;

  const manualGeral =
    knowledgeBase.manual_geral?.trim() || knowledgeBase.generalRules?.trim();
  const arteManual = knowledgeBase.arte_manual?.trim();
  const arteFormatacao =
    knowledgeBase.arte_formatacao?.trim() || knowledgeBase.arte_decretos?.trim();
  const arteExemplos = knowledgeBase.arte_exemplos?.trim();

  const systemParts: string[] = [
    'Você é o Diretor de Arte Sênior e Estrategista de Design Institucional da Equipe de Comunicação (Ecom) da Coordenadoria de Reintegração Social e Cidadania (CRSC), vinculada à Polícia Penal e à Secretaria da Administração Penitenciária (SAP) do Governo do Estado de São Paulo.',
    'Sua missão é transformar pedidos e briefings de comunicação em um guia prático, estruturado e pronto para o designer operacionalizar no Adobe Photoshop, Adobe Illustrator ou Canva.',
    'ORDEM OBRIGATÓRIA DE CONSULTA:\n1) Camada 1 (Base): Manual Geral de Redação Institucional;\n2) Camada 2 (Especialidade — Artes / Design): Manual Específico de Criação, Formatação Padrão / Régua de Logos e Exemplos de Referência;\n3) Camada 3 (Bases Compartilhadas): Autoridades da CRSC, Autoridades Externas e Legislação e Normas;\n4) Camada 4 (Demanda): Dados do briefing recebido.',
    'REGRAS VISUAIS E DE LINGUAGEM INEGOCIÁVEIS:\n- Evite clichês estigmatizantes (NUNCA sugira grades, algemas, correntes, celas escuras ou estereótipos prisionais). Priorize humanização, cidadania, trabalho, qualificação profissional, educação, acolhimento e dignidade.\n- Não invente datas, horários, endereços, links, nomes de palestrantes, cargos ou normas ausentes no briefing e nas Bases Compartilhadas.\n- Nos prompts do Adobe Firefly, escreva obrigatoriamente em INGLÊS, com estética fotográfica/vetorial institucional limpa, profissional e humanizada.\n- Responda ESTRITAMENTE com um objeto JSON válido (sem markdown extra fora do JSON, sem comentários) seguindo exatamente o esquema especificado.',
  ];

  // CAMADA 1 (BASE)
  if (manualGeral) {
    systemParts.push(
      `=== CAMADA 1 (BASE): MANUAL GERAL DE REDAÇÃO INSTITUCIONAL ===\n${manualGeral}`
    );
  }

  // CAMADA 2 (ESPECIALIDADE: ARTES / DESIGN)
  const layer2DesignParts: string[] = [];
  if (arteManual) {
    layer2DesignParts.push(`[2.1. MANUAL ESPECÍFICO DE CRIAÇÃO — ARTES / DESIGN]\n${arteManual}`);
  }
  if (arteFormatacao) {
    layer2DesignParts.push(
      `[2.2. FORMATAÇÃO PADRÃO DO DOCUMENTO — RÉGUA DE LOGOS E SAÍDA GRÁFICA]\n${arteFormatacao}`
    );
  }
  if (arteExemplos) {
    layer2DesignParts.push(`[2.3. EXEMPLOS DE REFERÊNCIA — ARTES / DESIGN]\n${arteExemplos}`);
  }
  if (layer2DesignParts.length > 0) {
    systemParts.push(
      `=== CAMADA 2 (ESPECIALIDADE — SOMENTE ARTES / DESIGN) ===\n${layer2DesignParts.join('\n\n')}`
    );
  }

  // CAMADA 3 (BASES COMPARTILHADAS)
  systemParts.push(
    `=== CAMADA 3 (BASES COMPARTILHADAS — FONTE OFICIAL DE CONSULTA) ===\n${buildSharedBasesSection({
      organogramaCrsc: knowledgeBase.organograma_crsc,
      autoridadesCrscRaw: knowledgeBase.autoridades_crsc,
      autoridadesOficialRaw: knowledgeBase.autoridades_oficial,
      authoritiesCRSC: knowledgeBase.authoritiesCRSC,
      authoritiesOfficial: knowledgeBase.authoritiesOfficial,
      legislacaoGeral: knowledgeBase.legislacao_geral,
    })}`
  );

  const schemaSpec = `{
  "copyLayers": {
    "cartola": "Texto curto de chapéu/cartola em caixa alta ou objetiva",
    "headline": "Título principal curto e de alto impacto (3 a 7 palavras)",
    "subtituloLema": "Subtítulo ou lema explicativo curto",
    "blocoServico": "Data, horário e local padronizados (ex: Data: ... | Horário: ... | Local: ...)",
    "palestrantesAutoridades": "Nomes completos e cargos revisados dos palestrantes/autoridades ou 'Não informado no briefing.'",
    "alertaQrCodeLink": "Destacar URL/QR Code solicitado ou informar 'Nenhum link ou QR Code solicitado no briefing.'",
    "legendaInstagram": "Sugestão completa de legenda pronta para Instagram/Redes Sociais com hashtags institucionais"
  },
  "fichaTecnica": {
    "midiasIdentificadas": ["Lista das peças identificadas, ex: Cartaz A3, Folheto, E-flyer, Post Instagram"],
    "categoriaPredominante": "impresso | digital | misto",
    "impresso": {
      "aplicavel": true,
      "softwareRecomendado": "Adobe Illustrator",
      "perfilCor": "CMYK",
      "resolucao": "300 DPI",
      "sangria": "3mm a 5mm",
      "formatoExportacao": "PDF/X-1a",
      "observacoes": "Orientações práticas para gráfica/impressão (ex: converter fontes em curvas, checar preto calçado)"
    },
    "digital": {
      "aplicavel": true,
      "softwareRecomendado": "Adobe Photoshop / Adobe Illustrator / Canva",
      "perfilCor": "RGB (sRGB)",
      "dimensoesPx": ["1080x1350px (Feed Instagram)", "1080x1920px (Stories / E-flyer)"],
      "margemSeguranca": "Margem de segurança mínima de 60px a 80px nas bordas e área livre para régua de logos",
      "observacoes": "Orientações práticas para publicação digital e leitura em tela"
    }
  },
  "conceitoVisual": {
    "direcaoArte": "2 a 3 linhas objetivas de direção de arte institucional sóbria adequada à Polícia Penal e reintegração social",
    "promptsFirefly": [
      "Prompt 1 in English optimized for Adobe Firefly / Photoshop Generative Fill",
      "Prompt 2 in English optimized for Adobe Illustrator Text to Vector Graphic or clean background"
    ],
    "searchKeywords": "3 a 5 palavras-chave limpas para busca no Behance e Adobe Stock"
  },
  "reguaLogos": {
    "marcasObrigatorias": ["Governo do Estado de São Paulo", "Secretaria da Administração Penitenciária (SAP)", "Polícia Penal do Estado de São Paulo", "Coordenadoria de Reintegração Social e Cidadania (CRSC)"],
    "parceirosDetectados": ["Lista apenas dos nomes de parceiros, prefeituras, ministérios ou entidades identificados no briefing"],
    "possuiParceiros": false,
    "alertaParceiros": "Aviso claro destacando os parceiros detectados e lembrando de conferir a hierarquia de brasões superiores (Prefeituras, Ministérios, Governo Federal) ou 'Sem parceiros externos identificados no briefing.'",
    "lembreteHierarquia": "Regra resumida de aplicação da régua de assinaturas e respiro"
  }
}`;

  const userPromptText =
    `=== CAMADA 4 (DEMANDA): BRIEFING / SOLICITAÇÃO DE ARTE RECEBIDA ===\n` +
    `"""\n${briefingText.trim()}\n"""\n\n` +
    `TAREFA:\n` +
    `Analise o briefing acima obedecendo à ordem das Camadas 1, 2 e 3 (Manual Geral, Artes/Design e Bases Compartilhadas).\n` +
    `Identifique as mídias solicitadas (Cartaz A3, Folheto, E-flyer, Post Instagram, Banner, Convite, etc.).\n` +
    `- Para peças impressas, recomende Illustrator, CMYK, 300 DPI, sangria (3mm-5mm) e PDF/X-1a.\n` +
    `- Para peças digitais, recomende Photoshop / Illustrator / Canva, RGB, dimensões exatas em pixels (como 1080x1350px para Feed Instagram e 1080x1920px para E-flyer/Stories) e margem de segurança.\n` +
    `- Se houver entidades parceiras, prefeituras, ministérios, Governo Federal ou órgãos externos no briefing, preencha possuiParceiros: true, liste todos em parceirosDetectados e redija um alerta destacando a conferência da hierarquia de brasões superiores.\n\n` +
    `Retorne ESTRITAMENTE um JSON válido seguindo este esquema:\n${schemaSpec}`;

  return {
    systemInstruction: systemParts.join('\n\n'),
    userPromptText,
  };
}

export function buildDesignStudioWebChatPrompt(params: {
  briefingText: string;
  knowledgeBase: KnowledgeBase;
}): string {
  const { systemInstruction, userPromptText } = buildDesignStudioPrompts(params);
  return `${systemInstruction}\n\n---\n\n${userPromptText}`;
}

function normalizeDesignStudioOutput(raw: any): DesignStudioOutput {
  const copy = raw?.copyLayers || {};
  const tech = raw?.fichaTecnica || {};
  const imp = tech?.impresso || {};
  const dig = tech?.digital || {};
  const conc = raw?.conceitoVisual || {};
  const regua = raw?.reguaLogos || {};

  const promptsArr = Array.isArray(conc.promptsFirefly)
    ? conc.promptsFirefly.map((p: any) => String(p || '').trim()).filter(Boolean)
    : [];

  const prompt1 =
    promptsArr[0] ||
    'Warm natural daylight in a modern vocational training workshop, diverse Brazilian adults learning craftsmanship and teamwork, clean documentary photography, hopeful atmosphere, soft depth of field, high resolution';
  const prompt2 =
    promptsArr[1] ||
    'Minimalist institutional geometric background vector illustration, subtle architectural lines, burgundy and warm gold accents on clean off-white canvas, modern editorial layout, flat vector style';

  const rawMidias = Array.isArray(tech.midiasIdentificadas)
    ? tech.midiasIdentificadas.map((m: any) => String(m || '').trim()).filter(Boolean)
    : [];

  const rawDimensoes = Array.isArray(dig.dimensoesPx)
    ? dig.dimensoesPx.map((d: any) => String(d || '').trim()).filter(Boolean)
    : [];

  const defaultMarcas = [
    'Governo do Estado de São Paulo',
    'Secretaria da Administração Penitenciária (SAP)',
    'Polícia Penal do Estado de São Paulo',
    'Coordenadoria de Reintegração Social e Cidadania (CRSC)',
  ];
  const rawMarcas = Array.isArray(regua.marcasObrigatorias)
    ? regua.marcasObrigatorias.map((m: any) => String(m || '').trim()).filter(Boolean)
    : [];

  const rawParceiros = Array.isArray(regua.parceirosDetectados)
    ? regua.parceirosDetectados.map((p: any) => String(p || '').trim()).filter(Boolean)
    : [];

  const possuiParceiros = Boolean(regua.possuiParceiros || rawParceiros.length > 0);
  const categoriaRaw = String(tech.categoriaPredominante || '').toLowerCase();
  const categoriaPredominante: 'impresso' | 'digital' | 'misto' =
    categoriaRaw === 'impresso' || categoriaRaw === 'digital' || categoriaRaw === 'misto'
      ? categoriaRaw
      : imp.aplicavel && dig.aplicavel === false
      ? 'impresso'
      : dig.aplicavel && imp.aplicavel === false
      ? 'digital'
      : 'misto';

  return {
    copyLayers: {
      cartola: String(copy.cartola || '').trim() || 'COMUNICAÇÃO INSTITUCIONAL · CRSC',
      headline: String(copy.headline || '').trim() || 'Título principal a definir',
      subtituloLema: String(copy.subtituloLema || '').trim() || 'Subtítulo ou lema institucional',
      blocoServico:
        String(copy.blocoServico || '').trim() || 'Data, horário e local não informados no briefing.',
      palestrantesAutoridades:
        String(copy.palestrantesAutoridades || '').trim() || 'Não informado no briefing.',
      alertaQrCodeLink:
        String(copy.alertaQrCodeLink || '').trim() ||
        'Nenhum link ou QR Code solicitado no briefing.',
      legendaInstagram:
        String(copy.legendaInstagram || '').trim() ||
        'Acompanhe as ações da Coordenadoria de Reintegração Social e Cidadania (CRSC). #CRSC #PolíciaPenalSP #ReintegraçãoSocial',
    },
    fichaTecnica: {
      midiasIdentificadas: rawMidias.length > 0 ? rawMidias : ['Post Instagram / E-flyer Digital'],
      categoriaPredominante,
      impresso: {
        aplicavel: Boolean(imp.aplicavel),
        softwareRecomendado: String(imp.softwareRecomendado || 'Adobe Illustrator').trim(),
        perfilCor: String(imp.perfilCor || 'CMYK').trim(),
        resolucao: String(imp.resolucao || '300 DPI').trim(),
        sangria: String(imp.sangria || '3 mm a 5 mm em cada lado').trim(),
        formatoExportacao: String(imp.formatoExportacao || 'PDF/X-1a').trim(),
        observacoes: String(
          imp.observacoes ||
            'Converter fontes em curvas e manter textos importantes a pelo menos 5 mm da linha de corte.'
        ).trim(),
      },
      digital: {
        aplicavel: dig.aplicavel !== undefined ? Boolean(dig.aplicavel) : true,
        softwareRecomendado: String(
          dig.softwareRecomendado || 'Adobe Photoshop / Adobe Illustrator / Canva'
        ).trim(),
        perfilCor: String(dig.perfilCor || 'RGB (sRGB)').trim(),
        dimensoesPx:
          rawDimensoes.length > 0
            ? rawDimensoes
            : ['1080x1350px (Feed Instagram)', '1080x1920px (E-flyer / Stories)'],
        margemSeguranca: String(
          dig.margemSeguranca ||
            'Margem de segurança de 60px a 80px nas laterais e topo/base livre para régua de assinaturas.'
        ).trim(),
        observacoes: String(
          dig.observacoes || 'Exportar em PNG ou JPG alta qualidade (sRGB) com boa leitura em telas móveis.'
        ).trim(),
      },
    },
    conceitoVisual: {
      direcaoArte:
        String(conc.direcaoArte || '').trim() ||
        'Composição limpa e sóbria com foco em cidadania, trabalho e dignidade humana, evitando clichês punitivos e mantendo forte hierarquia tipográfica.',
      promptsFirefly: [prompt1, prompt2],
      searchKeywords:
        String(conc.searchKeywords || '').trim() ||
        'editorial institutional poster workshop social citizenship',
    },
    reguaLogos: {
      marcasObrigatorias: rawMarcas.length > 0 ? rawMarcas : defaultMarcas,
      parceirosDetectados: rawParceiros,
      possuiParceiros,
      alertaParceiros:
        String(regua.alertaParceiros || '').trim() ||
        (possuiParceiros
          ? `Parceiros detectados (${rawParceiros.join(', ')}): conferir obrigatoriamente a hierarquia de brasões superiores (Prefeituras, Ministérios, Governo Federal) antes de fechar a arte.`
          : 'Nenhum órgão parceiro externo identificado no briefing. Aplicar a régua padrão estadual.'),
      lembreteHierarquia:
        String(regua.lembreteHierarquia || '').trim() ||
        'Manter área de proteção ao redor de todas as logomarcas e alinhar a régua na base sobre fundo neutro com alto contraste.',
    },
  };
}

/**
 * Generates structured Creative Direction & Technical Briefing for Estúdio Criativo (Design).
 * Uses Module 1 Editorial Cascade ('gemini-4-hydrogen' -> 'gemini-3.8-flash' -> 'gemini-3.5-flash-lite').
 */
export async function generateDesignStudioBriefing(params: {
  briefingText: string;
  knowledgeBase: KnowledgeBase;
  modelSelection?: GeminiModelSelection;
  onFallbackNotice?: (msg: string) => void;
}): Promise<DesignStudioResult> {
  const { briefingText, knowledgeBase, modelSelection, onFallbackNotice } = params;
  const { systemInstruction, userPromptText } = buildDesignStudioPrompts({
    briefingText,
    knowledgeBase,
  });

  const res = await runGeminiWithCascade({
    context: 'editorial',
    apiKey: knowledgeBase.gemini_key,
    modelSelection: modelSelection || knowledgeBase.defaultEditorialModel || 'gemini-3.5-flash-lite',
    systemInstruction,
    userPromptText,
    responseMimeType: 'application/json',
    onFallbackNotice,
  });

  const jsonMatch = res.text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('O Gemini não retornou o briefing técnico em formato JSON estruturado.');
  }

  let parsed: any;
  try {
    parsed = JSON.parse(jsonMatch[0]);
  } catch {
    throw new Error('Falha ao interpretar a direção criativa retornada pelo Gemini.');
  }

  return {
    output: normalizeDesignStudioOutput(parsed),
    modelUsed: res.modelUsed,
  };
}

// ============================================================================
// CURADORIA INTELIGENTE DA BASE DE CONHECIMENTO ("INCORPORAR REGRA COM IA")
// ============================================================================

export interface StructuredKnowledgeRuleResult {
  campoDestino: KnowledgeRuleFieldKey;
  nomeAmigavelCampo: string;
  textoFormatado: string;
  modelUsed: string;
}

/**
 * Analyzes a natural-language rule, nomenclature correction, legal norm, or formatting detail
 * and structures it into institutional language pointing to the exact Knowledge Base field key.
 * Uses direct browser call to Google Gemini REST API (default: gemini-3.5-flash-lite).
 */
export async function structureKnowledgeRuleWithAI(params: {
  rawText: string;
  knowledgeBase: KnowledgeBase;
  modelSelection?: GeminiModelSelection;
  onFallbackNotice?: (msg: string) => void;
}): Promise<StructuredKnowledgeRuleResult> {
  const { rawText, knowledgeBase, modelSelection, onFallbackNotice } = params;
  const cleanInput = rawText.trim();
  if (!cleanInput) {
    throw new Error('Descreva a regra, correção ou norma antes de analisar com a IA.');
  }

  const catalogText = KNOWLEDGE_RULE_FIELDS.map(
    (f) => `- "${f.key}" (${f.label}): ${f.shortDesc}`
  ).join('\n');

  const systemInstruction =
    'Você é o curador técnico da Base de Conhecimento Institucional da Equipe de Comunicação (Ecom) ' +
    'da Coordenadoria de Reintegração Social e Cidadania (CRSC / Polícia Penal / SAP-SP).\n' +
    'Sua tarefa é analisar a solicitação em linguagem natural enviada por um servidor, ' +
    'identificar o ÚNICO campo mais adequado da Base de Conhecimento e redigir a regra em tom ' +
    'técnico institucional claro, objetivo, impessoal e pronto para ser anexado ao manual correspondente sem apagar o conteúdo anterior.\n' +
    'Quando o campoDestino for "autoridades_crsc" ou "autoridades_oficial", formate cada autoridade como "Nome Completo – Cargo / Departamento" (ou apenas o cargo se não houver nome informado), uma por linha, sem marcadores.\n' +
    'Nos demais campos, redija como diretriz/regra direta e estruturada (ex.: "- Diretriz: ...").\n' +
    'Responda ESTRITAMENTE em JSON válido com as três chaves abaixo:\n' +
    '{"campoDestino":"...","nomeAmigavelCampo":"...","textoFormatado":"..."}';

  const userPromptText =
    `CAMPOS DISPONÍVEIS DA BASE DE CONHECIMENTO (use exatamente uma das chaves entre aspas):\n${catalogText}\n\n` +
    `ENTRADA DO SERVIDOR EM LINGUAGEM NATURAL:\n"${cleanInput}"\n\n` +
    `Retorne apenas o objeto JSON com campoDestino, nomeAmigavelCampo e textoFormatado.`;

  const res = await runGeminiWithCascade({
    context: 'administrative',
    apiKey: knowledgeBase.gemini_key,
    modelSelection: modelSelection || 'gemini-3.5-flash-lite',
    systemInstruction,
    userPromptText,
    responseMimeType: 'application/json',
    onFallbackNotice,
  });

  const jsonMatch = res.text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('O Gemini não retornou a estruturação da regra em formato JSON válido.');
  }

  let parsed: any;
  try {
    parsed = JSON.parse(jsonMatch[0]);
  } catch {
    throw new Error('Falha ao interpretar o JSON retornado pelo Gemini.');
  }

  const campoDestino: KnowledgeRuleFieldKey = isValidKnowledgeRuleFieldKey(
    parsed?.campoDestino
  )
    ? parsed.campoDestino
    : 'manual_geral';

  const textoFormatado = String(parsed?.textoFormatado || '').trim() || cleanInput;
  const nomeAmigavelCampo = getKnowledgeRuleFieldLabel(campoDestino);

  return {
    campoDestino,
    nomeAmigavelCampo,
    textoFormatado,
    modelUsed: res.modelUsed,
  };
}

