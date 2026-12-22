import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  FileBarChart2,
  FileDown,
  FileText,
  ExternalLink,
  Cpu,
  Copy,
  Check,
  ImagePlus,
  Trash2,
  UserCheck,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Target,
  Clock,
  Hourglass,
  AlertTriangle,
  PlayCircle,
  PackageCheck,
  Inbox,
  X,
} from 'lucide-react';
import {
  Goal2027,
  GoalAction2027,
  KnowledgeBase,
  PlanningRegistros2027,
  ActivityRecord2027,
  ExtraordinaryDemand2027,
  ReportPeriodType,
  IndividualReportHeaderType,
  ReportEvidenceImage,
  ReportSignatureConfig,
  GeminiModelSelection,
  UserSession,
  AuditLogCategory,
} from '../types';
import { MONTH_NAMES_PT } from '../constants/defaultPlanning2027';
import {
  exportManagementReportDocx,
  exportIndividualReportDocx,
} from '../services/docxService';
import {
  buildIndividualReportBaseFilename,
  exportIndividualReportPdf,
} from '../services/pdfExportService';
import {
  draftIndividualActionReportWithAI,
  buildIndividualReportWebChatPrompt,
  GEMINI_MODEL_OPTIONS,
  getGeminiModelLabel,
} from '../services/geminiService';
import { loadReportSignature, saveReportSignature } from '../services/storageService';
import { getStatusBadgeClasses } from '../utils/statusBadge';
import { extractMonthFromRecord, isRecentOrNewAction } from '../utils/dateUtils';
import {
  GoalDetailModal,
  ActionExecutionsModal,
  ExtraordinaryDemandModal,
} from './DetailModals';

type ReportsTab = 'consolidated' | 'individual';

type ConsolidatedKpiModal =
  | 'total_goals'
  | 'in_progress'
  | 'awaiting'
  | 'completed'
  | 'delayed'
  | 'demands_started'
  | 'deliveries'
  | 'extraordinary'
  | null;

interface PlanningReportsPageProps {
  goals: Goal2027[];
  registros: PlanningRegistros2027;
  knowledgeBase: KnowledgeBase;
  currentUser?: UserSession | null;
  prefillReportRequest?: {
    goalId: string;
    actionId: string;
    prefillTopics: string;
    timestamp: number;
  } | null;
  onUpdateActivityRecord?: (updated: ActivityRecord2027) => void;
  onDeleteActivityRecord?: (id: string) => void;
  onUpdateExtraordinaryDemand?: (updated: ExtraordinaryDemand2027) => void;
  onDeleteExtraordinaryDemand?: (id: string) => void;
  onAuditLog?: (acao: string, detalhes: string, categoria?: AuditLogCategory) => void;
}

function getDefaultReferenceMonth(activities: ActivityRecord2027[]): number {
  const now = new Date();
  if (now.getFullYear() === 2027) {
    return now.getMonth() + 1;
  }
  if (activities.length > 0) {
    return extractMonthFromRecord(
      activities[0].date,
      activities[0].month,
      activities[0].createdAt
    );
  }
  return now.getMonth() + 1;
}

function readImageWithDimensions(file: File): Promise<ReportEvidenceImage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');
        resolve({
          id: `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          name: file.name,
          mimeType: isPng ? 'image/png' : 'image/jpeg',
          dataUrl,
          width: img.naturalWidth || 1200,
          height: img.naturalHeight || 800,
        });
      };
      img.onerror = () => reject(new Error(`Não foi possível carregar a imagem ${file.name}.`));
      img.src = dataUrl;
    };
    reader.onerror = () => reject(new Error(`Falha ao ler o arquivo ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

export const PlanningReportsPage: React.FC<PlanningReportsPageProps> = ({
  goals,
  registros,
  knowledgeBase,
  currentUser,
  prefillReportRequest,
  onUpdateActivityRecord,
  onDeleteActivityRecord,
  onUpdateExtraordinaryDemand,
  onDeleteExtraordinaryDemand,
  onAuditLog,
}) => {
  const [activeTab, setActiveTab] = useState<ReportsTab>(
    prefillReportRequest ? 'individual' : 'consolidated'
  );

  // Sempre garantir que a página Relatórios abra no topo (sem rolagem automática para baixo)
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // =========================================================================
  // A) RELATÓRIO GERENCIAL CONSOLIDADO (1ª ABA - PADRÃO)
  // =========================================================================
  const [periodType, setPeriodType] = useState<ReportPeriodType>('mensal');
  const [selectedMonth, setSelectedMonth] = useState<number>(() =>
    getDefaultReferenceMonth(registros.activities)
  );
  const [selectedQuarter, setSelectedQuarter] = useState<number>(() =>
    Math.ceil(getDefaultReferenceMonth(registros.activities) / 3)
  );
  const [selectedSemester, setSelectedSemester] = useState<number>(() =>
    getDefaultReferenceMonth(registros.activities) <= 6 ? 1 : 2
  );
  const [selectedGoalId, setSelectedGoalId] = useState<string>('all');
  const [isExportingConsolidated, setIsExportingConsolidated] = useState<boolean>(false);

  // Modals in Reports Page
  const [activeKpiModal, setActiveKpiModal] = useState<ConsolidatedKpiModal>(null);
  const [selectedGoalModal, setSelectedGoalModal] = useState<Goal2027 | null>(null);
  const [selectedActionModal, setSelectedActionModal] = useState<{
    goal: Goal2027;
    action: GoalAction2027;
  } | null>(null);
  const [selectedExtraModal, setSelectedExtraModal] =
    useState<ExtraordinaryDemand2027 | null>(null);

  const periodMonths = useMemo<number[]>(() => {
    if (periodType === 'mensal') return [selectedMonth];
    if (periodType === 'trimestral') {
      const start = (selectedQuarter - 1) * 3 + 1;
      return [start, start + 1, start + 2];
    }
    if (periodType === 'semestral') {
      return selectedSemester === 1 ? [1, 2, 3, 4, 5, 6] : [7, 8, 9, 10, 11, 12];
    }
    return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  }, [periodType, selectedMonth, selectedQuarter, selectedSemester]);

  const periodLabel = useMemo(() => {
    if (periodType === 'mensal') {
      return `${MONTH_NAMES_PT[selectedMonth - 1]} de 2027`;
    }
    if (periodType === 'trimestral') {
      return `${selectedQuarter}º Trimestre de 2027`;
    }
    if (periodType === 'semestral') {
      return selectedSemester === 1
        ? '1º Semestre (Jan a Jun de 2027)'
        : '2º Semestre (Jul a Dez de 2027)';
    }
    return 'Anual (Janeiro a Dezembro de 2027)';
  }, [periodType, selectedMonth, selectedQuarter, selectedSemester]);

  const filteredGoals = useMemo(() => {
    if (selectedGoalId === 'all') return goals;
    return goals.filter((g) => g.id === selectedGoalId);
  }, [goals, selectedGoalId]);

  const filteredActivities = useMemo(() => {
    return registros.activities.filter((a) => {
      const m = extractMonthFromRecord(a.date, a.month, a.createdAt);
      if (!periodMonths.includes(m)) return false;
      if (selectedGoalId !== 'all' && a.goalId !== selectedGoalId) return false;
      return true;
    });
  }, [registros.activities, periodMonths, selectedGoalId]);

  const filteredExtraordinary = useMemo(() => {
    return registros.extraordinaryDemands.filter((d) => {
      const m = extractMonthFromRecord(d.date, d.month, d.createdAt);
      return periodMonths.includes(m);
    });
  }, [registros.extraordinaryDemands, periodMonths]);

  const metricsBreakdown = useMemo(() => {
    const actionEntries = filteredGoals.flatMap((g) =>
      g.actions.map((a) => ({ goal: g, action: a }))
    );

    const actionsInProgressList = actionEntries.filter(
      (e) => e.action.status === 'Em andamento'
    );
    const actionsAwaitingList = actionEntries.filter(
      (e) => e.action.status === 'Aguardando'
    );
    const actionsCompletedList = actionEntries.filter(
      (e) => e.action.status === 'Concluída'
    );
    const actionsDelayedList = actionEntries.filter(
      (e) => e.action.status === 'Atrasada'
    );

    const demandsStartedActionsList = actionEntries.filter(
      (e) =>
        e.action.months.some((m) => periodMonths.includes(m)) &&
        (e.action.status === 'Em andamento' || e.action.status === 'Aguardando')
    );

    const demandsStartedActivitiesList = filteredActivities.filter(
      (a) => a.validationStatus === 'Em Execução' || a.validationStatus === 'Aguardando'
    );

    const registeredDeliveriesQty = filteredActivities.reduce(
      (sum, item) => sum + (Number(item.quantity) || 1),
      0
    );

    return {
      actionsInProgressList,
      actionsAwaitingList,
      actionsCompletedList,
      actionsDelayedList,
      demandsStartedActionsList,
      demandsStartedActivitiesList,
      demandsStartedCount:
        demandsStartedActionsList.length + demandsStartedActivitiesList.length,
      registeredDeliveriesQty,
    };
  }, [filteredGoals, filteredActivities, periodMonths]);

  const summaryStats = useMemo(
    () => ({
      totalGoals: filteredGoals.length,
      actionsInProgress: metricsBreakdown.actionsInProgressList.length,
      actionsAwaiting: metricsBreakdown.actionsAwaitingList.length,
      actionsCompleted: metricsBreakdown.actionsCompletedList.length,
      actionsDelayed: metricsBreakdown.actionsDelayedList.length,
      demandsStarted: metricsBreakdown.demandsStartedCount,
      registeredDeliveries: metricsBreakdown.registeredDeliveriesQty,
      extraordinaryCount: filteredExtraordinary.length,
    }),
    [filteredGoals.length, metricsBreakdown, filteredExtraordinary.length]
  );

  const goalFilterLabel =
    selectedGoalId === 'all'
      ? 'Todas as 10 Metas'
      : `${filteredGoals[0]?.number || ''} — ${filteredGoals[0]?.shortTitle || ''}`;

  const handleExportConsolidatedReport = async () => {
    try {
      setIsExportingConsolidated(true);
      await exportManagementReportDocx({
        periodLabel,
        goalFilterLabel,
        goals: filteredGoals,
        activities: filteredActivities,
        extraordinaryDemands: filteredExtraordinary,
        summaryStats,
      });
      onAuditLog?.(
        'Exportação de Relatório Gerencial (.docx)',
        `Período: ${periodLabel} · Escopo: ${goalFilterLabel}`,
        'ia'
      );
    } finally {
      setIsExportingConsolidated(false);
    }
  };

  // =========================================================================
  // B) CONSTRUTOR DE RELATÓRIO INDIVIDUAL / CIRCUNSTANCIADO (2º ABAIXO)
  // =========================================================================
  const [indGoalId, setIndGoalId] = useState<string>(goals[0]?.id || 'meta_01');
  const selectedIndGoal = useMemo(
    () => goals.find((g) => g.id === indGoalId) || goals[0],
    [goals, indGoalId]
  );

  const [indActionId, setIndActionId] = useState<string>(
    goals[0]?.actions[0]?.id || 'm01_a01'
  );
  const selectedIndAction = useMemo(() => {
    const list = selectedIndGoal?.actions || [];
    return list.find((a) => a.id === indActionId) || list[0];
  }, [selectedIndGoal, indActionId]);

  const [reportIdCode, setReportIdCode] = useState<string>('0001');
  const [headerType, setHeaderType] = useState<IndividualReportHeaderType>(
    'RELATÓRIO DE EXECUÇÃO DE AÇÃO'
  );
  const [rawTopics, setRawTopics] = useState<string>('');
  const [bodyText, setBodyText] = useState<string>('');
  const [images, setImages] = useState<ReportEvidenceImage[]>([]);
  const [signature, setSignature] = useState<ReportSignatureConfig>(() => {
    const stored = loadReportSignature();
    if (currentUser) {
      return {
        serverName: currentUser.nomeCompleto || stored.serverName,
        role: currentUser.cargo || stored.role,
        sector: currentUser.setor || stored.sector || 'Equipe de Comunicação CRSC',
      };
    }
    return stored;
  });

  useEffect(() => {
    if (!currentUser) return;
    const nextSig: ReportSignatureConfig = {
      serverName: currentUser.nomeCompleto,
      role: currentUser.cargo,
      sector: currentUser.setor || 'Equipe de Comunicação CRSC',
    };
    setSignature(nextSig);
    saveReportSignature(nextSig);
  }, [currentUser?.id, currentUser?.nomeCompleto, currentUser?.cargo, currentUser?.setor]);

  const [selectedModel, setSelectedModel] = useState<GeminiModelSelection>(
    !knowledgeBase.defaultAdminModel || knowledgeBase.defaultAdminModel === 'auto'
      ? 'gemini-3.5-flash-lite'
      : knowledgeBase.defaultAdminModel
  );
  const [draftedModelUsed, setDraftedModelUsed] = useState<string | null>(null);
  const [isDraftingAI, setIsDraftingAI] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState<boolean>(false);
  const [isExportingDocx, setIsExportingDocx] = useState<boolean>(false);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const prefillIndividualSection = (params: {
    goalId: string;
    actionId: string;
    prefillTopics: string;
  }) => {
    setIndGoalId(params.goalId);
    setIndActionId(params.actionId);
    setRawTopics(params.prefillTopics);
    setAiError(null);
    setAiNotice('Tópicos carregados a partir do registro selecionado. Revise e acione a IA.');
    setActiveTab('individual');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!prefillReportRequest) return;
    prefillIndividualSection({
      goalId: prefillReportRequest.goalId,
      actionId: prefillReportRequest.actionId,
      prefillTopics: prefillReportRequest.prefillTopics,
    });
  }, [prefillReportRequest]);

  useEffect(() => {
    setSelectedModel(
      !knowledgeBase.defaultAdminModel || knowledgeBase.defaultAdminModel === 'auto'
        ? 'gemini-3.5-flash-lite'
        : knowledgeBase.defaultAdminModel
    );
  }, [knowledgeBase.defaultAdminModel]);

  const handleSelectIndGoal = (newGoalId: string) => {
    setIndGoalId(newGoalId);
    const goalObj = goals.find((g) => g.id === newGoalId);
    if (goalObj && goalObj.actions.length > 0) {
      setIndActionId(goalObj.actions[0].id);
    }
  };

  const handleSignatureChange = <K extends keyof ReportSignatureConfig>(
    field: K,
    value: ReportSignatureConfig[K]
  ) => {
    const next = { ...signature, [field]: value };
    setSignature(next);
    saveReportSignature(next);
  };

  const baseFilenamePreview = useMemo(() => {
    if (!selectedIndGoal || !selectedIndAction) return 'Plan2027_ECOM_Meta01_Ação01_Relatório_0001';
    return buildIndividualReportBaseFilename(selectedIndGoal, selectedIndAction, reportIdCode);
  }, [selectedIndGoal, selectedIndAction, reportIdCode]);

  const handleDraftWithAI = async () => {
    if (!selectedIndGoal || !selectedIndAction) return;
    if (!rawTopics.trim()) {
      setAiError('Informe os tópicos básicos ou apontamentos antes de acionar a IA.');
      return;
    }

    setAiError(null);
    setAiNotice(null);
    setIsDraftingAI(true);
    try {
      const res = await draftIndividualActionReportWithAI({
        goal: selectedIndGoal,
        action: selectedIndAction,
        headerType,
        reportIdCode,
        rawTopics,
        knowledgeBase,
        modelSelection: selectedModel,
        onFallbackNotice: (msg) => setAiNotice(msg),
      });
      setBodyText(res.text);
      setDraftedModelUsed(res.modelUsed);
      setAiNotice(
        `Minuta redigida com ${getGeminiModelLabel(res.modelUsed)}. Revise antes de exportar.`
      );
      onAuditLog?.(
        'Redação de Relatório Individual com IA',
        `${selectedIndGoal.number} – ${selectedIndAction.code} (${headerType}) · Modelo: ${getGeminiModelLabel(res.modelUsed)}`,
        'ia'
      );
    } catch (err: any) {
      setAiError(err?.message || 'Não foi possível redigir a minuta com a IA configurada.');
    } finally {
      setIsDraftingAI(false);
    }
  };

  const handleCopyPromptForWebChat = async () => {
    if (!selectedIndGoal || !selectedIndAction) return;
    if (!rawTopics.trim()) {
      setAiError('Informe os tópicos básicos ou apontamentos antes de copiar o prompt.');
      return;
    }
    setAiError(null);
    const prompt = buildIndividualReportWebChatPrompt({
      goal: selectedIndGoal,
      action: selectedIndAction,
      headerType,
      reportIdCode,
      rawTopics,
      knowledgeBase,
    });
    await navigator.clipboard.writeText(prompt);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2500);
  };

  const handleImageFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setImageUploadError(null);

    const added: ReportEvidenceImage[] = [];
    for (const file of Array.from(fileList)) {
      const lower = file.name.toLowerCase();
      const isSupported =
        file.type === 'image/png' ||
        file.type === 'image/jpeg' ||
        lower.endsWith('.png') ||
        lower.endsWith('.jpg') ||
        lower.endsWith('.jpeg');

      if (!isSupported) {
        setImageUploadError(`Formato não suportado (${file.name}). Envie apenas arquivos .png ou .jpg.`);
        continue;
      }

      try {
        const parsedImg = await readImageWithDimensions(file);
        added.push(parsedImg);
      } catch (err: any) {
        setImageUploadError(err?.message || `Erro ao processar imagem ${file.name}.`);
      }
    }

    if (added.length > 0) {
      setImages((prev) => [...prev, ...added]);
    }
    if (imageInputRef.current) {
      imageInputRef.current.value = '';
    }
  };

  const handleRemoveImage = (id: string) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
  };

  const handleExportIndividualDocx = async () => {
    if (!selectedIndGoal || !selectedIndAction || !bodyText.trim()) return;
    try {
      setIsExportingDocx(true);
      await exportIndividualReportDocx({
        goal: selectedIndGoal,
        action: selectedIndAction,
        reportIdCode,
        headerType,
        bodyText,
        images,
        signature,
      });
      onAuditLog?.(
        'Exportação de Relatório Individual (.docx)',
        `${selectedIndGoal.number} – ${selectedIndAction.code} · ID ${reportIdCode} (${headerType})`,
        'ia'
      );
    } finally {
      setIsExportingDocx(false);
    }
  };

  const handleExportIndividualPdf = async () => {
    if (!selectedIndGoal || !selectedIndAction || !bodyText.trim()) return;
    try {
      setIsExportingPdf(true);
      await exportIndividualReportPdf({
        goal: selectedIndGoal,
        action: selectedIndAction,
        reportIdCode,
        headerType,
        bodyText,
        images,
        signature,
      });
      onAuditLog?.(
        'Exportação de Relatório Individual (.pdf)',
        `${selectedIndGoal.number} – ${selectedIndAction.code} · ID ${reportIdCode} (${headerType})`,
        'ia'
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const goalMap = new Map<string, Goal2027>(goals.map((g) => [g.id, g]));

  const kpiModalTitle = useMemo(() => {
    switch (activeKpiModal) {
      case 'total_goals':
        return `Metas no Escopo (${summaryStats.totalGoals})`;
      case 'in_progress':
        return `Ações Em Andamento (${summaryStats.actionsInProgress})`;
      case 'awaiting':
        return `Ações Aguardando (${summaryStats.actionsAwaiting})`;
      case 'completed':
        return `Ações Concluídas (${summaryStats.actionsCompleted})`;
      case 'delayed':
        return `Ações Atrasadas (${summaryStats.actionsDelayed})`;
      case 'demands_started':
        return `Demandas Iniciadas no Período (${summaryStats.demandsStarted})`;
      case 'deliveries':
        return `Entregas Registradas no Período (${summaryStats.registeredDeliveries} unidades em ${filteredActivities.length} registros)`;
      case 'extraordinary':
        return `Demandas Extraordinárias no Período (${summaryStats.extraordinaryCount})`;
      default:
        return '';
    }
  }, [activeKpiModal, summaryStats, filteredActivities.length]);

  return (
    <div className="space-y-6">
      {/* Two Distinct Internal Tabs (1st: Consolidated default, 2nd: Individual) */}
      <div className="bg-white rounded-xl border border-[#E7E5E4] p-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            setActiveTab('consolidated');
            window.scrollTo(0, 0);
          }}
          className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'consolidated'
              ? 'bg-[#4C1D24] text-white'
              : 'text-[#57534E] hover:bg-[#F8F7F6] hover:text-[#1C1917]'
          }`}
        >
          <FileBarChart2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>Relatório Gerencial Consolidado</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('individual');
            window.scrollTo(0, 0);
          }}
          className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'individual'
              ? 'bg-[#4C1D24] text-white'
              : 'text-[#57534E] hover:bg-[#F8F7F6] hover:text-[#1C1917]'
          }`}
        >
          <FileText className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>Relatório Individual / Circunstanciado</span>
        </button>
      </div>

      {/* =================================================================== */}
      {/* 1ª ABA: RELATÓRIO GERENCIAL CONSOLIDADO (PADRÃO AO ABRIR)           */}
      {/* =================================================================== */}
      {activeTab === 'consolidated' && (
      <section id="consolidated-report-section" className="space-y-6">
        {/* Filter & Export Bar */}
        <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E7E5E4] pb-4">
            <div>
              <h2 className="text-lg font-semibold text-[#1C1917] flex items-center gap-2">
                <FileBarChart2 className="w-5 h-5 text-[#4C1D24]" strokeWidth={1.75} />
                <span>Relatório Gerencial Consolidado — Planejamento 2027</span>
              </h2>
              <p className="text-xs text-[#57534E] mt-1">
                Filtre por periodicidade (mensal, trimestral, semestral ou anual) e clique em qualquer indicador, meta ou entrega para inspecionar os detalhes.
              </p>
            </div>

            <button
              type="button"
              onClick={handleExportConsolidatedReport}
              disabled={isExportingConsolidated}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer self-start lg:self-auto"
            >
              <FileDown className="w-4 h-4" strokeWidth={1.75} />
              <span>
                {isExportingConsolidated
                  ? 'Gerando Relatório...'
                  : 'Exportar Relatório Gerencial (.docx)'}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Period Type */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1C1917] block">Periodicidade</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-[#F8F7F6] rounded-lg border border-[#E7E5E4]">
                {(
                  [
                    { id: 'mensal', label: 'Mensal' },
                    { id: 'trimestral', label: 'Trimestral' },
                    { id: 'semestral', label: 'Semestral' },
                    { id: 'anual', label: 'Anual' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPeriodType(opt.id)}
                    className={`py-1.5 px-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      periodType === opt.id
                        ? 'bg-[#4C1D24] text-white'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Period Sub-Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5">
                <Calendar size={14} className="text-[#854D0E] shrink-0" strokeWidth={1.75} />
                <span>
                  {periodType === 'mensal'
                    ? 'Mês de Referência'
                    : periodType === 'trimestral'
                    ? 'Trimestre'
                    : periodType === 'semestral'
                    ? 'Semestre'
                    : 'Exercício'}
                </span>
              </label>
              {periodType === 'mensal' && (
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="w-full p-2 text-xs font-medium text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                >
                  {MONTH_NAMES_PT.map((m, idx) => (
                    <option key={m} value={idx + 1}>
                      {m} / 2027
                    </option>
                  ))}
                </select>
              )}
              {periodType === 'trimestral' && (
                <select
                  value={selectedQuarter}
                  onChange={(e) => setSelectedQuarter(Number(e.target.value))}
                  className="w-full p-2 text-xs font-medium text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                >
                  <option value={1}>1º Trimestre (Jan - Mar)</option>
                  <option value={2}>2º Trimestre (Abr - Jun)</option>
                  <option value={3}>3º Trimestre (Jul - Set)</option>
                  <option value={4}>4º Trimestre (Out - Dez)</option>
                </select>
              )}
              {periodType === 'semestral' && (
                <select
                  value={selectedSemester}
                  onChange={(e) => setSelectedSemester(Number(e.target.value))}
                  className="w-full p-2 text-xs font-medium text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                >
                  <option value={1}>1º Semestre (Jan - Jun)</option>
                  <option value={2}>2º Semestre (Jul - Dez)</option>
                </select>
              )}
              {periodType === 'anual' && (
                <div className="p-2 text-xs font-medium text-[#57534E] bg-[#F8F7F6] border border-[#E7E5E4] rounded-lg">
                  Ano completo (Jan - Dez 2027)
                </div>
              )}
            </div>

            {/* Goal Filter */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1C1917] block">
                Filtrar por Meta
              </label>
              <select
                value={selectedGoalId}
                onChange={(e) => setSelectedGoalId(e.target.value)}
                className="w-full p-2 text-xs font-medium text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              >
                <option value="all">Todas as 10 Metas</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.number} — {g.shortTitle}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Report Preview */}
        <div className="bg-white rounded-xl border border-[#E7E5E4] p-6 space-y-6">
          <div className="border-b border-[#E7E5E4] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#4C1D24] flex items-center gap-2">
                <Calendar size={16} className="text-[#854D0E] shrink-0" strokeWidth={1.75} />
                <span>Prévia do Relatório Gerencial · {periodLabel}</span>
              </h3>
              <p className="text-xs text-[#57534E] mt-0.5">Recorte: {goalFilterLabel}</p>
            </div>
            <span className="text-[11px] text-[#854D0E] font-medium">
              Clique nos cartões abaixo para listar os itens correspondentes
            </span>
          </div>

          {/* 8 Clickable Summary Indicator Cards (2 rows of 4) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => setActiveKpiModal('total_goals')}
              className="p-3.5 rounded-lg bg-[#F8F7F6] border border-[#E7E5E4] hover:border-[#4C1D24] text-left transition-colors cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between text-[11px] text-[#57534E]">
                <span>Metas no Escopo</span>
                <Target className="w-3.5 h-3.5 text-[#4C1D24]" strokeWidth={1.75} />
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-[#1C1917]">
                {summaryStats.totalGoals}
              </div>
              <div className="text-[10px] font-medium text-[#854D0E]">Ver metas</div>
            </button>

            <button
              type="button"
              onClick={() => setActiveKpiModal('in_progress')}
              className="p-3.5 rounded-lg bg-[#F8F7F6] border border-[#E7E5E4] hover:border-[#4C1D24] text-left transition-colors cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between text-[11px] text-[#57534E]">
                <span>Em Andamento</span>
                <Clock className="w-3.5 h-3.5 text-sky-700" strokeWidth={1.75} />
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-[#1C1917]">
                {summaryStats.actionsInProgress}
              </div>
              <div className="text-[10px] font-medium text-[#854D0E]">Ver ações</div>
            </button>

            <button
              type="button"
              onClick={() => setActiveKpiModal('awaiting')}
              className="p-3.5 rounded-lg bg-[#F8F7F6] border border-[#E7E5E4] hover:border-[#4C1D24] text-left transition-colors cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between text-[11px] text-[#57534E]">
                <span>Aguardando</span>
                <Hourglass className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-[#1C1917]">
                {summaryStats.actionsAwaiting}
              </div>
              <div className="text-[10px] font-medium text-[#854D0E]">Ver ações</div>
            </button>

            <button
              type="button"
              onClick={() => setActiveKpiModal('completed')}
              className="p-3.5 rounded-lg bg-[#F8F7F6] border border-[#E7E5E4] hover:border-[#4C1D24] text-left transition-colors cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between text-[11px] text-[#57534E]">
                <span>Ações Concluídas</span>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" strokeWidth={1.75} />
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-[#1C1917]">
                {summaryStats.actionsCompleted}
              </div>
              <div className="text-[10px] font-medium text-[#854D0E]">Ver ações</div>
            </button>

            <button
              type="button"
              onClick={() => setActiveKpiModal('delayed')}
              className="p-3.5 rounded-lg bg-[#F8F7F6] border border-[#E7E5E4] hover:border-[#4C1D24] text-left transition-colors cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between text-[11px] text-[#57534E]">
                <span>Atrasadas</span>
                <AlertTriangle className="w-3.5 h-3.5 text-[#991B1B]" strokeWidth={1.75} />
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-[#1C1917]">
                {summaryStats.actionsDelayed}
              </div>
              <div className="text-[10px] font-medium text-[#854D0E]">Ver ações</div>
            </button>

            <button
              type="button"
              onClick={() => setActiveKpiModal('demands_started')}
              className="p-3.5 rounded-lg bg-[#FBF7EE] border border-[#854D0E]/40 hover:border-[#4C1D24] text-left transition-colors cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between text-[11px] text-[#4C1D24] font-semibold">
                <span>Demandas Iniciadas no Período</span>
                <PlayCircle className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-[#4C1D24]">
                {summaryStats.demandsStarted}
              </div>
              <div className="text-[10px] font-medium text-[#854D0E]">
                Andamento / Aguardando
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveKpiModal('deliveries')}
              className="p-3.5 rounded-lg bg-[#F8F7F6] border border-[#E7E5E4] hover:border-[#4C1D24] text-left transition-colors cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between text-[11px] text-[#57534E]">
                <span>Entregas Registradas no Período</span>
                <PackageCheck className="w-3.5 h-3.5 text-[#4C1D24]" strokeWidth={1.75} />
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-[#1C1917]">
                {summaryStats.registeredDeliveries}
              </div>
              <div className="text-[10px] font-medium text-[#854D0E]">
                {filteredActivities.length} registros vinculados
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveKpiModal('extraordinary')}
              className="p-3.5 rounded-lg bg-[#F8F7F6] border border-[#E7E5E4] hover:border-[#4C1D24] text-left transition-colors cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between text-[11px] text-[#57534E]">
                <span>Extraordinárias</span>
                <Inbox className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-[#1C1917]">
                {summaryStats.extraordinaryCount}
              </div>
              <div className="text-[10px] font-medium text-[#854D0E]">Ver demandas</div>
            </button>
          </div>

          {/* Goals Status Table */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-[#1C1917]">Status das Metas e Ações</h4>
            <div className="overflow-x-auto border border-[#E7E5E4] rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8F7F6] border-b border-[#E7E5E4] text-[#57534E]">
                    <th className="py-2.5 px-3 font-semibold">Meta / Ação</th>
                    <th className="py-2.5 px-3 font-semibold">Prazo</th>
                    <th className="py-2.5 px-3 font-semibold">Realizado / Meta</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E5E4]">
                  {filteredGoals.flatMap((g) =>
                    g.actions.map((a) => {
                      const pct =
                        a.metaNumerica > 0
                          ? Math.min(
                              100,
                              Math.round((a.realizadoAtual / a.metaNumerica) * 100)
                            )
                          : 0;
                      return (
                        <tr
                          key={a.id}
                          onClick={() => setSelectedActionModal({ goal: g, action: a })}
                          className="hover:bg-[#F8F7F6]/80 transition-colors cursor-pointer"
                        >
                          <td className="py-2.5 px-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedGoalModal(g);
                                }}
                                title="Ver detalhes completos da Meta"
                                className="inline-flex items-center px-2 py-0.5 rounded-md border border-[#854D0E]/40 bg-[#FBF7EE] hover:bg-[#F3E9D2] hover:border-[#854D0E] text-[11px] font-semibold text-[#854D0E] transition-colors cursor-pointer"
                              >
                                {g.number}
                              </button>
                              <span className="font-medium text-[#1C1917]">
                                {a.code}: {a.title}
                              </span>
                              {isRecentOrNewAction(a) && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-[#4C1D24]/30 bg-[#4C1D24]/10 text-[10px] font-bold text-[#4C1D24] whitespace-nowrap">
                                  Nova ação registrada
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-[#57534E]">
                            <span className="inline-flex items-center gap-1.5">
                              <Calendar
                                size={14}
                                className="text-[#854D0E] shrink-0"
                                strokeWidth={1.75}
                              />
                              <span>{a.deadlineLabel}</span>
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-[#1C1917]">
                            {a.realizadoAtual} / {a.metaNumerica} {a.unitLabel} ({pct}%)
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${getStatusBadgeClasses(
                                a.status
                              )}`}
                            >
                              {a.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Deliveries in Period */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-[#1C1917]">
              Entregas Registradas no Período ({summaryStats.registeredDeliveries} entregas em{' '}
              {filteredActivities.length} registros)
            </h4>
            {filteredActivities.length === 0 ? (
              <p className="text-xs text-[#57534E]">
                Nenhuma entrega vinculada registrada neste recorte.
              </p>
            ) : (
              <div className="divide-y divide-[#E7E5E4] border border-[#E7E5E4] rounded-lg">
                {filteredActivities.map((item) => {
                  const g = goalMap.get(item.goalId);
                  const act = g?.actions.find((a) => a.id === item.actionId);
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        if (g && act) setSelectedActionModal({ goal: g, action: act });
                      }}
                      className="p-3.5 text-xs space-y-1 hover:bg-[#F8F7F6]/80 transition-colors cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-[#854D0E]">
                          <Calendar
                            size={14}
                            className="text-[#854D0E] shrink-0"
                            strokeWidth={1.75}
                          />
                          <span>{item.date || 'Sem data'}</span>
                        </span>
                        {g ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedGoalModal(g);
                            }}
                            title="Ver detalhes completos da Meta"
                            className="inline-flex items-center px-2 py-0.5 rounded-md border border-[#854D0E]/40 bg-[#FBF7EE] hover:bg-[#F3E9D2] hover:border-[#854D0E] text-[11px] font-semibold text-[#854D0E] transition-colors cursor-pointer"
                          >
                            {g.number} ({act?.code})
                          </button>
                        ) : (
                          <span className="font-semibold text-[#4C1D24]">
                            {item.goalId} ({item.actionId})
                          </span>
                        )}
                        <span className="text-[#57534E]">· {item.unitOrLocation}</span>
                        <span className="font-mono tabular-nums text-[#1C1917]">
                          · Qtd: {item.quantity}
                        </span>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${getStatusBadgeClasses(
                            item.validationStatus
                          )}`}
                        >
                          {item.validationStatus}
                        </span>
                      </div>
                      {item.title && <div className="font-medium text-[#1C1917]">{item.title}</div>}
                      {item.evidenceLink && (
                        <div className="text-[11px] text-[#4C1D24] flex items-center gap-1 break-all">
                          <ExternalLink className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                          <span>{item.evidenceLink}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Extraordinary Demands in Period */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-[#1C1917]">
              Demandas Extraordinárias no Período ({filteredExtraordinary.length})
            </h4>
            {filteredExtraordinary.length === 0 ? (
              <p className="text-xs text-[#57534E]">
                Nenhuma demanda extraordinária registrada neste recorte.
              </p>
            ) : (
              <div className="divide-y divide-[#E7E5E4] border border-[#E7E5E4] rounded-lg">
                {filteredExtraordinary.map((d) => (
                  <div
                    key={d.id}
                    onClick={() => setSelectedExtraModal(d)}
                    className="p-3.5 text-xs space-y-1 hover:bg-[#F8F7F6]/80 transition-colors cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-[#854D0E]">
                        <Calendar
                          size={14}
                          className="text-[#854D0E] shrink-0"
                          strokeWidth={1.75}
                        />
                        <span>{d.date || 'Sem data'}</span>
                      </span>
                      <span className="font-semibold text-[#1C1917]">{d.requester}</span>
                      <span className="text-[#57534E]">({d.origin})</span>
                    </div>
                    <p className="text-[#1C1917]">{d.description}</p>
                    {d.evidenceLink && (
                      <div className="text-[11px] text-[#4C1D24] flex items-center gap-1 break-all">
                        <ExternalLink className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                        <span>{d.evidenceLink}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
      )}

      {/* =================================================================== */}
      {/* 2ª ABA: CONSTRUTOR DE RELATÓRIO INDIVIDUAL / CIRCUNSTANCIADO        */}
      {/* =================================================================== */}
      {activeTab === 'individual' && (
      <section id="individual-report-section" className="space-y-6">
        {/* Header + Goal/Action + Identifier + Type */}
        <div className="bg-white rounded-xl border border-[#E7E5E4] p-6 space-y-5">
          <div className="border-b border-[#E7E5E4] pb-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[#1C1917] flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#4C1D24]" strokeWidth={1.75} />
                <span>Construtor de Relatório Individual / Circunstanciado</span>
              </h2>
              <p className="text-xs text-[#57534E] mt-1">
                Elabore relatórios formais vinculados às metas do Planejamento 2027 para prestação de contas interna, anexe evidências visuais e exporte em Word (.docx) ou PDF.
              </p>
            </div>
            <div className="bg-[#F8F7F6] border border-[#E7E5E4] rounded-lg px-3 py-2 text-[11px]">
              <span className="text-[#57534E] block">Nome do arquivo de saída:</span>
              <span className="font-mono font-semibold text-[#4C1D24] break-all">
                {baseFilenamePreview}.docx / .pdf
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Meta */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1C1917] block">
                Meta Estratégica (01 a 10)
              </label>
              <select
                value={indGoalId}
                onChange={(e) => handleSelectIndGoal(e.target.value)}
                className="w-full p-2.5 text-xs font-medium text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              >
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.number} — {g.shortTitle}
                  </option>
                ))}
              </select>
            </div>

            {/* Ação */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1C1917] block">
                Ação Vinculada
              </label>
              <select
                value={selectedIndAction?.id || ''}
                onChange={(e) => setIndActionId(e.target.value)}
                className="w-full p-2.5 text-xs font-medium text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              >
                {(selectedIndGoal?.actions || []).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} — {a.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Identificador / Nº Sequencial */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1C1917] block">
                Identificador / Nº Sequencial (XYZW)
              </label>
              <input
                type="text"
                value={reportIdCode}
                onChange={(e) => setReportIdCode(e.target.value)}
                placeholder="Ex: 0001 ou Placa_UA_Campinas"
                className="w-full p-2.5 text-xs font-mono text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              />
            </div>

            {/* Tipo de Cabeçalho */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1C1917] block">
                Tipo de Cabeçalho Oficial
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(
                  [
                    'RELATÓRIO DE EXECUÇÃO DE AÇÃO',
                    'RELATÓRIO CIRCUNSTANCIADO',
                  ] as IndividualReportHeaderType[]
                ).map((typeOpt) => (
                  <button
                    key={typeOpt}
                    type="button"
                    onClick={() => setHeaderType(typeOpt)}
                    className={`py-2 px-3 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer text-center ${
                      headerType === typeOpt
                        ? 'bg-[#4C1D24] text-white border-[#4C1D24]'
                        : 'bg-white text-[#57534E] border-[#E7E5E4] hover:border-[#854D0E]/50 hover:text-[#1C1917]'
                    }`}
                  >
                    {typeOpt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Official Header Preview */}
          {selectedIndGoal && selectedIndAction && (
            <div className="bg-[#F8F7F6] border border-[#E7E5E4] rounded-lg p-3.5 text-xs space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#854D0E]">
                Prévia do Cabeçalho Vinculado
              </div>
              <div className="font-bold text-[#4C1D24]">{headerType}</div>
              <div className="font-bold text-[#1C1917]">
                {selectedIndGoal.number} – {selectedIndGoal.title}
              </div>
              <div className="font-semibold text-[#1C1917]">
                {selectedIndAction.code.toUpperCase()} – {selectedIndAction.title}
              </div>
            </div>
          )}
        </div>

        {/* 2-Column Builder */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (5 cols) */}
          <div className="lg:col-span-5 space-y-5">
            {/* Raw Topics & AI Drafting */}
            <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-3">
              <label className="text-xs font-semibold text-[#1C1917] block">
                Tópicos Básicos / Apontamentos do Fato
              </label>
              <p className="text-[11px] text-[#57534E]">
                Liste datas, locais, unidades, entregas gráficas ou ocorrências para que a IA estruture a redação administrativa formal.
              </p>
              <textarea
                value={rawTopics}
                onChange={(e) => setRawTopics(e.target.value)}
                rows={6}
                placeholder="Ex: Em 14/05/2027 foi realizada a entrega e instalação de 2 placas de identificação visual na Unidade de Atendimento de Campinas, conforme padrão visual CRSC, atendendo demanda da Diretoria..."
                className="w-full p-3 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] resize-y"
              />

              {aiError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-[#991B1B] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                  <span>{aiError}</span>
                </div>
              )}

              {aiNotice && (
                <div className="p-2.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs text-[#166534] flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                  <span>{aiNotice}</span>
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 p-2.5 rounded-lg bg-[#F8F7F6] border border-[#E7E5E4]">
                  <label
                    htmlFor="report-model-select"
                    className="text-[11px] font-semibold text-[#57534E] flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Cpu className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
                    <span>Modelo Gemini:</span>
                  </label>
                  <select
                    id="report-model-select"
                    value={selectedModel}
                    onChange={(e) => setSelectedModel(e.target.value as GeminiModelSelection)}
                    className="flex-1 p-1.5 text-xs font-medium text-[#1C1917] bg-white border border-[#E7E5E4] rounded-md focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                  >
                    {GEMINI_MODEL_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.id === 'auto' ? opt.label : `${opt.label} — ${opt.description}`}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={handleDraftWithAI}
                    disabled={isDraftingAI || !rawTopics.trim()}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Cpu className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    <span>
                      {isDraftingAI ? 'Redigindo Minuta...' : 'Redigir Relatório com IA'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyPromptForWebChat}
                    disabled={!rawTopics.trim()}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-medium bg-[#F8F7F6] hover:bg-[#E7E5E4]/70 text-[#1C1917] border border-[#E7E5E4] transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    {copiedPrompt ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#166534]" strokeWidth={1.75} />
                        <span>Prompt Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#4C1D24]" strokeWidth={1.75} />
                        <span>Copiar Prompt para Chat Web</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Visual Evidence Upload */}
            <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-[#1C1917]">
                    Evidências Visuais (.png, .jpg)
                  </h3>
                  <p className="text-[11px] text-[#57534E] mt-0.5">
                    Inseridas centralizadas no corpo do documento Word e PDF.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#F8F7F6] hover:bg-[#E7E5E4]/60 text-[#1C1917] border border-[#E7E5E4] cursor-pointer shrink-0"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#4C1D24]" strokeWidth={1.75} />
                  <span>Anexar Imagens</span>
                </button>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/png,image/jpeg,.png,.jpg,.jpeg"
                  multiple
                  onChange={(e) => handleImageFilesSelected(e.target.files)}
                  className="hidden"
                />
              </div>

              {imageUploadError && (
                <p className="text-xs text-[#991B1B]">{imageUploadError}</p>
              )}

              {images.length === 0 ? (
                <div className="border border-dashed border-[#D6D3D1] rounded-lg p-4 text-center text-[11px] text-[#57534E]">
                  Nenhuma imagem anexada. Opcional: anexe fotos, prints de publicação ou comprovantes visuais.
                </div>
              ) : (
                <div className="space-y-2">
                  {images.map((img) => (
                    <div
                      key={img.id}
                      className="flex items-center justify-between gap-3 p-2 rounded-lg border border-[#E7E5E4] bg-[#F8F7F6]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={img.dataUrl}
                          alt={img.name}
                          className="w-11 h-11 object-cover rounded border border-[#E7E5E4] shrink-0 bg-white"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#1C1917] truncate">
                            {img.name}
                          </div>
                          <div className="text-[11px] font-mono text-[#57534E]">
                            {img.width}x{img.height}px
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(img.id)}
                        className="p-1.5 rounded text-[#57534E] hover:text-[#991B1B] cursor-pointer shrink-0"
                        title="Remover imagem"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Signature Block */}
            <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-3">
              <div className="flex items-center gap-2 border-b border-[#E7E5E4] pb-2.5">
                <UserCheck className="w-4 h-4 text-[#4C1D24]" strokeWidth={1.75} />
                <h3 className="text-xs font-semibold text-[#1C1917]">
                  Assinatura Institucional (Salva Localmente)
                </h3>
              </div>
              <div className="space-y-2.5">
                <div>
                  <label className="text-[11px] font-medium text-[#57534E] block mb-1">
                    Nome do Servidor
                  </label>
                  <input
                    type="text"
                    value={signature.serverName}
                    onChange={(e) => handleSignatureChange('serverName', e.target.value)}
                    placeholder="Nome completo do servidor responsável"
                    className="w-full p-2 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-medium text-[#57534E] block mb-1">
                      Cargo / Função
                    </label>
                    <input
                      type="text"
                      value={signature.role}
                      onChange={(e) => handleSignatureChange('role', e.target.value)}
                      placeholder="Ex: Executivo Público / Assessor"
                      className="w-full p-2 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-[#57534E] block mb-1">
                      Setor
                    </label>
                    <input
                      type="text"
                      value={signature.sector}
                      onChange={(e) => handleSignatureChange('sector', e.target.value)}
                      placeholder="Equipe de Comunicação CRSC"
                      className="w-full p-2 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column (7 cols): Final Editable Text + Word & PDF Export */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E7E5E4] pb-3.5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-[#1C1917]">
                    Texto Final do Relatório (Edição Livre)
                  </h3>
                  {draftedModelUsed && bodyText.trim() && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border border-[#854D0E]/30 bg-[#FBF7EE] text-[11px] font-medium text-[#4C1D24] whitespace-nowrap">
                      <Cpu className="w-3 h-3 text-[#854D0E] shrink-0" strokeWidth={1.75} />
                      <span>Gerado com {getGeminiModelLabel(draftedModelUsed)}</span>
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#57534E] mt-0.5">
                  Revise a redação oficial ou cole o texto gerado externamente antes de exportar.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleExportIndividualDocx}
                  disabled={!bodyText.trim() || isExportingDocx}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{isExportingDocx ? 'Gerando...' : 'Exportar Word (.docx)'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportIndividualPdf}
                  disabled={!bodyText.trim() || isExportingPdf}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#854D0E] hover:bg-[#713F12] text-white transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{isExportingPdf ? 'Gerando...' : 'Exportar PDF (.pdf)'}</span>
                </button>
              </div>
            </div>

            <textarea
              value={bodyText}
              onChange={(e) => {
                const next = e.target.value;
                setBodyText(next);
                if (!next.trim()) setDraftedModelUsed(null);
              }}
              rows={18}
              placeholder="O texto formal do relatório aparecerá aqui após clicar em 'Redigir Relatório com IA', ou cole diretamente o conteúdo para formatar e exportar em Word/PDF."
              className="w-full p-4 text-sm leading-relaxed text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] resize-y"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#57534E] pt-1">
              <span>
                Formatação aplicada na exportação: Arial 12pt, texto justificado, imagens centralizadas e assinatura alinhada à esquerda.
              </span>
              <span className="font-mono tabular-nums">
                {bodyText.trim() ? `${bodyText.trim().split(/\s+/).length} palavras` : '0 palavras'}
              </span>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* =================================================================== */}
      {/* KPI BREAKDOWN MODAL (CONSOLIDATED INDICATORS)                       */}
      {/* =================================================================== */}
      {activeKpiModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/50"
          onClick={() => setActiveKpiModal(null)}
        >
          <div
            className="bg-white rounded-xl border border-[#E7E5E4] w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-kpi-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E7E5E4] bg-[#F8F7F6] flex items-center justify-between gap-3">
              <div>
                <h3 id="report-kpi-modal-title" className="text-sm font-semibold text-[#1C1917]">
                  {kpiModalTitle}
                </h3>
                <p className="text-[11px] text-[#57534E] mt-0.5">
                  Período: {periodLabel} · {goalFilterLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveKpiModal(null)}
                className="p-1.5 rounded-lg text-[#57534E] hover:text-[#1C1917] hover:bg-white cursor-pointer"
                aria-label="Fechar janela"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#E7E5E4]">
              {activeKpiModal === 'total_goals' &&
                filteredGoals.map((g) => (
                  <div
                    key={g.id}
                    onClick={() => {
                      setActiveKpiModal(null);
                      setSelectedGoalModal(g);
                    }}
                    className="px-6 py-3.5 hover:bg-[#F8F7F6]/80 cursor-pointer flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-[#854D0E]/40 bg-[#FBF7EE] text-[11px] font-semibold text-[#854D0E]">
                        {g.number} · {g.shortTitle}
                      </span>
                      <div className="text-xs font-semibold text-[#1C1917] mt-1">{g.title}</div>
                    </div>
                    <span className="text-xs font-mono text-[#57534E] shrink-0">
                      {g.actions.length} ações
                    </span>
                  </div>
                ))}

              {(activeKpiModal === 'in_progress' ||
                activeKpiModal === 'awaiting' ||
                activeKpiModal === 'completed' ||
                activeKpiModal === 'delayed') &&
                (() => {
                  const list =
                    activeKpiModal === 'in_progress'
                      ? metricsBreakdown.actionsInProgressList
                      : activeKpiModal === 'awaiting'
                      ? metricsBreakdown.actionsAwaitingList
                      : activeKpiModal === 'completed'
                      ? metricsBreakdown.actionsCompletedList
                      : metricsBreakdown.actionsDelayedList;

                  if (list.length === 0) {
                    return (
                      <div className="p-10 text-center text-xs text-[#57534E]">
                        Nenhuma ação encontrada neste indicador para o recorte selecionado.
                      </div>
                    );
                  }

                  return list.map(({ goal: g, action: a }) => (
                    <div
                      key={a.id}
                      onClick={() => {
                        setActiveKpiModal(null);
                        setSelectedActionModal({ goal: g, action: a });
                      }}
                      className="px-6 py-3.5 hover:bg-[#F8F7F6]/80 cursor-pointer space-y-1"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveKpiModal(null);
                            setSelectedGoalModal(g);
                          }}
                          className="px-2 py-0.5 rounded-md border border-[#854D0E]/40 bg-[#FBF7EE] hover:bg-[#F3E9D2] font-semibold text-[#854D0E] cursor-pointer"
                        >
                          {g.number} · {a.code}
                        </button>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${getStatusBadgeClasses(
                            a.status
                          )}`}
                        >
                          {a.status}
                        </span>
                        <span className="font-mono tabular-nums text-[#57534E]">
                          {a.realizadoAtual}/{a.metaNumerica} {a.unitLabel}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-[#1C1917]">{a.title}</div>
                    </div>
                  ));
                })()}

              {activeKpiModal === 'demands_started' &&
                (metricsBreakdown.demandsStartedCount === 0 ? (
                  <div className="p-10 text-center text-xs text-[#57534E]">
                    Nenhuma demanda iniciada (Em andamento ou Aguardando) neste período.
                  </div>
                ) : (
                  <>
                    {metricsBreakdown.demandsStartedActionsList.map(({ goal: g, action: a }) => (
                      <div
                        key={`act_${a.id}`}
                        onClick={() => {
                          setActiveKpiModal(null);
                          setSelectedActionModal({ goal: g, action: a });
                        }}
                        className="px-6 py-3.5 hover:bg-[#F8F7F6]/80 cursor-pointer space-y-1"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="text-[10px] font-semibold uppercase text-[#57534E]">
                            Ação do Plano
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveKpiModal(null);
                              setSelectedGoalModal(g);
                            }}
                            className="px-2 py-0.5 rounded-md border border-[#854D0E]/40 bg-[#FBF7EE] hover:bg-[#F3E9D2] font-semibold text-[#854D0E] cursor-pointer"
                          >
                            {g.number} · {a.code}
                          </button>
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${getStatusBadgeClasses(
                              a.status
                            )}`}
                          >
                            {a.status}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-[#1C1917]">{a.title}</div>
                      </div>
                    ))}

                    {metricsBreakdown.demandsStartedActivitiesList.map((item) => {
                      const g = goalMap.get(item.goalId);
                      const a = g?.actions.find((act) => act.id === item.actionId);
                      return (
                        <div
                          key={`rec_${item.id}`}
                          onClick={() => {
                            if (g && a) {
                              setActiveKpiModal(null);
                              setSelectedActionModal({ goal: g, action: a });
                            }
                          }}
                          className="px-6 py-3.5 hover:bg-[#F8F7F6]/80 cursor-pointer space-y-1"
                        >
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="text-[10px] font-semibold uppercase text-[#57534E]">
                              Entrega em Curso
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono text-[#854D0E] font-semibold">
                              <Calendar size={13} strokeWidth={1.75} />
                              <span>{item.date || 'Sem data'}</span>
                            </span>
                            {g && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveKpiModal(null);
                                  setSelectedGoalModal(g);
                                }}
                                className="px-2 py-0.5 rounded-md border border-[#854D0E]/40 bg-[#FBF7EE] hover:bg-[#F3E9D2] font-semibold text-[#854D0E] cursor-pointer"
                              >
                                {g.number} ({a?.code})
                              </button>
                            )}
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${getStatusBadgeClasses(
                                item.validationStatus
                              )}`}
                            >
                              {item.validationStatus}
                            </span>
                          </div>
                          <div className="text-xs font-medium text-[#1C1917]">
                            {item.title || item.observations || a?.title}
                          </div>
                        </div>
                      );
                    })}
                  </>
                ))}

              {activeKpiModal === 'deliveries' &&
                (filteredActivities.length === 0 ? (
                  <div className="p-10 text-center text-xs text-[#57534E]">
                    Nenhuma entrega registrada neste período.
                  </div>
                ) : (
                  filteredActivities.map((item) => {
                    const g = goalMap.get(item.goalId);
                    const a = g?.actions.find((act) => act.id === item.actionId);
                    return (
                      <div
                        key={item.id}
                        onClick={() => {
                          if (g && a) {
                            setActiveKpiModal(null);
                            setSelectedActionModal({ goal: g, action: a });
                          }
                        }}
                        className="px-6 py-3.5 hover:bg-[#F8F7F6]/80 cursor-pointer space-y-1"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="inline-flex items-center gap-1 font-mono text-[#854D0E] font-semibold">
                            <Calendar size={13} strokeWidth={1.75} />
                            <span>{item.date || 'Sem data'}</span>
                          </span>
                          {g && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveKpiModal(null);
                                setSelectedGoalModal(g);
                              }}
                              className="px-2 py-0.5 rounded-md border border-[#854D0E]/40 bg-[#FBF7EE] hover:bg-[#F3E9D2] font-semibold text-[#854D0E] cursor-pointer"
                            >
                              {g.number} ({a?.code})
                            </button>
                          )}
                          <span className="font-mono font-semibold text-[#1C1917]">
                            Qtd: {item.quantity}
                          </span>
                          <span className="text-[#57534E]">· {item.unitOrLocation}</span>
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${getStatusBadgeClasses(
                              item.validationStatus
                            )}`}
                          >
                            {item.validationStatus}
                          </span>
                        </div>
                        {item.title && (
                          <div className="text-xs font-medium text-[#1C1917]">{item.title}</div>
                        )}
                      </div>
                    );
                  })
                ))}

              {activeKpiModal === 'extraordinary' &&
                (filteredExtraordinary.length === 0 ? (
                  <div className="p-10 text-center text-xs text-[#57534E]">
                    Nenhuma demanda extraordinária registrada neste período.
                  </div>
                ) : (
                  filteredExtraordinary.map((d) => (
                    <div
                      key={d.id}
                      onClick={() => {
                        setActiveKpiModal(null);
                        setSelectedExtraModal(d);
                      }}
                      className="px-6 py-3.5 hover:bg-[#F8F7F6]/80 cursor-pointer space-y-1"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-1 font-mono text-[#854D0E] font-semibold">
                          <Calendar size={13} strokeWidth={1.75} />
                          <span>{d.date || 'Sem data'}</span>
                        </span>
                        <span className="font-semibold text-[#1C1917]">{d.requester}</span>
                        <span className="text-[#57534E]">({d.origin})</span>
                      </div>
                      <div className="text-xs text-[#1C1917]">{d.description}</div>
                    </div>
                  ))
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Detail Modals */}
      <GoalDetailModal
        goal={selectedGoalModal}
        onClose={() => setSelectedGoalModal(null)}
        onSelectAction={(goal, action) => {
          setSelectedGoalModal(null);
          setSelectedActionModal({ goal, action });
        }}
      />

      <ActionExecutionsModal
        goal={selectedActionModal?.goal || null}
        action={selectedActionModal?.action || null}
        activities={registros.activities}
        onClose={() => setSelectedActionModal(null)}
        onUpdateActivityRecord={onUpdateActivityRecord}
        onDeleteActivityRecord={onDeleteActivityRecord}
        onGenerateReportForDelivery={prefillIndividualSection}
      />

      <ExtraordinaryDemandModal
        demand={selectedExtraModal}
        onClose={() => setSelectedExtraModal(null)}
        onUpdate={onUpdateExtraordinaryDemand}
        onDelete={onDeleteExtraordinaryDemand}
      />
    </div>
  );
};
