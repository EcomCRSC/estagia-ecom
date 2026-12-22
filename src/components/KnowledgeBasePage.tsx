import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Newspaper,
  Send,
  ScrollText,
  Palette,
  Users,
  ShieldCheck,
  Scale,
  Building2,
  Check,
  Upload,
  FileText,
  Trash2,
  AlertCircle,
  RefreshCw,
  Calendar,
  ChevronDown,
  ChevronUp,
  Plus,
  Pencil,
  Layers,
  LayoutTemplate,
  Sparkles,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  Cpu,
} from 'lucide-react';
import {
  KnowledgeBase,
  FormatType,
  CerimonialSubtype,
  UploadedReferenceFile,
  AuthorityEntry,
  UserSession,
  SupportRecord,
  KnowledgeRuleFieldKey,
  AuditLogCategory,
} from '../types';
import {
  DEFAULT_KNOWLEDGE_BASE,
  CERIMONIAL_SUBTYPES,
} from '../constants/defaultKnowledgeBase';
import {
  KNOWLEDGE_RULE_FIELDS,
  getKnowledgeRuleFieldLabel,
} from '../constants/knowledgeRuleFields';
import {
  readFileAsText,
  structureKnowledgeRuleWithAI,
  getGeminiModelLabel,
} from '../services/geminiService';
import { extractTextFromPdf, extractTextFromDocx } from '../services/pdfService';
import {
  parseAuthorityEntries,
  serializeAuthorityEntries,
} from '../utils/authoritiesUtils';
import { extractFirstNameLabel, isAdminOrMaster } from '../utils/authUtils';

export type MainKnowledgeTab =
  | 'manual_geral'
  | 'manuais_especificos'
  | 'bases_compartilhadas'
  | 'incorporar_ia';

interface KnowledgeBasePageProps {
  currentUser: UserSession;
  knowledgeBase: KnowledgeBase;
  pendingRuleSuggestions?: SupportRecord[];
  requestedTab?: { tab: MainKnowledgeTab; timestamp: number } | null;
  onUpdateKnowledgeBase: (kb: KnowledgeBase) => void;
  onApproveDirectRule: (params: {
    campoDestino: KnowledgeRuleFieldKey;
    textoFormatado: string;
    textoOriginal: string;
    modelUsed?: string;
  }) => void;
  onSubmitRuleSuggestion: (params: {
    campoDestino: KnowledgeRuleFieldKey;
    textoFormatado: string;
    textoOriginal: string;
    modelUsed?: string;
  }) => void;
  onAuthorizeRuleSuggestion: (params: {
    recordId: string;
    campoDestino: KnowledgeRuleFieldKey;
    textoFormatado: string;
  }) => void;
  onRejectRuleSuggestion: (recordId: string) => void;
  onAuditLog?: (acao: string, detalhes: string, categoria?: AuditLogCategory) => void;
  onGoToSettings?: () => void;
  hasAppsScriptUrl?: boolean;
  isSyncingSheets?: boolean;
  isCloudLoaded?: boolean;
  onSyncConfigToSheets?: () => void;
}

type Block2Tab = FormatType | 'artes';
type Block3Tab = 'autoridades_crsc' | 'autoridades_externas' | 'legislacao';

const MAIN_TABS: Array<{
  id: MainKnowledgeTab;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: 'manual_geral', label: '1. Manual Geral', icon: BookOpen },
  { id: 'manuais_especificos', label: '2. Manuais Específicos', icon: LayoutTemplate },
  { id: 'bases_compartilhadas', label: '3. Bases Compartilhadas', icon: Users },
  { id: 'incorporar_ia', label: '4. Incorporar Regra com IA', icon: Sparkles },
];

const BLOCK2_TABS: Array<{
  id: Block2Tab;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: 'noticia', label: 'Notícias', icon: Newspaper },
  { id: 'release', label: 'Releases', icon: Send },
  { id: 'cerimonial', label: 'Cerimonial', icon: ScrollText },
  { id: 'artes', label: 'Artes / Design', icon: Palette },
];

const BLOCK3_TABS: Array<{
  id: Block3Tab;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: 'autoridades_crsc', label: 'Autoridades da CRSC', icon: Building2 },
  {
    id: 'autoridades_externas',
    label: 'Autoridades Externas (PPESP/SAP)',
    icon: ShieldCheck,
  },
  { id: 'legislacao', label: 'Legislação e Normas', icon: Scale },
];

export const KnowledgeBasePage: React.FC<KnowledgeBasePageProps> = ({
  currentUser,
  knowledgeBase,
  pendingRuleSuggestions = [],
  requestedTab,
  onUpdateKnowledgeBase,
  onApproveDirectRule,
  onSubmitRuleSuggestion,
  onAuthorizeRuleSuggestion,
  onRejectRuleSuggestion,
  onAuditLog,
  onGoToSettings,
  hasAppsScriptUrl,
  isSyncingSheets,
  isCloudLoaded = true,
  onSyncConfigToSheets,
}) => {
  const userIsAdmin = isAdminOrMaster(currentUser.perfil);
  const [activeMainTab, setActiveMainTab] = useState<MainKnowledgeTab>(
    requestedTab?.tab || 'manual_geral'
  );
  const [activeBlock2Tab, setActiveBlock2Tab] = useState<Block2Tab>('noticia');
  const [activeBlock3Tab, setActiveBlock3Tab] = useState<Block3Tab>('autoridades_crsc');

  const [savedIndicator, setSavedIndicator] = useState<boolean>(false);
  const [fileError, setFileError] = useState<string | null>(null);

  // Sync externally requested tab (e.g., from banner click)
  React.useEffect(() => {
    if (requestedTab?.tab) {
      setActiveMainTab(requestedTab.tab);
    }
  }, [requestedTab?.timestamp, requestedTab?.tab]);

  // Track textarea values on focus to emit clean audit logs only on real blur changes
  const focusValueMapRef = React.useRef<Record<string, string>>({});
  const handleTrackFocus = (fieldKey: string, currentValue: string) => {
    focusValueMapRef.current[fieldKey] = currentValue;
  };
  const handleTrackBlur = (fieldKey: string, label: string, nextValue: string) => {
    const prevValue = focusValueMapRef.current[fieldKey];
    if (prevValue !== undefined && prevValue !== nextValue) {
      onAuditLog?.(
        'Edição Manual na Base de Conhecimento',
        `Campo "${label}" (${fieldKey}) alterado manualmente.`,
        'base_usuarios'
      );
    }
    delete focusValueMapRef.current[fieldKey];
  };

  // Optional subtype accordion inside Cerimonial tab
  const [showCerimonialSubtypes, setShowCerimonialSubtypes] = useState<boolean>(false);
  const [activeCerimonialSubtype, setActiveCerimonialSubtype] =
    useState<CerimonialSubtype>('inauguracao_unidade');

  // Inline authority manager state (Bloco 3)
  const [newCrscName, setNewCrscName] = useState('');
  const [newCrscRole, setNewCrscRole] = useState('');
  const [newExtName, setNewExtName] = useState('');
  const [newExtRole, setNewExtRole] = useState('');
  const [editingAuthId, setEditingAuthId] = useState<string | null>(null);
  const [editAuthName, setEditAuthName] = useState('');
  const [editAuthRole, setEditAuthRole] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  // Aba 4: Curadoria Inteligente ("Incorporar Regra com IA")
  const [ruleRawInput, setRuleRawInput] = useState('');
  const [isAnalyzingRule, setIsAnalyzingRule] = useState(false);
  const [ruleAiError, setRuleAiError] = useState<string | null>(null);
  const [ruleAiFeedback, setRuleAiFeedback] = useState<string | null>(null);
  const [ruleDraft, setRuleDraft] = useState<{
    campoDestino: KnowledgeRuleFieldKey;
    textoFormatado: string;
    textoOriginal: string;
    modelUsed: string;
  } | null>(null);

  // Per-suggestion editable overrides inside Admin/Master queue
  const [suggestionEdits, setSuggestionEdits] = useState<
    Record<string, { campoDestino: KnowledgeRuleFieldKey; textoFormatado: string }>
  >({});

  const triggerSaved = () => {
    setSavedIndicator(true);
    setTimeout(() => setSavedIndicator(false), 1800);
  };

  const handleAnalyzeRuleWithAI = async () => {
    const cleanInput = ruleRawInput.trim();
    if (!cleanInput) {
      setRuleAiError('Descreva a nova regra, correção de nomenclatura, norma ou formatação antes de analisar.');
      return;
    }
    setRuleAiError(null);
    setRuleAiFeedback(null);
    setIsAnalyzingRule(true);
    try {
      const res = await structureKnowledgeRuleWithAI({
        rawText: cleanInput,
        knowledgeBase,
        modelSelection: 'gemini-3.5-flash-lite',
      });
      setRuleDraft({
        campoDestino: res.campoDestino,
        textoFormatado: res.textoFormatado,
        textoOriginal: cleanInput,
        modelUsed: res.modelUsed,
      });
      onAuditLog?.(
        'Estruturação de Regra com IA',
        `IA (${getGeminiModelLabel(res.modelUsed)}) sugeriu o campo "${res.nomeAmigavelCampo}" (${res.campoDestino}).`,
        'ia'
      );
    } catch (err: any) {
      setRuleAiError(err?.message || 'Não foi possível analisar e estruturar a regra com a IA.');
    } finally {
      setIsAnalyzingRule(false);
    }
  };

  const handleConfirmRuleDraft = () => {
    if (!ruleDraft || !ruleDraft.textoFormatado.trim()) return;
    if (userIsAdmin) {
      onApproveDirectRule({
        campoDestino: ruleDraft.campoDestino,
        textoFormatado: ruleDraft.textoFormatado.trim(),
        textoOriginal: ruleDraft.textoOriginal,
        modelUsed: ruleDraft.modelUsed,
      });
      setRuleAiFeedback(
        `Regra incorporada com sucesso ao campo "${getKnowledgeRuleFieldLabel(
          ruleDraft.campoDestino
        )}" e registrada no Log de Auditoria.`
      );
    } else {
      onSubmitRuleSuggestion({
        campoDestino: ruleDraft.campoDestino,
        textoFormatado: ruleDraft.textoFormatado.trim(),
        textoOriginal: ruleDraft.textoOriginal,
        modelUsed: ruleDraft.modelUsed,
      });
      setRuleAiFeedback(
        'Sugestão enviada para validação com status "Aguardando Validação". Um administrador revisará e autorizará a incorporação.'
      );
    }
    setRuleDraft(null);
    setRuleRawInput('');
    setRuleAiError(null);
    triggerSaved();
  };

  const getSuggestionDraftState = (rec: SupportRecord) => {
    const existing = suggestionEdits[rec.id];
    if (existing) return existing;
    return {
      campoDestino: rec.regraBase?.campoDestino || 'manual_geral',
      textoFormatado: rec.regraBase?.textoFormatado || rec.description,
    };
  };

  const formatSuggestionDate = (isoStr?: string) => {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      if (Number.isNaN(d.getTime())) return isoStr;
      return d.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoStr;
    }
  };

  const crscAuthorities = useMemo(
    () => parseAuthorityEntries(knowledgeBase.autoridades_crsc, []),
    [knowledgeBase.autoridades_crsc]
  );

  const externalAuthorities = useMemo(
    () => parseAuthorityEntries(knowledgeBase.autoridades_oficial, []),
    [knowledgeBase.autoridades_oficial]
  );

  // =========================================================================
  // BLOCO 1 HANDLER: Manual Geral (manual_geral + generalRules)
  // =========================================================================
  const manualGeralValue =
    knowledgeBase.manual_geral ?? knowledgeBase.generalRules ?? '';

  const handleManualGeralChange = (value: string) => {
    onUpdateKnowledgeBase({
      ...knowledgeBase,
      manual_geral: value,
      generalRules: value,
    });
    triggerSaved();
  };

  // =========================================================================
  // BLOCO 2 HANDLERS: Manuais Específicos, Formatação Padrão e Exemplos
  // =========================================================================
  const handleFormatTripletChange = (
    tab: Block2Tab,
    part: 'manual' | 'formatacao' | 'exemplos',
    value: string
  ) => {
    if (tab === 'artes') {
      if (part === 'manual') {
        onUpdateKnowledgeBase({ ...knowledgeBase, arte_manual: value });
      } else if (part === 'formatacao') {
        onUpdateKnowledgeBase({
          ...knowledgeBase,
          arte_formatacao: value,
          arte_decretos: value,
        });
      } else {
        onUpdateKnowledgeBase({ ...knowledgeBase, arte_exemplos: value });
      }
      triggerSaved();
      return;
    }

    const sectionKey = part === 'manual' ? 'rules' : part === 'formatacao' ? 'formatting' : 'examples';
    const flatKey = `${tab}_${part}` as
      | 'noticia_manual'
      | 'noticia_formatacao'
      | 'noticia_exemplos'
      | 'release_manual'
      | 'release_formatacao'
      | 'release_exemplos'
      | 'cerimonial_manual'
      | 'cerimonial_formatacao'
      | 'cerimonial_exemplos';

    onUpdateKnowledgeBase({
      ...knowledgeBase,
      [flatKey]: value,
      [tab]: {
        ...knowledgeBase[tab],
        [sectionKey]: value,
      },
    });
    triggerSaved();
  };

  const handleCerimonialSubtypeFieldChange = (
    subtype: CerimonialSubtype,
    field: 'rules' | 'examples',
    value: string
  ) => {
    const current =
      knowledgeBase.cerimonialSubtypesConfig?.[subtype] ||
      DEFAULT_KNOWLEDGE_BASE.cerimonialSubtypesConfig[subtype];

    onUpdateKnowledgeBase({
      ...knowledgeBase,
      cerimonialSubtypesConfig: {
        ...(knowledgeBase.cerimonialSubtypesConfig ||
          DEFAULT_KNOWLEDGE_BASE.cerimonialSubtypesConfig),
        [subtype]: {
          ...current,
          [field]: value,
        },
      },
    });
    triggerSaved();
  };

  const handleAddReferenceFiles = async (
    files: FileList | null,
    target: FormatType
  ) => {
    if (!files || files.length === 0) return;
    setFileError(null);
    const newFiles: UploadedReferenceFile[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      let extractedText = '';
      const lower = file.name.toLowerCase();

      try {
        if (lower.endsWith('.txt') || lower.endsWith('.md')) {
          extractedText = await readFileAsText(file);
        } else if (file.type === 'application/pdf' || lower.endsWith('.pdf')) {
          const res = await extractTextFromPdf(file);
          extractedText = res.text;
        } else if (lower.endsWith('.docx')) {
          extractedText = await extractTextFromDocx(file);
        }
      } catch (err) {
        console.error('Erro ao ler arquivo de referência:', err);
      }

      if (!extractedText.trim()) {
        setFileError(
          `Não foi possível extrair texto de "${file.name}". Verifique se o arquivo não é uma imagem escaneada.`
        );
        continue;
      }

      newFiles.push({
        id: `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        name: file.name,
        size: file.size,
        mimeType: file.type || 'text/plain',
        extractedText,
        uploadedAt: new Date().toLocaleDateString('pt-BR'),
      });
    }

    if (newFiles.length === 0) return;

    const prevFiles = knowledgeBase[target].referenceFiles || [];
    onUpdateKnowledgeBase({
      ...knowledgeBase,
      [target]: {
        ...knowledgeBase[target],
        referenceFiles: [...prevFiles, ...newFiles],
      },
    });
    onAuditLog?.(
      'Edição Manual na Base de Conhecimento',
      `Arquivo(s) modelo anexado(s) em "${target}": ${newFiles.map((f) => f.name).join(', ')}.`,
      'base_usuarios'
    );
    triggerSaved();
  };

  const handleRemoveReferenceFile = (fileId: string, target: FormatType) => {
    const prevFiles = knowledgeBase[target].referenceFiles || [];
    const removed = prevFiles.find((f) => f.id === fileId);
    onUpdateKnowledgeBase({
      ...knowledgeBase,
      [target]: {
        ...knowledgeBase[target],
        referenceFiles: prevFiles.filter((f) => f.id !== fileId),
      },
    });
    if (removed) {
      onAuditLog?.(
        'Exclusão de Arquivo Modelo na Base',
        `Arquivo "${removed.name}" removido de "${target}".`,
        'exclusoes'
      );
    }
    triggerSaved();
  };

  // =========================================================================
  // BLOCO 3 HANDLERS: Bases Compartilhadas (Autoridades CRSC, Externas, Legislação)
  // =========================================================================
  const handleAddAuthority = (group: 'crsc' | 'oficial', e: React.FormEvent) => {
    e.preventDefault();
    const rawName = group === 'crsc' ? newCrscName.trim() : newExtName.trim();
    const rawRole = group === 'crsc' ? newCrscRole.trim() : newExtRole.trim();

    if (!rawName && !rawRole) {
      setAuthError('Informe pelo menos o Cargo/Departamento ou o Nome da autoridade.');
      return;
    }

    const entry: AuthorityEntry = {
      id: `${group}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: rawName,
      role: rawRole,
    };

    if (group === 'crsc') {
      onUpdateKnowledgeBase({
        ...knowledgeBase,
        autoridades_crsc: serializeAuthorityEntries([...crscAuthorities, entry]),
      });
      setNewCrscName('');
      setNewCrscRole('');
    } else {
      onUpdateKnowledgeBase({
        ...knowledgeBase,
        autoridades_oficial: serializeAuthorityEntries([...externalAuthorities, entry]),
      });
      setNewExtName('');
      setNewExtRole('');
    }
    onAuditLog?.(
      'Edição Manual na Base de Conhecimento',
      `Autoridade adicionada em "${group === 'crsc' ? 'Autoridades da CRSC' : 'Autoridades Externas'}": ${rawName || rawRole}${rawName && rawRole ? ` (${rawRole})` : ''}.`,
      'base_usuarios'
    );
    setAuthError(null);
    triggerSaved();
  };

  const handleSaveAuthorityEdit = (group: 'crsc' | 'oficial', id: string) => {
    const cleanName = editAuthName.trim();
    const cleanRole = editAuthRole.trim();
    if (!cleanName && !cleanRole) {
      setAuthError('Nome e Cargo não podem ficar ambos vazios.');
      return;
    }

    const source = group === 'crsc' ? crscAuthorities : externalAuthorities;
    const updated = source.map((item) =>
      item.id === id ? { ...item, name: cleanName, role: cleanRole } : item
    );

    if (group === 'crsc') {
      onUpdateKnowledgeBase({
        ...knowledgeBase,
        autoridades_crsc: serializeAuthorityEntries(updated),
      });
    } else {
      onUpdateKnowledgeBase({
        ...knowledgeBase,
        autoridades_oficial: serializeAuthorityEntries(updated),
      });
    }
    onAuditLog?.(
      'Edição Manual na Base de Conhecimento',
      `Autoridade atualizada em "${group === 'crsc' ? 'Autoridades da CRSC' : 'Autoridades Externas'}": ${cleanName || cleanRole}${cleanName && cleanRole ? ` (${cleanRole})` : ''}.`,
      'base_usuarios'
    );
    setEditingAuthId(null);
    setAuthError(null);
    triggerSaved();
  };

  const handleRemoveAuthority = (group: 'crsc' | 'oficial', id: string) => {
    if (editingAuthId === id) {
      setEditingAuthId(null);
    }
    const source = group === 'crsc' ? crscAuthorities : externalAuthorities;
    const removed = source.find((item) => item.id === id);
    if (group === 'crsc') {
      onUpdateKnowledgeBase({
        ...knowledgeBase,
        autoridades_crsc: serializeAuthorityEntries(
          crscAuthorities.filter((item) => item.id !== id)
        ),
      });
    } else {
      onUpdateKnowledgeBase({
        ...knowledgeBase,
        autoridades_oficial: serializeAuthorityEntries(
          externalAuthorities.filter((item) => item.id !== id)
        ),
      });
    }
    if (removed) {
      onAuditLog?.(
        'Exclusão de Autoridade na Base',
        `Autoridade removida de "${group === 'crsc' ? 'Autoridades da CRSC' : 'Autoridades Externas'}": ${removed.name || removed.role}.`,
        'exclusoes'
      );
    }
    triggerSaved();
  };

  const handleLegislacaoGeralChange = (value: string) => {
    onUpdateKnowledgeBase({
      ...knowledgeBase,
      legislacao_geral: value,
      noticia: { ...knowledgeBase.noticia, legislation: value },
      release: { ...knowledgeBase.release, legislation: value },
      cerimonial: { ...knowledgeBase.cerimonial, legislation: value },
    });
    triggerSaved();
  };

  // Resolve values for Block 2 active tab
  const block2Fields = useMemo(() => {
    if (activeBlock2Tab === 'artes') {
      return {
        manual: knowledgeBase.arte_manual ?? '',
        formatacao: knowledgeBase.arte_formatacao ?? knowledgeBase.arte_decretos ?? '',
        exemplos: knowledgeBase.arte_exemplos ?? '',
        manualKey: 'arte_manual',
        formatacaoKey: 'arte_formatacao',
        exemplosKey: 'arte_exemplos',
        manualTitle: '1. Manual Específico de Redação / Criação',
        manualDesc:
          'Paleta institucional de apoio, famílias tipográficas sugeridas, proibições de clichês punitivos e estilo de textos em peças gráficas.',
        formatacaoTitle: '2. Formatação Padrão do Documento',
        formatacaoDesc:
          'Régua de assinaturas e hierarquia de brasões (Governo SP, SAP, Polícia Penal, CRSC e parceiros), sangrias, CMYK/RGB e dimensões em pixels.',
        exemplosTitle: '3. Exemplos de Referência',
        exemplosDesc:
          'Modelos aprovados de cartolas, headlines curtas, blocos de serviço e legendas institucionais para Instagram.',
        referenceFiles: [] as UploadedReferenceFile[],
      };
    }

    if (activeBlock2Tab === 'noticia') {
      return {
        manual: knowledgeBase.noticia_manual ?? knowledgeBase.noticia.rules ?? '',
        formatacao:
          knowledgeBase.noticia_formatacao ?? knowledgeBase.noticia.formatting ?? '',
        exemplos: knowledgeBase.noticia_exemplos ?? knowledgeBase.noticia.examples ?? '',
        manualKey: 'noticia_manual',
        formatacaoKey: 'noticia_formatacao',
        exemplosKey: 'noticia_exemplos',
        manualTitle: '1. Manual Específico de Redação / Criação',
        manualDesc:
          'Regras de lide jornalístico, pirâmide invertida, atribuição de falas e construção contextualizada de legendas de fotos.',
        formatacaoTitle: '2. Formatação Padrão do Documento',
        formatacaoDesc:
          'Padrão imprensa Word (.docx): Arial 12pt justificado (1.15), título # em 14pt negrito, linha-fina em itálico, assinatura e quebras de linha simples.',
        exemplosTitle: '3. Exemplos de Referência',
        exemplosDesc:
          'Matérias institucionais aprovadas para a IA espelhar estrutura, ritmo e tom jornalístico da CRSC.',
        referenceFiles: knowledgeBase.noticia.referenceFiles || [],
      };
    }

    if (activeBlock2Tab === 'release') {
      return {
        manual: knowledgeBase.release_manual ?? knowledgeBase.release.rules ?? '',
        formatacao:
          knowledgeBase.release_formatacao ?? knowledgeBase.release.formatting ?? '',
        exemplos: knowledgeBase.release_exemplos ?? knowledgeBase.release.examples ?? '',
        manualKey: 'release_manual',
        formatacaoKey: 'release_formatacao',
        exemplosKey: 'release_exemplos',
        manualTitle: '1. Manual Específico de Redação / Criação',
        manualDesc:
          'Critérios de sugestão de pauta para redações, gancho de interesse público, tópicos de destaque e bloco de Serviço à Imprensa.',
        formatacaoTitle: '2. Formatação Padrão do Documento',
        formatacaoDesc:
          'Padrão imprensa Word (.docx): Arial 12pt justificado (1.15), título # em 14pt negrito, linha-fina em itálico, intertítulos e assinatura final.',
        exemplosTitle: '3. Exemplos de Referência',
        exemplosDesc:
          'Releases aprovados como referência estrutural para envio a jornais, portais, rádios e emissoras de TV.',
        referenceFiles: knowledgeBase.release.referenceFiles || [],
      };
    }

    return {
      manual: knowledgeBase.cerimonial_manual ?? knowledgeBase.cerimonial.rules ?? '',
      formatacao:
        knowledgeBase.cerimonial_formatacao ?? knowledgeBase.cerimonial.formatting ?? '',
      exemplos:
        knowledgeBase.cerimonial_exemplos ?? knowledgeBase.cerimonial.examples ?? '',
      manualKey: 'cerimonial_manual',
      formatacaoKey: 'cerimonial_formatacao',
      exemplosKey: 'cerimonial_exemplos',
      manualTitle: '1. Manual Específico de Redação / Criação',
      manualDesc:
        'Sequência ritualística oficial (abertura, dispositivo de honra, Hino Nacional, pronunciamentos em ordem crescente e atos solenes).',
      formatacaoTitle: '2. Formatação Padrão do Documento',
      formatacaoDesc:
        'Padrão púlpito Word (.docx): cabeçalho 18/14/12pt, locução Arial 16pt (1.5), MC: em azul, rubricas [CAIXA ALTA] em vermelho 10pt itálico e 2 linhas em branco entre autoridades.',
      exemplosTitle: '3. Exemplos de Referência',
      exemplosDesc:
        'Roteiros de Mestre de Cerimônias aprovados para solenidades, formaturas, jornadas e inaugurações.',
      referenceFiles: knowledgeBase.cerimonial.referenceFiles || [],
    };
  }, [activeBlock2Tab, knowledgeBase]);

  const activeCerimonialSubtypeCfg =
    knowledgeBase.cerimonialSubtypesConfig?.[activeCerimonialSubtype] ||
    DEFAULT_KNOWLEDGE_BASE.cerimonialSubtypesConfig[activeCerimonialSubtype];

  const renderAuthorityManager = (
    group: 'crsc' | 'oficial',
    entries: AuthorityEntry[],
    newName: string,
    setNewName: (v: string) => void,
    newRole: string,
    setNewRole: (v: string) => void
  ) => (
    <div className="space-y-4">
      <form
        onSubmit={(e) => handleAddAuthority(group, e)}
        className="p-4 rounded-lg bg-[#F8F7F6] border border-[#E7E5E4] space-y-2.5"
      >
        <div className="text-xs font-semibold text-[#1C1917]">
          {group === 'crsc'
            ? 'Adicionar Autoridade da CRSC (integrado ao seletor do Cerimonial)'
            : 'Adicionar Autoridade Externa — PPESP, SAP e Órgãos (integrado ao seletor do Cerimonial)'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nome completo do titular (opcional)"
            className="sm:col-span-5 px-3 py-2 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
          />
          <input
            type="text"
            value={newRole}
            onChange={(e) => setNewRole(e.target.value)}
            placeholder={
              group === 'crsc'
                ? 'Cargo / Departamento na CRSC'
                : 'Cargo / Órgão (PPESP, SAP, Prefeitura, VEC...)'
            }
            className="sm:col-span-5 px-3 py-2 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
          />
          <button
            type="submit"
            className="sm:col-span-2 px-3 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
            <span>Adicionar</span>
          </button>
        </div>
        {authError && <p className="text-[11px] font-medium text-[#991B1B]">{authError}</p>}
      </form>

      {entries.length === 0 ? (
        <div className="p-5 text-center rounded-lg border border-dashed border-[#E7E5E4] bg-[#F8F7F6]/40 text-xs text-[#57534E]">
          Nenhuma autoridade cadastrada nesta lista. Utilize os campos acima para incluir titulares e cargos oficiais.
        </div>
      ) : (
        <div className="divide-y divide-[#E7E5E4] border border-[#E7E5E4] rounded-lg bg-white">
          {entries.map((item) => {
            const isEditing = editingAuthId === item.id;
            const cleanName = item.name.trim();
            const cleanRole = item.role.trim();

            return (
              <div
                key={item.id}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                {isEditing ? (
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={editAuthName}
                      onChange={(e) => setEditAuthName(e.target.value)}
                      placeholder="Nome completo (opcional)"
                      className="px-2.5 py-1.5 text-xs text-[#1C1917] bg-[#F8F7F6] border border-[#854D0E] rounded-md focus:outline-none"
                    />
                    <input
                      type="text"
                      value={editAuthRole}
                      onChange={(e) => setEditAuthRole(e.target.value)}
                      placeholder="Cargo / Órgão ou Departamento"
                      className="px-2.5 py-1.5 text-xs text-[#1C1917] bg-[#F8F7F6] border border-[#854D0E] rounded-md focus:outline-none"
                    />
                  </div>
                ) : (
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[#1C1917] truncate">
                      {cleanName || cleanRole}
                    </div>
                    {cleanName && cleanRole && (
                      <div className="text-[11px] text-[#57534E] truncate mt-0.5">
                        {cleanRole}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                  {isEditing ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSaveAuthorityEdit(group, item.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white cursor-pointer"
                      >
                        <Check className="w-3 h-3" strokeWidth={2.25} />
                        <span>Salvar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAuthId(null);
                          setAuthError(null);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-medium bg-white hover:bg-[#F8F7F6] text-[#57534E] border border-[#E7E5E4] cursor-pointer"
                      >
                        <span>Cancelar</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAuthId(item.id);
                          setEditAuthName(item.name);
                          setEditAuthRole(item.role);
                          setAuthError(null);
                        }}
                        className="p-1.5 rounded-md text-[#57534E] hover:text-[#4C1D24] hover:bg-[#F8F7F6] border border-transparent hover:border-[#E7E5E4] cursor-pointer"
                        aria-label={`Editar ${item.role || item.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveAuthority(group, item.id)}
                        className="p-1.5 rounded-md text-[#57534E] hover:text-[#991B1B] hover:bg-red-50 border border-transparent hover:border-red-200 cursor-pointer"
                        aria-label={`Remover ${item.role || item.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-8">
      {/* Top Bar: Hierarchical Overview & Auto-Save / Sync Controls */}
      <div className="bg-white rounded-xl border border-[#E7E5E4] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#4C1D24]/10 text-[#4C1D24] flex items-center justify-center shrink-0 mt-0.5">
            <Layers className="w-4 h-4" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[#1C1917] tracking-tight">
              Base de Conhecimento Institucional
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5">
              Ordem obrigatória de consulta pela IA: Camada 1 (Manual Geral) · Camada 2 (Especialidade do Formato) · Camada 3 (Bases Compartilhadas).
            </p>
            {knowledgeBase.criadoPor && (
              <p className="text-[11px] text-[#57534E] mt-1">
                Última alteração por:{' '}
                <span className="font-medium text-[#1C1917]">
                  {extractFirstNameLabel(knowledgeBase.criadoPor)}
                </span>
                {knowledgeBase.dataHoraAcao ? ` · ${knowledgeBase.dataHoraAcao}` : ''}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
          <div className="flex items-center gap-1.5 text-xs text-[#57534E] whitespace-nowrap">
            <Check
              className={`w-3.5 h-3.5 transition-opacity ${
                savedIndicator ? 'text-[#854D0E] opacity-100' : 'text-[#57534E] opacity-60'
              }`}
              strokeWidth={1.75}
            />
            <span className={savedIndicator ? 'text-[#1C1917] font-medium' : ''}>
              {savedIndicator ? 'Salvo' : 'Salvo automaticamente'}
            </span>
          </div>

          {hasAppsScriptUrl && onSyncConfigToSheets && (
            <button
              type="button"
              onClick={onSyncConfigToSheets}
              disabled={!isCloudLoaded || isSyncingSheets}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-[#F8F7F6] text-[#4C1D24] border border-[#854D0E] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isSyncingSheets ? 'animate-spin' : ''}`}
                strokeWidth={1.75}
              />
              <span>
                {!isCloudLoaded ? 'Aguardando nuvem...' : 'Forçar Sincronização'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Discreet Alert Banner for Admin / Master when rule suggestions await authorization */}
      {userIsAdmin && pendingRuleSuggestions.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-[#854D0E] shrink-0" strokeWidth={1.75} />
            <span>
              Há <strong>{pendingRuleSuggestions.length}</strong>{' '}
              {pendingRuleSuggestions.length === 1
                ? 'sugestão de atualização na Base de Conhecimento aguardando sua autorização.'
                : 'sugestões de atualização na Base de Conhecimento aguardando sua autorização.'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveMainTab('incorporar_ia')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Revisar Sugestões</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>
      )}

      {fileError && (
        <div className="p-3.5 rounded-xl border border-red-200 bg-red-50 text-xs text-[#991B1B] flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>{fileError}</span>
        </div>
      )}

      {/* 4 Top-Level Main Tabs */}
      <nav
        aria-label="Blocos principais da Base de Conhecimento"
        className="bg-white rounded-xl border border-[#E7E5E4] p-1.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5"
      >
        {MAIN_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeMainTab === tab.id;
          const showBadge =
            tab.id === 'incorporar_ia' && userIsAdmin && pendingRuleSuggestions.length > 0;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveMainTab(tab.id)}
              className={`inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[#4C1D24] text-white'
                  : 'text-[#57534E] hover:bg-[#F8F7F6] hover:text-[#1C1917]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span className="truncate">{tab.label}</span>
              {showBadge && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold font-mono tabular-nums bg-amber-400 text-[#1C1917] shrink-0">
                  {pendingRuleSuggestions.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* =====================================================================
          ABA 1: MANUAL GERAL DE REDAÇÃO INSTITUCIONAL (REGRAS GLOBAIS)
          ===================================================================== */}
      {activeMainTab === 'manual_geral' && (
        <section className="bg-white rounded-xl border border-[#E7E5E4] overflow-hidden">
          <div className="px-6 py-4 bg-[#FBF7EE]/60 border-b border-[#E7E5E4] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-3">
              <BookOpen className="w-4 h-4 text-[#4C1D24] shrink-0 mt-1" strokeWidth={1.75} />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold text-[#854D0E]">
                    Camada 1 · Base Global
                  </span>
                  <span className="text-[#57534E] text-xs" aria-hidden="true">
                    /
                  </span>
                  <span className="text-[11px] font-mono text-[#57534E]">
                    chave: manual_geral
                  </span>
                </div>
                <h3 className="text-base font-semibold text-[#1C1917] mt-0.5">
                  Manual Geral de Redação Institucional
                </h3>
                <p className="text-xs text-[#57534E] mt-1 leading-relaxed">
                  Diretrizes aplicadas automaticamente a todos os módulos (tom de voz institucional, impessoalidade, regras de LGPD, Lei de Execução Penal e estrutura administrativa da CRSC).
                </p>
              </div>
            </div>
          </div>

          <div className="p-6">
            <textarea
              id="manual-geral-textarea"
              rows={14}
              value={manualGeralValue}
              onFocus={(e) => handleTrackFocus('manual_geral', e.target.value)}
              onBlur={(e) =>
                handleTrackBlur('manual_geral', 'Manual Geral de Redação Institucional', e.target.value)
              }
              onChange={(e) => handleManualGeralChange(e.target.value)}
              placeholder="Registre aqui as diretrizes globais da CRSC e da Ecom (tom de voz, impessoalidade, sigilo LEP/LGPD, vocabulário institucional e regras válidas para todos os formatos)..."
              className="w-full p-4 text-xs font-mono text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed resize-y"
            />
          </div>
        </section>
      )}

      {/* =====================================================================
          ABA 2: MANUAIS ESPECÍFICOS E FORMATAÇÃO PADRÃO (SUB-ABAS POR FORMATO)
          ===================================================================== */}
      {activeMainTab === 'manuais_especificos' && (
        <section className="bg-white rounded-xl border border-[#E7E5E4] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E7E5E4] flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#F8F7F6]/50">
            <div className="flex items-start gap-3">
              <LayoutTemplate className="w-4 h-4 text-[#4C1D24] shrink-0 mt-1" strokeWidth={1.75} />
              <div>
                <div className="text-[11px] font-semibold text-[#854D0E]">
                  Camada 2 · Especialidade por Formato
                </div>
                <h3 className="text-base font-semibold text-[#1C1917] mt-0.5">
                  Manuais Específicos e Formatação Padrão
                </h3>
                <p className="text-xs text-[#57534E] mt-0.5">
                  A IA consulta apenas os manuais, padrões visuais e exemplos do(s) formato(s) selecionado(s) na entrega.
                </p>
              </div>
            </div>

          {/* Segmented Tabs for Notícias, Releases, Cerimonial, Artes / Design */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F8F7F6] rounded-lg border border-[#E7E5E4] self-start lg:self-center">
            {BLOCK2_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeBlock2Tab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveBlock2Tab(tab.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#4C1D24] text-white'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-6 space-y-6 divide-y divide-[#E7E5E4]">
          {/* Campo 1: Manual Específico de Redação / Criação */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <label
                  htmlFor="block2-manual-textarea"
                  className="text-sm font-semibold text-[#1C1917] block"
                >
                  {block2Fields.manualTitle}
                </label>
                <p className="text-xs text-[#57534E] mt-0.5">{block2Fields.manualDesc}</p>
              </div>
              <span className="text-[11px] font-mono text-[#57534E] shrink-0">
                chave: {block2Fields.manualKey}
              </span>
            </div>
            <textarea
              id="block2-manual-textarea"
              rows={8}
              value={block2Fields.manual}
              onFocus={(e) => handleTrackFocus(block2Fields.manualKey, e.target.value)}
              onBlur={(e) =>
                handleTrackBlur(
                  block2Fields.manualKey,
                  `${activeBlock2Tab} · ${block2Fields.manualTitle}`,
                  e.target.value
                )
              }
              onChange={(e) =>
                handleFormatTripletChange(activeBlock2Tab, 'manual', e.target.value)
              }
              placeholder="Descreva as regras de estilo, estrutura, lide e abordagem próprias deste formato..."
              className="w-full p-3.5 text-xs font-mono text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed resize-y"
            />
          </div>

          {/* Campo 2: Formatação Padrão do Documento */}
          <div className="pt-6 space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <label
                  htmlFor="block2-formatacao-textarea"
                  className="text-sm font-semibold text-[#1C1917] block"
                >
                  {block2Fields.formatacaoTitle}
                </label>
                <p className="text-xs text-[#57534E] mt-0.5">{block2Fields.formatacaoDesc}</p>
              </div>
              <span className="text-[11px] font-mono text-[#57534E] shrink-0">
                chave: {block2Fields.formatacaoKey}
              </span>
            </div>
            <textarea
              id="block2-formatacao-textarea"
              rows={8}
              value={block2Fields.formatacao}
              onFocus={(e) => handleTrackFocus(block2Fields.formatacaoKey, e.target.value)}
              onBlur={(e) =>
                handleTrackBlur(
                  block2Fields.formatacaoKey,
                  `${activeBlock2Tab} · ${block2Fields.formatacaoTitle}`,
                  e.target.value
                )
              }
              onChange={(e) =>
                handleFormatTripletChange(activeBlock2Tab, 'formatacao', e.target.value)
              }
              placeholder="Defina as regras visuais, hierarquia de títulos, fontes, espaçamentos, rubricas e estrutura de saída..."
              className="w-full p-3.5 text-xs font-mono text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed resize-y"
            />
          </div>

          {/* Campo 3: Exemplos de Referência */}
          <div className="pt-6 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-baseline gap-2">
                  <label
                    htmlFor="block2-exemplos-textarea"
                    className="text-sm font-semibold text-[#1C1917]"
                  >
                    {block2Fields.exemplosTitle}
                  </label>
                  <span className="text-[11px] font-mono text-[#57534E]">
                    chave: {block2Fields.exemplosKey}
                  </span>
                </div>
                <p className="text-xs text-[#57534E] mt-0.5">{block2Fields.exemplosDesc}</p>
              </div>

              {activeBlock2Tab !== 'artes' && (
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#4C1D24] bg-white hover:bg-[#F8F7F6] border border-[#854D0E] transition-colors cursor-pointer shrink-0 self-start sm:self-auto whitespace-nowrap">
                  <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Anexar Arquivo Modelo (.pdf, .docx, .txt)</span>
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt,.md"
                    multiple
                    onChange={(e) =>
                      handleAddReferenceFiles(e.target.files, activeBlock2Tab)
                    }
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {activeBlock2Tab !== 'artes' && block2Fields.referenceFiles.length > 0 && (
              <div className="divide-y divide-[#E7E5E4] border border-[#E7E5E4] rounded-lg bg-[#F8F7F6]/50">
                {block2Fields.referenceFiles.map((f) => (
                  <div
                    key={f.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-[#854D0E] shrink-0" strokeWidth={1.75} />
                      <span className="font-medium text-[#1C1917] truncate">{f.name}</span>
                      <span className="inline-flex items-center gap-1 text-[#57534E] font-mono tabular-nums shrink-0">
                        <span>{(f.size / 1024).toFixed(1)} KB ·</span>
                        <Calendar size={14} className="text-[#854D0E] shrink-0" strokeWidth={1.75} />
                        <span>{f.uploadedAt}</span>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveReferenceFile(f.id, activeBlock2Tab)}
                      className="p-1 text-[#57534E] hover:text-[#991B1B] cursor-pointer"
                      aria-label="Remover arquivo de referência"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <textarea
              id="block2-exemplos-textarea"
              rows={10}
              value={block2Fields.exemplos}
              onFocus={(e) => handleTrackFocus(block2Fields.exemplosKey, e.target.value)}
              onBlur={(e) =>
                handleTrackBlur(
                  block2Fields.exemplosKey,
                  `${activeBlock2Tab} · ${block2Fields.exemplosTitle}`,
                  e.target.value
                )
              }
              onChange={(e) =>
                handleFormatTripletChange(activeBlock2Tab, 'exemplos', e.target.value)
              }
              placeholder="Cole aqui modelos aprovados de referência para a IA seguir..."
              className="w-full p-3.5 text-xs font-mono text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed resize-y"
            />
          </div>

          {/* Optional Collapsible: Protocolos Complementares por Modalidade de Cerimonial */}
          {activeBlock2Tab === 'cerimonial' && (
            <div className="pt-5">
              <button
                type="button"
                onClick={() => setShowCerimonialSubtypes((prev) => !prev)}
                className="w-full px-4 py-3 rounded-lg bg-[#F8F7F6] border border-[#E7E5E4] flex items-center justify-between text-xs font-semibold text-[#1C1917] hover:border-[#854D0E] transition-colors cursor-pointer"
              >
                <span>
                  Protocolos Complementares por Modalidade de Solenidade (Opcional)
                </span>
                {showCerimonialSubtypes ? (
                  <ChevronUp className="w-4 h-4 text-[#57534E]" strokeWidth={1.75} />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#57534E]" strokeWidth={1.75} />
                )}
              </button>

              {showCerimonialSubtypes && (
                <div className="mt-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                    {CERIMONIAL_SUBTYPES.map((sub) => {
                      const isSelected = activeCerimonialSubtype === sub.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => setActiveCerimonialSubtype(sub.id)}
                          className={`p-2.5 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#4C1D24] text-white border-[#4C1D24] font-semibold'
                              : 'bg-[#F8F7F6] text-[#1C1917] border-[#E7E5E4] hover:border-[#854D0E]'
                          }`}
                        >
                          <div className="truncate">{sub.title}</div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="text-xs font-semibold text-[#1C1917] block mb-1.5">
                        Regras Complementares — {activeCerimonialSubtypeCfg.title}
                      </label>
                      <textarea
                        rows={5}
                        value={activeCerimonialSubtypeCfg.rules}
                        onChange={(e) =>
                          handleCerimonialSubtypeFieldChange(
                            activeCerimonialSubtype,
                            'rules',
                            e.target.value
                          )
                        }
                        className="w-full p-3 text-xs font-mono text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#1C1917] block mb-1.5">
                        Roteiro Modelo — {activeCerimonialSubtypeCfg.title}
                      </label>
                      <textarea
                        rows={7}
                        value={activeCerimonialSubtypeCfg.examples}
                        onChange={(e) =>
                          handleCerimonialSubtypeFieldChange(
                            activeCerimonialSubtype,
                            'examples',
                            e.target.value
                          )
                        }
                        className="w-full p-3 text-xs font-mono text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        </section>
      )}

      {/* =====================================================================
          ABA 3: BASES COMPARTILHADAS (CONSULTA TRANSVERSAL)
          ===================================================================== */}
      {activeMainTab === 'bases_compartilhadas' && (
        <section className="bg-white rounded-xl border border-[#E7E5E4] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E7E5E4] flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#F8F7F6]/50">
            <div className="flex items-start gap-3">
              <Users className="w-4 h-4 text-[#4C1D24] shrink-0 mt-1" strokeWidth={1.75} />
              <div>
                <div className="text-[11px] font-semibold text-[#854D0E]">
                  Camada 3 · Consulta Transversal Oficial
                </div>
                <h3 className="text-base font-semibold text-[#1C1917] mt-0.5">
                  Bases Compartilhadas
                </h3>
                <p className="text-xs text-[#57534E] mt-0.5">
                  Fonte oficial de consulta pela IA (nunca inventa nomes, cargos ou normas ausentes) e integrada ao seletor do Cerimonial.
                </p>
              </div>
            </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F8F7F6] rounded-lg border border-[#E7E5E4] self-start lg:self-center">
            {BLOCK3_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeBlock3Tab === tab.id;
              const count =
                tab.id === 'autoridades_crsc'
                  ? crscAuthorities.length
                  : tab.id === 'autoridades_externas'
                  ? externalAuthorities.length
                  : null;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveBlock3Tab(tab.id);
                    setEditingAuthId(null);
                    setAuthError(null);
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#4C1D24] text-white'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{tab.label}</span>
                  {count !== null && (
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        isActive ? 'text-white/80' : 'text-[#854D0E]'
                      }`}
                    >
                      ({count})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-6">
          {activeBlock3Tab === 'autoridades_crsc' && (
            <div className="space-y-6">
              {/* Quadro Estruturado: autoridades_crsc */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-[#1C1917]">
                      Quadro de Autoridades da CRSC
                    </h4>
                    <p className="text-xs text-[#57534E] mt-0.5">
                      Titulares da Coordenadoria e departamentos. As alterações refletem imediatamente no seletor de Autoridades do Cerimonial.
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-[#57534E]">
                    chave: autoridades_crsc
                  </span>
                </div>

                {renderAuthorityManager(
                  'crsc',
                  crscAuthorities,
                  newCrscName,
                  setNewCrscName,
                  newCrscRole,
                  setNewCrscRole
                )}
              </div>

              {/* Organograma e Estrutura Administrativa: organograma_crsc */}
              <div className="pt-5 border-t border-[#E7E5E4] space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <label
                      htmlFor="organograma-crsc-textarea"
                      className="text-sm font-semibold text-[#1C1917] block"
                    >
                      Estrutura Administrativa e Organograma da CRSC
                    </label>
                    <p className="text-xs text-[#57534E] mt-0.5">
                      Hierarquia interna, departamentos, siglas oficiais e vinculações organizacionais da Coordenadoria.
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-[#57534E]">
                    chave: organograma_crsc
                  </span>
                </div>
                <textarea
                  id="organograma-crsc-textarea"
                  rows={6}
                  value={knowledgeBase.organograma_crsc || ''}
                  onChange={(e) => {
                    onUpdateKnowledgeBase({
                      ...knowledgeBase,
                      organograma_crsc: e.target.value,
                    });
                    triggerSaved();
                  }}
                  placeholder="Descreva aqui a estrutura administrativa atual da CRSC, diretorias, núcleos, siglas oficiais e hierarquia..."
                  className="w-full p-3.5 text-xs font-mono text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed resize-y"
                />
              </div>
            </div>
          )}

          {activeBlock3Tab === 'autoridades_externas' && (
            <div className="space-y-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-[#1C1917]">
                      Autoridades Externas (PPESP, SAP e Órgãos)
                    </h4>
                    <p className="text-xs text-[#57534E] mt-0.5">
                      Cargos e titulares externos (Polícia Penal, SAP, Judiciário, Prefeituras, Ministérios e parceiros), integrados ao seletor do Cerimonial.
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-[#57534E]">
                    chave: autoridades_oficial
                  </span>
                </div>

                {renderAuthorityManager(
                  'oficial',
                  externalAuthorities,
                  newExtName,
                  setNewExtName,
                  newExtRole,
                  setNewExtRole
                )}
              </div>

              <div className="pt-5 border-t border-[#E7E5E4] space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <label
                      htmlFor="autoridades-externas-notas-textarea"
                      className="text-sm font-semibold text-[#1C1917] block"
                    >
                      Notas Complementares de Órgãos e Titulares Externos (Opcional)
                    </label>
                    <p className="text-xs text-[#57534E] mt-0.5">
                      Observações sobre tratamentos protocolares, secretarias ou órgãos parceiros frequentes.
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-[#57534E]">
                    chave: authoritiesOfficial
                  </span>
                </div>
                <textarea
                  id="autoridades-externas-notas-textarea"
                  rows={5}
                  value={knowledgeBase.authoritiesOfficial || ''}
                  onChange={(e) => {
                    onUpdateKnowledgeBase({
                      ...knowledgeBase,
                      authoritiesOfficial: e.target.value,
                    });
                    triggerSaved();
                  }}
                  placeholder="Opcional: registre observações complementares sobre autoridades da PPESP, SAP, Poder Judiciário ou Prefeituras..."
                  className="w-full p-3.5 text-xs font-mono text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed resize-y"
                />
              </div>
            </div>
          )}

          {activeBlock3Tab === 'legislacao' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <label
                    htmlFor="legislacao-geral-textarea"
                    className="text-sm font-semibold text-[#1C1917] block"
                  >
                    Legislação e Normas
                  </label>
                  <p className="text-xs text-[#57534E] mt-0.5">
                    Decretos de precedência, leis (LEP, LGPD, LAI, Símbolos Nacionais), resoluções e normas de cerimonial e comunicação pública consultadas pela IA.
                  </p>
                </div>
                <span className="text-[11px] font-mono text-[#57534E]">
                  chave: legislacao_geral
                </span>
              </div>
              <textarea
                id="legislacao-geral-textarea"
                rows={14}
                value={knowledgeBase.legislacao_geral ?? ''}
                onFocus={(e) => handleTrackFocus('legislacao_geral', e.target.value)}
                onBlur={(e) =>
                  handleTrackBlur('legislacao_geral', 'Legislação e Normas', e.target.value)
                }
                onChange={(e) => handleLegislacaoGeralChange(e.target.value)}
                placeholder="Cole aqui decretos de precedência, artigos da LEP, LGPD, resoluções da SAP/CRSC e normas de cerimonial público..."
                className="w-full p-4 text-xs font-mono text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed resize-y"
              />
            </div>
          )}
        </div>
      </section>
      )}

      {/* =====================================================================
          ABA 4: CURADORIA INTELIGENTE ("INCORPORAR REGRA COM IA")
          ===================================================================== */}
      {activeMainTab === 'incorporar_ia' && (
        <div className="space-y-6">
          <section className="bg-white rounded-xl border border-[#E7E5E4] overflow-hidden">
            <div className="px-6 py-4 bg-[#FBF7EE]/60 border-b border-[#E7E5E4] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-start gap-3">
                <Sparkles className="w-4 h-4 text-[#4C1D24] shrink-0 mt-1" strokeWidth={1.75} />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-[#854D0E]">
                      Curadoria Inteligente
                    </span>
                    <span className="text-[#57534E] text-xs" aria-hidden="true">
                      /
                    </span>
                    <span className="text-[11px] font-mono text-[#57534E]">
                      Gemini 3.5 Flash-Lite
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-[#1C1917] mt-0.5">
                    Incorporar Regra com IA
                  </h3>
                  <p className="text-xs text-[#57534E] mt-1 leading-relaxed">
                    Descreva em linguagem natural uma nova regra, correção de nomenclatura, norma legal ou detalhe de formatação. A IA identifica o campo correto e redige o texto pronto para ser anexado sem apagar o conteúdo anterior.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#57534E] whitespace-nowrap shrink-0">
                <Cpu className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
                <span>{userIsAdmin ? 'Gravação direta (Admin/Master)' : 'Envio para validação'}</span>
              </span>
            </div>

            <div className="p-6 space-y-4">
              <div className="space-y-2">
                <label
                  htmlFor="kb-ai-rule-input"
                  className="text-xs font-semibold text-[#1C1917] block"
                >
                  Descreva a regra, correção ou atualização desejada
                </label>
                <textarea
                  id="kb-ai-rule-input"
                  rows={6}
                  value={ruleRawInput}
                  onChange={(e) => {
                    setRuleRawInput(e.target.value);
                    if (ruleAiError) setRuleAiError(null);
                  }}
                  placeholder="Exemplo: A partir de agora, em todas as notícias, ao citar o programa de qualificação profissional, usar sempre o nome oficial completo na primeira menção e evitar siglas isoladas. Também nunca usar o termo 'detento' em legendas de fotos."
                  className="w-full p-4 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed resize-y"
                />
              </div>

              {ruleAiError && (
                <div className="p-3.5 rounded-xl border border-red-200 bg-red-50 text-xs text-[#991B1B] flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                  <div className="space-y-1">
                    <p className="leading-relaxed">{ruleAiError}</p>
                    {(ruleAiError.includes('chave') || ruleAiError.includes('Configurações')) && onGoToSettings && (
                      <button
                        type="button"
                        onClick={onGoToSettings}
                        className="font-semibold underline underline-offset-4 hover:text-red-950 cursor-pointer"
                      >
                        Abrir Configurações e Sincronização
                      </button>
                    )}
                  </div>
                </div>
              )}

              {ruleAiFeedback && (
                <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs text-emerald-900 flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>{ruleAiFeedback}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] text-[#57534E]">
                  {userIsAdmin
                    ? 'Após revisar o campo e o texto estruturado pela IA, clique em Aprovar e Gravar na Base.'
                    : 'Membros da equipe enviam sugestões que ficam aguardando autorização de um Administrador ou Master.'}
                </span>

                <button
                  type="button"
                  onClick={handleAnalyzeRuleWithAI}
                  disabled={isAnalyzingRule || !ruleRawInput.trim()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Sparkles
                    className={`w-4 h-4 ${isAnalyzingRule ? 'animate-pulse' : ''}`}
                    strokeWidth={1.75}
                  />
                  <span>
                    {isAnalyzingRule
                      ? 'Analisando e Estruturando...'
                      : 'Analisar e Estruturar com IA'}
                  </span>
                </button>
              </div>

              {/* Preview / Confirmation Panel after AI structuring */}
              {ruleDraft && (
                <div className="mt-4 p-5 rounded-xl border border-[#854D0E]/60 bg-[#FBF7EE]/60 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E5E4] pb-3">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#854D0E]" strokeWidth={1.75} />
                      <h4 className="text-sm font-semibold text-[#1C1917]">
                        Pré-visualização Estruturada pela IA
                      </h4>
                    </div>
                    <span className="text-[11px] font-mono text-[#57534E]">
                      Modelo: {getGeminiModelLabel(ruleDraft.modelUsed)}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="kb-ai-target-field"
                        className="text-xs font-semibold text-[#1C1917] block"
                      >
                        Campo de Destino Sugerido
                      </label>
                      <select
                        id="kb-ai-target-field"
                        value={ruleDraft.campoDestino}
                        onChange={(e) =>
                          setRuleDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  campoDestino: e.target.value as KnowledgeRuleFieldKey,
                                }
                              : null
                          )
                        }
                        className="w-full px-3 py-2 text-xs font-medium text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                      >
                        {KNOWLEDGE_RULE_FIELDS.map((opt) => (
                          <option key={opt.key} value={opt.key}>
                            {opt.label} ({opt.key})
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-[#57534E]">
                        O conteúdo abaixo será <strong>anexado</strong> ao final do manual selecionado, preservando integralmente o texto anterior.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="kb-ai-formatted-text"
                        className="text-xs font-semibold text-[#1C1917] block"
                      >
                        Texto Institucional Formatado (Editável)
                      </label>
                      <textarea
                        id="kb-ai-formatted-text"
                        rows={5}
                        value={ruleDraft.textoFormatado}
                        onChange={(e) =>
                          setRuleDraft((prev) =>
                            prev ? { ...prev, textoFormatado: e.target.value } : null
                          )
                        }
                        className="w-full p-3.5 text-xs font-mono text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed resize-y"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#E7E5E4]">
                    <button
                      type="button"
                      onClick={() => setRuleDraft(null)}
                      className="px-4 py-2 rounded-lg text-xs font-medium text-[#57534E] hover:text-[#1C1917] bg-white border border-[#E7E5E4] cursor-pointer"
                    >
                      Descartar Pré-visualização
                    </button>

                    <button
                      type="button"
                      onClick={handleConfirmRuleDraft}
                      disabled={!isCloudLoaded || !ruleDraft.textoFormatado.trim()}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {userIsAdmin ? (
                        <>
                          <Check className="w-3.5 h-3.5" strokeWidth={2} />
                          <span>Aprovar e Gravar na Base</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>Enviar Sugestão para Validação</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Fila de Autorização: Exclusiva para Admin e Master */}
          {userIsAdmin && (
            <section className="bg-white rounded-xl border border-[#E7E5E4] overflow-hidden">
              <div className="px-6 py-4 bg-[#F8F7F6]/70 border-b border-[#E7E5E4] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#4C1D24]" strokeWidth={1.75} />
                  <div>
                    <h3 className="text-sm font-semibold text-[#1C1917]">
                      Sugestões Pendentes de Autorização ({pendingRuleSuggestions.length})
                    </h3>
                    <p className="text-[11px] text-[#57534E] mt-0.5">
                      Revise o campo de destino e edite o texto formatado pela IA antes de incorporar à Base de Conhecimento.
                    </p>
                  </div>
                </div>
              </div>

              {pendingRuleSuggestions.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <CheckCircle2 className="w-7 h-7 text-[#854D0E]/70 mx-auto" strokeWidth={1.75} />
                  <p className="text-xs font-semibold text-[#1C1917]">
                    Nenhuma sugestão pendente de autorização
                  </p>
                  <p className="text-[11px] text-[#57534E]">
                    Quando membros da equipe enviarem novas sugestões de regras pela aba acima, elas aparecerão aqui para revisão.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#E7E5E4]">
                  {pendingRuleSuggestions.map((rec) => {
                    const draft = getSuggestionDraftState(rec);
                    const senderLabel = extractFirstNameLabel(
                      rec.author || rec.criadoPor || 'Membro'
                    );
                    const sentAt = rec.dataHoraAcao || formatSuggestionDate(rec.createdAt);

                    return (
                      <div key={rec.id} className="p-6 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-900 border border-amber-300">
                              <Clock className="w-3 h-3" strokeWidth={1.75} />
                              <span>Aguardando Validação</span>
                            </span>
                            <span className="font-semibold text-[#1C1917]">
                              {senderLabel}
                            </span>
                            {sentAt && (
                              <span className="text-[11px] font-mono text-[#57534E]">
                                · {sentAt}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="p-3 rounded-lg bg-[#F8F7F6] border border-[#E7E5E4] space-y-1">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#57534E] block">
                            Texto Original Enviado
                          </span>
                          <p className="text-xs text-[#1C1917] leading-relaxed whitespace-pre-wrap">
                            {rec.regraBase?.textoOriginal || rec.description}
                          </p>
                        </div>

                        <div className="grid grid-cols-1 gap-3">
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-[#1C1917] block">
                              Campo de Destino Sugerido pela IA
                            </label>
                            <select
                              value={draft.campoDestino}
                              onChange={(e) =>
                                setSuggestionEdits((prev) => ({
                                  ...prev,
                                  [rec.id]: {
                                    ...draft,
                                    campoDestino: e.target.value as KnowledgeRuleFieldKey,
                                  },
                                }))
                              }
                              className="w-full px-3 py-2 text-xs font-medium text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                            >
                              {KNOWLEDGE_RULE_FIELDS.map((opt) => (
                                <option key={opt.key} value={opt.key}>
                                  {opt.label} ({opt.key})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-[#1C1917] block">
                              Texto Formatado pela IA (Editável)
                            </label>
                            <textarea
                              rows={4}
                              value={draft.textoFormatado}
                              onChange={(e) =>
                                setSuggestionEdits((prev) => ({
                                  ...prev,
                                  [rec.id]: {
                                    ...draft,
                                    textoFormatado: e.target.value,
                                  },
                                }))
                              }
                              className="w-full p-3 text-xs font-mono text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed resize-y"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => onRejectRuleSuggestion(rec.id)}
                            disabled={!isCloudLoaded}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-red-50 text-[#991B1B] border border-red-200 transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>Recusar / Descartar</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onAuthorizeRuleSuggestion({
                                recordId: rec.id,
                                campoDestino: draft.campoDestino,
                                textoFormatado: draft.textoFormatado.trim(),
                              });
                              setSuggestionEdits((prev) => {
                                const copy = { ...prev };
                                delete copy[rec.id];
                                return copy;
                              });
                              triggerSaved();
                            }}
                            disabled={!isCloudLoaded || !draft.textoFormatado.trim()}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>Autorizar e Incorporar à Base</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
};
