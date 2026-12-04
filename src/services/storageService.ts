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
} from '../types';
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
  DEFAULT_AUTHORITIES_CRSC_LIST,
  DEFAULT_AUTHORITIES_OFICIAL_LIST,
  parseAuthorityEntries,
  serializeAuthorityEntries,
} from '../utils/authoritiesUtils';

const KB_STORAGE_KEY = 'crsc_policia_penal_knowledge_base_v2';
const AUTORIDADES_CRSC_CACHE_KEY = 'estagia_ecom_autoridades_crsc_v1';
const AUTORIDADES_OFICIAL_CACHE_KEY = 'estagia_ecom_autoridades_oficial_v1';
const HISTORY_STORAGE_KEY = 'estagia_ecom_draft_history_v1';
const GOALS_STORAGE_KEY = 'estagia_ecom_metas_2027_v1';
const REGISTROS_STORAGE_KEY = 'estagia_ecom_registros_2027_v1';
const REPORT_SIGNATURE_STORAGE_KEY = 'estagia_ecom_report_signature_v1';
const APONTAMENTOS_STORAGE_KEY = 'estagia_ecom_apontamentos_v1';
const MAX_HISTORY_ITEMS = 20;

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

export function mergeKnowledgeBaseWithDefaults(rawKb: any): KnowledgeBase {
  const mergedSubtypes: any = { ...DEFAULT_CERIMONIAL_SUBTYPES_CONFIG };
  if (rawKb?.cerimonialSubtypesConfig) {
    for (const key of Object.keys(DEFAULT_CERIMONIAL_SUBTYPES_CONFIG)) {
      const incoming = rawKb.cerimonialSubtypesConfig[key];
      if (incoming) {
        mergedSubtypes[key] = {
          ...DEFAULT_CERIMONIAL_SUBTYPES_CONFIG[
            key as keyof typeof DEFAULT_CERIMONIAL_SUBTYPES_CONFIG
          ],
          ...incoming,
          referenceFiles: sanitizeReferenceFiles(incoming.referenceFiles),
        };
      }
    }
  }

  const validModelSelections = new Set<string>([
    'auto',
    'gemini-4-carbon',
    'gemini-4-neon',
    'gemini-4-hydrogen',
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite',
  ]);
  const normalizeModelSelection = (val: unknown): GeminiModelSelection =>
    typeof val === 'string' && validModelSelections.has(val)
      ? (val as GeminiModelSelection)
      : 'auto';

  return {
    generalRules: rawKb?.generalRules || DEFAULT_KNOWLEDGE_BASE.generalRules,
    authoritiesOfficial: rawKb?.authoritiesOfficial || DEFAULT_KNOWLEDGE_BASE.authoritiesOfficial,
    authoritiesCRSC: rawKb?.authoritiesCRSC || DEFAULT_KNOWLEDGE_BASE.authoritiesCRSC,
    gemini_key: String(rawKb?.gemini_key || rawKb?.apiKey || ''),
    defaultEditorialModel: normalizeModelSelection(rawKb?.defaultEditorialModel),
    defaultAdminModel: normalizeModelSelection(rawKb?.defaultAdminModel),
    appsScriptUrl: rawKb?.appsScriptUrl?.trim() ? rawKb.appsScriptUrl : DEFAULT_GAS_URL,
    lastSyncAt: rawKb?.lastSyncAt || '',
    autoridades_crsc: serializeAuthorityEntries(
      parseAuthorityEntries(
        rawKb?.autoridades_crsc ??
          (typeof localStorage !== 'undefined'
            ? localStorage.getItem(AUTORIDADES_CRSC_CACHE_KEY)
            : null),
        DEFAULT_AUTHORITIES_CRSC_LIST
      )
    ),
    autoridades_oficial: serializeAuthorityEntries(
      parseAuthorityEntries(
        rawKb?.autoridades_oficial ??
          (typeof localStorage !== 'undefined'
            ? localStorage.getItem(AUTORIDADES_OFICIAL_CACHE_KEY)
            : null),
        DEFAULT_AUTHORITIES_OFICIAL_LIST
      )
    ),
    noticia: {
      ...DEFAULT_KNOWLEDGE_BASE.noticia,
      ...(rawKb?.noticia || {}),
      referenceFiles: sanitizeReferenceFiles(rawKb?.noticia?.referenceFiles),
    },
    release: {
      ...DEFAULT_KNOWLEDGE_BASE.release,
      ...(rawKb?.release || {}),
      referenceFiles: sanitizeReferenceFiles(rawKb?.release?.referenceFiles),
    },
    cerimonial: {
      ...DEFAULT_KNOWLEDGE_BASE.cerimonial,
      ...(rawKb?.cerimonial || {}),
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
  return raw
    .filter((item) => item && typeof item === 'object')
    .map((item: any) => ({
      id: String(item.id || `sup_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`),
      type: validTypes.includes(item.type) ? item.type : 'Sugestão de Melhoria',
      page: String(item.page || 'Geral'),
      section: String(item.section || 'Geral da Página'),
      description: String(item.description || ''),
      author: item.author ? String(item.author) : '',
      status: validStatuses.includes(item.status) ? item.status : 'Pendente',
      createdAt: String(item.createdAt || new Date().toISOString()),
      updatedAt: item.updatedAt ? String(item.updatedAt) : undefined,
    }))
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
// BACKUP COMPLETO (.JSON)
// ============================================================================

export function exportFullBackupJson(
  kb: KnowledgeBase,
  history: DraftHistoryItem[],
  goals2027?: Goal2027[],
  registros2027?: PlanningRegistros2027,
  apontamentos?: SupportRecord[]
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

        resolve({
          knowledgeBase: mergedKb,
          draftHistory: importedHistory,
          goals2027: importedGoals,
          registros2027: importedRegistros,
          apontamentos: importedApontamentos,
        });
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsText(file);
  });
}
