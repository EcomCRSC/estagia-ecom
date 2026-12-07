import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  Newspaper,
  Send,
  ScrollText,
  UploadCloud,
  FileText,
  Trash2,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  AlertCircle,
  Copy,
  Check,
  FileDown,
  FileArchive,
  BookmarkPlus,
  Edit3,
  Eye,
  Cpu,
  ArrowRightLeft,
  Layers,
  CalendarPlus,
  Users,
  UserCog,
  Inbox,
  Calendar,
  Play,
  RefreshCw,
  PenTool,
  Info,
  X,
  CheckCircle2,
  Archive,
} from 'lucide-react';
import {
  FormatType,
  CerimonialSubtype,
  KnowledgeBase,
  UploadedFileItem,
  GeminiModelSelection,
  AuthorityEntry,
  PendingRequestItem,
  PendingRequestType,
} from '../types';
import {
  FORMAT_METADATA,
  CERIMONIAL_SUBTYPES,
  SAMPLE_FORM_TEXT,
} from '../constants/defaultKnowledgeBase';
import { extractTextFromPdf } from '../services/pdfService';
import {
  generateInstitutionalText,
  buildCompleteWebChatPrompt,
  GEMINI_MODEL_OPTIONS,
  getGeminiModelLabel,
} from '../services/geminiService';
import { exportToDocx, exportBatchToZip } from '../services/docxService';
import { exportPendingRequestPdf } from '../services/pdfExportService';
import { FormattedContentPreview } from './FormattedContentPreview';
import { ManageAuthoritiesModal } from './ManageAuthoritiesModal';
import {
  formatAuthorityLine,
  parseAuthorityEntries,
  serializeAuthorityEntries,
} from '../utils/authoritiesUtils';

const FORMAT_ORDER: FormatType[] = ['noticia', 'release', 'cerimonial'];

const FORMAT_CARDS: Array<{
  id: FormatType;
  label: string;
  helper: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: 'noticia', label: 'Notícia', helper: 'Arial 12 · Portal', icon: Newspaper },
  { id: 'release', label: 'Release', helper: 'Arial 12 · Imprensa', icon: Send },
  { id: 'cerimonial', label: 'Cerimonial', helper: 'Arial 16 · Púlpito', icon: ScrollText },
];

interface ProductionPageProps {
  knowledgeBase: KnowledgeBase;
  onUpdateKnowledgeBase: (kb: KnowledgeBase) => void;
  cerimonialAuthoritiesText: string;
  onChangeCerimonialAuthoritiesText: (text: string) => void;
  serverHasEnvKey: boolean;
  selectedFormats: FormatType[];
  onChangeSelectedFormats: (formats: FormatType[]) => void;
  activeEditorFormat: FormatType;
  onChangeActiveEditorFormat: (fmt: FormatType) => void;
  editorContents: Record<FormatType, string>;
  onChangeEditorContent: (format: FormatType, text: string) => void;
  editorMeta: Partial<Record<FormatType, { modelUsed?: string }>>;
  onSetEditorMeta: (format: FormatType, model?: string) => void;
  onSaveToHistory: (params: {
    formatType: FormatType;
    content: string;
    sourceLabel?: string;
    modelUsed?: string;
  }) => void;
  onGoToSettings: () => void;
  onRegisterInPlanning: (params: { title: string; formatType: FormatType }) => void;
  pendingRequests?: PendingRequestItem[];
  archivedRequests?: PendingRequestItem[];
  onArchivePendingRequest?: (id: string) => void;
  onDeletePendingRequest?: (id: string) => void;
  onDeleteArchivedRequest?: (id: string) => void;
  onRefreshPendingRequests?: () => Promise<void>;
  isRefreshingPendingRequests?: boolean;
  hasAppsScriptUrl?: boolean;
}

function joinPortugueseList(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} e ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;
}

/**
 * Parses a combined multi-format response pasted from Web Chat using === NOTÍCIA === / === RELEASE === / === CERIMONIAL === markers
 */
function parseMultiFormatSections(rawText: string): Partial<Record<FormatType, string>> {
  const markerRegex = /^===\s*(NOT[ÍI]CIA|RELEASE|CERIMONIAL)\s*===\s*$/gim;
  const matches: Array<{ format: FormatType; index: number; headerLength: number }> = [];
  let m: RegExpExecArray | null;

  while ((m = markerRegex.exec(rawText)) !== null) {
    const token = m[1].toUpperCase();
    let format: FormatType = 'noticia';
    if (token.startsWith('NOT')) format = 'noticia';
    else if (token === 'RELEASE') format = 'release';
    else if (token === 'CERIMONIAL') format = 'cerimonial';

    matches.push({
      format,
      index: m.index,
      headerLength: m[0].length,
    });
  }

  if (matches.length < 2) {
    return {};
  }

  const parsed: Partial<Record<FormatType, string>> = {};
  for (let i = 0; i < matches.length; i++) {
    const current = matches[i];
    const start = current.index + current.headerLength;
    const end = i + 1 < matches.length ? matches[i + 1].index : rawText.length;
    const body = rawText.slice(start, end).trim();
    if (body) {
      parsed[current.format] = body;
    }
  }
  return parsed;
}

function formatRequestDateTime(raw: string): string {
  if (!raw) return 'Data não informada';
  const trimmed = raw.trim();
  if (/^\d{2}\/\d{2}\/\d{4}/.test(trimmed)) {
    return trimmed;
  }
  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return trimmed;
}

function getPendingTypeBadgeClasses(type: PendingRequestType): string {
  switch (type) {
    case 'Inauguração':
      return 'bg-[#4C1D24]/10 text-[#4C1D24] border-[#4C1D24]/30';
    case 'Evento':
      return 'bg-[#FBF7EE] text-[#854D0E] border-[#854D0E]/35';
    case 'Sugestão de pauta':
    default:
      return 'bg-sky-50 text-sky-900 border-sky-200';
  }
}

function getDefaultFormatsForRequestType(type: PendingRequestType): FormatType[] {
  if (type === 'Sugestão de pauta') return ['noticia'];
  return ['release', 'cerimonial'];
}

export const ProductionPage: React.FC<ProductionPageProps> = ({
  knowledgeBase,
  onUpdateKnowledgeBase,
  cerimonialAuthoritiesText,
  onChangeCerimonialAuthoritiesText,
  serverHasEnvKey,
  selectedFormats,
  onChangeSelectedFormats,
  activeEditorFormat,
  onChangeActiveEditorFormat,
  editorContents,
  onChangeEditorContent,
  editorMeta,
  onSetEditorMeta,
  onSaveToHistory,
  onGoToSettings,
  onRegisterInPlanning,
  pendingRequests = [],
  archivedRequests = [],
  onArchivePendingRequest,
  onDeletePendingRequest,
  onDeleteArchivedRequest,
  onRefreshPendingRequests,
  isRefreshingPendingRequests = false,
  hasAppsScriptUrl = false,
}) => {
  // Module 1 Top Tabs ('editor' | 'pending')
  const [activeModuleTab, setActiveModuleTab] = useState<'editor' | 'pending'>('editor');
  const [pendingTypeFilter, setPendingTypeFilter] = useState<'all' | PendingRequestType>('all');
  const [expandedRequestIds, setExpandedRequestIds] = useState<Record<string, boolean>>({});
  const [selectedFormatsByRequest, setSelectedFormatsByRequest] = useState<
    Record<string, FormatType[]>
  >({});
  const [copiedRequestId, setCopiedRequestId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showArchivedAccordion, setShowArchivedAccordion] = useState<boolean>(false);
  const [expandedArchivedIds, setExpandedArchivedIds] = useState<Record<string, boolean>>({});
  const [confirmDeleteArchivedId, setConfirmDeleteArchivedId] = useState<string | null>(null);
  const [inauguracaoNotice, setInauguracaoNotice] = useState<string | null>(null);
  const [loadedRequestLabel, setLoadedRequestLabel] = useState<string | null>(null);

  // Left Column: Demand Inputs
  const [cerimonialSubtype, setCerimonialSubtype] =
    useState<CerimonialSubtype>('inauguracao_unidade');
  const [generatePhotoCaptions, setGeneratePhotoCaptions] = useState<boolean>(true);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFileItem[]>([]);
  const [isExtractingPdf, setIsExtractingPdf] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [showExtractedAccordion, setShowExtractedAccordion] = useState<boolean>(false);
  const [rawInputText, setRawInputText] = useState<string>('');
  const [showRawInput, setShowRawInput] = useState<boolean>(false);
  const [extraNotes, setExtraNotes] = useState<string>('');
  const [isManageAuthoritiesOpen, setIsManageAuthoritiesOpen] = useState<boolean>(false);
  const [authorityNotice, setAuthorityNotice] = useState<string | null>(null);

  // Generation & Feedback State
  const [selectedModel, setSelectedModel] = useState<GeminiModelSelection>(
    knowledgeBase.defaultEditorialModel || 'auto'
  );
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generatingLabel, setGeneratingLabel] = useState<string>('');
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [promptCopied, setPromptCopied] = useState<boolean>(false);
  const [minFormatWarning, setMinFormatWarning] = useState<boolean>(false);

  // Right Column: Editor & Export State
  const [editorMode, setEditorMode] = useState<'edit' | 'preview'>('edit');
  const [textCopied, setTextCopied] = useState<boolean>(false);
  const [historySaved, setHistorySaved] = useState<boolean>(false);
  const [isExportingSingle, setIsExportingSingle] = useState<boolean>(false);
  const [isExportingZip, setIsExportingZip] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSelectedModel(knowledgeBase.defaultEditorialModel || 'auto');
  }, [knowledgeBase.defaultEditorialModel]);

  const orderedSelectedFormats = useMemo(
    () => FORMAT_ORDER.filter((f) => selectedFormats.includes(f)),
    [selectedFormats]
  );

  const crscAuthoritiesList = useMemo(
    () => parseAuthorityEntries(knowledgeBase.autoridades_crsc, []),
    [knowledgeBase.autoridades_crsc]
  );

  const oficialAuthoritiesList = useMemo(
    () => parseAuthorityEntries(knowledgeBase.autoridades_oficial, []),
    [knowledgeBase.autoridades_oficial]
  );

  const filteredPendingRequests = useMemo(() => {
    if (pendingTypeFilter === 'all') return pendingRequests;
    return pendingRequests.filter((item) => item.type === pendingTypeFilter);
  }, [pendingRequests, pendingTypeFilter]);

  const handleSwitchModuleTab = (tab: 'editor' | 'pending') => {
    setActiveModuleTab(tab);
    window.scrollTo(0, 0);
    if (tab === 'pending' && hasAppsScriptUrl && onRefreshPendingRequests) {
      onRefreshPendingRequests();
    }
  };

  const getFormatsForRequest = (item: PendingRequestItem): FormatType[] => {
    const custom = selectedFormatsByRequest[item.id];
    if (custom) return custom;
    return getDefaultFormatsForRequestType(item.type);
  };

  const handleToggleRequestFormat = (item: PendingRequestItem, fmt: FormatType) => {
    const current = getFormatsForRequest(item);
    const next = current.includes(fmt)
      ? current.filter((f) => f !== fmt)
      : FORMAT_ORDER.filter((f) => current.includes(f) || f === fmt);
    setSelectedFormatsByRequest((prev) => ({
      ...prev,
      [item.id]: next,
    }));
  };

  const handleCopyRequestContent = async (item: PendingRequestItem) => {
    if (!item.content.trim()) return;
    try {
      await navigator.clipboard.writeText(item.content.trim());
      setCopiedRequestId(item.id);
      setTimeout(() => setCopiedRequestId((prev) => (prev === item.id ? null : prev)), 2000);
    } catch {
      // Clipboard blocked silently
    }
  };

  const handleStartProductionFromRequest = (item: PendingRequestItem) => {
    const chosenFormats = FORMAT_ORDER.filter((f) => getFormatsForRequest(item).includes(f));
    if (chosenFormats.length === 0) {
      return;
    }

    const formattedDate = formatRequestDateTime(item.receivedAt);
    const fullFormText = [
      `SOLICITAÇÃO: ${item.subject}`,
      `TIPO: ${item.type}`,
      `RECEBIDO EM: ${formattedDate}`,
      item.requester ? `SOLICITANTE: ${item.requester}` : '',
      '',
      item.content.trim(),
    ]
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n')
      .trim();

    setRawInputText(fullFormText);
    setShowRawInput(true);
    setLoadedRequestLabel(item.subject);
    setErrorMessage(null);
    setFallbackNotice(null);

    onChangeSelectedFormats(chosenFormats);
    onChangeActiveEditorFormat(chosenFormats[0]);

    if (chosenFormats.includes('cerimonial')) {
      if (item.type === 'Inauguração') {
        setCerimonialSubtype('inauguracao_unidade');
      } else if (item.type === 'Evento') {
        setCerimonialSubtype('eventos_institucionais');
      }
    }

    if (item.type === 'Inauguração') {
      setInauguracaoNotice(
        'Solicitação de Inauguração (Meta 05): lembre-se de providenciar e conferir a diagramação das placas de inauguração e dos convites institucionais.'
      );
    } else {
      setInauguracaoNotice(null);
    }

    setActiveModuleTab('editor');
    window.scrollTo(0, 0);
  };

  // Tabs visible in editor: every selected format + any format that currently has generated/pasted content
  const visibleEditorTabs = useMemo(
    () =>
      FORMAT_ORDER.filter(
        (f) => selectedFormats.includes(f) || editorContents[f].trim().length > 0
      ),
    [selectedFormats, editorContents]
  );

  // Formats with actual text ready to export
  const populatedFormats = useMemo(
    () => FORMAT_ORDER.filter((f) => editorContents[f].trim().length > 0),
    [editorContents]
  );

  // Ensure activeEditorFormat is always one of visibleEditorTabs
  const currentTab: FormatType = visibleEditorTabs.includes(activeEditorFormat)
    ? activeEditorFormat
    : visibleEditorTabs[0] || 'noticia';

  const activeEditorText = editorContents[currentTab] || '';
  const activeEditorMeta = editorMeta[currentTab];

  // Detect if user pasted a multi-format Web Chat output with === markers into the active tab
  const detectedMultiSections = useMemo(
    () => parseMultiFormatSections(activeEditorText),
    [activeEditorText]
  );
  const hasDetectedMultiSections = Object.keys(detectedMultiSections).length >= 2;

  // Check if any uploaded PDF is scanned image without text layer
  const emptyTextFiles = uploadedFiles.filter((f) => f.extractedText.trim().length === 0);

  const handleToggleFormat = (fmt: FormatType) => {
    const exists = selectedFormats.includes(fmt);
    if (exists) {
      if (selectedFormats.length <= 1) {
        setMinFormatWarning(true);
        setTimeout(() => setMinFormatWarning(false), 2200);
        return;
      }
      const next = selectedFormats.filter((f) => f !== fmt);
      onChangeSelectedFormats(next);
      if (currentTab === fmt && editorContents[fmt].trim().length === 0) {
        const nextOrdered = FORMAT_ORDER.filter((f) => next.includes(f));
        if (nextOrdered[0]) onChangeActiveEditorFormat(nextOrdered[0]);
      }
    } else {
      const next = FORMAT_ORDER.filter((f) => selectedFormats.includes(f) || f === fmt);
      onChangeSelectedFormats(next);
      if (!activeEditorText.trim()) {
        onChangeActiveEditorFormat(fmt);
      }
    }
  };

  const processIncomingFiles = async (files: FileList | File[]) => {
    setIsExtractingPdf(true);
    setErrorMessage(null);
    const added: UploadedFileItem[] = [];
    const warnings: string[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        if (!isPdf) {
          warnings.push(`O arquivo "${file.name}" foi ignorado por não ser um PDF.`);
          continue;
        }
        try {
          const { text, pageCount } = await extractTextFromPdf(file);
          added.push({
            id: `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            name: file.name,
            size: file.size,
            mimeType: 'application/pdf',
            extractedText: text,
            pageCount,
          });
        } catch (err) {
          console.error('Erro ao extrair texto do PDF:', err);
          warnings.push(`Falha ao ler localmente o PDF "${file.name}".`);
        }
      }

      if (added.length > 0) {
        setUploadedFiles((prev) => [...prev, ...added]);
      }
      if (warnings.length > 0) {
        setErrorMessage(warnings.join(' '));
      }
    } finally {
      setIsExtractingPdf(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      await processIncomingFiles(e.dataTransfer.files);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) {
      await processIncomingFiles(e.target.files);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleLoadSample = () => {
    setRawInputText(SAMPLE_FORM_TEXT);
    setShowRawInput(true);
    setExtraNotes(
      'Destacar a doação dos brinquedos de madeira para entidades assistenciais e a presença confirmada da Coordenadora Mirian Barrocal Tardim Collete.'
    );
    setErrorMessage(null);
  };

  const getSectionConfigForFormat = (fmt: FormatType) => {
    if (fmt === 'cerimonial') {
      return (
        knowledgeBase.cerimonialSubtypesConfig?.[cerimonialSubtype] ||
        knowledgeBase.cerimonial
      );
    }
    return knowledgeBase[fmt];
  };

  const handleSelectAuthority = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const rawVal = e.target.value;
    if (!rawVal) return;

    const [group, ...idParts] = rawVal.split(':');
    const id = idParts.join(':');
    const sourceList = group === 'crsc' ? crscAuthoritiesList : oficialAuthoritiesList;
    const entry = sourceList.find((item) => item.id === id);
    if (!entry) return;

    const formattedLine = formatAuthorityLine(entry);
    const normalizedCandidate = formattedLine.trim().toLowerCase();
    const existingLines = cerimonialAuthoritiesText
      .split('\n')
      .map((line) => line.trim().toLowerCase())
      .filter(Boolean);

    if (existingLines.includes(normalizedCandidate)) {
      setAuthorityNotice('Esta autoridade já foi inserida na caixa de texto abaixo.');
      setTimeout(() => setAuthorityNotice(null), 2500);
      return;
    }

    const updatedText = cerimonialAuthoritiesText.trim()
      ? `${cerimonialAuthoritiesText.replace(/\s+$/, '')}\n${formattedLine}`
      : formattedLine;
    onChangeCerimonialAuthoritiesText(updatedText);
    setAuthorityNotice(null);
  };

  const handleSaveAuthorityLists = (
    nextCrsc: AuthorityEntry[],
    nextOficial: AuthorityEntry[]
  ) => {
    onUpdateKnowledgeBase({
      ...knowledgeBase,
      autoridades_crsc: serializeAuthorityEntries(nextCrsc),
      autoridades_oficial: serializeAuthorityEntries(nextOficial),
    });
  };

  const handleGenerateViaApi = async () => {
    const validExtractedDocs = uploadedFiles
      .filter((f) => f.extractedText.trim().length > 0)
      .map((f) => ({ name: f.name, text: f.extractedText }));

    const hasCerimonialAuth =
      orderedSelectedFormats.includes('cerimonial') &&
      cerimonialAuthoritiesText.trim().length > 0;

    if (
      validExtractedDocs.length === 0 &&
      !rawInputText.trim() &&
      !extraNotes.trim() &&
      !hasCerimonialAuth
    ) {
      setErrorMessage(
        'Envie um PDF com texto selecionável ou preencha os dados da demanda / notas complementares antes de gerar.'
      );
      return;
    }

    const targets = orderedSelectedFormats;
    const labelsText = joinPortugueseList(targets.map((f) => FORMAT_METADATA[f].shortLabel));

    setErrorMessage(null);
    setFallbackNotice(null);
    setIsGenerating(true);
    setGeneratingLabel(`Gerando ${labelsText}...`);

    try {
      const sourceLabel =
        uploadedFiles.map((f) => f.name).join(', ') ||
        loadedRequestLabel ||
        'Entrada em texto';
      const failedErrors: Array<{ format: FormatType; message: string }> = [];
      const succeededFormats: FormatType[] = [];

      await Promise.all(
        targets.map(async (fmt) => {
          try {
            const sectionConfig = getSectionConfigForFormat(fmt);
            const result = await generateInstitutionalText({
              formatType: fmt,
              cerimonialSubtype: fmt === 'cerimonial' ? cerimonialSubtype : undefined,
              cerimonialAuthoritiesText:
                fmt === 'cerimonial' ? cerimonialAuthoritiesText : undefined,
              extractedDocuments: validExtractedDocs,
              rawInputText,
              extraNotes,
              organogramaCrsc: knowledgeBase.organograma_crsc,
              generalRules: knowledgeBase.generalRules,
              authoritiesOfficial: knowledgeBase.authoritiesOfficial,
              authoritiesCRSC: knowledgeBase.authoritiesCRSC,
              autoridadesCrscRaw: knowledgeBase.autoridades_crsc,
              autoridadesOficialRaw: knowledgeBase.autoridades_oficial,
              sectionConfig,
              referenceFiles: sectionConfig.referenceFiles || [],
              generatePhotoCaptions: fmt === 'noticia' ? generatePhotoCaptions : false,
              modelSelection: selectedModel,
              geminiKey: knowledgeBase.gemini_key,
              serverHasEnvKey,
              onFallbackNotice: (msg) => setFallbackNotice(msg),
            });

            succeededFormats.push(fmt);
            onChangeEditorContent(fmt, result.text);
            onSetEditorMeta(fmt, result.modelUsed);

            onSaveToHistory({
              formatType: fmt,
              content: result.text,
              sourceLabel,
              modelUsed: result.modelUsed,
            });
          } catch (err: any) {
            failedErrors.push({
              format: fmt,
              message: err?.message || 'Erro desconhecido ao gerar texto.',
            });
          }
        })
      );

      if (succeededFormats.length > 0) {
        const firstSuccess = FORMAT_ORDER.find((f) => succeededFormats.includes(f));
        if (firstSuccess && !succeededFormats.includes(currentTab)) {
          onChangeActiveEditorFormat(firstSuccess);
        }
      }

      if (failedErrors.length > 0) {
        if (failedErrors.length === targets.length) {
          setErrorMessage(failedErrors[0].message);
        } else {
          const failedNames = joinPortugueseList(
            failedErrors.map((e) => FORMAT_METADATA[e.format].shortLabel)
          );
          setErrorMessage(
            `Falha ao gerar ${failedNames}: ${failedErrors[0].message}`
          );
        }
      }
    } finally {
      setIsGenerating(false);
      setGeneratingLabel('');
    }
  };

  const handleCopyPromptForWebChat = async () => {
    const validExtractedDocs = uploadedFiles
      .filter((f) => f.extractedText.trim().length > 0)
      .map((f) => ({ name: f.name, text: f.extractedText }));

    const hasCerimonialAuth =
      orderedSelectedFormats.includes('cerimonial') &&
      cerimonialAuthoritiesText.trim().length > 0;

    if (
      validExtractedDocs.length === 0 &&
      !rawInputText.trim() &&
      !extraNotes.trim() &&
      !hasCerimonialAuth
    ) {
      setErrorMessage(
        'Envie um PDF com texto selecionável ou preencha os dados em texto / notas antes de copiar o prompt.'
      );
      return;
    }

    setErrorMessage(null);
    const promptText = buildCompleteWebChatPrompt({
      selectedFormats: orderedSelectedFormats,
      cerimonialSubtype: orderedSelectedFormats.includes('cerimonial')
        ? cerimonialSubtype
        : undefined,
      cerimonialAuthoritiesText: orderedSelectedFormats.includes('cerimonial')
        ? cerimonialAuthoritiesText
        : undefined,
      extractedDocuments: validExtractedDocs,
      rawInputText,
      extraNotes,
      knowledgeBase,
      generatePhotoCaptions:
        orderedSelectedFormats.includes('noticia') && generatePhotoCaptions,
    });

    try {
      await navigator.clipboard.writeText(promptText);
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 2800);
    } catch {
      setErrorMessage('Não foi possível copiar automaticamente. Verifique as permissões do navegador.');
    }
  };

  const handleDistributeMultiSections = () => {
    const entries = Object.entries(detectedMultiSections) as Array<[FormatType, string]>;
    if (entries.length < 2) return;

    const newSelected = FORMAT_ORDER.filter(
      (f) => selectedFormats.includes(f) || Boolean(detectedMultiSections[f])
    );
    onChangeSelectedFormats(newSelected);

    entries.forEach(([fmt, body]) => {
      onChangeEditorContent(fmt, body);
      onSetEditorMeta(fmt, undefined);
    });

    const firstPopulated = entries[0]?.[0];
    if (firstPopulated) {
      onChangeActiveEditorFormat(firstPopulated);
    }
  };

  const handleCopyEditorText = async () => {
    if (!activeEditorText.trim()) return;
    try {
      await navigator.clipboard.writeText(activeEditorText);
      setTextCopied(true);
      setTimeout(() => setTextCopied(false), 2000);
    } catch {
      setErrorMessage('Falha ao copiar o texto da aba ativa.');
    }
  };

  const handleExportSingleDocx = async () => {
    if (!activeEditorText.trim()) return;
    try {
      setIsExportingSingle(true);
      await exportToDocx(
        activeEditorText,
        currentTab,
        FORMAT_METADATA[currentTab].defaultFormatting
      );
    } catch {
      setErrorMessage('Erro ao gerar o arquivo Word (.docx).');
    } finally {
      setIsExportingSingle(false);
    }
  };

  const handleExportAllZip = async () => {
    if (populatedFormats.length < 2) return;
    try {
      setIsExportingZip(true);
      const demandName =
        uploadedFiles[0]?.name ||
        undefined;
      await exportBatchToZip(
        populatedFormats.map((fmt) => ({
          formatType: fmt,
          content: editorContents[fmt],
          customFormatting: FORMAT_METADATA[fmt].defaultFormatting,
        })),
        demandName
      );
    } catch {
      setErrorMessage('Erro ao gerar o pacote .zip com os documentos.');
    } finally {
      setIsExportingZip(false);
    }
  };

  const handleManualSaveHistory = () => {
    if (!activeEditorText.trim()) return;
    onSaveToHistory({
      formatType: currentTab,
      content: activeEditorText,
      sourceLabel:
        uploadedFiles.map((f) => f.name).join(', ') ||
        loadedRequestLabel ||
        'Edição manual / Chat Web',
      modelUsed: activeEditorMeta?.modelUsed,
    });
    setHistorySaved(true);
    setTimeout(() => setHistorySaved(false), 2000);
  };

  const handleClearCurrentTab = () => {
    onChangeEditorContent(currentTab, '');
    onSetEditorMeta(currentTab, undefined);
  };

  const wordCount = activeEditorText.trim() ? activeEditorText.trim().split(/\s+/).length : 0;
  const charCount = activeEditorText.length;
  const activeMeta = FORMAT_METADATA[currentTab];
  const showBatchExport = populatedFormats.length >= 2;
  const selectedLabelsSummary = joinPortugueseList(
    orderedSelectedFormats.map((f) => FORMAT_METADATA[f].shortLabel)
  );

  return (
    <div className="space-y-6">
      {/* Top Tabs of Module 1: Redação e Produção | Solicitações Pendentes (N) */}
      <div className="bg-white rounded-xl border border-[#E7E5E4] p-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => handleSwitchModuleTab('editor')}
          className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeModuleTab === 'editor'
              ? 'bg-[#4C1D24] text-white'
              : 'text-[#57534E] hover:bg-[#F8F7F6] hover:text-[#1C1917]'
          }`}
        >
          <PenTool className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>Redação e Produção</span>
        </button>

        <button
          type="button"
          onClick={() => handleSwitchModuleTab('pending')}
          className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeModuleTab === 'pending'
              ? 'bg-[#4C1D24] text-white'
              : 'text-[#57534E] hover:bg-[#F8F7F6] hover:text-[#1C1917]'
          }`}
        >
          <Inbox className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>Solicitações Pendentes</span>
          <span
            className={`font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded ${
              activeModuleTab === 'pending'
                ? 'bg-white/15 text-white'
                : 'bg-[#F8F7F6] text-[#4C1D24] border border-[#E7E5E4]'
            }`}
          >
            ({pendingRequests.length})
          </span>
        </button>
      </div>

      {activeModuleTab === 'pending' ? (
        <section className="space-y-5">
          {/* Header Card */}
          <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#1C1917] flex items-center gap-2">
                <Inbox className="w-4 h-4 text-[#4C1D24] shrink-0" strokeWidth={1.75} />
                <span>Fila de Solicitações Pendentes ({pendingRequests.length})</span>
              </h2>
              <p className="text-xs text-[#57534E] mt-1">
                Pedidos extraídos de solicitações por e-mail e sincronizados com a aba{' '}
                <span className="font-mono text-[#1C1917]">Solicitacoes_Pendentes</span> do Google Sheets (ordenados do mais recente para o mais antigo).
              </p>
            </div>

            {hasAppsScriptUrl && onRefreshPendingRequests && (
              <button
                type="button"
                onClick={() => onRefreshPendingRequests()}
                disabled={isRefreshingPendingRequests}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-[#F8F7F6] text-[#4C1D24] border border-[#854D0E] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer self-start sm:self-auto"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isRefreshingPendingRequests ? 'animate-spin' : ''}`}
                  strokeWidth={1.75}
                />
                <span>
                  {isRefreshingPendingRequests ? 'Atualizando...' : 'Atualizar da Planilha'}
                </span>
              </button>
            )}
          </div>

          {/* Discreet Type Filter when items exist */}
          {pendingRequests.length > 0 && (
            <div className="bg-white rounded-xl border border-[#E7E5E4] p-2 flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `Todas (${pendingRequests.length})` },
                  {
                    id: 'Sugestão de pauta',
                    label: `Sugestão de pauta (${pendingRequests.filter((r) => r.type === 'Sugestão de pauta').length})`,
                  },
                  {
                    id: 'Evento',
                    label: `Evento (${pendingRequests.filter((r) => r.type === 'Evento').length})`,
                  },
                  {
                    id: 'Inauguração',
                    label: `Inauguração (${pendingRequests.filter((r) => r.type === 'Inauguração').length})`,
                  },
                ] as const
              ).map((tab) => {
                const isActive = pendingTypeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPendingTypeFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#4C1D24] text-white'
                        : 'text-[#57534E] hover:bg-[#F8F7F6] hover:text-[#1C1917]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Compact List or Empty State */}
          {filteredPendingRequests.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#E7E5E4] p-10 text-center space-y-2.5">
              <div className="w-11 h-11 mx-auto rounded-lg bg-[#F8F7F6] border border-[#E7E5E4] flex items-center justify-center text-[#854D0E]">
                <Inbox className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <p className="text-sm font-semibold text-[#1C1917]">
                {pendingRequests.length === 0
                  ? 'Nenhuma solicitação pendente na fila'
                  : 'Nenhuma solicitação encontrada para este filtro'}
              </p>
              <p className="text-xs text-[#57534E] max-w-md mx-auto leading-relaxed">
                {pendingRequests.length === 0
                  ? 'Novos pedidos registrados na aba Solicitacoes_Pendentes da planilha sincronizada aparecerão automaticamente aqui para produção.'
                  : 'Selecione outro tipo de solicitação acima para visualizar os demais pedidos da fila.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredPendingRequests.map((item) => {
                const isExpanded = Boolean(expandedRequestIds[item.id]);
                const chosenFormats = getFormatsForRequest(item);
                const isConfirmingDelete = confirmDeleteId === item.id;
                const isCopied = copiedRequestId === item.id;

                return (
                  <article
                    key={item.id}
                    className="bg-white rounded-xl border border-[#E7E5E4] overflow-hidden hover:border-[#854D0E]/50 transition-colors"
                  >
                    {/* Compact Clickable Header Row (Accordion Trigger) */}
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedRequestIds((prev) => ({
                          ...prev,
                          [item.id]: !prev[item.id],
                        }))
                      }
                      aria-expanded={isExpanded}
                      className="w-full px-5 py-3.5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-[#F8F7F6]/60 transition-colors cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-2.5 min-w-0 flex-1">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-xs font-semibold shrink-0 ${getPendingTypeBadgeClasses(
                            item.type
                          )}`}
                        >
                          {item.type}
                        </span>

                        <h3 className="text-sm font-semibold text-[#1C1917] leading-snug truncate">
                          {item.subject}
                        </h3>

                        {item.requester && (
                          <span className="text-xs text-[#57534E] truncate hidden md:inline">
                            · {item.requester}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#57534E] font-mono tabular-nums">
                          <Calendar
                            className="w-3.5 h-3.5 text-[#854D0E] shrink-0"
                            strokeWidth={1.75}
                          />
                          <span>{formatRequestDateTime(item.receivedAt)}</span>
                        </span>

                        <span className="text-[#57534E]">
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" strokeWidth={1.75} />
                          ) : (
                            <ChevronDown className="w-4 h-4" strokeWidth={1.75} />
                          )}
                        </span>
                      </div>
                    </button>

                    {/* Expanded Clean Selectable Content Box */}
                    {isExpanded && (
                      <div className="px-5 pb-4 pt-1 border-t border-[#E7E5E4] bg-[#F8F7F6]/40 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 pt-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                            Conteúdo Completo do Formulário
                          </span>
                          {item.content.trim().length > 0 && (
                            <button
                              type="button"
                              onClick={() => handleCopyRequestContent(item)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#E7E5E4] bg-white hover:bg-[#F8F7F6] text-[11px] font-medium text-[#1C1917] transition-colors cursor-pointer"
                            >
                              {isCopied ? (
                                <>
                                  <Check className="w-3 h-3 text-[#854D0E]" strokeWidth={1.75} />
                                  <span>Copiado</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" strokeWidth={1.75} />
                                  <span>Copiar texto</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>

                        <div className="p-3.5 rounded-lg bg-white border border-[#E7E5E4] text-xs text-[#1C1917] whitespace-pre-wrap break-words leading-relaxed select-text max-h-80 overflow-y-auto">
                          {item.content.trim() || '(Sem conteúdo textual informado no formulário)'}
                        </div>
                      </div>
                    )}

                    {/* Compact Toolbar: Customizable Format Selector + Flow Action Buttons */}
                    <div className="px-5 py-3 border-t border-[#E7E5E4] bg-[#F8F7F6]/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      {/* Multi-choice Format Checkboxes */}
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-[11px] font-semibold text-[#57534E]">
                          Formatos:
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          {FORMAT_CARDS.map((fmt) => {
                            const checked = chosenFormats.includes(fmt.id);
                            return (
                              <label
                                key={fmt.id}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer select-none ${
                                  checked
                                    ? 'bg-white border-[#4C1D24]/45 text-[#4C1D24] font-semibold'
                                    : 'bg-white/60 border-[#E7E5E4] text-[#57534E] hover:border-[#854D0E]/50'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => handleToggleRequestFormat(item, fmt.id)}
                                  className="w-3.5 h-3.5 rounded border-[#D6D3D1] accent-[#4C1D24] cursor-pointer"
                                />
                                <span>{fmt.label}</span>
                              </label>
                            );
                          })}
                        </div>
                        {chosenFormats.length === 0 && (
                          <span className="text-[11px] font-medium text-[#991B1B]">
                            Selecione ao menos 1 formato
                          </span>
                        )}
                      </div>

                      {/* Flow Buttons: Iniciar Produção | Concluído | Exportar PDF | Excluir */}
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleStartProductionFromRequest(item)}
                          disabled={chosenFormats.length === 0}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors disabled:opacity-45 cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>Iniciar Produção</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onArchivePendingRequest?.(item.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>Concluído</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => exportPendingRequestPdf(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-[#F8F7F6] text-[#1C1917] border border-[#E7E5E4] hover:border-[#854D0E] transition-colors cursor-pointer"
                        >
                          <FileDown className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
                          <span>Exportar PDF</span>
                        </button>

                        {isConfirmingDelete ? (
                          <div className="flex flex-wrap items-center gap-1.5 pl-1">
                            <span className="text-[11px] font-semibold text-[#991B1B]">
                              Excluir?
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                onDeletePendingRequest?.(item.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#991B1B] hover:bg-red-900 text-white transition-colors cursor-pointer"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1 rounded-md text-[11px] font-medium text-[#57534E] hover:text-[#1C1917] border border-[#E7E5E4] bg-white transition-colors cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#57534E] hover:text-[#991B1B] hover:bg-red-50 border border-[#E7E5E4] hover:border-red-200 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>Excluir</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Collapsed Footer Accordion: Solicitações Arquivadas */}
          <div className="bg-white rounded-xl border border-[#E7E5E4] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowArchivedAccordion((prev) => !prev)}
              aria-expanded={showArchivedAccordion}
              className="w-full px-5 py-3.5 bg-[#F8F7F6] hover:bg-[#F1EFEA] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Archive className="w-4 h-4 text-[#4C1D24] shrink-0" strokeWidth={1.75} />
                <span className="text-xs sm:text-sm font-semibold text-[#1C1917]">
                  Solicitações Arquivadas ({archivedRequests.length})
                </span>
                <span className="text-[11px] text-[#57534E] hidden sm:inline">
                  · Sincronizado com a aba Solicitacoes_Arquivadas
                </span>
              </div>

              <span className="text-[#57534E] shrink-0">
                {showArchivedAccordion ? (
                  <ChevronUp className="w-4 h-4" strokeWidth={1.75} />
                ) : (
                  <ChevronDown className="w-4 h-4" strokeWidth={1.75} />
                )}
              </span>
            </button>

            {showArchivedAccordion && (
              <div className="p-4 border-t border-[#E7E5E4] space-y-3">
                {archivedRequests.length === 0 ? (
                  <p className="text-xs text-[#57534E] text-center py-4">
                    Nenhuma solicitação arquivada até o momento. Clique em &ldquo;Concluído&rdquo; em uma demanda pendente para movê-la para o arquivo.
                  </p>
                ) : (
                  archivedRequests.map((arch) => {
                    const isArchExpanded = Boolean(expandedArchivedIds[arch.id]);
                    const isConfirmingArchDelete = confirmDeleteArchivedId === arch.id;

                    return (
                      <article
                        key={arch.id}
                        className="rounded-lg border border-[#E7E5E4] bg-[#F8F7F6]/40 overflow-hidden"
                      >
                        <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedArchivedIds((prev) => ({
                                ...prev,
                                [arch.id]: !prev[arch.id],
                              }))
                            }
                            className="flex flex-wrap items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold shrink-0 ${getPendingTypeBadgeClasses(
                                arch.type
                              )}`}
                            >
                              {arch.type}
                            </span>
                            <span className="text-xs font-semibold text-[#1C1917] truncate">
                              {arch.subject}
                            </span>
                            <span className="text-[11px] text-[#57534E] font-mono tabular-nums shrink-0">
                              {formatRequestDateTime(arch.receivedAt)}
                            </span>
                            {isArchExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5 text-[#57534E]" strokeWidth={1.75} />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 text-[#57534E]" strokeWidth={1.75} />
                            )}
                          </button>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => exportPendingRequestPdf(arch)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-white hover:bg-[#F8F7F6] text-[#1C1917] border border-[#E7E5E4] hover:border-[#854D0E] transition-colors cursor-pointer"
                            >
                              <FileDown
                                className="w-3 h-3 text-[#854D0E]"
                                strokeWidth={1.75}
                              />
                              <span>Exportar PDF</span>
                            </button>

                            {onDeleteArchivedRequest &&
                              (isConfirmingArchDelete ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteArchivedRequest(arch.id);
                                      setConfirmDeleteArchivedId(null);
                                    }}
                                    className="px-2 py-1 rounded text-[11px] font-semibold bg-[#991B1B] text-white cursor-pointer"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteArchivedId(null)}
                                    className="px-2 py-1 rounded text-[11px] font-medium text-[#57534E] border border-[#E7E5E4] bg-white cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteArchivedId(arch.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-[#57534E] hover:text-[#991B1B] hover:bg-red-50 border border-[#E7E5E4] transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                                  <span>Excluir</span>
                                </button>
                              ))}
                          </div>
                        </div>

                        {isArchExpanded && (
                          <div className="px-4 pb-3 pt-2 border-t border-[#E7E5E4] bg-white">
                            <div className="text-xs text-[#1C1917] whitespace-pre-wrap break-words leading-relaxed select-text max-h-64 overflow-y-auto">
                              {arch.content.trim() || '(Sem conteúdo textual informado)'}
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </section>
      ) : (
        <>
          {inauguracaoNotice && (
            <div className="p-3.5 rounded-xl border border-[#854D0E]/50 bg-[#FBF7EE] text-xs text-[#1C1917] flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Info className="w-4 h-4 text-[#854D0E] shrink-0 mt-0.5" strokeWidth={1.75} />
                <div className="space-y-0.5">
                  <p className="font-semibold text-[#4C1D24]">
                    Atenção às entregas de Inauguração (Meta 05)
                  </p>
                  <p className="text-[#57534E] leading-relaxed">{inauguracaoNotice}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInauguracaoNotice(null)}
                className="p-1 text-[#57534E] hover:text-[#1C1917] cursor-pointer shrink-0"
                aria-label="Fechar aviso"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* =====================================================================
              COLUNA ESQUERDA: DADOS DA DEMANDA
              ===================================================================== */}
      <div className="lg:col-span-5 flex flex-col gap-5">
        {/* 1. Seleção Múltipla de Formatos */}
        <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#1C1917]">1. Formatos da Peça</h2>
            <span className="text-xs text-[#57534E] font-mono tabular-nums">
              {orderedSelectedFormats.length}{' '}
              {orderedSelectedFormats.length === 1 ? 'selecionado' : 'selecionados'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {FORMAT_CARDS.map((card) => {
              const Icon = card.icon;
              const isSelected = selectedFormats.includes(card.id);
              return (
                <button
                  key={card.id}
                  type="button"
                  role="checkbox"
                  aria-checked={isSelected}
                  onClick={() => handleToggleFormat(card.id)}
                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer flex flex-col gap-2 ${
                    isSelected
                      ? 'bg-[#FBF7EE]/70 border-[#4C1D24] ring-1 ring-[#854D0E]/40 text-[#1C1917]'
                      : 'bg-white border-[#E7E5E4] hover:border-[#854D0E] text-[#57534E]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isSelected ? 'text-[#4C1D24]' : 'text-[#57534E]'
                      }`}
                      strokeWidth={1.75}
                    />
                    <span
                      className={`w-4 h-4 rounded flex items-center justify-center border transition-colors shrink-0 ${
                        isSelected
                          ? 'bg-[#4C1D24] border-[#4C1D24] text-white'
                          : 'bg-white border-[#D6D3D1]'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3" strokeWidth={2.5} />}
                    </span>
                  </div>

                  <div>
                    <div
                      className={`text-xs font-semibold ${
                        isSelected ? 'text-[#1C1917]' : 'text-[#1C1917]/80'
                      }`}
                    >
                      {card.label}
                    </div>
                    <div className="text-[11px] text-[#57534E] mt-0.5">{card.helper}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {minFormatWarning && (
            <p className="text-[11px] font-medium text-[#854D0E]">
              Pelo menos um formato deve permanecer selecionado.
            </p>
          )}

          {orderedSelectedFormats.includes('noticia') && (
            <label className="flex items-center gap-2.5 text-xs text-[#57534E] pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={generatePhotoCaptions}
                onChange={(e) => setGeneratePhotoCaptions(e.target.checked)}
                className="w-4 h-4 rounded border-[#E7E5E4] accent-[#4C1D24] cursor-pointer"
              />
              <span>Incluir sugestões de legendas contextualizadoras para fotos (Notícia)</span>
            </label>
          )}

          {orderedSelectedFormats.includes('cerimonial') && (
            <div className="pt-1 space-y-1.5">
              <label
                htmlFor="cerimonial-subtype-select"
                className="text-xs font-medium text-[#57534E] block"
              >
                Modalidade de solenidade (Cerimonial):
              </label>
              <select
                id="cerimonial-subtype-select"
                value={cerimonialSubtype}
                onChange={(e) => setCerimonialSubtype(e.target.value as CerimonialSubtype)}
                className="w-full p-2 text-xs font-medium text-[#1C1917] bg-[#F8F7F6] border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              >
                {CERIMONIAL_SUBTYPES.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.title}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* 2. Upload de Formulário (PDF) */}
        <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#1C1917]">
              2. Upload de Formulário (PDF)
            </h2>
            <button
              type="button"
              onClick={handleLoadSample}
              className="text-xs font-medium text-[#4C1D24] hover:text-[#632630] underline underline-offset-4 cursor-pointer"
            >
              Carregar exemplo CRSC
            </button>
          </div>

          {/* Drag and Drop Area */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border border-dashed rounded-xl p-5 text-center transition-colors cursor-pointer ${
              isDragging
                ? 'border-[#854D0E] bg-[#F8F7F6]'
                : 'border-[#E7E5E4] hover:border-[#854D0E] bg-[#F8F7F6]/40'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="w-10 h-10 mx-auto rounded-lg bg-white border border-[#E7E5E4] flex items-center justify-center text-[#4C1D24] mb-2.5">
              <UploadCloud className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <p className="text-xs font-semibold text-[#1C1917]">
              {isExtractingPdf
                ? 'Extraindo texto localmente do PDF...'
                : 'Arraste o formulário PDF aqui ou clique para selecionar'}
            </p>
            <p className="text-[11px] text-[#57534E] mt-1">
              O texto é extraído localmente no navegador; o arquivo bruto nunca é enviado à API.
            </p>
          </div>

          {/* Uploaded File List */}
          {uploadedFiles.length > 0 && (
            <div className="space-y-3 pt-1">
              <div className="divide-y divide-[#E7E5E4] border border-[#E7E5E4] rounded-lg">
                {uploadedFiles.map((file) => (
                  <div
                    key={file.id}
                    className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText
                        className="w-4 h-4 text-[#854D0E] shrink-0"
                        strokeWidth={1.75}
                      />
                      <span className="font-medium text-[#1C1917] truncate" title={file.name}>
                        {file.name}
                      </span>
                      <span className="text-[11px] text-[#57534E] font-mono tabular-nums shrink-0">
                        {file.pageCount} pág. · {file.extractedText.length} chars
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setUploadedFiles((prev) => prev.filter((f) => f.id !== file.id))
                      }
                      className="p-1 text-[#57534E] hover:text-[#991B1B] cursor-pointer"
                      aria-label="Remover arquivo"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                ))}
              </div>

              {/* Scanned Image PDF Alert */}
              {emptyTextFiles.length > 0 && (
                <div className="p-3 rounded-lg border border-[#854D0E]/60 bg-[#FBF7EE] text-xs text-[#1C1917] flex items-start gap-2.5">
                  <AlertTriangle
                    className="w-4 h-4 text-[#854D0E] shrink-0 mt-0.5"
                    strokeWidth={1.75}
                  />
                  <div className="space-y-0.5">
                    <p className="font-semibold">PDF sem camada de texto detectado</p>
                    <p className="text-[#57534E] leading-relaxed">
                      O arquivo {emptyTextFiles.map((f) => `"${f.name}"`).join(', ')} parece ser uma imagem escaneada sem texto selecionável. Utilize o campo de texto manual abaixo caso necessário.
                    </p>
                  </div>
                </div>
              )}

              {/* Discreet Accordion: Visualizar texto extraído */}
              <div className="border border-[#E7E5E4] rounded-lg overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowExtractedAccordion(!showExtractedAccordion)}
                  className="w-full px-3 py-2 bg-[#F8F7F6] flex items-center justify-between text-xs font-medium text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                >
                  <span>Visualizar texto extraído</span>
                  {showExtractedAccordion ? (
                    <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.75} />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} />
                  )}
                </button>
                {showExtractedAccordion && (
                  <div className="p-3 bg-white border-t border-[#E7E5E4] max-h-48 overflow-y-auto space-y-3">
                    {uploadedFiles.map((file) => (
                      <div key={`ext-${file.id}`} className="space-y-1">
                        <div className="text-[11px] font-semibold text-[#57534E]">
                          {file.name}
                        </div>
                        <pre className="text-[11px] font-mono text-[#1C1917] whitespace-pre-wrap break-words leading-relaxed">
                          {file.extractedText.trim() || '(Sem texto extraível)'}
                        </pre>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Optional Manual Form Text Input / Dados da Solicitação */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowRawInput(!showRawInput)}
              className="text-xs font-medium text-[#57534E] hover:text-[#1C1917] flex items-center gap-1.5 cursor-pointer"
            >
              {showRawInput ? (
                <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.75} />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} />
              )}
              <span>Dados da Solicitação em Texto (Opcional / Preenchido)</span>
            </button>

            {showRawInput && (
              <textarea
                rows={6}
                value={rawInputText}
                onChange={(e) => setRawInputText(e.target.value)}
                placeholder="Cole aqui o texto do formulário caso não possua o PDF com camada de texto..."
                className="mt-2 w-full p-3 text-xs font-mono text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              />
            )}
          </div>
        </div>

        {/* 3. Notas Complementares */}
        <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-2.5">
          <label
            htmlFor="extra-notes-textarea"
            className="text-sm font-semibold text-[#1C1917] block"
          >
            3. Notas Complementares
          </label>
          <p className="text-xs text-[#57534E]">
            Falas adicionais de porta-vozes, observações de apuração ou alterações de horário.
          </p>
          <textarea
            id="extra-notes-textarea"
            rows={4}
            value={extraNotes}
            onChange={(e) => setExtraNotes(e.target.value)}
            placeholder="Ex: Aspas extras da coordenadora, confirmação de presença ou endereço atualizado..."
            className="w-full p-3 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
          />
        </div>

        {/* Bloco Exclusivo de Cerimonial: Autoridades Presentes / Previstas */}
        {orderedSelectedFormats.includes('cerimonial') && (
          <div className="bg-white rounded-xl border border-[#4C1D24]/25 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Users className="w-4 h-4 text-[#4C1D24] shrink-0" strokeWidth={1.75} />
                <label
                  htmlFor="cerimonial-authorities-textarea"
                  className="text-sm font-semibold text-[#1C1917] truncate"
                >
                  Autoridades Presentes / Previstas
                </label>
              </div>
              <span className="text-[11px] font-medium text-[#4C1D24] bg-[#4C1D24]/10 border border-[#4C1D24]/20 px-2 py-0.5 rounded shrink-0">
                Cerimonial
              </span>
            </div>

            <p className="text-xs text-[#57534E]">
              Selecione autoridades do quadro ou edite livremente abaixo na ordem de precedência desejada para inclusão obrigatória na composição de mesa.
            </p>

            {/* Barra Superior: Select + Botão Gerenciar Quadro */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <select
                aria-label="Selecionar autoridade para inserir"
                value=""
                onChange={handleSelectAuthority}
                className="flex-1 min-w-0 p-2 text-xs font-medium text-[#1C1917] bg-[#F8F7F6] border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] cursor-pointer"
              >
                <option value="">Selecionar autoridade para inserir na lista...</option>
                <optgroup label="Autoridades da CRSC">
                  {crscAuthoritiesList.length === 0 ? (
                    <option value="" disabled>
                      Nenhuma autoridade cadastrada — clique em Gerenciar Quadro
                    </option>
                  ) : (
                    crscAuthoritiesList.map((item) => (
                      <option key={item.id} value={`crsc:${item.id}`}>
                        {formatAuthorityLine(item)}
                      </option>
                    ))
                  )}
                </optgroup>
                <optgroup label="Autoridades PPESP e SAP">
                  {oficialAuthoritiesList.length === 0 ? (
                    <option value="" disabled>
                      Nenhuma autoridade cadastrada — clique em Gerenciar Quadro
                    </option>
                  ) : (
                    oficialAuthoritiesList.map((item) => (
                      <option key={item.id} value={`oficial:${item.id}`}>
                        {formatAuthorityLine(item)}
                      </option>
                    ))
                  )}
                </optgroup>
              </select>

              <button
                type="button"
                onClick={() => setIsManageAuthoritiesOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-[#F8F7F6] text-[#4C1D24] border border-[#E7E5E4] hover:border-[#854D0E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserCog className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                <span>Gerenciar Quadro</span>
              </button>
            </div>

            {authorityNotice && (
              <p className="text-[11px] font-medium text-[#854D0E]">{authorityNotice}</p>
            )}

            {/* Caixa de Texto Editável */}
            <textarea
              id="cerimonial-authorities-textarea"
              rows={5}
              value={cerimonialAuthoritiesText}
              onChange={(e) => onChangeCerimonialAuthoritiesText(e.target.value)}
              placeholder="Selecione acima as autoridades cadastradas em Gerenciar Quadro ou digite livremente uma por linha na ordem de precedência..."
              className="w-full p-3 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed"
            />
          </div>
        )}

        {/* Fallback or Error Notices */}
        {fallbackNotice && (
          <div className="p-3.5 rounded-xl border border-[#854D0E] bg-[#FBF7EE] text-xs text-[#1C1917] flex items-start gap-2.5">
            <ArrowRightLeft
              className="w-4 h-4 text-[#854D0E] shrink-0 mt-0.5"
              strokeWidth={1.75}
            />
            <span>{fallbackNotice}</span>
          </div>
        )}

        {errorMessage && (
          <div className="p-3.5 rounded-xl border border-red-200 bg-red-50 text-xs text-[#991B1B] flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
            <div className="space-y-1.5">
              <p className="leading-relaxed">{errorMessage}</p>
              {(errorMessage.includes('chave') || errorMessage.includes('Configurações')) && (
                <button
                  type="button"
                  onClick={onGoToSettings}
                  className="font-semibold underline underline-offset-4 hover:text-red-950 cursor-pointer"
                >
                  Abrir Configurações e Backup
                </button>
              )}
            </div>
          </div>
        )}

        {/* 4. Ações de Geração (Exclusivo Google Gemini + Cascata Editorial) */}
        <div className="space-y-2.5">
          <div className="bg-white rounded-xl border border-[#E7E5E4] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label
              htmlFor="production-model-select"
              className="text-xs font-semibold text-[#57534E] flex items-center gap-1.5 whitespace-nowrap"
            >
              <Cpu className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
              <span>Modelo Gemini:</span>
            </label>
            <select
              id="production-model-select"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value as GeminiModelSelection)}
              className="flex-1 min-w-0 p-1.5 text-xs font-medium text-[#1C1917] bg-[#F8F7F6] border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
            >
              {GEMINI_MODEL_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.id === 'auto' ? opt.label : `${opt.label} — ${opt.description}`}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleGenerateViaApi}
            disabled={isGenerating}
            className="w-full py-3.5 px-5 rounded-xl text-sm font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin shrink-0" />
                <span className="truncate">{generatingLabel || 'Processando texto...'}</span>
              </>
            ) : (
              <>
                <Cpu className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span className="truncate">
                  {orderedSelectedFormats.length > 1
                    ? `Gerar ${selectedLabelsSummary} via Gemini`
                    : selectedModel === 'auto'
                    ? 'Gerar via Gemini (Automático)'
                    : `Gerar via ${getGeminiModelLabel(selectedModel)}`}
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCopyPromptForWebChat}
            disabled={isGenerating}
            className={`w-full py-3 px-5 rounded-xl text-xs font-semibold border transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer ${
              promptCopied
                ? 'bg-[#FBF7EE] border-[#854D0E] text-[#1C1917]'
                : 'bg-white hover:bg-[#F8F7F6] border-[#854D0E] text-[#4C1D24]'
            }`}
          >
            {promptCopied ? (
              <>
                <Check className="w-4 h-4 text-[#854D0E] shrink-0" strokeWidth={1.75} />
                <span>Prompt Completo Copiado! Cole no seu Chat Web</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>
                  {orderedSelectedFormats.length > 1
                    ? `Copiar Prompt Multi-Formato (${selectedLabelsSummary})`
                    : 'Copiar Prompt Completo para Chat Web'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* =====================================================================
          COLUNA DIREITA: EDITOR COM ABAS DINÂMICAS E EXPORTAÇÃO EM LOTE
          ===================================================================== */}
      <div className="lg:col-span-7 flex flex-col">
        <div className="bg-white rounded-xl border border-[#E7E5E4] flex-1 flex flex-col overflow-hidden">
          {/* Dynamic Format Tabs (when > 1 format selected or generated) */}
          {visibleEditorTabs.length > 1 && (
            <div
              className="px-5 pt-3 border-b border-[#E7E5E4] bg-[#F8F7F6] flex items-center gap-1 overflow-x-auto"
              role="tablist"
              aria-label="Formatos no editor"
            >
              {visibleEditorTabs.map((fmt) => {
                const isTabActive = currentTab === fmt;
                const hasText = editorContents[fmt].trim().length > 0;
                const TabIcon =
                  fmt === 'noticia' ? Newspaper : fmt === 'release' ? Send : ScrollText;

                return (
                  <button
                    key={fmt}
                    type="button"
                    role="tab"
                    aria-selected={isTabActive}
                    onClick={() => onChangeActiveEditorFormat(fmt)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer rounded-t-md ${
                      isTabActive
                        ? 'border-[#4C1D24] bg-white text-[#4C1D24] font-semibold'
                        : 'border-transparent text-[#57534E] hover:text-[#1C1917] font-medium'
                    }`}
                  >
                    <TabIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                    <span>{FORMAT_METADATA[fmt].shortLabel}</span>
                    {hasText && (
                      <Check
                        className="w-3.5 h-3.5 text-[#854D0E] shrink-0"
                        strokeWidth={2}
                        aria-label="Texto preenchido"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Top Toolbar */}
          <div className="px-5 py-3.5 border-b border-[#E7E5E4] flex flex-wrap items-center justify-between gap-3 bg-[#F8F7F6]/60">
            <div className="flex items-center gap-3">
              {/* View Switcher */}
              <div className="flex items-center gap-1 p-0.5 bg-white rounded-lg border border-[#E7E5E4]">
                <button
                  type="button"
                  onClick={() => setEditorMode('edit')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    editorMode === 'edit'
                      ? 'bg-[#4C1D24] text-white'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Editor Livre</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditorMode('preview')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    editorMode === 'preview'
                      ? 'bg-[#4C1D24] text-white'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Prévia</span>
                </button>
              </div>

              {activeEditorMeta?.modelUsed && activeEditorText.trim() && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#854D0E]/30 bg-[#FBF7EE] text-[11px] font-medium text-[#4C1D24] whitespace-nowrap">
                  <Cpu className="w-3 h-3 text-[#854D0E] shrink-0" strokeWidth={1.75} />
                  <span>Gerado com {getGeminiModelLabel(activeEditorMeta.modelUsed)}</span>
                </span>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyEditorText}
                disabled={!activeEditorText.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-[#F8F7F6] text-[#1C1917] border border-[#E7E5E4] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer"
                title="Copiar Texto da Aba Ativa"
              >
                {textCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#57534E]" strokeWidth={1.75} />
                    <span>Copiar Texto</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleManualSaveHistory}
                disabled={!activeEditorText.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-[#F8F7F6] text-[#1C1917] border border-[#E7E5E4] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer"
                title="Salvar Aba Atual no Histórico"
              >
                {historySaved ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
                    <span>Salvo</span>
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="w-3.5 h-3.5 text-[#57534E]" strokeWidth={1.75} />
                    <span>Salvar no Histórico</span>
                  </>
                )}
              </button>

              {showBatchExport ? (
                <>
                  <button
                    type="button"
                    onClick={handleExportSingleDocx}
                    disabled={!activeEditorText.trim() || isExportingSingle}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-[#F8F7F6] text-[#4C1D24] border border-[#854D0E] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer"
                    title="Baixar apenas o documento da aba atual"
                  >
                    <FileDown className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>
                      {isExportingSingle ? 'Baixando...' : 'Baixar Aba Atual (.docx)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportAllZip}
                    disabled={isExportingZip}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer"
                    title="Baixar todos os formatos gerados em pacote .zip"
                  >
                    <FileArchive className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>
                      {isExportingZip ? 'Compactando...' : 'Baixar Todos (.zip)'}
                    </span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleExportSingleDocx}
                  disabled={!activeEditorText.trim() || isExportingSingle}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer"
                  title="Exportar Word (.docx)"
                >
                  <FileDown className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{isExportingSingle ? 'Exportando...' : 'Exportar Word (.docx)'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const firstLine = activeEditorText
                    .split('\n')
                    .map((l) => l.trim())
                    .find((l) => l.length > 0);
                  const cleanTitle = firstLine
                    ? firstLine.replace(/^#+\s*/, '').replace(/^\*\*|\*\*$/g, '').slice(0, 120)
                    : FORMAT_METADATA[currentTab].title;
                  onRegisterInPlanning({
                    title: cleanTitle,
                    formatType: currentTab,
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-[#FBF7EE] text-[#4C1D24] border border-[#854D0E]/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Registrar Entrega no Planejamento 2027"
              >
                <CalendarPlus className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
                <span>Registrar Entrega no Planejamento 2027</span>
              </button>

              <button
                type="button"
                onClick={handleClearCurrentTab}
                disabled={!activeEditorText}
                className="p-1.5 rounded-lg text-[#57534E] hover:text-[#991B1B] hover:bg-red-50 border border-[#E7E5E4] bg-white transition-colors disabled:opacity-40 cursor-pointer"
                title="Limpar Aba Atual"
                aria-label="Limpar Aba Atual"
              >
                <Trash2 className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          {/* Multi-Format Web Chat Auto-Split Helper Banner */}
          {hasDetectedMultiSections && (
            <div className="px-5 py-2.5 border-b border-[#854D0E]/40 bg-[#FBF7EE] flex flex-wrap items-center justify-between gap-2 text-xs text-[#1C1917]">
              <span className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#854D0E] shrink-0" strokeWidth={1.75} />
                <span>
                  Marcadores multi-formato detectados no texto colado (===). Deseja separá-los nas abas automaticamente?
                </span>
              </span>
              <button
                type="button"
                onClick={handleDistributeMultiSections}
                className="px-3 py-1 rounded-md text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors cursor-pointer shrink-0"
              >
                Distribuir nas Abas
              </button>
            </div>
          )}

          {/* Main Editing / Preview Area */}
          <div className="flex-1 flex flex-col p-5 bg-white">
            {editorMode === 'edit' ? (
              <textarea
                value={activeEditorText}
                onChange={(e) => onChangeEditorContent(currentTab, e.target.value)}
                placeholder={`Gere ${activeMeta.shortLabel} pelo Gemini ao lado ou cole livremente o resultado obtido em um Chat Web para revisar e exportar em Word (.docx)...`}
                className="w-full flex-1 min-h-[520px] p-4 text-sm text-[#1C1917] bg-[#F8F7F6]/30 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed resize-none"
              />
            ) : !activeEditorText.trim() ? (
              <div className="flex-1 min-h-[520px] flex flex-col items-center justify-center text-center p-8 border border-dashed border-[#E7E5E4] rounded-lg">
                <p className="text-sm font-medium text-[#1C1917]">
                  Aba {activeMeta.shortLabel} vazia
                </p>
                <p className="text-xs text-[#57534E] mt-1 max-w-sm">
                  Alterne para Editor Livre para colar o texto gerado externamente ou clique em Gerar via Gemini.
                </p>
              </div>
            ) : (
              <div className="flex-1 min-h-[520px] p-6 sm:p-8 border border-[#E7E5E4] rounded-lg bg-white overflow-y-auto">
                <FormattedContentPreview text={activeEditorText} formatType={currentTab} />
              </div>
            )}
          </div>

          {/* Editor Footer */}
          <div className="px-5 py-3 border-t border-[#E7E5E4] bg-[#F8F7F6]/60 text-xs text-[#57534E] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono tabular-nums">
              <span>{activeMeta.shortLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{wordCount} palavras</span>
              <span aria-hidden="true">·</span>
              <span>{charCount} caracteres</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeEditorMeta?.modelUsed && (
                <>
                  <span className="font-medium text-[#1C1917]">
                    {getGeminiModelLabel(activeEditorMeta.modelUsed)}
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>Exportação Word: {activeMeta.docxSummary}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
        </>
      )}

      <ManageAuthoritiesModal
        isOpen={isManageAuthoritiesOpen}
        onClose={() => setIsManageAuthoritiesOpen(false)}
        crscList={crscAuthoritiesList}
        oficialList={oficialAuthoritiesList}
        onSaveLists={handleSaveAuthorityLists}
      />
    </div>
  );
};
