import { GoogleGenAI } from '@google/genai';
import {
  FormatType,
  KnowledgeBaseSection,
  CerimonialSubtype,
  UploadedReferenceFile,
  AIProvider,
  AITaskContext,
  FallbackOrderPreset,
  Goal2027,
  GoalAction2027,
  KnowledgeBase,
  IndividualReportHeaderType,
} from '../types';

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
  generalRules?: string;
  authoritiesOfficial?: string;
  authoritiesCRSC?: string;
  sectionConfig: KnowledgeBaseSection;
  referenceFiles?: UploadedReferenceFile[];
  generatePhotoCaptions?: boolean;
  // Multi-IA routing & credentials
  fallbackOrder?: FallbackOrderPreset;
  manualProvider?: 'auto' | AIProvider;
  claudeApiKey?: string;
  claudeModel?: string;
  openaiApiKey?: string;
  openaiModel?: string;
  model: string; // Gemini model
  apiKey?: string; // Gemini API key (aceita AQ.... e AIza...)
  serverHasEnvKey?: boolean;
  onFallbackNotice?: (message: string) => void;
}

export interface GenerateTextResult {
  text: string;
  providerUsed: AIProvider;
  modelUsed: string;
}

export interface ServerStatus {
  online: boolean;
  hasEnvKey: boolean;
  mode: 'server' | 'static';
}

export const PROVIDER_LABELS: Record<AIProvider, string> = {
  gemini: 'Google Gemini',
  claude: 'Claude',
  chatgpt: 'ChatGPT',
};

export const FALLBACK_ORDER_LABELS: Record<FallbackOrderPreset, string> = {
  smart_auto: 'Roteamento Inteligente por Contexto (Recomendado)',
  claude_first: 'Sempre Claude -> ChatGPT -> Gemini',
  gemini_first: 'Sempre Gemini -> ChatGPT -> Claude',
  chatgpt_first: 'Sempre ChatGPT -> Gemini -> Claude',
  claude_only: 'Somente Claude',
  chatgpt_only: 'Somente ChatGPT',
  gemini_only: 'Somente Google Gemini',
};

class ProviderCallError extends Error {
  status: number;
  provider: AIProvider;

  constructor(provider: AIProvider, status: number, message: string) {
    super(message);
    this.name = 'ProviderCallError';
    this.provider = provider;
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
    userPromptText += `REGRAS DE PARSER PARA EXPORTAÇÃO WORD (.docx) — NÃO INSIRA LINHAS EM BRANCO EXTRAS (Enter duplo) ENTRE BLOCOS (separe tudo por apenas uma quebra de linha simples \\n):\n`;
    userPromptText += `- Rubricas e orientações técnicas: Sempre em linha própria ou bloco isolado entre colchetes e em CAIXA ALTA (ex: [INÍCIO DA SOLENIDADE], [EXECUÇÃO DO HINO NACIONAL]).\n`;
    userPromptText += `- Texto de locução: Parágrafos diretos sem cabeçalhos prévios de outros órgãos, com nomes de autoridades, pessoas mencionadas e pontos de atenção devidamente marcados em negrito (**Nome da Autoridade**).\n`;
  }

  userPromptText += `\nCITAÇÃO DE AUTORIDADES: A Coordenadora oficial da CRSC é Mirian Barrocal Tardim Collete. Não invente dados não constantes da solicitação.\n`;

  if (payload.generatePhotoCaptions && payload.formatType === 'noticia') {
    userPromptText += `\nAo final da matéria, crie a seção "## Sugestões de Legendas para Fotos" com 3 a 5 legendas contextualizadoras (resumindo passagens do texto, ressaltando o impacto pedagógico ou institucional, e NÃO meramente descritivas da cena visual), sem linhas em branco extras.\n`;
  }

  let systemInstruction = `Você é o Redator da Equipe de Comunicação (Ecom) da Coordenadoria de Reintegração Social e Cidadania (CRSC).\n`;
  systemInstruction += `Sua missão é redigir peças de comunicação institucional, notícias, releases e cerimoniais de alto padrão para a CRSC.\n`;
  if (payload.formatType === 'cerimonial') {
    systemInstruction += `OBRIGAÇÕES DE ESTRUTURA E FORMATAÇÃO (CERIMONIAL):\n- Não faça menção a Governo do Estado, SAP ou Polícia Penal nos cabeçalhos;\n- NÃO insira linhas em branco extras (Enter duplo / \\n\\n) entre parágrafos ou rubricas; separe todos os blocos por apenas UMA quebra de linha (\\n);\n- Rubricas e orientações técnicas devem vir sempre em linha própria ou bloco isolado entre colchetes e em CAIXA ALTA (ex: [INÍCIO DA SOLENIDADE], [EXECUÇÃO DO HINO NACIONAL]);\n- No texto de locução, destaque nomes de autoridades, pessoas mencionadas e pontos de atenção em negrito (**Nome da Autoridade**).\n\n`;
  } else {
    systemInstruction += `OBRIGAÇÕES DE ESTRUTURA E FORMATAÇÃO (${payload.formatType.toUpperCase()}):\n- Não faça menção a Governo do Estado, SAP ou Polícia Penal nos cabeçalhos;\n- NÃO insira linhas em branco extras (Enter duplo / \\n\\n) entre parágrafos, títulos ou intertítulos; separe cada linha ou parágrafo por apenas UMA quebra de linha (\\n);\n- 1ª linha: # Título da Matéria;\n- 2ª linha: *Linha fina ou subtítulo completo em itálico*;\n- Assinatura institucional: **Equipe de Comunicação/CRSC**;\n- Intertítulos ao longo do texto: ## Intertítulo da Seção;\n- Corpo do texto: parágrafos diretos sem negrito ou itálico desnecessário.\n\n`;
  }

  if (payload.generalRules && payload.generalRules.trim()) {
    systemInstruction += `=== MANUAL GERAL DE REDAÇÃO INSTITUCIONAL (COMUM A TODOS OS FORMATOS) ===\n${payload.generalRules.trim()}\n\n`;
  }
  if (payload.authoritiesOfficial && payload.authoritiesOfficial.trim()) {
    systemInstruction += `=== RELAÇÃO OFICIAL DE AUTORIDADES (POLÍCIA PENAL SP / SAP) ===\n${payload.authoritiesOfficial.trim()}\n\n`;
  }
  if (payload.authoritiesCRSC && payload.authoritiesCRSC.trim()) {
    systemInstruction += `=== QUADRO DE AUTORIDADES DA CRSC (COORDENADORIA DE REINTEGRAÇÃO SOCIAL E CIDADANIA) ===\n(A Coordenadora oficial da CRSC é Mirian Barrocal Tardim Collete)\n${payload.authoritiesCRSC.trim()}\n\n`;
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
  extractedDocuments: ExtractedDocumentInput[];
  rawInputText?: string;
  extraNotes?: string;
  knowledgeBase: {
    generalRules?: string;
    authoritiesOfficial?: string;
    authoritiesCRSC?: string;
    noticia: KnowledgeBaseSection;
    release: KnowledgeBaseSection;
    cerimonial: KnowledgeBaseSection;
    cerimonialSubtypesConfig?: Record<CerimonialSubtype, KnowledgeBaseSection & { title?: string }>;
  };
  generatePhotoCaptions: boolean;
}

/**
 * Combines all Knowledge Base rules, authorities, format examples, and locally extracted PDF text
 * into a single self-contained prompt ready to paste into Claude Web or ChatGPT Web.
 */
export function buildCompleteWebChatPrompt(params: WebChatPromptParams): string {
  const {
    selectedFormats,
    cerimonialSubtype,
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

  if (knowledgeBase.generalRules?.trim()) {
    sections.push(
      `=== 1. MANUAL GERAL DE REDAÇÃO INSTITUCIONAL (APLICÁVEL A TODOS OS FORMATOS) ===\n${knowledgeBase.generalRules.trim()}`
    );
  }

  const authoritiesBlock: string[] = [];
  if (knowledgeBase.authoritiesOfficial?.trim()) {
    authoritiesBlock.push(knowledgeBase.authoritiesOfficial.trim());
  }
  if (knowledgeBase.authoritiesCRSC?.trim()) {
    authoritiesBlock.push(
      `[QUADRO DE AUTORIDADES DA CRSC]\n(A Coordenadora oficial da CRSC é Mirian Barrocal Tardim Collete)\n${knowledgeBase.authoritiesCRSC.trim()}`
    );
  }
  if (authoritiesBlock.length > 0) {
    sections.push(
      `=== 2. RELAÇÃO OFICIAL DE AUTORIDADES E PRECEDÊNCIA ===\n${authoritiesBlock.join('\n\n')}`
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

  outputInstructions.push(
    `- REGRA GERAL DE QUEBRA DE LINHA: NÃO insira linhas em branco extras (Enter duplo) entre parágrafos ou blocos em nenhum formato. Separe todos os parágrafos e títulos por apenas UMA quebra de linha simples (\\n).`
  );

  if (selectedFormats.includes('noticia') || selectedFormats.includes('release')) {
    outputInstructions.push(
      `- Para Notícia e Release, siga estritamente esta estrutura de marcação (sem linhas vazias intercaladas):\n` +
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
      `- Para Roteiro de Cerimonial, inicie direto pelo título sem cabeçalhos prévios de outros órgãos e sem linhas em branco extras:\n` +
        `  • Rubricas e orientações técnicas: Sempre em linha própria ou bloco isolado entre colchetes e em CAIXA ALTA (ex: [INÍCIO DA SOLENIDADE], [EXECUÇÃO DO HINO NACIONAL]).\n` +
        `  • Texto de locução: Parágrafos diretos com nomes de autoridades, pessoas mencionadas e pontos de atenção devidamente marcados em negrito (**Nome da Autoridade**).`
    );
  }

  if (generatePhotoCaptions && selectedFormats.includes('noticia')) {
    outputInstructions.push(
      `- Ao final da Notícia Institucional, inclua a seção "## Sugestões de Legendas para Fotos" com 3 a 5 legendas SEMPRE contextualizadoras (resumindo passagens do texto e o impacto social/pedagógico, nunca meramente descritivas).`
    );
  }

  outputInstructions.push(
    `- A Coordenadora oficial da CRSC é Mirian Barrocal Tardim Collete. Não invente dados ausentes na solicitação.`
  );

  sections.push(outputInstructions.join('\n'));

  return sections.join('\n\n');
}

/**
 * Detects whether an error indicates exhausted credits, exceeded quota, billing, auth failure, or rate limit.
 */
function isCreditOrQuotaError(error: unknown): boolean {
  const status = error instanceof ProviderCallError ? error.status : (error as any)?.status;
  const msg = String((error as any)?.message || '').toLowerCase();

  if (status === 401 || status === 402 || status === 403 || status === 429 || status === 529) {
    return true;
  }

  const keywords = [
    'credit balance',
    'credit',
    'insufficient_quota',
    'insufficient quota',
    'billing',
    'usage limit',
    'rate limit',
    'rate_limit',
    'quota',
    'resource_exhausted',
    'exceeded',
    'too many requests',
    'overloaded',
    'high demand',
    'invalid x-api-key',
    'invalid_api_key',
    'incorrect api key',
    'api key not valid',
    'api_key_invalid',
    'permission_denied',
    'authentication',
    'unauthorized',
  ];

  return keywords.some((kw) => msg.includes(kw));
}

/**
 * 1. Direct browser REST call to Anthropic Claude
 */
async function callClaudeDirect(
  systemInstruction: string,
  userPromptText: string,
  apiKey: string,
  model: string
): Promise<GenerateTextResult> {
  const chosenModel = model || 'claude-sonnet-4-20250514';

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: chosenModel,
      max_tokens: 4096,
      system: systemInstruction,
      messages: [
        {
          role: 'user',
          content: userPromptText,
        },
      ],
    }),
  });

  const rawText = await response.text();
  let parsed: any = null;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const apiErrMsg =
      parsed?.error?.message ||
      parsed?.message ||
      rawText ||
      `Erro na API Claude (${response.status})`;
    throw new ProviderCallError('claude', response.status, apiErrMsg);
  }

  const text =
    Array.isArray(parsed?.content)
      ? parsed.content
          .filter((block: any) => block.type === 'text' && block.text)
          .map((block: any) => block.text)
          .join('\n')
      : '';

  if (!text) {
    throw new ProviderCallError('claude', 500, 'A API Claude retornou uma resposta sem texto.');
  }

  return {
    text,
    providerUsed: 'claude',
    modelUsed: parsed?.model || chosenModel,
  };
}

/**
 * 2. Direct browser REST call to OpenAI ChatGPT
 */
async function callOpenAIDirect(
  systemInstruction: string,
  userPromptText: string,
  apiKey: string,
  model: string
): Promise<GenerateTextResult> {
  const chosenModel = model || 'gpt-4o';

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: chosenModel,
      messages: [
        {
          role: 'system',
          content: systemInstruction,
        },
        {
          role: 'user',
          content: userPromptText,
        },
      ],
      temperature: 0.4,
    }),
  });

  const rawText = await response.text();
  let parsed: any = null;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const apiErrMsg =
      parsed?.error?.message ||
      parsed?.message ||
      rawText ||
      `Erro na API OpenAI (${response.status})`;
    throw new ProviderCallError('chatgpt', response.status, apiErrMsg);
  }

  const text = parsed?.choices?.[0]?.message?.content || '';
  if (!text) {
    throw new ProviderCallError('chatgpt', 500, 'A API ChatGPT retornou uma resposta sem texto.');
  }

  return {
    text,
    providerUsed: 'chatgpt',
    modelUsed: parsed?.model || chosenModel,
  };
}

/**
 * 3a. Direct browser call to Google Gemini via @google/genai SDK (for GitHub Pages static SPA or personal key)
 */
async function callGeminiClientSdk(
  systemInstruction: string,
  userPromptText: string,
  apiKey: string,
  model: string
): Promise<GenerateTextResult> {
  const modelsToTry = [
    model || 'gemini-2.5-flash',
    'gemini-2.5-flash',
    'gemini-3.5-flash',
    'gemini-4-hydrogen',
  ].filter((m, i, arr) => arr.indexOf(m) === i);

  const ai = new GoogleGenAI({ apiKey });
  let lastError: ProviderCallError | null = null;

  for (const currentModel of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model: currentModel,
        contents: [{ text: userPromptText }],
        config: {
          systemInstruction,
        },
      });

      const generatedText = response.text || '';
      if (!generatedText) {
        throw new ProviderCallError('gemini', 500, 'A API Gemini retornou uma resposta sem texto.');
      }

      return {
        text: generatedText,
        providerUsed: 'gemini',
        modelUsed: currentModel,
      };
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      const msg = String(err?.message || 'Erro ao chamar API Gemini.');
      const wrapped = new ProviderCallError('gemini', status, msg);

      if (isCreditOrQuotaError(wrapped)) {
        throw wrapped;
      }
      if (status === 404 || status === 503 || msg.includes('404') || msg.includes('503')) {
        lastError = wrapped;
        continue;
      }
      throw wrapped;
    }
  }

  throw lastError || new ProviderCallError('gemini', 500, 'Não foi possível gerar o texto com a API Gemini.');
}

/**
 * 3b. Unified Gemini caller: uses client key via @google/genai if provided, otherwise backend /api/gemini/generate
 */
async function callGeminiProvider(
  payload: GenerateRequestPayload,
  systemInstruction: string,
  userPromptText: string
): Promise<GenerateTextResult> {
  const clientKey = payload.apiKey?.trim();
  const chosenModel = payload.model || 'gemini-2.5-flash';

  if (clientKey) {
    return callGeminiClientSdk(systemInstruction, userPromptText, clientKey, chosenModel);
  }

  const response = await fetch('/api/gemini/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      formatType: payload.formatType,
      cerimonialSubtype: payload.cerimonialSubtype,
      extractedDocuments: payload.extractedDocuments || [],
      rawInputText: payload.rawInputText,
      extraNotes: payload.extraNotes,
      model: chosenModel,
      systemInstruction,
      userPromptText,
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
      providerUsed: 'gemini',
      modelUsed: parsed.modelUsed || chosenModel,
    };
  }

  const errMsg =
    parsed?.error ||
    (isJson ? `Erro ${response.status} na API Gemini.` : 'Servidor Gemini indisponível no modo estático.');
  throw new ProviderCallError('gemini', response.status || 500, errMsg);
}

function getOrderFromPreset(
  preset: FallbackOrderPreset,
  context: AITaskContext,
  manualProvider?: 'auto' | AIProvider
): AIProvider[] {
  if (manualProvider && manualProvider !== 'auto') {
    return [manualProvider];
  }

  switch (preset) {
    case 'smart_auto':
      return context === 'editorial'
        ? ['claude', 'chatgpt', 'gemini']
        : ['gemini', 'chatgpt', 'claude'];
    case 'claude_first':
      return ['claude', 'chatgpt', 'gemini'];
    case 'chatgpt_first':
      return ['chatgpt', 'gemini', 'claude'];
    case 'gemini_first':
      return ['gemini', 'chatgpt', 'claude'];
    case 'gemini_only':
      return ['gemini'];
    case 'claude_only':
      return ['claude'];
    case 'chatgpt_only':
      return ['chatgpt'];
    default:
      return context === 'editorial'
        ? ['claude', 'chatgpt', 'gemini']
        : ['gemini', 'chatgpt', 'claude'];
  }
}

/**
 * Main Multi-IA Generation Router (Fila 1 — Produção Editorial: Claude -> ChatGPT -> Gemini by default).
 * - Skips unconfigured providers automatically.
 * - Fails over on credit/quota/auth/rate-limit/availability errors cleanly.
 */
export async function generateInstitutionalText(
  payload: GenerateRequestPayload
): Promise<GenerateTextResult> {
  const { systemInstruction, userPromptText } = buildPrompts(payload);
  const preset: FallbackOrderPreset = payload.fallbackOrder || 'smart_auto';

  const hasGemini = Boolean(payload.apiKey?.trim() || payload.serverHasEnvKey);
  const hasClaude = Boolean(payload.claudeApiKey?.trim());
  const hasChatGPT = Boolean(payload.openaiApiKey?.trim());

  const isConfigured = (provider: AIProvider): boolean => {
    if (provider === 'gemini') return hasGemini;
    if (provider === 'claude') return hasClaude;
    return hasChatGPT;
  };

  const executeProvider = (provider: AIProvider): Promise<GenerateTextResult> => {
    if (provider === 'claude') {
      return callClaudeDirect(
        systemInstruction,
        userPromptText,
        payload.claudeApiKey!.trim(),
        payload.claudeModel || 'claude-sonnet-4-20250514'
      );
    }
    if (provider === 'chatgpt') {
      return callOpenAIDirect(
        systemInstruction,
        userPromptText,
        payload.openaiApiKey!.trim(),
        payload.openaiModel || 'gpt-4o'
      );
    }
    return callGeminiProvider(payload, systemInstruction, userPromptText);
  };

  const priorityOrder = getOrderFromPreset(preset, 'editorial', payload.manualProvider);
  const activeQueue = priorityOrder.filter(isConfigured);

  if (activeQueue.length === 0) {
    if (payload.manualProvider && payload.manualProvider !== 'auto') {
      throw new Error(
        `A chave de API do provedor selecionado (${PROVIDER_LABELS[payload.manualProvider]}) não está configurada. Acesse "Configurações e Sincronização" para informá-la.`
      );
    }
    throw new Error(
      'Nenhuma chave de API configurada para a fila de produção editorial. Acesse "Configurações e Sincronização" para configurar Claude, ChatGPT ou Gemini.'
    );
  }

  let lastError: unknown = null;

  for (let i = 0; i < activeQueue.length; i++) {
    const currentProvider = activeQueue[i];
    const nextProvider = i < activeQueue.length - 1 ? activeQueue[i + 1] : null;

    try {
      return await executeProvider(currentProvider);
    } catch (err: any) {
      lastError = err;

      if (nextProvider && isCreditOrQuotaError(err)) {
        const notice = `Cota ou créditos de ${PROVIDER_LABELS[currentProvider]} indisponíveis. Alternando automaticamente para ${PROVIDER_LABELS[nextProvider]}.`;
        payload.onFallbackNotice?.(notice);
        continue;
      }

      const status = err?.status;
      const rawMsg = String(err?.message || '').toLowerCase();
      if (
        nextProvider &&
        ((typeof status === 'number' && status >= 500) ||
          status === 404 ||
          rawMsg.includes('failed to fetch') ||
          rawMsg.includes('networkerror'))
      ) {
        const notice = `${PROVIDER_LABELS[currentProvider]} indisponível no momento. Alternando automaticamente para ${PROVIDER_LABELS[nextProvider]}.`;
        payload.onFallbackNotice?.(notice);
        continue;
      }

      throw err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Não foi possível gerar o texto com os provedores de IA configurados.');
}

// ============================================================================
// GENERIC MULTI-IA RUNNER (FILA 2 — DIÁRIO RÁPIDO & RELATÓRIOS: GEMINI -> CHATGPT -> CLAUDE)
// ============================================================================

async function runPromptWithFallback(params: {
  systemInstruction: string;
  userPromptText: string;
  knowledgeBase: KnowledgeBase;
  serverHasEnvKey?: boolean;
  manualProvider?: 'auto' | AIProvider;
  context?: AITaskContext;
  onFallbackNotice?: (msg: string) => void;
}): Promise<GenerateTextResult> {
  const {
    systemInstruction,
    userPromptText,
    knowledgeBase,
    serverHasEnvKey,
    manualProvider,
    context = 'administrative',
    onFallbackNotice,
  } = params;

  const preset: FallbackOrderPreset = knowledgeBase.fallbackOrder || 'smart_auto';
  const hasGemini = Boolean(knowledgeBase.apiKey?.trim() || serverHasEnvKey);
  const hasClaude = Boolean(knowledgeBase.claudeApiKey?.trim());
  const hasChatGPT = Boolean(knowledgeBase.openaiApiKey?.trim());

  const isConfigured = (provider: AIProvider): boolean => {
    if (provider === 'gemini') return hasGemini;
    if (provider === 'claude') return hasClaude;
    return hasChatGPT;
  };

  const dummyPayload: GenerateRequestPayload = {
    formatType: 'noticia',
    sectionConfig: knowledgeBase.noticia,
    model: knowledgeBase.selectedModel || 'gemini-2.5-flash',
    apiKey: knowledgeBase.apiKey,
    serverHasEnvKey,
  };

  const executeProvider = (provider: AIProvider): Promise<GenerateTextResult> => {
    if (provider === 'claude') {
      return callClaudeDirect(
        systemInstruction,
        userPromptText,
        knowledgeBase.claudeApiKey!.trim(),
        knowledgeBase.claudeModel || 'claude-sonnet-4-20250514'
      );
    }
    if (provider === 'chatgpt') {
      return callOpenAIDirect(
        systemInstruction,
        userPromptText,
        knowledgeBase.openaiApiKey!.trim(),
        knowledgeBase.openaiModel || 'gpt-4o'
      );
    }
    return callGeminiProvider(dummyPayload, systemInstruction, userPromptText);
  };

  const activeQueue = getOrderFromPreset(preset, context, manualProvider).filter(isConfigured);

  if (activeQueue.length === 0) {
    if (manualProvider && manualProvider !== 'auto') {
      throw new Error(
        `A chave de API do provedor selecionado (${PROVIDER_LABELS[manualProvider]}) não está configurada. Acesse "Configurações e Sincronização" para informá-la.`
      );
    }
    throw new Error(
      'Nenhuma chave de API configurada. Acesse "Configurações e Sincronização" para inserir sua chave gratuita do Google Gemini.'
    );
  }

  let lastError: unknown = null;

  for (let i = 0; i < activeQueue.length; i++) {
    const currentProvider = activeQueue[i];
    const nextProvider = i < activeQueue.length - 1 ? activeQueue[i + 1] : null;
    try {
      return await executeProvider(currentProvider);
    } catch (err: any) {
      lastError = err;
      const status = err?.status;
      const rawMsg = String(err?.message || '').toLowerCase();
      if (
        nextProvider &&
        (isCreditOrQuotaError(err) ||
          (typeof status === 'number' && status >= 500) ||
          status === 404 ||
          rawMsg.includes('failed to fetch') ||
          rawMsg.includes('networkerror'))
      ) {
        onFallbackNotice?.(
          `${PROVIDER_LABELS[currentProvider]} indisponível. Alternando automaticamente para ${PROVIDER_LABELS[nextProvider]}.`
        );
        continue;
      }
      throw err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Não foi possível concluir a solicitação com os provedores configurados.');
}

export interface DiaryClassificationResult {
  goalId: string;
  actionId: string;
  rationale: string;
  providerUsed: AIProvider;
}

/**
 * Classifies a short daily diary description against the 10 Goals & Actions of 2027.
 */
export async function classifyDiaryEntryWithAI(params: {
  description: string;
  goals: Goal2027[];
  knowledgeBase: KnowledgeBase;
  serverHasEnvKey?: boolean;
  manualProvider?: 'auto' | AIProvider;
  onFallbackNotice?: (msg: string) => void;
}): Promise<DiaryClassificationResult> {
  const { description, goals, knowledgeBase, serverHasEnvKey, manualProvider, onFallbackNotice } =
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

  const res = await runPromptWithFallback({
    systemInstruction,
    userPromptText,
    knowledgeBase,
    serverHasEnvKey,
    manualProvider,
    context: 'administrative',
    onFallbackNotice,
  });

  const jsonMatch = res.text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('A IA não retornou uma classificação estruturada válida.');
  }

  let parsed: any;
  try {
    parsed = JSON.parse(jsonMatch[0]);
  } catch {
    throw new Error('Falha ao interpretar a sugestão de Meta retornada pela IA.');
  }

  const matchedGoal = goals.find((g) => g.id === parsed.goalId) || goals[0];
  const matchedAction =
    matchedGoal.actions.find((a) => a.id === parsed.actionId) || matchedGoal.actions[0];

  return {
    goalId: matchedGoal.id,
    actionId: matchedAction.id,
    rationale: String(parsed.rationale || 'Classificação sugerida com base no escopo da meta.'),
    providerUsed: res.providerUsed,
  };
}

export interface BatchDiaryClassificationItem {
  id: string;
  goalId: string;
  actionId: string;
  rationale: string;
  providerUsed: AIProvider;
}

/**
 * Classifies one or multiple selected diary items against the 10 Goals & Actions of 2027 in a single batch prompt.
 */
export async function classifyDiaryBatchWithAI(params: {
  items: Array<{ id: string; description: string }>;
  goals: Goal2027[];
  knowledgeBase: KnowledgeBase;
  serverHasEnvKey?: boolean;
  manualProvider?: 'auto' | AIProvider;
  onFallbackNotice?: (msg: string) => void;
}): Promise<BatchDiaryClassificationItem[]> {
  const { items, goals, knowledgeBase, serverHasEnvKey, manualProvider, onFallbackNotice } =
    params;

  if (items.length === 0) return [];
  if (items.length === 1) {
    const single = await classifyDiaryEntryWithAI({
      description: items[0].description,
      goals,
      knowledgeBase,
      serverHasEnvKey,
      manualProvider,
      onFallbackNotice,
    });
    return [
      {
        id: items[0].id,
        goalId: single.goalId,
        actionId: single.actionId,
        rationale: single.rationale,
        providerUsed: single.providerUsed,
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

  const res = await runPromptWithFallback({
    systemInstruction,
    userPromptText,
    knowledgeBase,
    serverHasEnvKey,
    manualProvider,
    context: 'administrative',
    onFallbackNotice,
  });

  const arrayMatch = res.text.match(/\[[\s\S]*\]/);
  if (!arrayMatch) {
    throw new Error('A IA não retornou uma lista JSON estruturada válida.');
  }

  let parsedList: any[];
  try {
    parsedList = JSON.parse(arrayMatch[0]);
  } catch {
    throw new Error('Falha ao interpretar as classificações retornadas pela IA.');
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
      providerUsed: res.providerUsed,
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
 */
export async function draftIndividualActionReportWithAI(params: {
  goal: Goal2027;
  action: GoalAction2027;
  headerType: IndividualReportHeaderType;
  reportIdCode: string;
  rawTopics: string;
  knowledgeBase: KnowledgeBase;
  serverHasEnvKey?: boolean;
  manualProvider?: 'auto' | AIProvider;
  onFallbackNotice?: (msg: string) => void;
}): Promise<GenerateTextResult> {
  const systemInstruction =
    'Você é especialista em redação oficial da administração pública (Manual de Redação da Presidência / Padrão Administrativo CRSC). ' +
    'Escreva de forma estritamente impessoal, formal, concisa e objetiva, sem inventar fatos e sem incluir cabeçalhos externos ou assinaturas.';

  const userPromptText = buildIndividualReportWebChatPrompt(params);

  return runPromptWithFallback({
    systemInstruction,
    userPromptText,
    knowledgeBase: params.knowledgeBase,
    serverHasEnvKey: params.serverHasEnvKey,
    manualProvider: params.manualProvider,
    context: 'administrative',
    onFallbackNotice: params.onFallbackNotice,
  });
}
