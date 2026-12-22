import {
  KnowledgeBase,
  DraftHistoryItem,
  FormatType,
  GeminiModelSelection,
  Goal2027,
  PlanningRegistros2027,
  ReportSignatureConfig,
  SupportRecord,
  SupportRecordType,
  SupportRecordStatus,
  PendingRequestItem,
  PendingRequestType,
  SystemUser,
  UserSession,
  UserProfileRole,
  AuditLogEntry,
  AuditLogCategory,
  DeletedAuditPayload,
  KnowledgeRuleSuggestionPayload,
  KnowledgeRuleSuggestionStatus,
} from '../types';
import { isValidKnowledgeRuleFieldKey, getKnowledgeRuleFieldLabel } from '../constants/knowledgeRuleFields';
import {
  DEFAULT_KNOWLEDGE_BASE,
  DEFAULT_CERIMONIAL_SUBTYPES_CONFIG,
} from '../constants/defaultKnowledgeBase';
import {
  DEFAULT_GOALS_2027,
  DEFAULT_PLANNING_REGISTROS_2027,
} from '../constants/defaultPlanning2027';
import { saveAs } from 'file-saver';
import { DEFAULT_GAS_URL } from './sheetsSyncService';
import { normalizeActionStatus, normalizeValidationStatus } from '../utils/statusBadge';
import {
  parseAuthorityEntries,
  serializeAuthorityEntries,
} from '../utils/authoritiesUtils';
import {
  hashUserPassword,
  getTodayBrDateFormatted,
  getCurrentActionDateTimeBr,
} from '../utils/authUtils';

const KB_STORAGE_KEY = 'crsc_policia_penal_knowledge_base_v2';
const AUTORIDADES_CRSC_CACHE_KEY = 'estagia_ecom_autoridades_crsc_v2';
const AUTORIDADES_OFICIAL_CACHE_KEY = 'estagia_ecom_autoridades_oficial_v2';
const HISTORY_STORAGE_KEY = 'estagia_ecom_draft_history_v1';
const GOALS_STORAGE_KEY = 'estagia_ecom_metas_2027_v1';
const REGISTROS_STORAGE_KEY = 'estagia_ecom_registros_2027_v1';
const REPORT_SIGNATURE_STORAGE_KEY = 'estagia_ecom_report_signature_v1';
const APONTAMENTOS_STORAGE_KEY = 'estagia_ecom_apontamentos_v1';
const SOLICITACOES_STORAGE_KEY = 'estagia_ecom_solicitacoes_pendentes_v1';
const SOLICITACOES_ARQUIVADAS_STORAGE_KEY = 'estagia_ecom_solicitacoes_arquivadas_v1';
const USUARIOS_STORAGE_KEY = 'estagia_ecom_usuarios_v1';
const AUDITORIA_STORAGE_KEY = 'estagia_ecom_auditoria_v1';
const USER_SESSION_STORAGE_KEY = 'estagia_ecom_sessao_diaria_v1';
const MAX_HISTORY_ITEMS = 20;
const MAX_AUDIT_ENTRIES = 500;

function sanitizeReferenceFiles(files: any[] | undefined) {
  if (!Array.isArray(files)) return [];
  return files.map((f) => ({
    id: String(f.id || `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`),
    name: String(f.name || 'referencia.txt'),
    size: Number(f.size || 0),
    mimeType: String(f.mimeType || 'text/plain'),
    extractedText: typeof f.extractedText === 'string' ? f.extractedText : '',
    uploadedAt: String(f.uploadedAt || new Date().toLocaleDateString('pt-BR')),
  }));
}

function pickNonEmptyText(incoming: unknown, fallback: string): string {
  return typeof incoming === 'string' && incoming.trim().length > 0 ? incoming : fallback;
}

export function mergeKnowledgeBaseWithDefaults(rawKb: any): KnowledgeBase {
  const mergedSubtypes: any = { ...DEFAULT_CERIMONIAL_SUBTYPES_CONFIG };
  if (rawKb?.cerimonialSubtypesConfig) {
    for (const key of Object.keys(DEFAULT_CERIMONIAL_SUBTYPES_CONFIG)) {
      const defSub =
        DEFAULT_CERIMONIAL_SUBTYPES_CONFIG[
          key as keyof typeof DEFAULT_CERIMONIAL_SUBTYPES_CONFIG
        ];
      const incoming = rawKb.cerimonialSubtypesConfig[key];
      if (incoming) {
        mergedSubtypes[key] = {
          ...defSub,
          ...incoming,
          rules: pickNonEmptyText(incoming.rules, defSub.rules),
          legislation: pickNonEmptyText(incoming.legislation, defSub.legislation),
          examples: pickNonEmptyText(incoming.examples, defSub.examples),
          referenceFiles: sanitizeReferenceFiles(incoming.referenceFiles),
        };
      }
    }
  }

  const validModelSelections = new Set<string>([
    'auto',
    'gemini-4-hydrogen',
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite',
  ]);
  const normalizeModelSelection = (val: unknown): GeminiModelSelection =>
    typeof val === 'string' && validModelSelections.has(val)
      ? val === 'auto'
        ? 'gemini-3.5-flash-lite'
        : (val as GeminiModelSelection)
      : 'gemini-3.5-flash-lite';

  const LEGACY_SEED_IDS = new Set<string>([
    'crsc_coord',
    'crsc_dpma',
    'crsc_daef',
    'crsc_cte',
    'crsc_cpma',
    'crsc_caef',
    'crsc_ecom',
    'of_gov',
    'of_sec_sap',
    'of_sec_exec',
    'of_dg_pp',
    'of_dga_pp',
    'of_coord_crsc',
    'of_prefeito',
    'of_dir_unidade',
    'of_juiz_vec',
    'of_mp_def',
  ]);

  const filterOutLegacySeeds = (entries: ReturnType<typeof parseAuthorityEntries>) =>
    entries.filter((item) => !LEGACY_SEED_IDS.has(item.id));

  const manualGeral = pickNonEmptyText(
    rawKb?.manual_geral ?? rawKb?.generalRules,
    DEFAULT_KNOWLEDGE_BASE.manual_geral || DEFAULT_KNOWLEDGE_BASE.generalRules
  );

  const legislacaoGeral = pickNonEmptyText(
    rawKb?.legislacao_geral ??
      rawKb?.cerimonial?.legislation ??
      rawKb?.noticia?.legislation ??
      rawKb?.release?.legislation,
    DEFAULT_KNOWLEDGE_BASE.legislacao_geral || ''
  );

  const noticiaManual = pickNonEmptyText(
    rawKb?.noticia_manual ?? rawKb?.noticia?.rules,
    DEFAULT_KNOWLEDGE_BASE.noticia_manual || DEFAULT_KNOWLEDGE_BASE.noticia.rules
  );
  const noticiaFormatacao = pickNonEmptyText(
    rawKb?.noticia_formatacao ?? rawKb?.noticia?.formatting,
    DEFAULT_KNOWLEDGE_BASE.noticia_formatacao || ''
  );
  const noticiaExemplos = pickNonEmptyText(
    rawKb?.noticia_exemplos ?? rawKb?.noticia?.examples,
    DEFAULT_KNOWLEDGE_BASE.noticia_exemplos || DEFAULT_KNOWLEDGE_BASE.noticia.examples
  );

  const releaseManual = pickNonEmptyText(
    rawKb?.release_manual ?? rawKb?.release?.rules,
    DEFAULT_KNOWLEDGE_BASE.release_manual || DEFAULT_KNOWLEDGE_BASE.release.rules
  );
  const releaseFormatacao = pickNonEmptyText(
    rawKb?.release_formatacao ?? rawKb?.release?.formatting,
    DEFAULT_KNOWLEDGE_BASE.release_formatacao || ''
  );
  const releaseExemplos = pickNonEmptyText(
    rawKb?.release_exemplos ?? rawKb?.release?.examples,
    DEFAULT_KNOWLEDGE_BASE.release_exemplos || DEFAULT_KNOWLEDGE_BASE.release.examples
  );

  const cerimonialManual = pickNonEmptyText(
    rawKb?.cerimonial_manual ?? rawKb?.cerimonial?.rules,
    DEFAULT_KNOWLEDGE_BASE.cerimonial_manual || DEFAULT_KNOWLEDGE_BASE.cerimonial.rules
  );
  const cerimonialFormatacao = pickNonEmptyText(
    rawKb?.cerimonial_formatacao ?? rawKb?.cerimonial?.formatting,
    DEFAULT_KNOWLEDGE_BASE.cerimonial_formatacao || ''
  );
  const cerimonialExemplos = pickNonEmptyText(
    rawKb?.cerimonial_exemplos ?? rawKb?.cerimonial?.examples,
    DEFAULT_KNOWLEDGE_BASE.cerimonial_exemplos || DEFAULT_KNOWLEDGE_BASE.cerimonial.examples
  );

  const arteManual = pickNonEmptyText(
    rawKb?.arte_manual,
    DEFAULT_KNOWLEDGE_BASE.arte_manual || ''
  );
  const arteFormatacao = pickNonEmptyText(
    rawKb?.arte_formatacao ?? rawKb?.arte_decretos,
    DEFAULT_KNOWLEDGE_BASE.arte_formatacao || ''
  );
  const arteExemplos = pickNonEmptyText(
    rawKb?.arte_exemplos,
    DEFAULT_KNOWLEDGE_BASE.arte_exemplos || ''
  );

  return {
    manual_geral: manualGeral,
    generalRules: manualGeral,

    noticia_manual: noticiaManual,
    noticia_formatacao: noticiaFormatacao,
    noticia_exemplos: noticiaExemplos,

    release_manual: releaseManual,
    release_formatacao: releaseFormatacao,
    release_exemplos: releaseExemplos,

    cerimonial_manual: cerimonialManual,
    cerimonial_formatacao: cerimonialFormatacao,
    cerimonial_exemplos: cerimonialExemplos,

    arte_manual: arteManual,
    arte_formatacao: arteFormatacao,
    arte_decretos: arteFormatacao,
    arte_exemplos: arteExemplos,

    organograma_crsc: typeof rawKb?.organograma_crsc === 'string' ? rawKb.organograma_crsc : '',
    authoritiesOfficial:
      typeof rawKb?.authoritiesOfficial === 'string' &&
      !rawKb.authoritiesOfficial.trim().startsWith('RELAÇÃO OFICIAL DE AUTORIDADES - POLÍCIA PENAL SP')
        ? rawKb.authoritiesOfficial
        : '',
    authoritiesCRSC:
      typeof rawKb?.authoritiesCRSC === 'string' &&
      !rawKb.authoritiesCRSC.trim().startsWith('ESTRUTURA E AUTORIDADES DA COORDENADORIA')
        ? rawKb.authoritiesCRSC
        : '',
    legislacao_geral: legislacaoGeral,
    gemini_key: String(rawKb?.gemini_key || rawKb?.apiKey || '').trim(),
    defaultEditorialModel: normalizeModelSelection(rawKb?.defaultEditorialModel),
    defaultAdminModel: normalizeModelSelection(rawKb?.defaultAdminModel),
    appsScriptUrl: rawKb?.appsScriptUrl?.trim() ? rawKb.appsScriptUrl.trim() : DEFAULT_GAS_URL,
    lastSyncAt: rawKb?.lastSyncAt || '',
    criadoPor: typeof rawKb?.criadoPor === 'string' ? rawKb.criadoPor : undefined,
    dataHoraAcao: typeof rawKb?.dataHoraAcao === 'string' ? rawKb.dataHoraAcao : undefined,
    autoridades_crsc: serializeAuthorityEntries(
      filterOutLegacySeeds(
        parseAuthorityEntries(
          rawKb?.autoridades_crsc ??
            (typeof localStorage !== 'undefined'
              ? localStorage.getItem(AUTORIDADES_CRSC_CACHE_KEY)
              : null),
          []
        )
      )
    ),
    autoridades_oficial: serializeAuthorityEntries(
      filterOutLegacySeeds(
        parseAuthorityEntries(
          rawKb?.autoridades_oficial ??
            (typeof localStorage !== 'undefined'
              ? localStorage.getItem(AUTORIDADES_OFICIAL_CACHE_KEY)
              : null),
          []
        )
      )
    ),
    noticia: {
      ...DEFAULT_KNOWLEDGE_BASE.noticia,
      ...(rawKb?.noticia || {}),
      rules: noticiaManual,
      formatting: noticiaFormatacao,
      legislation: legislacaoGeral,
      examples: noticiaExemplos,
      referenceFiles: sanitizeReferenceFiles(rawKb?.noticia?.referenceFiles),
    },
    release: {
      ...DEFAULT_KNOWLEDGE_BASE.release,
      ...(rawKb?.release || {}),
      rules: releaseManual,
      formatting: releaseFormatacao,
      legislation: legislacaoGeral,
      examples: releaseExemplos,
      referenceFiles: sanitizeReferenceFiles(rawKb?.release?.referenceFiles),
    },
    cerimonial: {
      ...DEFAULT_KNOWLEDGE_BASE.cerimonial,
      ...(rawKb?.cerimonial || {}),
      rules: cerimonialManual,
      formatting: cerimonialFormatacao,
      legislation: legislacaoGeral,
      examples: cerimonialExemplos,
      referenceFiles: sanitizeReferenceFiles(rawKb?.cerimonial?.referenceFiles),
    },
    cerimonialSubtypesConfig: mergedSubtypes,
  };
}

export function loadKnowledgeBase(): KnowledgeBase {
  try {
    const raw =
      localStorage.getItem(KB_STORAGE_KEY) ||
      localStorage.getItem('crsc_policia_penal_knowledge_base_v1');
    if (!raw) {
      return DEFAULT_KNOWLEDGE_BASE;
    }
    const parsed = JSON.parse(raw);
    return mergeKnowledgeBaseWithDefaults(parsed);
  } catch (err) {
    console.error('Falha ao carregar Base de Conhecimento:', err);
    return DEFAULT_KNOWLEDGE_BASE;
  }
}

export function saveKnowledgeBase(kb: KnowledgeBase): void {
  try {
    localStorage.setItem(KB_STORAGE_KEY, JSON.stringify(kb));
    if (kb.autoridades_crsc) {
      localStorage.setItem(AUTORIDADES_CRSC_CACHE_KEY, kb.autoridades_crsc);
    }
    if (kb.autoridades_oficial) {
      localStorage.setItem(AUTORIDADES_OFICIAL_CACHE_KEY, kb.autoridades_oficial);
    }
  } catch (err) {
    console.error('Falha ao salvar Base de Conhecimento:', err);
  }
}

// ============================================================================
// HISTÓRICO DE RASCUNHOS (ÚLTIMOS 20 TEXTOS)
// ============================================================================

export function extractDraftTitle(content: string, formatType: FormatType): string {
  const lines = content
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return `Rascunho de ${formatType}`;
  }

  const first = lines[0].replace(/^#+\s*/, '').replace(/^\*\*|\*\*$/g, '').trim();
  return first.slice(0, 90) || `Rascunho de ${formatType}`;
}

export function loadDraftHistory(): DraftHistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY_ITEMS) : [];
  } catch (err) {
    console.error('Falha ao carregar histórico:', err);
    return [];
  }
}

export function saveDraftHistory(items: DraftHistoryItem[]): void {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(items.slice(0, MAX_HISTORY_ITEMS)));
  } catch (err) {
    console.error('Falha ao salvar histórico:', err);
  }
}

export function addDraftToHistory(params: {
  formatType: FormatType;
  content: string;
  sourceLabel?: string;
  modelUsed?: string;
}): DraftHistoryItem[] {
  const current = loadDraftHistory();
  const now = new Date().toISOString();
  const newItem: DraftHistoryItem = {
    id: `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    title: extractDraftTitle(params.content, params.formatType),
    formatType: params.formatType,
    content: params.content,
    createdAt: now,
    updatedAt: now,
    sourceLabel: params.sourceLabel,
    modelUsed: params.modelUsed,
  };

  const filtered = current.filter(
    (item) => !(item.content.trim() === params.content.trim() && item.formatType === params.formatType)
  );
  const updated = [newItem, ...filtered].slice(0, MAX_HISTORY_ITEMS);
  saveDraftHistory(updated);
  return updated;
}

export function removeDraftFromHistory(id: string): DraftHistoryItem[] {
  const updated = loadDraftHistory().filter((item) => item.id !== id);
  saveDraftHistory(updated);
  return updated;
}

// ============================================================================
// PLANEJAMENTO 2027 (METAS_2027 & REGISTROS_2027)
// ============================================================================

export function normalizeGoals2027(goals: Goal2027[]): Goal2027[] {
  return goals.map((g) => ({
    ...g,
    actions: Array.isArray(g.actions)
      ? g.actions.map((a) => ({
          ...a,
          status: normalizeActionStatus(a.status),
        }))
      : [],
  }));
}

export function normalizeRegistros2027(raw: any): PlanningRegistros2027 {
  return {
    activities: Array.isArray(raw?.activities)
      ? raw.activities.map((act: any) => ({
          ...act,
          validationStatus: normalizeValidationStatus(act?.validationStatus),
        }))
      : [],
    quickDiary: Array.isArray(raw?.quickDiary) ? raw.quickDiary : [],
    extraordinaryDemands: Array.isArray(raw?.extraordinaryDemands)
      ? raw.extraordinaryDemands
      : [],
  };
}

export function loadGoals2027(): Goal2027[] {
  try {
    const raw = localStorage.getItem(GOALS_STORAGE_KEY);
    if (!raw) return DEFAULT_GOALS_2027;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_GOALS_2027;
    return normalizeGoals2027(parsed as Goal2027[]);
  } catch (err) {
    console.error('Falha ao carregar Metas 2027:', err);
    return DEFAULT_GOALS_2027;
  }
}

export function saveGoals2027(goals: Goal2027[]): void {
  try {
    localStorage.setItem(GOALS_STORAGE_KEY, JSON.stringify(goals));
  } catch (err) {
    console.error('Falha ao salvar Metas 2027:', err);
  }
}

export function loadRegistros2027(): PlanningRegistros2027 {
  try {
    const raw = localStorage.getItem(REGISTROS_STORAGE_KEY);
    if (!raw) return DEFAULT_PLANNING_REGISTROS_2027;
    const parsed = JSON.parse(raw);
    return normalizeRegistros2027(parsed);
  } catch (err) {
    console.error('Falha ao carregar Registros 2027:', err);
    return DEFAULT_PLANNING_REGISTROS_2027;
  }
}

export function saveRegistros2027(registros: PlanningRegistros2027): void {
  try {
    localStorage.setItem(REGISTROS_STORAGE_KEY, JSON.stringify(registros));
  } catch (err) {
    console.error('Falha ao salvar Registros 2027:', err);
  }
}

export function getTodayBrDate(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function parseBrDateMonth(dateStr: string): number {
  const parts = dateStr.trim().split('/');
  if (parts.length >= 2) {
    const m = parseInt(parts[1], 10);
    if (m >= 1 && m <= 12) return m;
  }
  return new Date().getMonth() + 1;
}

export function loadReportSignature(): ReportSignatureConfig {
  try {
    const raw = localStorage.getItem(REPORT_SIGNATURE_STORAGE_KEY);
    if (!raw) {
      return {
        serverName: '',
        role: '',
        sector: 'Equipe de Comunicação CRSC',
      };
    }
    const parsed = JSON.parse(raw);
    return {
      serverName: String(parsed?.serverName || ''),
      role: String(parsed?.role || ''),
      sector: String(parsed?.sector || 'Equipe de Comunicação CRSC'),
    };
  } catch {
    return {
      serverName: '',
      role: '',
      sector: 'Equipe de Comunicação CRSC',
    };
  }
}

export function saveReportSignature(sig: ReportSignatureConfig): void {
  try {
    localStorage.setItem(REPORT_SIGNATURE_STORAGE_KEY, JSON.stringify(sig));
  } catch (err) {
    console.error('Falha ao salvar assinatura do relatório:', err);
  }
}

export function normalizeApontamentos(raw: unknown): SupportRecord[] {
  if (!Array.isArray(raw)) return [];
  const validTypes: SupportRecordType[] = [
    'Erro / Falha Técnica',
    'Sugestão de Melhoria',
    'Ajuste de Texto / Regra',
  ];
  const validStatuses: SupportRecordStatus[] = ['Pendente', 'Em Análise', 'Concluído'];
  const validRuleStatuses: KnowledgeRuleSuggestionStatus[] = [
    'Aguardando Validação',
    'Aprovada',
    'Recusada',
  ];
  return raw
    .filter((item) => item && typeof item === 'object')
    .map((item: any) => {
      const rawRule = item.regraBase;
      const isRegraBase = Boolean(
        item.isRegraBase || (rawRule && typeof rawRule === 'object')
      );
      let regraBase: KnowledgeRuleSuggestionPayload | undefined;
      if (isRegraBase && rawRule && typeof rawRule === 'object') {
        const campoDestino = isValidKnowledgeRuleFieldKey(rawRule.campoDestino)
          ? rawRule.campoDestino
          : 'manual_geral';
        regraBase = {
          campoDestino,
          nomeAmigavelCampo:
            String(rawRule.nomeAmigavelCampo || '').trim() ||
            getKnowledgeRuleFieldLabel(campoDestino),
          textoOriginal: String(rawRule.textoOriginal || item.description || '').trim(),
          textoFormatado: String(rawRule.textoFormatado || item.description || '').trim(),
          statusValidacao: validRuleStatuses.includes(rawRule.statusValidacao)
            ? rawRule.statusValidacao
            : 'Aguardando Validação',
          modeloIa: rawRule.modeloIa ? String(rawRule.modeloIa) : undefined,
          avaliadoPor: rawRule.avaliadoPor ? String(rawRule.avaliadoPor) : undefined,
          avaliadoEm: rawRule.avaliadoEm ? String(rawRule.avaliadoEm) : undefined,
        };
      }
      return {
        id: String(item.id || `sup_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`),
        type: validTypes.includes(item.type) ? item.type : 'Sugestão de Melhoria',
        page: String(item.page || (isRegraBase ? 'Base de Conhecimento' : 'Geral')),
        section: String(item.section || (isRegraBase ? 'Incorporar Regra com IA' : 'Geral da Página')),
        description: String(item.description || ''),
        author: item.author ? String(item.author) : '',
        status: validStatuses.includes(item.status) ? item.status : 'Pendente',
        createdAt: String(item.createdAt || new Date().toISOString()),
        updatedAt: item.updatedAt ? String(item.updatedAt) : undefined,
        criadoPor: item.criadoPor ? String(item.criadoPor) : undefined,
        dataHoraAcao: item.dataHoraAcao ? String(item.dataHoraAcao) : undefined,
        ...(isRegraBase && regraBase ? { isRegraBase: true, regraBase } : {}),
      } as SupportRecord;
    })
    .filter((item) => item.description.trim().length > 0);
}

export function loadApontamentos(): SupportRecord[] {
  try {
    const raw = localStorage.getItem(APONTAMENTOS_STORAGE_KEY);
    if (!raw) return [];
    return normalizeApontamentos(JSON.parse(raw));
  } catch (err) {
    console.error('Falha ao carregar apontamentos de suporte:', err);
    return [];
  }
}

export function saveApontamentos(items: SupportRecord[]): void {
  try {
    localStorage.setItem(APONTAMENTOS_STORAGE_KEY, JSON.stringify(items));
  } catch (err) {
    console.error('Falha ao salvar apontamentos de suporte:', err);
  }
}

// ============================================================================
// SOLICITAÇÕES PENDENTES (MÓDULO 1 - SINCRONIZADAS COM SOLICITACOES_PENDENTES)
// ============================================================================

export function normalizePendingRequestType(rawType: unknown): PendingRequestType {
  const val = String(rawType || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
  if (val.includes('inaugur')) return 'Inauguração';
  if (
    val === 'arte' ||
    /\barte(s)?\b/.test(val) ||
    val.includes('design') ||
    val.includes('cartaz') ||
    val.includes('folheto') ||
    val.includes('flyer') ||
    val.includes('banner') ||
    val.includes('identidade visual') ||
    val.includes('criacao grafica') ||
    val.includes('peca grafica')
  ) {
    return 'Arte';
  }
  if (val.includes('event') || val.includes('solenid') || val.includes('cerimon')) return 'Evento';
  return 'Sugestão de pauta';
}

export function parsePendingRequestTimestamp(value?: string): number {
  if (!value) return 0;
  const trimmed = value.trim();
  if (!trimmed) return 0;

  // Try BR format: DD/MM/AAAA às HH:mm[:ss], DD/MM/AAAA HH:mm[:ss], or DD/MM/AAAA - HH:mm
  const brMatch = trimmed.match(
    /^(\d{2})\/(\d{2})\/(\d{4})(?:(?:[\s,\-–]+|[\s,]+(?:às|as)\s+)(\d{1,2}):(\d{2})(?::(\d{2}))?)?/i
  );
  if (brMatch) {
    const day = parseInt(brMatch[1], 10);
    const month = parseInt(brMatch[2], 10) - 1;
    const year = parseInt(brMatch[3], 10);
    const hour = brMatch[4] ? parseInt(brMatch[4], 10) : 0;
    const minute = brMatch[5] ? parseInt(brMatch[5], 10) : 0;
    const second = brMatch[6] ? parseInt(brMatch[6], 10) : 0;
    return new Date(year, month, day, hour, minute, second).getTime();
  }

  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function normalizeSolicitacoes(raw: unknown): PendingRequestItem[] {
  if (!Array.isArray(raw)) return [];
  const items: PendingRequestItem[] = raw
    .filter((item) => item && typeof item === 'object')
    .map((item: any, idx: number) => {
      const subject = String(
        item.subject ?? item.assunto ?? item.title ?? item.titulo ?? ''
      ).trim();
      const content = String(
        item.content ??
          item.conteudo ??
          item.body ??
          item.texto ??
          item.mensagem ??
          item.description ??
          ''
      ).trim();
      const rawType = item.type ?? item.tipo ?? item.categoria ?? '';
      const dataRecebimento =
        item.dataRecebimento !== undefined && item.dataRecebimento !== null
          ? String(item.dataRecebimento).trim()
          : '';
      const requester = String(
        item.requester ?? item.solicitante ?? item.from ?? item.remetente ?? ''
      ).trim();

      return {
        id: String(item.id || `sol_${idx}_${subject.slice(0, 12)}`),
        type: normalizePendingRequestType(rawType || subject),
        subject: subject || 'Solicitação sem assunto',
        dataRecebimento,
        content,
        requester: requester || undefined,
        createdAt: item.createdAt ? String(item.createdAt) : undefined,
        archivedAt: item.archivedAt ? String(item.archivedAt) : undefined,
        criadoPor: item.criadoPor ? String(item.criadoPor) : undefined,
        dataHoraAcao: item.dataHoraAcao ? String(item.dataHoraAcao) : undefined,
      };
    })
    .filter((item) => item.content.length > 0 || item.subject !== 'Solicitação sem assunto');

  return items.sort((a, b) => {
    const timeB = parsePendingRequestTimestamp(b.archivedAt || b.dataRecebimento || b.createdAt);
    const timeA = parsePendingRequestTimestamp(a.archivedAt || a.dataRecebimento || a.createdAt);
    return timeB - timeA;
  });
}

export function loadSolicitacoes(): PendingRequestItem[] {
  try {
    const raw = localStorage.getItem(SOLICITACOES_STORAGE_KEY);
    if (!raw) return [];
    return normalizeSolicitacoes(JSON.parse(raw));
  } catch (err) {
    console.error('Falha ao carregar solicitações pendentes:', err);
    return [];
  }
}

export function saveSolicitacoes(items: PendingRequestItem[]): void {
  try {
    localStorage.setItem(SOLICITACOES_STORAGE_KEY, JSON.stringify(items));
  } catch (err) {
    console.error('Falha ao salvar solicitações pendentes:', err);
  }
}

export function loadSolicitacoesArquivadas(): PendingRequestItem[] {
  try {
    const raw = localStorage.getItem(SOLICITACOES_ARQUIVADAS_STORAGE_KEY);
    if (!raw) return [];
    return normalizeSolicitacoes(JSON.parse(raw));
  } catch (err) {
    console.error('Falha ao carregar solicitações arquivadas:', err);
    return [];
  }
}

export function saveSolicitacoesArquivadas(items: PendingRequestItem[]): void {
  try {
    localStorage.setItem(SOLICITACOES_ARQUIVADAS_STORAGE_KEY, JSON.stringify(items));
  } catch (err) {
    console.error('Falha ao salvar solicitações arquivadas:', err);
  }
}

// ============================================================================
// USUÁRIOS, SESSÃO DIÁRIA E LOG DE AUDITORIA
// ============================================================================

export function normalizeUsuarios(raw: unknown): SystemUser[] {
  if (!Array.isArray(raw)) return [];
  const mapped = raw
    .filter((item) => item && typeof item === 'object')
    .map((item: any, idx: number) => {
      const login = String(item.usuario ?? item.login ?? '')
        .trim()
        .replace(/\s+/g, '')
        .toLowerCase();
      const rawHash = typeof item.senhaHash === 'string' ? item.senhaHash.trim() : '';
      const rawPlain = typeof item.senha === 'string' ? item.senha : '';
      const senhaHash = rawHash || (rawPlain ? hashUserPassword(rawPlain) : '');
      const perfil: UserProfileRole =
        item.perfil === 'master' ? 'master' : item.perfil === 'admin' ? 'admin' : 'membro';
      const status =
        item.status === 'bloqueado'
          ? 'bloqueado'
          : item.status === 'pendente'
          ? 'pendente'
          : 'ativo';

      const cleanCredit = String(item.nomeCreditos ?? item.nome_creditos ?? '').trim();

      return {
        id: String(item.id || `usr_${idx}_${login || 'user'}`),
        usuario: login,
        senhaHash,
        ...(rawPlain && !rawHash ? { senha: rawPlain } : {}),
        nomeCompleto: String(item.nomeCompleto ?? item.nome ?? login).trim(),
        ...(cleanCredit ? { nomeCreditos: cleanCredit } : {}),
        cargo: String(item.cargo ?? '').trim(),
        setor: String(item.setor ?? 'Equipe de Comunicação CRSC').trim() || 'Equipe de Comunicação CRSC',
        perfil,
        status,
        createdAt: item.createdAt ? String(item.createdAt) : undefined,
        updatedAt: item.updatedAt ? String(item.updatedAt) : undefined,
      } as SystemUser;
    })
    .filter((u) => u.usuario.length > 0 && u.nomeCompleto.length > 0);

  // Garante que a conta inicial bootstrap seja promovida para 'master' caso ainda não exista nenhum master na base
  const hasMaster = mapped.some((u) => u.perfil === 'master');
  if (!hasMaster) {
    return mapped.map((u) =>
      u.id === 'usr_admin_augusto' ? { ...u, perfil: 'master' as UserProfileRole } : u
    );
  }
  return mapped;
}

export function loadUsuarios(): SystemUser[] {
  try {
    const raw = localStorage.getItem(USUARIOS_STORAGE_KEY);
    if (!raw) return [];
    return normalizeUsuarios(JSON.parse(raw));
  } catch (err) {
    console.error('Falha ao carregar usuários:', err);
    return [];
  }
}

export function saveUsuarios(users: SystemUser[]): void {
  try {
    // Strip legacy plaintext senha before persisting locally
    const sanitized = users.map(({ senha: _plain, ...rest }) => rest);
    localStorage.setItem(USUARIOS_STORAGE_KEY, JSON.stringify(sanitized));
  } catch (err) {
    console.error('Falha ao salvar usuários:', err);
  }
}

export function normalizeAuditoria(raw: unknown): AuditLogEntry[] {
  if (!Array.isArray(raw)) return [];
  const validCategories = new Set<AuditLogCategory>([
    'exclusoes',
    'ia',
    'solicitacoes_metas',
    'base_usuarios',
  ]);
  return raw
    .filter((item) => item && typeof item === 'object')
    .map((item: any, idx: number) => {
      const rawDados = item.dadosExcluidos;
      const dadosExcluidos: DeletedAuditPayload | undefined =
        rawDados && typeof rawDados === 'object' && rawDados.item && typeof rawDados.item === 'object'
          ? {
              tipoRegistro: rawDados.tipoRegistro,
              rotuloTipo: String(rawDados.rotuloTipo || 'Registro Excluído'),
              tituloResumo: String(rawDados.tituloResumo || ''),
              restauravel: Boolean(rawDados.restauravel),
              restauradoEm: rawDados.restauradoEm ? String(rawDados.restauradoEm) : undefined,
              item: rawDados.item,
            }
          : undefined;
      const categoria = validCategories.has(item.categoria)
        ? (item.categoria as AuditLogCategory)
        : undefined;
      return {
        id: String(item.id || `aud_${idx}_${Date.now()}`),
        dataHora: String(item.dataHora || getCurrentActionDateTimeBr()).trim(),
        usuario: String(item.usuario || 'Sistema').trim(),
        acao: String(item.acao || 'Ação registrada').trim(),
        detalhes: String(item.detalhes || '').trim(),
        ...(categoria ? { categoria } : {}),
        ...(dadosExcluidos ? { dadosExcluidos } : {}),
      };
    })
    .slice(0, MAX_AUDIT_ENTRIES);
}

export function loadAuditoria(): AuditLogEntry[] {
  try {
    const raw = localStorage.getItem(AUDITORIA_STORAGE_KEY);
    if (!raw) return [];
    return normalizeAuditoria(JSON.parse(raw));
  } catch (err) {
    console.error('Falha ao carregar auditoria:', err);
    return [];
  }
}

export function saveAuditoria(entries: AuditLogEntry[]): void {
  try {
    localStorage.setItem(
      AUDITORIA_STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_AUDIT_ENTRIES))
    );
  } catch (err) {
    console.error('Falha ao salvar auditoria:', err);
  }
}

export function loadUserSession(): { session: UserSession | null; expiredByDay: boolean } {
  try {
    const raw = localStorage.getItem(USER_SESSION_STORAGE_KEY);
    if (!raw) return { session: null, expiredByDay: false };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.id || !parsed.usuario || !parsed.dataLogin) {
      localStorage.removeItem(USER_SESSION_STORAGE_KEY);
      return { session: null, expiredByDay: false };
    }
    const today = getTodayBrDateFormatted();
    if (String(parsed.dataLogin).trim() !== today) {
      localStorage.removeItem(USER_SESSION_STORAGE_KEY);
      return { session: null, expiredByDay: true };
    }
    const cleanCredit = parsed.nomeCreditos ? String(parsed.nomeCreditos).trim() : '';
    const session: UserSession = {
      id: String(parsed.id),
      usuario: String(parsed.usuario),
      nomeCompleto: String(parsed.nomeCompleto || parsed.usuario),
      ...(cleanCredit ? { nomeCreditos: cleanCredit } : {}),
      cargo: String(parsed.cargo || ''),
      setor: String(parsed.setor || 'Equipe de Comunicação CRSC'),
      perfil:
        parsed.perfil === 'master' ? 'master' : parsed.perfil === 'admin' ? 'admin' : 'membro',
      dataLogin: String(parsed.dataLogin),
    };
    return { session, expiredByDay: false };
  } catch {
    localStorage.removeItem(USER_SESSION_STORAGE_KEY);
    return { session: null, expiredByDay: false };
  }
}

export function saveUserSession(session: UserSession): void {
  try {
    localStorage.setItem(USER_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch (err) {
    console.error('Falha ao salvar sessão do usuário:', err);
  }
}

export function clearUserSession(): void {
  try {
    localStorage.removeItem(USER_SESSION_STORAGE_KEY);
  } catch (err) {
    console.error('Falha ao limpar sessão do usuário:', err);
  }
}

// ============================================================================
// BACKUP COMPLETO (.JSON)
// ============================================================================

export function exportFullBackupJson(
  kb: KnowledgeBase,
  history: DraftHistoryItem[],
  goals2027?: Goal2027[],
  registros2027?: PlanningRegistros2027,
  apontamentos?: SupportRecord[],
  solicitacoes?: PendingRequestItem[],
  solicitacoesArquivadas?: PendingRequestItem[]
): void {
  const date = new Date().toISOString().slice(0, 10);
  const payload = {
    exportedAt: new Date().toISOString(),
    app: 'estag.IA_ecom',
    knowledgeBase: kb,
    draftHistory: history,
    goals2027: goals2027 || loadGoals2027(),
    registros2027: registros2027 || loadRegistros2027(),
    apontamentos: apontamentos || loadApontamentos(),
    solicitacoes: solicitacoes || loadSolicitacoes(),
    solicitacoesArquivadas: solicitacoesArquivadas || loadSolicitacoesArquivadas(),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  saveAs(blob, `backup_estagia_ecom_${date}.json`);
}

export function importFullBackupJson(file: File): Promise<{
  knowledgeBase: KnowledgeBase;
  draftHistory?: DraftHistoryItem[];
  goals2027?: Goal2027[];
  registros2027?: PlanningRegistros2027;
  apontamentos?: SupportRecord[];
  solicitacoes?: PendingRequestItem[];
  solicitacoesArquivadas?: PendingRequestItem[];
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const parsed = JSON.parse(content);

        const rawKb = parsed.knowledgeBase ? parsed.knowledgeBase : parsed;

        if (!rawKb.noticia || !rawKb.release || !rawKb.cerimonial) {
          throw new Error('O arquivo JSON não contém a estrutura válida do estag.IA_ecom.');
        }

        const mergedKb = mergeKnowledgeBaseWithDefaults(rawKb);

        const importedHistory = Array.isArray(parsed.draftHistory)
          ? (parsed.draftHistory as DraftHistoryItem[]).slice(0, MAX_HISTORY_ITEMS)
          : undefined;

        const importedGoals = Array.isArray(parsed.goals2027)
          ? normalizeGoals2027(parsed.goals2027 as Goal2027[])
          : undefined;

        const importedRegistros =
          parsed.registros2027 && typeof parsed.registros2027 === 'object'
            ? normalizeRegistros2027(parsed.registros2027)
            : undefined;

        const importedApontamentos = Array.isArray(parsed.apontamentos)
          ? normalizeApontamentos(parsed.apontamentos)
          : undefined;

        const importedSolicitacoes = Array.isArray(parsed.solicitacoes)
          ? normalizeSolicitacoes(parsed.solicitacoes)
          : undefined;

        const importedSolicitacoesArquivadas = Array.isArray(parsed.solicitacoesArquivadas)
          ? normalizeSolicitacoes(parsed.solicitacoesArquivadas)
          : undefined;

        resolve({
          knowledgeBase: mergedKb,
          draftHistory: importedHistory,
          goals2027: importedGoals,
          registros2027: importedRegistros,
          apontamentos: importedApontamentos,
          solicitacoes: importedSolicitacoes,
          solicitacoesArquivadas: importedSolicitacoesArquivadas,
        });
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsText(file);
  });
}
