export type FormatType = 'noticia' | 'release' | 'cerimonial';

export type NavPage =
  | 'pending_requests'
  | 'production'
  | 'design_studio'
  | 'knowledge'
  | 'planning_dashboard'
  | 'planning_goals'
  | 'planning_register'
  | 'planning_reports'
  | 'admin_management'
  | 'support'
  | 'settings';

export type CerimonialSubtype =
  | 'inauguracao_unidade'
  | 'inauguracao_oficina'
  | 'jornada_cidadania'
  | 'eventos_institucionais'
  | 'outros';

export type GeminiModelId =
  | 'gemini-4-hydrogen'
  | 'gemini-3.8-flash'
  | 'gemini-3.5-flash-lite';

export type GeminiModelSelection = 'auto' | GeminiModelId;

export type AITaskContext = 'editorial' | 'administrative';

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error' | 'unconfigured';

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
  formatting?: string;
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

export interface AuthorityEntry {
  id: string;
  name: string;
  role: string;
}

export interface KnowledgeBase {
  // Bloco 1: Manual Geral de Redação Institucional
  manual_geral?: string;
  generalRules: string;

  // Bloco 2: Manuais Específicos, Formatação Padrão e Exemplos (chaves diretas para Google Sheets)
  noticia_manual?: string;
  noticia_formatacao?: string;
  noticia_exemplos?: string;
  release_manual?: string;
  release_formatacao?: string;
  release_exemplos?: string;
  cerimonial_manual?: string;
  cerimonial_formatacao?: string;
  cerimonial_exemplos?: string;
  arte_manual?: string;
  arte_formatacao?: string;
  arte_decretos?: string;
  arte_exemplos?: string;

  // Bloco 3: Bases Compartilhadas (Autoridades CRSC, Externas e Legislação)
  organograma_crsc?: string;
  autoridades_crsc?: string;
  autoridades_oficial?: string;
  authoritiesOfficial: string;
  authoritiesCRSC: string;
  legislacao_geral?: string;

  // Estruturas internas por formato (anexos e modalidades)
  noticia: KnowledgeBaseSection;
  release: KnowledgeBaseSection;
  cerimonial: KnowledgeBaseSection;
  cerimonialSubtypesConfig: Record<CerimonialSubtype, CerimonialSubtypeConfig>;

  // Google Gemini Exclusive Configuration (synced as config.gemini_key)
  gemini_key?: string;
  defaultEditorialModel: GeminiModelSelection;
  defaultAdminModel: GeminiModelSelection;
  // Google Sheets Apps Script Sync
  appsScriptUrl?: string;
  lastSyncAt?: string;
  // Rastreabilidade de alterações na Base de Conhecimento
  criadoPor?: string;
  dataHoraAcao?: string;
}

export type KnowledgeRuleFieldKey =
  | 'manual_geral'
  | 'noticia_manual'
  | 'noticia_formatacao'
  | 'release_manual'
  | 'release_formatacao'
  | 'cerimonial_manual'
  | 'cerimonial_formatacao'
  | 'arte_manual'
  | 'arte_formatacao'
  | 'autoridades_crsc'
  | 'autoridades_oficial'
  | 'legislacao_geral';

export type KnowledgeRuleSuggestionStatus =
  | 'Aguardando Validação'
  | 'Aprovada'
  | 'Recusada';

export interface KnowledgeRuleSuggestionPayload {
  campoDestino: KnowledgeRuleFieldKey;
  nomeAmigavelCampo: string;
  textoOriginal: string;
  textoFormatado: string;
  statusValidacao: KnowledgeRuleSuggestionStatus;
  modeloIa?: string;
  avaliadoPor?: string;
  avaliadoEm?: string;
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
  modelUsed?: string;
}

export type PendingRequestType = 'Sugestão de pauta' | 'Evento' | 'Inauguração' | 'Arte';

export interface PendingRequestItem {
  id: string;
  type: PendingRequestType;
  subject: string;
  dataRecebimento: string;
  receivedAt?: string;
  content: string;
  requester?: string;
  createdAt?: string;
  archivedAt?: string;
  criadoPor?: string;
  dataHoraAcao?: string;
}

export interface DesignStudioCopyLayers {
  cartola: string;
  headline: string;
  subtituloLema: string;
  blocoServico: string;
  palestrantesAutoridades: string;
  alertaQrCodeLink: string;
  legendaInstagram: string;
}

export interface DesignStudioTechnicalSpec {
  midiasIdentificadas: string[];
  categoriaPredominante: 'impresso' | 'digital' | 'misto';
  impresso: {
    aplicavel: boolean;
    softwareRecomendado: string;
    perfilCor: string;
    resolucao: string;
    sangria: string;
    formatoExportacao: string;
    observacoes: string;
  };
  digital: {
    aplicavel: boolean;
    softwareRecomendado: string;
    perfilCor: string;
    dimensoesPx: string[];
    margemSeguranca: string;
    observacoes: string;
  };
}

export interface DesignStudioVisualConcept {
  direcaoArte: string;
  promptsFirefly: [string, string];
  searchKeywords: string;
}

export interface DesignStudioLogoChecklist {
  marcasObrigatorias: string[];
  parceirosDetectados: string[];
  possuiParceiros: boolean;
  alertaParceiros: string;
  lembreteHierarquia: string;
}

export interface DesignStudioOutput {
  copyLayers: DesignStudioCopyLayers;
  fichaTecnica: DesignStudioTechnicalSpec;
  conceitoVisual: DesignStudioVisualConcept;
  reguaLogos: DesignStudioLogoChecklist;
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
  criadoPor?: string;
  dataHoraAcao?: string;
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
  criadoPor?: string;
  dataHoraAcao?: string;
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
  criadoPor?: string;
  dataHoraAcao?: string;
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
  criadoPor?: string;
  dataHoraAcao?: string;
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
  criadoPor?: string;
  dataHoraAcao?: string;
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
  criadoPor?: string;
  dataHoraAcao?: string;
  // Flag e payload para sugestões de atualização da Base de Conhecimento (sincronizado na aba Apontamentos)
  isRegraBase?: boolean;
  regraBase?: KnowledgeRuleSuggestionPayload;
}

// ============================================================================
// CONTROLE DE ACESSO, SESSÃO DIÁRIA E AUDITORIA
// ============================================================================

export type UserProfileRole = 'master' | 'admin' | 'membro';
export type UserStatus = 'ativo' | 'pendente' | 'bloqueado';

export interface SystemUser {
  id: string;
  usuario: string;
  senhaHash: string;
  senha?: string; // Legado/fallback caso preenchido manualmente na planilha
  nomeCompleto: string;
  nomeCreditos?: string; // Opcional: assinatura de autoria em notícias (fallback para nomeCompleto)
  cargo: string;
  setor: string;
  perfil: UserProfileRole;
  status: UserStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserSession {
  id: string;
  usuario: string;
  nomeCompleto: string;
  nomeCreditos?: string;
  cargo: string;
  setor: string;
  perfil: UserProfileRole;
  dataLogin: string; // DD/MM/AAAA
}

export type DeletedAuditRecordType =
  | 'solicitacao_pendente'
  | 'solicitacao_arquivada'
  | 'diario_rapido'
  | 'registro_meta'
  | 'demanda_extraordinaria'
  | 'rascunho'
  | 'apontamento'
  | 'usuario';

export interface DeletedAuditPayload {
  tipoRegistro: DeletedAuditRecordType;
  rotuloTipo: string;
  tituloResumo: string;
  restauravel: boolean;
  restauradoEm?: string;
  item: Record<string, any>;
}

export type AuditLogCategory =
  | 'exclusoes'
  | 'ia'
  | 'solicitacoes_metas'
  | 'base_usuarios';

export interface AuditLogEntry {
  id: string;
  dataHora: string; // DD/MM/AAAA às HH:mm
  usuario: string;
  acao: string;
  detalhes: string;
  categoria?: AuditLogCategory;
  dadosExcluidos?: DeletedAuditPayload;
}


