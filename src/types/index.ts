export type FormatType = 'noticia' | 'release' | 'cerimonial';

export type NavPage =
  | 'production'
  | 'knowledge'
  | 'history'
  | 'planning_dashboard'
  | 'planning_goals'
  | 'planning_register'
  | 'planning_reports'
  | 'support'
  | 'settings';

export type CerimonialSubtype =
  | 'inauguracao_unidade'
  | 'inauguracao_oficina'
  | 'jornada_cidadania'
  | 'eventos_institucionais'
  | 'outros';

export type AIProvider = 'gemini' | 'claude' | 'chatgpt';

export type AITaskContext = 'editorial' | 'administrative';

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error' | 'unconfigured';

export type FallbackOrderPreset =
  | 'smart_auto'
  | 'gemini_first'
  | 'claude_first'
  | 'chatgpt_first'
  | 'gemini_only'
  | 'claude_only'
  | 'chatgpt_only';

export type FontFamily = 'Arial' | 'Calibri' | 'Times New Roman' | 'DM Sans' | 'JetBrains Mono';

export type TextAlignment = 'left' | 'justify' | 'center';

export interface DocumentFormatting {
  fontFamily: FontFamily;
  fontSizePt: number;
  lineSpacing: number;
  alignment: TextAlignment;
}

export interface UploadedReferenceFile {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  extractedText: string;
  uploadedAt: string;
}

export interface KnowledgeBaseSection {
  rules: string;
  legislation: string;
  examples: string;
  referenceFiles?: UploadedReferenceFile[];
}

export interface CerimonialSubtypeConfig {
  id: CerimonialSubtype;
  title: string;
  subtitle: string;
  description: string;
  rules: string;
  legislation: string;
  examples: string;
  referenceFiles?: UploadedReferenceFile[];
}

export interface KnowledgeBase {
  generalRules: string;
  authoritiesOfficial: string;
  authoritiesCRSC: string;
  noticia: KnowledgeBaseSection;
  release: KnowledgeBaseSection;
  cerimonial: KnowledgeBaseSection;
  cerimonialSubtypesConfig: Record<CerimonialSubtype, CerimonialSubtypeConfig>;
  // Multi-IA API Keys & Fallback Order
  apiKey?: string;
  selectedModel: string;
  claudeApiKey?: string;
  claudeModel?: string;
  openaiApiKey?: string;
  openaiModel?: string;
  fallbackOrder: FallbackOrderPreset;
  routingCustomized?: boolean;
  // Google Sheets Apps Script Sync
  appsScriptUrl?: string;
  lastSyncAt?: string;
}

export interface FormatMetadata {
  id: FormatType;
  title: string;
  shortLabel: string;
  description: string;
  docxSummary: string;
  defaultFormatting: DocumentFormatting;
}

export interface UploadedFileItem {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  extractedText: string;
  pageCount: number;
}

export interface DraftHistoryItem {
  id: string;
  title: string;
  formatType: FormatType;
  content: string;
  createdAt: string;
  updatedAt: string;
  sourceLabel?: string;
  providerUsed?: AIProvider;
  modelUsed?: string;
}

// ============================================================================
// MÓDULO 2: PLANEJAMENTO 2027
// ============================================================================

export type ActionStatus =
  | 'Não iniciada'
  | 'Em andamento'
  | 'Aguardando'
  | 'Concluída'
  | 'Atrasada';

export type ValidationStatus =
  | 'Publicado/Concluído'
  | 'Aguardando'
  | 'Em Execução';

export interface GoalAction2027 {
  id: string;
  code: string;
  title: string;
  deadlineLabel: string;
  months: number[];
  isContinuousOrMonthly: boolean;
  metaNumerica: number;
  unitLabel: string;
  realizadoAtual: number;
  status: ActionStatus;
  isNewlyAdded?: boolean;
  lastActivityRegisteredAt?: string;
}

export interface Goal2027 {
  id: string;
  number: string;
  shortTitle: string;
  title: string;
  description: string;
  objective: string;
  strategy: string;
  estimatedCost?: string;
  milestoneNote?: string;
  actions: GoalAction2027[];
}

export interface ActivityRecord2027 {
  id: string;
  goalId: string;
  actionId: string;
  title?: string;
  contentType?: FormatType | 'outro';
  unitOrLocation: string;
  date: string; // DD/MM/AAAA
  month: number; // 1..12
  quantity: number;
  validationStatus: ValidationStatus;
  evidenceLink: string;
  observations: string;
  createdAt: string;
}

export interface QuickDiaryItem2027 {
  id: string;
  description: string;
  date: string; // DD/MM/AAAA ou '' (opcional)
  classifiedGoalId?: string;
  classifiedActionId?: string;
  aiRationale?: string;
  aiProviderLabel?: string;
  createdAt: string;
}

export interface ExtraordinaryDemand2027 {
  id: string;
  requester: string;
  origin: string;
  description: string;
  date: string; // DD/MM/AAAA
  month: number; // 1..12
  evidenceLink: string;
  createdAt: string;
}

export interface PlanningRegistros2027 {
  activities: ActivityRecord2027[];
  quickDiary: QuickDiaryItem2027[];
  extraordinaryDemands: ExtraordinaryDemand2027[];
}

export type ReportPeriodType = 'mensal' | 'trimestral' | 'semestral' | 'anual';

export type IndividualReportHeaderType =
  | 'RELATÓRIO DE EXECUÇÃO DE AÇÃO'
  | 'RELATÓRIO CIRCUNSTANCIADO';

export interface ReportEvidenceImage {
  id: string;
  name: string;
  mimeType: 'image/png' | 'image/jpeg';
  dataUrl: string;
  width: number;
  height: number;
}

export interface ReportSignatureConfig {
  serverName: string;
  role: string;
  sector: string;
}

export type SupportRecordType =
  | 'Erro / Falha Técnica'
  | 'Sugestão de Melhoria'
  | 'Ajuste de Texto / Regra';

export type SupportRecordStatus = 'Pendente' | 'Em Análise' | 'Concluído';

export interface SupportRecord {
  id: string;
  type: SupportRecordType;
  page: string;
  section: string;
  description: string;
  author?: string;
  status: SupportRecordStatus;
  createdAt: string;
  updatedAt?: string;
}

