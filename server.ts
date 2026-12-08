import dns from 'dns';
// Force IPv4 resolution to prevent IPv6 network drops in container environments
dns.setDefaultResultOrder('ipv4first');

import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// Health / status endpoint
app.get('/api/health', (req, res) => {
  const envKey = process.env.GEMINI_API_KEY;
  const isRealKey = Boolean(envKey && envKey.trim() && envKey !== 'MY_GEMINI_API_KEY');
  res.json({
    status: 'ok',
    hasEnvKey: isRealKey,
    mode: 'server',
  });
});

// Gemini generation endpoint (receives ONLY locally extracted plain text — never base64 PDFs)
app.post('/api/gemini/generate', async (req, res) => {
  try {
    const {
      extractedDocuments, // Array of { name: string; text: string }
      rawInputText,
      extraNotes,
      formatType,
      generalRules,
      authoritiesOfficial,
      authoritiesCRSC,
      cerimonialSubtype,
      rules,
      legislation,
      examples,
      referenceFiles, // Array of { name: string; extractedText: string }
      generatePhotoCaptions,
      authorCreditName,
      model,
      disableServerFallback,
      systemInstruction: prebuiltSystemInstruction,
      userPromptText: prebuiltUserPromptText,
    } = req.body;

    const rawEnvKey = process.env.GEMINI_API_KEY?.trim() || '';
    const apiKey = rawEnvKey && rawEnvKey !== 'MY_GEMINI_API_KEY' ? rawEnvKey : '';

    if (!apiKey) {
      return res.status(401).json({
        error:
          'Chave de API do Google Gemini não configurada no servidor. Verifique a variável GEMINI_API_KEY em Settings > Secrets.',
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    let systemInstruction = prebuiltSystemInstruction || '';
    let userPromptText = prebuiltUserPromptText || '';

    // Build prompt from structured fields if not prebuilt by client
    if (!userPromptText) {
      const docs: Array<{ name: string; text: string }> = Array.isArray(extractedDocuments)
        ? extractedDocuments.filter((d) => d && typeof d.text === 'string' && d.text.trim())
        : [];

      userPromptText = `INSTRUÇÃO DE PRODUÇÃO DE TEXTO INSTITUCIONAL:\n`;
      userPromptText += `Formato Solicitado: ${formatType?.toUpperCase() || 'NOTÍCIA'}\n`;
      if (formatType === 'cerimonial' && cerimonialSubtype) {
        userPromptText += `Modalidade / Subtipo de Cerimonial: ${cerimonialSubtype}\n`;
      }
      userPromptText += `\n`;

      if (docs.length > 1) {
        userPromptText += `[DOCUMENTOS DA SOLICITAÇÃO - TEXTO EXTRAÍDO LOCALMENTE (${docs.length} ARQUIVOS)]:\n`;
        userPromptText += `Realize o cruzamento detalhado de todos os fatos, nomes, locais, dados numéricos e objetivos de todos os documentos abaixo:\n\n`;
        docs.forEach((doc, idx) => {
          userPromptText += `--- DOCUMENTO ${idx + 1}: ${doc.name} ---\n${doc.text.trim()}\n\n`;
        });
      } else if (docs.length === 1) {
        userPromptText += `[DOCUMENTO DA SOLICITAÇÃO - TEXTO EXTRAÍDO LOCALMENTE (${docs[0].name})]:\n${docs[0].text.trim()}\n\n`;
      }

      if (rawInputText && rawInputText.trim()) {
        userPromptText += `[DADOS DO FORMULÁRIO / TEXTO DE ENTRADA]:\n${rawInputText.trim()}\n\n`;
      }

      if (extraNotes && extraNotes.trim()) {
        userPromptText += `[NOTAS COMPLEMENTARES DE APURAÇÃO / FALAS EXTRAS / CORREÇÕES]:\n${extraNotes.trim()}\n\n`;
      }

      const noticiaByline =
        formatType === 'noticia' && typeof authorCreditName === 'string' && authorCreditName.trim()
          ? `**${authorCreditName.trim()}**`
          : '**Equipe de Comunicação/CRSC**';

      userPromptText += `INSTRUÇÕES OBRIGATÓRIAS:\n`;
      if (formatType === 'noticia' || formatType === 'release') {
        userPromptText += `ESTRUTURA OBRIGATÓRIA DO TEXTO (${formatType.toUpperCase()}):\n`;
        userPromptText += `1. Título em negrito (# Título da Matéria);\n`;
        userPromptText += `2. Linha-fina (subtítulo) em itálico (## *Linha-fina síntese factual*);\n`;
        userPromptText += `3. Assinatura em negrito logo após a linha-fina: ${noticiaByline};\n`;
        userPromptText += `4. Corpo do texto normal (lead jornalístico, dados, parágrafos bem estruturados);\n`;
        userPromptText += `5. Intertítulo (quando houver) em negrito (### Intertítulo);\n`;
        userPromptText += `IMPORTANTE SOBRE CABEÇALHO E IDENTIFICAÇÃO:\n`;
        userPromptText += `- NÃO faça menção ao Governo do Estado, SAP, Polícia Penal etc. nos cabeçalhos.\n`;
        userPromptText += `- O arquivo deve começar em branco no topo, iniciando diretamente pelo título (# Título).\n`;
        userPromptText += `- Assine ${formatType === 'noticia' ? 'a notícia' : 'o release'} obrigatoriamente como: ${noticiaByline}.\n`;
      } else {
        userPromptText += `1. Redija o roteiro de cerimonial completo estritamente de acordo com as regras de palco e protocolos.\n`;
        userPromptText += `2. Inicie diretamente pelo título do roteiro, sem cabeçalhos prévios de outros órgãos.\n`;
        userPromptText += `3. Destaque orientações de palco em CAIXA ALTA entre colchetes [ex: PALCO].\n`;
      }

      userPromptText += `\nCITAÇÃO DE AUTORIDADES: A Coordenadora oficial da CRSC é Mirian Barrocal Tardim Collete. Não invente dados não constantes da solicitação.\n`;

      if (generatePhotoCaptions && formatType === 'noticia') {
        userPromptText += `\n[LEGENDAS DE FOTOS OBRIGATÓRIAS]: No final da matéria, crie uma seção intitulada "### Sugestões de Legendas para Fotos" contendo de 3 a 5 legendas. ATENÇÃO: Essas legendas devem ser SEMPRE contextualizadoras (resumindo passagens do texto, ressaltando o impacto pedagógico, social ou institucional da ação) e NUNCA meramente descritivas da cena visual.\n`;
      }
    }

    if (!systemInstruction) {
      const noticiaByline =
        formatType === 'noticia' && typeof authorCreditName === 'string' && authorCreditName.trim()
          ? `**${authorCreditName.trim()}**`
          : '**Equipe de Comunicação/CRSC**';
      systemInstruction = `Você é o Redator da Equipe de Comunicação (Ecom) da Coordenadoria de Reintegração Social e Cidadania (CRSC).\n`;
      systemInstruction += `Sua missão é redigir peças de comunicação institucional, notícias, releases e cerimoniais de alto padrão para a CRSC.\n`;
      systemInstruction += `OBRIGAÇÕES:\n- Não faça menção a Governo do Estado, SAP ou Polícia Penal nos cabeçalhos;\n- ${
        formatType === 'noticia'
          ? `A notícia deve ser assinada exclusivamente como: ${noticiaByline}`
          : 'As notícias e releases devem ser assinadas conforme padrão institucional'
      };\n- A estrutura obrigatória é: Título em negrito; Linha-fina em itálico; Assinatura em negrito; Corpo do texto normal; Intertítulo em negrito.\n\n`;

      if (generalRules && generalRules.trim()) {
        systemInstruction += `=== MANUAL GERAL DE REDAÇÃO INSTITUCIONAL (COMUM A TODOS OS FORMATOS) ===\n${generalRules.trim()}\n\n`;
      }
      if (authoritiesOfficial && authoritiesOfficial.trim()) {
        systemInstruction += `=== RELAÇÃO OFICIAL DE AUTORIDADES (POLÍCIA PENAL SP / SAP) ===\n${authoritiesOfficial.trim()}\n\n`;
      }
      if (authoritiesCRSC && authoritiesCRSC.trim()) {
        systemInstruction += `=== QUADRO DE AUTORIDADES DA CRSC (COORDENADORIA DE REINTEGRAÇÃO SOCIAL E CIDADANIA) ===\n(A Coordenadora oficial da CRSC é Mirian Barrocal Tardim Collete)\n${authoritiesCRSC.trim()}\n\n`;
      }
      if (rules && rules.trim()) {
        systemInstruction += `=== REGRAS ESPECÍFICAS PARA O FORMATO ${formatType?.toUpperCase() || ''} ===\n${rules.trim()}\n\n`;
      }
      if (legislation && legislation.trim()) {
        systemInstruction += `=== LEGISLAÇÃO, PROTOCOLOS E PRECEDÊNCIA OFICIAL ===\n${legislation.trim()}\n\n`;
      }
      if (examples && examples.trim()) {
        systemInstruction += `=== EXEMPLOS DE REFERÊNCIA APROVADOS (MODELOS A IMITAR) ===\n${examples.trim()}\n\n`;
      }
      if (Array.isArray(referenceFiles) && referenceFiles.length > 0) {
        const textExamples = referenceFiles
          .filter((r) => r.extractedText && r.extractedText.trim())
          .map((r) => `[ARQUIVO DE REFERÊNCIA APROVADO: ${r.name}]:\n${r.extractedText}`);
        if (textExamples.length > 0) {
          systemInstruction += `=== TEXTOS DE ARQUIVOS DE REFERÊNCIA HOMOLOGADOS ===\n${textExamples.join('\n\n---\n\n')}\n\n`;
        }
      }
    }

    const ALLOWED_GEMINI_MODELS = new Set([
      'gemini-4-hydrogen',
      'gemini-3.8-flash',
      'gemini-3.5-flash-lite',
    ]);
    const chosenModel =
      model && ALLOWED_GEMINI_MODELS.has(model) ? model : 'gemini-3.5-flash-lite';
    const modelsToTry = disableServerFallback
      ? [chosenModel]
      : [
          chosenModel,
          'gemini-3.5-flash-lite',
          'gemini-3.8-flash',
          'gemini-4-hydrogen',
        ].filter((m, i, arr) => arr.indexOf(m) === i);

    let lastError: any = null;
    let generatedText = '';
    let modelUsed = chosenModel;

    for (const currentModel of modelsToTry) {
      try {
        console.log(`[Gemini] Processando texto extraído com modelo: ${currentModel}...`);
        const response = await ai.models.generateContent({
          model: currentModel,
          contents: [{ text: userPromptText }],
          config: {
            systemInstruction,
          },
        });

        generatedText = response.text || '';
        if (generatedText) {
          modelUsed = currentModel;
          console.log(`[Gemini] Sucesso na geração com ${currentModel}!`);
          break;
        }
      } catch (err: any) {
        console.warn(`[Gemini] Modelo ${currentModel} falhou:`, err?.status || err?.message);
        lastError = err;
        const errMsg = String(err?.message || '');
        const lowerMsg = errMsg.toLowerCase();
        const isInvalidKey =
          lowerMsg.includes('api key not valid') || lowerMsg.includes('api_key_invalid');

        if (
          !disableServerFallback &&
          !isInvalidKey &&
          (err?.status === 400 ||
            err?.status === 403 ||
            err?.status === 404 ||
            err?.status === 429 ||
            err?.status === 503 ||
            err?.status === 'INVALID_ARGUMENT' ||
            err?.status === 'PERMISSION_DENIED' ||
            err?.status === 'NOT_FOUND' ||
            err?.status === 'RESOURCE_EXHAUSTED' ||
            err?.status === 'UNAVAILABLE' ||
            /\b(400|403|404|429|503)\b/.test(errMsg))
        ) {
          continue;
        }
        break;
      }
    }

    if (!generatedText && lastError) {
      throw lastError;
    }

    res.json({ text: generatedText, modelUsed });
  } catch (error: any) {
    console.error('Erro na chamada Gemini:', error);

    const rawMsg = String(error?.message || '');
    let userMsg = 'Falha ao processar solicitação com a API Gemini.';
    let httpStatus = 500;

    if (typeof error?.status === 'number' && error.status >= 100 && error.status < 600) {
      httpStatus = error.status;
    } else if (typeof error?.code === 'number' && error.code >= 100 && error.code < 600) {
      httpStatus = error.code;
    } else if (error?.status === 'INVALID_ARGUMENT') {
      httpStatus = 400;
    } else if (error?.status === 'PERMISSION_DENIED') {
      httpStatus = 403;
    } else if (error?.status === 'NOT_FOUND') {
      httpStatus = 404;
    } else if (
      error?.status === 'RESOURCE_EXHAUSTED' ||
      rawMsg.includes('429') ||
      rawMsg.toLowerCase().includes('quota') ||
      rawMsg.toLowerCase().includes('rate limit')
    ) {
      httpStatus = 429;
    } else if (
      error?.status === 'UNAVAILABLE' ||
      rawMsg.includes('503') ||
      rawMsg.includes('high demand')
    ) {
      httpStatus = 503;
    } else if (
      rawMsg.includes('PERMISSION_DENIED') ||
      rawMsg.includes('API key not valid') ||
      rawMsg.includes('insufficient authentication scopes')
    ) {
      httpStatus = 403;
    } else if (rawMsg.includes('404') || rawMsg.includes('not found')) {
      httpStatus = 404;
    }

    if (httpStatus === 429) {
      userMsg = `Cota do Gemini excedida ou limite de requisições atingido (429). ${rawMsg}`;
    } else if (httpStatus === 503 || rawMsg.includes('high demand') || rawMsg.includes('temporarily')) {
      userMsg =
        'O modelo Gemini está temporariamente sobrecarregado (503). Por favor, aguarde alguns instantes e tente novamente.';
    } else if (
      httpStatus === 403 ||
      httpStatus === 401 ||
      rawMsg.includes('API key') ||
      rawMsg.includes('authentication scopes')
    ) {
      userMsg =
        'Chave de API do Gemini não autorizada ou inválida para este modelo. Verifique a chave configurada em Settings > Secrets.';
    } else if (httpStatus === 404 || rawMsg.includes('is no longer available')) {
      userMsg =
        'O modelo Gemini selecionado não está disponível na API para esta chave.';
    } else if (rawMsg) {
      try {
        const parsed = JSON.parse(rawMsg);
        userMsg = parsed?.error?.message || rawMsg;
      } catch {
        userMsg = rawMsg;
      }
    }

    res.status(httpStatus).json({
      error: userMsg,
    });
  }
});

// Setup Vite middleware in dev or static serving in prod
async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  // Global express error handler to always return JSON and never HTML
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Express error catcher:', err);
    res.status(500).json({
      error: err?.message || 'Erro interno no servidor de aplicação.',
    });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Servidor] Hub de Comunicação ativo em http://localhost:${PORT}`);
  });
}

startServer();
