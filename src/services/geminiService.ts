import { GoogleGenAI } from '@google/genai';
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
} from '../types';
import { formatAuthorityLine, parseAuthorityEntries } from '../utils/authoritiesUtils';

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
  organogramaCrsc?: string;
  generalRules?: string;
  authoritiesOfficial?: string;
  authoritiesCRSC?: string;
  autoridadesCrscRaw?: string;
  autoridadesOficialRaw?: string;
  cerimonialAuthoritiesText?: string;
  sectionConfig: KnowledgeBaseSection;
  referenceFiles?: UploadedReferenceFile[];
  generatePhotoCaptions?: boolean;
  // Exclusive Google Gemini Configuration
  modelSelection?: GeminiModelSelection;
  geminiKey?: string;
  serverHasEnvKey?: boolean;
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
    id: 'auto',
    label: 'Automático (Recomendado)',
    description: 'Cascata inteligente por módulo',
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    description: 'Mais avançado disponível',
  },
  {
    id: 'gemini-3.8-flash',
    label: 'Gemini 3.8 Flash',
    description: 'Equilíbrio rápido',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite',
    description: 'Ultra leve e econômico',
  },
];

export const GEMINI_MODEL_LABELS: Record<GeminiModelId, string> = {
  'gemini-4-hydrogen': 'Gemini 4 Hydrogen',
  'gemini-3.8-flash': 'Gemini 3.8 Flash',
  'gemini-3.5-flash-lite': 'Gemini 3.5 Flash-Lite',
};

export const EDITORIAL_GEMINI_CASCADE: GeminiModelId[] = [
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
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

/**
 * Checks if the backend server is reachable and whether an environment key is configured
 */
export async function checkServerStatus(): Promise<ServerStatus> {
  try {
    const res = await fetch('/api/health', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = await res.json();
      return {
        online: true,
        hasEnvKey: Boolean(data.hasEnvKey),
        mode: 'server',
      };
    }
  } catch {
    // Backend endpoint not found or network error, running in static mode
  }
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

/**
 * Builds systemInstruction and userPromptText strictly from locally extracted plain text.
 * Never sends base64 PDFs to any AI API.
 */
function buildPrompts(payload: GenerateRequestPayload): {
  systemInstruction: string;
  userPromptText: string;
} {
  const docs = (payload.extractedDocuments || []).filter((d) => d.text && d.text.trim());

  let userPromptText = `PRODUÇÃO DE TEXTO INSTITUCIONAL:\nFormato: ${payload.formatType.toUpperCase()}\n`;
  if (payload.formatType === 'cerimonial' && payload.cerimonialSubtype) {
    userPromptText += `Modalidade / Subtipo de Cerimonial: ${payload.cerimonialSubtype}\n`;
  }
  userPromptText += `\n`;

  if (docs.length > 1) {
    userPromptText += `[DOCUMENTOS ANEXOS DA SOLICITAÇÃO - TEXTO EXTRAÍDO LOCALMENTE (${docs.length} ARQUIVOS)]:\n`;
    userPromptText += `Realize o cruzamento detalhado de todos os fatos, nomes, locais, dados numéricos e objetivos de todos os documentos abaixo para compor uma peça institucional integrada e completa.\n\n`;
    docs.forEach((doc, idx) => {
      userPromptText += `--- DOCUMENTO ${idx + 1}: ${doc.name} ---\n${doc.text.trim()}\n\n`;
    });
  } else if (docs.length === 1) {
    userPromptText += `[DOCUMENTO ANEXO DA SOLICITAÇÃO - TEXTO EXTRAÍDO LOCALMENTE (${docs[0].name})]:\n`;
    userPromptText += `O conteúdo abaixo foi extraído do Formulário Oficial de Solicitação de Comunicação preenchido pelo setor demandante. Extraia criteriosamente todos os fatos, nomes, datas, locais, números e objetivos contidos nele.\n\n`;
    userPromptText += `${docs[0].text.trim()}\n\n`;
  }

  if (payload.rawInputText && payload.rawInputText.trim()) {
    userPromptText += `[DADOS DO FORMULÁRIO / ENTRADA]:\n${payload.rawInputText.trim()}\n\n`;
  }

  if (payload.extraNotes && payload.extraNotes.trim()) {
    userPromptText += `[NOTAS COMPLEMENTARES / APURAÇÃO / FALAS EXTRAS]:\n${payload.extraNotes.trim()}\n\n`;
  }

  if (payload.formatType === 'cerimonial') {
    const authoritiesListText = payload.cerimonialAuthoritiesText?.trim();
    if (authoritiesListText) {
      userPromptText += `[AUTORIDADES PRESENTES / PREVISTAS NO CERIMONIAL - INCLUSÃO OBRIGATÓRIA]:\n`;
      userPromptText += `As autoridades abaixo foram definidas pela equipe da CRSC para este evento e DEVEM constar exatamente na composição de mesa / chamada de autoridades do roteiro, respeitando a ordem e a grafia informadas:\n`;
      userPromptText += `${authoritiesListText}\n\n`;
    } else {
      userPromptText += `[AUTORIDADES PRESENTES / PREVISTAS NO CERIMONIAL]:\n`;
      userPromptText += `(Nenhuma lista avulsa preenchida no seletor; utilize as autoridades confirmadas no formulário/solicitação.)\n\n`;
    }
  }

  if (payload.formatType === 'noticia' || payload.formatType === 'release') {
    userPromptText += `ESTRUTURA E MARCAÇÃO OBRIGATÓRIA DO TEXTO (${payload.formatType.toUpperCase()}):\n`;
    userPromptText += `REGRAS DE PARSER PARA EXPORTAÇÃO WORD (.docx) — SIGA RIGOROSAMENTE E NÃO INSIRA LINHAS EM BRANCO EXTRAS (Enter duplo) ENTRE PARÁGRAFOS:\n`;
    userPromptText += `- 1ª linha: # Título da Matéria\n`;
    userPromptText += `- 2ª linha: *Linha fina ou subtítulo completo em itálico*\n`;
    userPromptText += `- 3ª linha (assinatura institucional): **Equipe de Comunicação/CRSC**\n`;
    userPromptText += `- Intertítulos ao longo do texto (quando houver): ## Intertítulo da Seção\n`;
    userPromptText += `- Corpo do texto: Parágrafos diretos separados por apenas uma quebra de linha (\\n), sem negrito ou itálico desnecessário.\n`;
    userPromptText += `IMPORTANTE: NÃO faça menção ao Governo do Estado, SAP ou Polícia Penal nos cabeçalhos. O texto deve começar direto na 1ª linha pelo título (# Título), sem linhas vazias antes ou entre blocos.\n`;
  } else {
    userPromptText += `ESTRUTURA E MARCAÇÃO OBRIGATÓRIA DO ROTEIRO DE CERIMONIAL:\n`;
    userPromptText += `1. CABEÇALHO DO DOCUMENTO (exatamente as 3 primeiras linhas, sem cabeçalhos de Governo/SAP/Polícia Penal):\n`;
    userPromptText += `   - 1ª linha: ROTEIRO DO MESTRE DE CERIMÔNIAS\n`;
    userPromptText += `   - 2ª linha: Nome oficial do evento extraído da solicitação\n`;
    userPromptText += `   - 3ª linha: Data por extenso e horário no padrão institucional (ex: 04 de dezembro de 2026 – 8h30 ou 8h)\n`;
    userPromptText += `   - Separe o cabeçalho do início do roteiro com exatamente 1 linha em branco.\n`;
    userPromptText += `2. MARCAÇÃO DAS FALAS E RUBRICAS:\n`;
    userPromptText += `   - Início de cada fala do Mestre de Cerimônias: use exatamente a sigla MC: (ou MC –) antes da fala.\n`;
    userPromptText += `   - Rubricas e orientações técnicas: sempre em linha própria ou bloco isolado entre colchetes e em CAIXA ALTA (ex: [INÍCIO DA SOLENIDADE], [EXECUÇÃO DO HINO NACIONAL]).\n`;
    userPromptText += `   - Destaques em **negrito** na locução: marque obrigatoriamente em **negrito** TODOS os nomes e cargos de autoridades/pessoas mencionadas e TODOS os pontos importantes do evento (nome oficial do equipamento/unidade inaugurada, momento do descerramento da placa, assinatura de termos, entregas simbólicas e alertas operacionais).\n`;
    userPromptText += `3. LISTAGEM DE COMPOSIÇÃO DE MESA / CHAMADA DE AUTORIDADES:\n`;
    userPromptText += `   - Liste exatamente as autoridades informadas na seção [AUTORIDADES PRESENTES / PREVISTAS NO CERIMONIAL] (quando fornecida) na composição de mesa / chamada de autoridades.\n`;
    userPromptText += `   - Coloque cada autoridade em sua própria linha iniciada por "- **" e terminada em "**" (ex: - **Nome Completo – Cargo/Instituição**), para renderização em **negrito (Arial 16)**, inserindo exatamente 2 linhas em branco entre uma autoridade e a próxima para anotações manuais durante o evento.\n`;
    userPromptText += `   - No restante do texto corrido do roteiro, NÃO insira linhas em branco extras entre os parágrafos (use apenas 1 quebra de linha simples \\n).\n`;
  }

  userPromptText += `\nCITAÇÃO DE AUTORIDADES: Utilize exclusivamente os nomes e cargos informados na solicitação ou nas listas cadastradas na Base de Conhecimento / Organograma da CRSC. Não invente dados não constantes da solicitação.\n`;

  if (payload.generatePhotoCaptions && payload.formatType === 'noticia') {
    userPromptText += `\nAo final da matéria, crie a seção "## Sugestões de Legendas para Fotos" com 3 a 5 legendas contextualizadoras (resumindo passagens do texto, ressaltando o impacto pedagógico ou institucional, e NÃO meramente descritivas da cena visual), sem linhas em branco extras.\n`;
  }

  let systemInstruction = `Você é o Redator da Equipe de Comunicação (Ecom) da Coordenadoria de Reintegração Social e Cidadania (CRSC).\n`;
  systemInstruction += `Sua missão é redigir peças de comunicação institucional, notícias, releases e cerimoniais de alto padrão para a CRSC.\n`;
  if (payload.formatType === 'cerimonial') {
    systemInstruction += `OBRIGAÇÕES DE ESTRUTURA E FORMATAÇÃO (CERIMONIAL):\n- Não faça menção a Governo do Estado, SAP ou Polícia Penal no cabeçalho;\n- Inicie obrigatoriamente com 3 linhas de cabeçalho: (1) ROTEIRO DO MESTRE DE CERIMÔNIAS, (2) Nome do Evento extraído do pedido, (3) Data por extenso e horário (ex: 04 de dezembro de 2026 – 8h30), seguidas de 1 linha em branco;\n- Inicie as falas do Mestre de Cerimônias com MC: (nunca use "MESTRE DE CERIMÔNIAS:" no corpo);\n- Rubricas e orientações técnicas devem vir em linha própria entre colchetes e em CAIXA ALTA (ex: [INÍCIO DA SOLENIDADE], [EXECUÇÃO DO HINO NACIONAL]);\n- Marque em **negrito** na locução todos os nomes e cargos de autoridades/pessoas e os pontos importantes do evento (unidade/equipamento inaugurado, descerramento de placa, assinatura de termos, entregas simbólicas e alertas operacionais);\n- Na lista de composição de mesa / chamada de autoridades, utilize exatamente as autoridades informadas em [AUTORIDADES PRESENTES / PREVISTAS NO CERIMONIAL] (quando presentes), colocando cada autoridade em linha própria em **negrito** (- **Nome Completo – Cargo/Instituição**) com exatamente 2 linhas em branco entre uma autoridade e a próxima; no restante do roteiro, não insira linhas em branco extras.\n\n`;
  } else {
    systemInstruction += `OBRIGAÇÕES DE ESTRUTURA E FORMATAÇÃO (${payload.formatType.toUpperCase()}):\n- Não faça menção a Governo do Estado, SAP ou Polícia Penal nos cabeçalhos;\n- NÃO insira linhas em branco extras (Enter duplo / \\n\\n) entre parágrafos, títulos ou intertítulos; separe cada linha ou parágrafo por apenas UMA quebra de linha (\\n);\n- 1ª linha: # Título da Matéria;\n- 2ª linha: *Linha fina ou subtítulo completo em itálico*;\n- Assinatura institucional: **Equipe de Comunicação/CRSC**;\n- Intertítulos ao longo do texto: ## Intertítulo da Seção;\n- Corpo do texto: parágrafos diretos sem negrito ou itálico desnecessário.\n\n`;
  }

  if (payload.organogramaCrsc && payload.organogramaCrsc.trim()) {
    systemInstruction += `=== ESTRUTURA ADMINISTRATIVA E ORGANOGRAMA DA CRSC (HIERARQUIA, NOMENCLATURAS E REGRAS DE SEGURANÇA OBRIGATÓRIAS) ===\nOriente-se rigorosamente pela estrutura administrativa abaixo para todos os formatos, respeitando exatamente a hierarquia, nomenclaturas oficiais e regras de segurança descritas:\n${payload.organogramaCrsc.trim()}\n\n`;
  }
  if (payload.generalRules && payload.generalRules.trim()) {
    systemInstruction += `=== MANUAL GERAL DE REDAÇÃO INSTITUCIONAL (COMUM A TODOS OS FORMATOS) ===\n${payload.generalRules.trim()}\n\n`;
  }

  const crscListEntries = parseAuthorityEntries(payload.autoridadesCrscRaw);
  if (crscListEntries.length > 0) {
    systemInstruction += `=== AUTORIDADES DA CRSC (CADASTRO ATUAL) ===\n${crscListEntries.map((item) => `• ${formatAuthorityLine(item)}`).join('\n')}\n\n`;
  }
  const oficialListEntries = parseAuthorityEntries(payload.autoridadesOficialRaw);
  if (oficialListEntries.length > 0) {
    systemInstruction += `=== AUTORIDADES PPESP E SAP (CADASTRO ATUAL) ===\n${oficialListEntries.map((item) => `• ${formatAuthorityLine(item)}`).join('\n')}\n\n`;
  }

  if (payload.authoritiesCRSC && payload.authoritiesCRSC.trim()) {
    systemInstruction += `=== AUTORIDADES DA CRSC (REFERÊNCIA COMPLEMENTAR) ===\n${payload.authoritiesCRSC.trim()}\n\n`;
  }
  if (payload.authoritiesOfficial && payload.authoritiesOfficial.trim()) {
    systemInstruction += `=== AUTORIDADES PPESP E SAP (REFERÊNCIA COMPLEMENTAR) ===\n${payload.authoritiesOfficial.trim()}\n\n`;
  }
  if (payload.sectionConfig.rules?.trim()) {
    systemInstruction += `=== REGRAS ESPECÍFICAS PARA ${payload.formatType.toUpperCase()} ===\n${payload.sectionConfig.rules.trim()}\n\n`;
  }
  if (payload.sectionConfig.legislation?.trim()) {
    systemInstruction += `=== LEGISLAÇÃO E PROTOCOLOS ===\n${payload.sectionConfig.legislation.trim()}\n\n`;
  }
  if (payload.sectionConfig.examples?.trim()) {
    systemInstruction += `=== EXEMPLOS DE REFERÊNCIA (MODELO A SEGUIR) ===\n${payload.sectionConfig.examples.trim()}\n\n`;
  }

  const refFiles = payload.referenceFiles || payload.sectionConfig.referenceFiles || [];
  if (Array.isArray(refFiles) && refFiles.length > 0) {
    const textExamples = refFiles
      .filter((r) => r.extractedText && r.extractedText.trim())
      .map((r) => `[ARQUIVO DE REFERÊNCIA HOMOLOGADO: ${r.name}]:\n${r.extractedText}`);
    if (textExamples.length > 0) {
      systemInstruction += `=== EXEMPLOS EM ARQUIVOS HOMOLOGADOS ===\n${textExamples.join('\n\n---\n\n')}\n\n`;
    }
  }

  return { systemInstruction, userPromptText };
}

export interface WebChatPromptParams {
  selectedFormats: FormatType[];
  cerimonialSubtype?: CerimonialSubtype;
  cerimonialAuthoritiesText?: string;
  extractedDocuments: ExtractedDocumentInput[];
  rawInputText?: string;
  extraNotes?: string;
  knowledgeBase: {
    organograma_crsc?: string;
    generalRules?: string;
    authoritiesOfficial?: string;
    authoritiesCRSC?: string;
    autoridades_crsc?: string;
    autoridades_oficial?: string;
    noticia: KnowledgeBaseSection;
    release: KnowledgeBaseSection;
    cerimonial: KnowledgeBaseSection;
    cerimonialSubtypesConfig?: Record<CerimonialSubtype, KnowledgeBaseSection & { title?: string }>;
  };
  generatePhotoCaptions: boolean;
}

/**
 * Combines all Knowledge Base rules, authorities, format examples, and locally extracted PDF text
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
      `Sua missão é redigir peças de comunicação institucional de alto padrão para a CRSC.\n\n` +
      `FORMATOS SOLICITADOS NESTE PEDIDO: ${selectedFormats.map((f) => formatLabels[f]).join(' + ')}` +
      (selectedFormats.includes('cerimonial') && cerimonialSubtype
        ? ` (Modalidade de Cerimonial: ${
            knowledgeBase.cerimonialSubtypesConfig?.[cerimonialSubtype]?.title || cerimonialSubtype
          })`
        : '')
  );

  if (knowledgeBase.organograma_crsc?.trim()) {
    sections.push(
      `=== ESTRUTURA ADMINISTRATIVA E ORGANOGRAMA DA CRSC (HIERARQUIA, NOMENCLATURAS E REGRAS DE SEGURANÇA OBRIGATÓRIAS) ===\nOriente-se rigorosamente pela estrutura administrativa abaixo para todos os formatos:\n${knowledgeBase.organograma_crsc.trim()}`
    );
  }

  if (knowledgeBase.generalRules?.trim()) {
    sections.push(
      `=== 1. MANUAL GERAL DE REDAÇÃO INSTITUCIONAL (APLICÁVEL A TODOS OS FORMATOS) ===\n${knowledgeBase.generalRules.trim()}`
    );
  }

  const authoritiesBlock: string[] = [];
  const crscListEntries = parseAuthorityEntries(knowledgeBase.autoridades_crsc);
  if (crscListEntries.length > 0) {
    authoritiesBlock.push(
      `[AUTORIDADES DA CRSC]\n${crscListEntries.map((item) => `• ${formatAuthorityLine(item)}`).join('\n')}`
    );
  }
  const oficialListEntries = parseAuthorityEntries(knowledgeBase.autoridades_oficial);
  if (oficialListEntries.length > 0) {
    authoritiesBlock.push(
      `[AUTORIDADES PPESP E SAP]\n${oficialListEntries.map((item) => `• ${formatAuthorityLine(item)}`).join('\n')}`
    );
  }
  if (knowledgeBase.authoritiesCRSC?.trim()) {
    authoritiesBlock.push(
      `[AUTORIDADES DA CRSC - REFERÊNCIA COMPLEMENTAR]\n${knowledgeBase.authoritiesCRSC.trim()}`
    );
  }
  if (knowledgeBase.authoritiesOfficial?.trim()) {
    authoritiesBlock.push(
      `[AUTORIDADES PPESP E SAP - REFERÊNCIA COMPLEMENTAR]\n${knowledgeBase.authoritiesOfficial.trim()}`
    );
  }
  if (authoritiesBlock.length > 0) {
    sections.push(
      `=== 2. AUTORIDADES E PRECEDÊNCIA ===\n${authoritiesBlock.join('\n\n')}`
    );
  }

  // Format-specific rules, legislation, examples, and reference files
  const formatBlocks: string[] = [];
  for (const fmt of selectedFormats) {
    const sectionCfg =
      fmt === 'cerimonial' && cerimonialSubtype && knowledgeBase.cerimonialSubtypesConfig?.[cerimonialSubtype]
        ? knowledgeBase.cerimonialSubtypesConfig[cerimonialSubtype]
        : knowledgeBase[fmt];

    const parts: string[] = [`--- REGRAS E REFERÊNCIAS: ${formatLabels[fmt].toUpperCase()} ---`];
    if (sectionCfg.rules?.trim()) {
      parts.push(`[REGRAS ESPECÍFICAS]\n${sectionCfg.rules.trim()}`);
    }
    if (sectionCfg.legislation?.trim()) {
      parts.push(`[LEGISLAÇÃO E PROTOCOLOS]\n${sectionCfg.legislation.trim()}`);
    }
    if (sectionCfg.examples?.trim()) {
      parts.push(`[EXEMPLO DE REFERÊNCIA APROVADO]\n${sectionCfg.examples.trim()}`);
    }
    const refFiles = sectionCfg.referenceFiles || [];
    const refTexts = refFiles
      .filter((r) => r.extractedText && r.extractedText.trim())
      .map((r) => `[ARQUIVO DE REFERÊNCIA HOMOLOGADO: ${r.name}]\n${r.extractedText.trim()}`);
    if (refTexts.length > 0) {
      parts.push(`[ARQUIVOS DE REFERÊNCIA ANEXOS]\n${refTexts.join('\n\n')}`);
    }
    formatBlocks.push(parts.join('\n\n'));
  }

  if (formatBlocks.length > 0) {
    sections.push(`=== 3. DIRETRIZES E MODELOS POR FORMATO SOLICITADO ===\n${formatBlocks.join('\n\n')}`);
  }

  // Request data (extracted PDFs + raw text + complementary notes)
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
        `[AUTORIDADES PRESENTES / PREVISTAS NO CERIMONIAL (USO OBRIGATÓRIO NA COMPOSIÇÃO DE MESA / CHAMADA)]\n` +
          `As autoridades listadas abaixo DEVEM constar exatamente na composição de mesa / chamada de autoridades do roteiro, em negrito (Arial 16) e separadas por 2 linhas em branco:\n` +
          cleanCerimonialAuth
      );
    } else {
      inputBlocks.push(
        `[AUTORIDADES PRESENTES / PREVISTAS NO CERIMONIAL]\n` +
          `(Nenhuma autoridade específica inserida no seletor; utilizar as autoridades constantes da solicitação.)`
      );
    }
  }

  sections.push(
    `=== 4. DADOS DA SOLICITAÇÃO ATUAL ===\n${
      inputBlocks.length > 0 ? inputBlocks.join('\n\n') : '(Nenhum texto adicional fornecido.)'
    }`
  );

  // Output formatting rules
  const delimiterMap: Record<FormatType, string> = {
    noticia: '=== NOTÍCIA ===',
    release: '=== RELEASE ===',
    cerimonial: '=== CERIMONIAL ===',
  };

  const outputInstructions: string[] = [
    `=== 5. INSTRUÇÕES FINAIS DE ENTREGA ===`,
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

  if (selectedFormats.includes('noticia') || selectedFormats.includes('release')) {
    outputInstructions.push(
      `- Para Notícia e Release, siga estritamente esta estrutura de marcação (sem linhas vazias intercaladas — separe todos os blocos por apenas UMA quebra de linha simples \\n):\n` +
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
        `     • Marque em **negrito** na locução todos os nomes e cargos de autoridades/pessoas mencionadas e pontos importantes do evento (unidade/equipamento inaugurado, descerramento de placa, assinatura de termos, entregas simbólicas e alertas operacionais).\n` +
        `  3. Listagem de composição de mesa / chamada de autoridades:\n` +
        `     • Liste exatamente as autoridades informadas na seção [AUTORIDADES PRESENTES / PREVISTAS NO CERIMONIAL] (quando preenchida), respeitando a ordem e a grafia.\n` +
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
    `- Utilize exclusivamente os nomes e cargos informados na solicitação ou nas listas cadastradas na Base de Conhecimento / Organograma da CRSC. Não invente dados ausentes na solicitação.`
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
 * (HTTP 400, 403, 404, 429, 503 — excluding explicit malformed/invalid API key rejections).
 */
function shouldCascadeToNextModel(error: unknown): boolean {
  const status = extractHttpStatus(error);
  const msg = String((error as any)?.message || '').toLowerCase();

  if (
    msg.includes('api key not valid') ||
    msg.includes('api_key_invalid') ||
    msg.includes('chave de api do gemini inválida')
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
  systemInstruction: string;
  userPromptText: string;
  geminiKey?: string;
  serverHasEnvKey?: boolean;
  metadata?: {
    formatType?: FormatType;
    cerimonialSubtype?: CerimonialSubtype;
  };
}): Promise<GenerateTextResult> {
  const clientKey = params.geminiKey?.trim();

  if (clientKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: clientKey });
      const response = await ai.models.generateContent({
        model: params.model,
        contents: [{ text: params.userPromptText }],
        config: {
          systemInstruction: params.systemInstruction,
        },
      });

      const generatedText = response.text || '';
      if (!generatedText) {
        throw new GeminiCallError(500, 'A API Gemini retornou uma resposta sem texto.');
      }

      return {
        text: generatedText,
        modelUsed: params.model,
      };
    } catch (err: any) {
      if (err instanceof GeminiCallError) throw err;
      const status = extractHttpStatus(err) || 500;
      const msg = String(err?.message || 'Erro ao chamar a API do Google Gemini.');
      throw new GeminiCallError(status, msg);
    }
  }

  if (!params.serverHasEnvKey) {
    throw new GeminiCallError(
      401,
      'Chave de API do Google Gemini não configurada. Acesse "Configurações e Sincronização" para informar sua chave (padrão AQ. ou AIza).'
    );
  }

  const response = await fetch('/api/gemini/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      formatType: params.metadata?.formatType,
      cerimonialSubtype: params.metadata?.cerimonialSubtype,
      model: params.model,
      disableServerFallback: true,
      systemInstruction: params.systemInstruction,
      userPromptText: params.userPromptText,
    }),
  });

  const contentType = response.headers.get('content-type') || '';
  const rawBody = await response.text();
  let parsed: any = null;
  const isJson = contentType.includes('application/json') || rawBody.trim().startsWith('{');
  if (isJson) {
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      parsed = null;
    }
  }

  if (response.ok && parsed?.text) {
    return {
      text: parsed.text,
      modelUsed: parsed.modelUsed || params.model,
    };
  }

  const errMsg =
    parsed?.error ||
    (isJson
      ? `Erro ${response.status} na API Gemini.`
      : 'Servidor Gemini indisponível no modo estático. Configure sua chave Gemini em Configurações.');
  throw new GeminiCallError(response.status || 500, errMsg);
}

async function runGeminiWithCascade(params: {
  context: AITaskContext;
  modelSelection?: GeminiModelSelection;
  systemInstruction: string;
  userPromptText: string;
  geminiKey?: string;
  serverHasEnvKey?: boolean;
  onFallbackNotice?: (message: string) => void;
  metadata?: {
    formatType?: FormatType;
    cerimonialSubtype?: CerimonialSubtype;
  };
}): Promise<GenerateTextResult> {
  const hasGemini = Boolean(params.geminiKey?.trim() || params.serverHasEnvKey);
  if (!hasGemini) {
    throw new Error(
      'Nenhuma chave de API do Google Gemini configurada. Acesse "Configurações e Sincronização" para inserir sua chave.'
    );
  }

  const modelsToTry = resolveGeminiModelsToTry(params.context, params.modelSelection);
  let lastError: unknown = null;

  for (let i = 0; i < modelsToTry.length; i++) {
    const currentModel = modelsToTry[i];
    const nextModel = i < modelsToTry.length - 1 ? modelsToTry[i + 1] : null;

    try {
      return await callSingleGeminiModel({
        model: currentModel,
        systemInstruction: params.systemInstruction,
        userPromptText: params.userPromptText,
        geminiKey: params.geminiKey,
        serverHasEnvKey: params.serverHasEnvKey,
        metadata: params.metadata,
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
 * Module 1 Editorial Generation (Notícias, Releases e Roteiros de Cerimonial).
 * In 'auto' mode, starts at gemini-4-hydrogen and cascades down to gemini-3.5-flash-lite.
 */
export async function generateInstitutionalText(
  payload: GenerateRequestPayload
): Promise<GenerateTextResult> {
  const { systemInstruction, userPromptText } = buildPrompts(payload);
  return runGeminiWithCascade({
    context: 'editorial',
    modelSelection: payload.modelSelection || 'auto',
    systemInstruction,
    userPromptText,
    geminiKey: payload.geminiKey,
    serverHasEnvKey: payload.serverHasEnvKey,
    onFallbackNotice: payload.onFallbackNotice,
    metadata: {
      formatType: payload.formatType,
      cerimonialSubtype: payload.cerimonialSubtype,
    },
  });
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
  serverHasEnvKey?: boolean;
  modelSelection?: GeminiModelSelection;
  onFallbackNotice?: (msg: string) => void;
}): Promise<DiaryClassificationResult> {
  const { description, goals, knowledgeBase, serverHasEnvKey, modelSelection, onFallbackNotice } =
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
    modelSelection: modelSelection || knowledgeBase.defaultAdminModel || 'auto',
    systemInstruction,
    userPromptText,
    geminiKey: knowledgeBase.gemini_key,
    serverHasEnvKey,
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
  serverHasEnvKey?: boolean;
  modelSelection?: GeminiModelSelection;
  onFallbackNotice?: (msg: string) => void;
}): Promise<BatchDiaryClassificationItem[]> {
  const { items, goals, knowledgeBase, serverHasEnvKey, modelSelection, onFallbackNotice } =
    params;

  if (items.length === 0) return [];
  if (items.length === 1) {
    const single = await classifyDiaryEntryWithAI({
      description: items[0].description,
      goals,
      knowledgeBase,
      serverHasEnvKey,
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
    modelSelection: modelSelection || knowledgeBase.defaultAdminModel || 'auto',
    systemInstruction,
    userPromptText,
    geminiKey: knowledgeBase.gemini_key,
    serverHasEnvKey,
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
}): string {
  const { goal, action, headerType, reportIdCode, rawTopics } = params;
  return (
    `Você é o redator administrativo oficial da Equipe de Comunicação (Ecom) da Coordenadoria de Reintegração Social e Cidadania (CRSC).\n\n` +
    `TAREFA: Redigir um ${headerType} formal, impessoal, objetivo e fiel aos fatos, seguindo o padrão oficial da administração pública paulista para prestação de contas institucional e arquivamento de metas.\n\n` +
    `DADOS DA META VINCULADA:\n` +
    `- Tipo de Documento: ${headerType}\n` +
    `- Identificador: ${reportIdCode || '0001'}\n` +
    `- ${goal.number}: ${goal.title}\n` +
    `- ${action.code}: ${action.title} (Prazo: ${action.deadlineLabel})\n\n` +
    `APONTAMENTOS / TÓPICOS BRUTOS FORNECIDOS PELO SERVIDOR:\n${rawTopics.trim()}\n\n` +
    `REGRAS DE REDAÇÃO:\n` +
    `- Utilize linguagem administrativa formal, impessoal (3ª pessoa ou voz passiva analítica), clara e objetiva.\n` +
    `- NÃO invente datas, nomes, valores ou números ausentes dos apontamentos.\n` +
    `- NÃO insira cabeçalhos de outros órgãos (Governo do Estado, SAP, Polícia Penal etc.) nem bloco de assinatura no corpo do texto, pois o sistema já monta o cabeçalho e a assinatura na exportação.\n` +
    `- Entregue apenas os parágrafos do corpo do relatório prontos para revisão.`
  );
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
  serverHasEnvKey?: boolean;
  modelSelection?: GeminiModelSelection;
  onFallbackNotice?: (msg: string) => void;
}): Promise<GenerateTextResult> {
  const systemInstruction =
    'Você é especialista em redação oficial da administração pública (Manual de Redação da Presidência / Padrão Administrativo CRSC). ' +
    'Escreva de forma estritamente impessoal, formal, concisa e objetiva, sem inventar fatos e sem incluir cabeçalhos externos ou assinaturas.';

  const userPromptText = buildIndividualReportWebChatPrompt(params);

  return runGeminiWithCascade({
    context: 'administrative',
    modelSelection: params.modelSelection || params.knowledgeBase.defaultAdminModel || 'auto',
    systemInstruction,
    userPromptText,
    geminiKey: params.knowledgeBase.gemini_key,
    serverHasEnvKey: params.serverHasEnvKey,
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

  const organograma = knowledgeBase.organograma_crsc?.trim();
  const arteManual = knowledgeBase.arte_manual?.trim();
  const arteDecretos = knowledgeBase.arte_decretos?.trim();
  const arteExemplos = knowledgeBase.arte_exemplos?.trim();

  const systemParts = [
    'Você é o Diretor de Arte Sênior e Estrategista de Design Institucional da Equipe de Comunicação (Ecom) da Coordenadoria de Reintegração Social e Cidadania (CRSC), vinculada à Polícia Penal e à Secretaria da Administração Penitenciária (SAP) do Governo do Estado de São Paulo.',
    'Sua missão é transformar pedidos e briefings de comunicação em um guia prático, estruturado e pronto para o designer operacionalizar no Adobe Photoshop, Adobe Illustrator ou Canva.',
    'REGRAS VISUAIS E DE LINGUAGEM INEGOCIÁVEIS:',
    '- Evite clichês estigmatizantes (NUNCA sugira grades, algemas, correntes, celas escuras ou estereótipos prisionais). Priorize humanização, cidadania, trabalho, qualificação profissional, educação, acolhimento e dignidade.',
    '- Não invente datas, horários, endereços, links, nomes de palestrantes ou parceiros ausentes no briefing. Quando algum dado estiver ausente (ex: QR Code/link ou palestrantes), indique explicitamente de forma objetiva.',
    '- Nos prompts do Adobe Firefly, escreva obrigatoriamente em INGLÊS, com estética fotográfica/vetorial institucional limpa, profissional e humanizada.',
    '- Responda ESTRITAMENTE com um objeto JSON válido (sem markdown extra fora do JSON, sem comentários) seguindo exatamente o esquema especificado.',
  ];

  if (organograma) {
    systemParts.push(
      `\n=== ESTRUTURA ADMINISTRATIVA E ORGANOGRAMA DA CRSC (REFERÊNCIA OBRIGATÓRIA) ===\n${organograma}`
    );
  }
  if (arteManual) {
    systemParts.push(
      `\n=== MANUAL DE IDENTIDADE VISUAL E DIRETRIZES GRÁFICAS ===\n${arteManual}`
    );
  }
  if (arteDecretos) {
    systemParts.push(
      `\n=== REGRAS DE APLICAÇÃO DE MARCAS E RÉGUA DE LOGOS ===\n${arteDecretos}`
    );
  }
  if (arteExemplos) {
    systemParts.push(
      `\n=== EXEMPLOS DE BRIEFINGS E LEGENDAS APROVADAS ===\n${arteExemplos}`
    );
  }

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
    `BRIEFING / SOLICITAÇÃO DE ARTE RECEBIDA:\n` +
    `"""\n${briefingText.trim()}\n"""\n\n` +
    `TAREFA:\n` +
    `Analise o briefing acima cruzando com as diretrizes da Base de Conhecimento (Artes / Design) e o Organograma da CRSC.\n` +
    `Identifique as mídias solicitadas (Cartaz A3, Folheto, E-flyer, Post Instagram, Banner, Convite, etc.).\n` +
    `- Para peças impressas, recomende Illustrator, CMYK, 300 DPI, sangria (3mm-5mm) e PDF/X-1a.\n` +
    `- Para peças digitais, recomende Photoshop / Illustrator / Canva, RGB, dimensões exatas em pixels (como 1080x1350px para Feed Instagram e 1080x1920px para E-flyer/Stories) e margem de segurança.\n` +
    `- Se houver entidades parceiras, prefeituras, ministérios, Governo Federal ou órgãos externos no briefing, preencha possuiParceiros: true, liste todos em parceirosDetectados e redija um alerta destacando a conferência da hierarquia de brasões superiores.\n\n` +
    `Retorne ESTRITAMENTE um JSON válido seguindo este esquema:\n${schemaSpec}`;

  return {
    systemInstruction: systemParts.join('\n'),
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
  serverHasEnvKey?: boolean;
  modelSelection?: GeminiModelSelection;
  onFallbackNotice?: (msg: string) => void;
}): Promise<DesignStudioResult> {
  const { briefingText, knowledgeBase, serverHasEnvKey, modelSelection, onFallbackNotice } = params;
  const { systemInstruction, userPromptText } = buildDesignStudioPrompts({
    briefingText,
    knowledgeBase,
  });

  const res = await runGeminiWithCascade({
    context: 'editorial',
    modelSelection: modelSelection || knowledgeBase.defaultEditorialModel || 'auto',
    systemInstruction,
    userPromptText,
    geminiKey: knowledgeBase.gemini_key,
    serverHasEnvKey,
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
