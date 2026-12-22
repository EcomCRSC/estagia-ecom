import React, { useState, useEffect } from 'react';
import {
  ClipboardCheck,
  Zap,
  Inbox,
  Check,
  Trash2,
  ExternalLink,
  Cpu,
  AlertCircle,
  Calendar,
  Tag,
  X,
  CheckSquare,
  Square,
  Pencil,
} from 'lucide-react';
import {
  Goal2027,
  GoalAction2027,
  KnowledgeBase,
  PlanningRegistros2027,
  ActivityRecord2027,
  QuickDiaryItem2027,
  ValidationStatus,
  GeminiModelSelection,
  AuditLogCategory,
} from '../types';
import { VALIDATION_STATUS_OPTIONS } from '../constants/defaultPlanning2027';
import { getTodayBrDate } from '../services/storageService';
import {
  classifyDiaryBatchWithAI,
  GEMINI_MODEL_OPTIONS,
  getGeminiModelLabel,
} from '../services/geminiService';
import { getStatusBadgeClasses } from '../utils/statusBadge';
import { extractMonthFromRecord, parseBatchDiaryInput } from '../utils/dateUtils';
import { SmartDateInput } from './SmartDateInput';
import { GoalDetailModal, ActionExecutionsModal } from './DetailModals';
import { extractFirstNameLabel } from '../utils/authUtils';

export type RegisterTab = 'diary' | 'linked';

interface PlanningRegisterPageProps {
  goals: Goal2027[];
  registros: PlanningRegistros2027;
  knowledgeBase: KnowledgeBase;
  requestedTab?: RegisterTab;
  onAddActivityRecord: (record: ActivityRecord2027) => void;
  onUpdateActivityRecord: (updated: ActivityRecord2027) => void;
  onDeleteActivityRecord: (id: string) => void;
  onAddQuickDiaryBatch: (items: QuickDiaryItem2027[]) => void;
  onUpdateQuickDiaryItems: (updatedItems: QuickDiaryItem2027[]) => void;
  onDeleteQuickDiary: (id: string) => void;
  onBatchClassifyDiaryItems: (params: {
    diaryIds: string[];
    goalId: string;
    actionId: string;
    unitOrLocation: string;
    dateOverride?: string;
    validationStatus: ValidationStatus;
    useItemSuggestions: boolean;
  }) => void;
  onBatchMoveDiaryToExtraordinary: (diaryIds: string[]) => void;
  onGoToExtraordinaryInGoals: () => void;
  onGenerateReportForDelivery: (params: {
    goalId: string;
    actionId: string;
    prefillTopics: string;
  }) => void;
  onAuditLog?: (acao: string, detalhes: string, categoria?: AuditLogCategory) => void;
}

export const PlanningRegisterPage: React.FC<PlanningRegisterPageProps> = ({
  goals,
  registros,
  knowledgeBase,
  requestedTab,
  onAddActivityRecord,
  onUpdateActivityRecord,
  onDeleteActivityRecord,
  onAddQuickDiaryBatch,
  onUpdateQuickDiaryItems,
  onDeleteQuickDiary,
  onBatchClassifyDiaryItems,
  onBatchMoveDiaryToExtraordinary,
  onGoToExtraordinaryInGoals,
  onGenerateReportForDelivery,
  onAuditLog,
}) => {
  // 2 Tabs: 1. Diário Rápido (Lote) | 2. Registro Vinculado a Meta/Ação
  const [activeTab, setActiveTab] = useState<RegisterTab>(requestedTab || 'diary');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (requestedTab) {
      setActiveTab(requestedTab);
    }
  }, [requestedTab]);

  // 1. Diário Rápido (Entrada Livre em Lote + Seleção Múltipla)
  const [diaryDescription, setDiaryDescription] = useState<string>('');
  const [diaryDate, setDiaryDate] = useState<string>(''); // Opcional
  const [selectedDiaryIds, setSelectedDiaryIds] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState<GeminiModelSelection>(
    !knowledgeBase.defaultAdminModel || knowledgeBase.defaultAdminModel === 'auto'
      ? 'gemini-3.5-flash-lite'
      : knowledgeBase.defaultAdminModel
  );
  const [isIdentifyingMeta, setIsIdentifyingMeta] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [editingDiaryId, setEditingDiaryId] = useState<string | null>(null);
  const [editDiaryDescription, setEditDiaryDescription] = useState<string>('');
  const [editDiaryDate, setEditDiaryDate] = useState<string>('');

  // Batch Classify Modal State
  const [classifyModalOpen, setClassifyModalOpen] = useState<boolean>(false);
  const [batchGoalId, setBatchGoalId] = useState<string>(goals[0]?.id || 'meta_01');
  const [batchActionId, setBatchActionId] = useState<string>(
    goals[0]?.actions[0]?.id || 'm01_a01'
  );
  const [batchUnit, setBatchUnit] = useState<string>('CRSC / Ecom');
  const [batchDate, setBatchDate] = useState<string>('');
  const [batchValidationStatus, setBatchValidationStatus] = useState<ValidationStatus>(
    'Publicado/Concluído'
  );
  const [useAiSuggestionsWhenAvailable, setUseAiSuggestionsWhenAvailable] =
    useState<boolean>(true);

  // 2. Registro Vinculado a Meta/Ação
  const [goalId, setGoalId] = useState<string>(goals[0]?.id || 'meta_01');
  const [actionId, setActionId] = useState<string>(goals[0]?.actions[0]?.id || 'm01_a01');
  const [title, setTitle] = useState<string>('');
  const [unitOrLocation, setUnitOrLocation] = useState<string>('CRSC / Sede');
  const [date, setDate] = useState<string>(getTodayBrDate());
  const [quantity, setQuantity] = useState<number>(1);
  const [validationStatus, setValidationStatus] = useState<ValidationStatus>(
    'Publicado/Concluído'
  );
  const [evidenceLink, setEvidenceLink] = useState<string>('');
  const [observations, setObservations] = useState<string>('');

  // Detail Modals (Global Goal badge + Action execution records)
  const [selectedGoalModal, setSelectedGoalModal] = useState<Goal2027 | null>(null);
  const [selectedActionModal, setSelectedActionModal] = useState<{
    goal: Goal2027;
    action: GoalAction2027;
  } | null>(null);

  // Keep selectedDiaryIds clean if items were removed
  useEffect(() => {
    const existing = new Set(registros.quickDiary.map((d) => d.id));
    setSelectedDiaryIds((prev) => prev.filter((id) => existing.has(id)));
  }, [registros.quickDiary]);

  useEffect(() => {
    setSelectedModel(
      !knowledgeBase.defaultAdminModel || knowledgeBase.defaultAdminModel === 'auto'
        ? 'gemini-3.5-flash-lite'
        : knowledgeBase.defaultAdminModel
    );
  }, [knowledgeBase.defaultAdminModel]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  const goalMap = new Map<string, Goal2027>(goals.map((g) => [g.id, g]));

  // Submit free-form batch text into Caixa de Entrada ("Demandas Pendentes de Classificação")
  const handleAddBatchToDiary = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedItems = parseBatchDiaryInput(diaryDescription);
    if (parsedItems.length === 0) return;

    const cleanDate = diaryDate.trim(); // Opcional — fica '' se não preenchida
    const now = Date.now();
    const newItems: QuickDiaryItem2027[] = parsedItems.map((desc, idx) => ({
      id: `diary_${now}_${idx}_${Math.random().toString(36).substring(2, 6)}`,
      description: desc,
      date: cleanDate,
      createdAt: new Date().toISOString(),
    }));

    onAddQuickDiaryBatch(newItems);
    setDiaryDescription('');
    setDiaryDate('');
    setAiError(null);
    showToast(
      newItems.length === 1
        ? '1 demanda adicionada em Demandas Pendentes de Classificação.'
        : `${newItems.length} demandas separadas e adicionadas em Demandas Pendentes de Classificação.`
    );
  };

  const handleStartEditDiary = (item: QuickDiaryItem2027) => {
    setEditingDiaryId(item.id);
    setEditDiaryDescription(item.description);
    setEditDiaryDate(item.date || '');
  };

  const handleSaveEditDiary = (id: string) => {
    const cleanDesc = editDiaryDescription.trim();
    if (!cleanDesc) return;
    const updated = registros.quickDiary.map((item) =>
      item.id === id
        ? { ...item, description: cleanDesc, date: editDiaryDate.trim() }
        : item
    );
    onUpdateQuickDiaryItems(updated);
    setEditingDiaryId(null);
    showToast('Demanda pendente atualizada.');
  };

  const handleCancelEditDiary = () => {
    setEditingDiaryId(null);
    setEditDiaryDescription('');
    setEditDiaryDate('');
  };

  const toggleSelectDiaryItem = (id: string) => {
    setSelectedDiaryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allSelected =
    registros.quickDiary.length > 0 &&
    selectedDiaryIds.length === registros.quickDiary.length;

  const toggleSelectAllDiary = () => {
    if (allSelected) {
      setSelectedDiaryIds([]);
    } else {
      setSelectedDiaryIds(registros.quickDiary.map((d) => d.id));
    }
  };

  // Batch Action 1: Identificar Meta com IA
  const handleBatchIdentifyWithAI = async () => {
    if (selectedDiaryIds.length === 0) return;
    const selectedItems = registros.quickDiary.filter((d) =>
      selectedDiaryIds.includes(d.id)
    );
    if (selectedItems.length === 0) return;

    setAiError(null);
    setAiNotice(null);
    setIsIdentifyingMeta(true);
    try {
      const results = await classifyDiaryBatchWithAI({
        items: selectedItems.map((it) => ({ id: it.id, description: it.description })),
        goals,
        knowledgeBase,
        modelSelection: selectedModel,
        onFallbackNotice: (msg) => setAiNotice(msg),
      });

      const resultMap = new Map(results.map((r) => [r.id, r]));
      const updatedQuickDiary = registros.quickDiary.map((item) => {
        const res = resultMap.get(item.id);
        if (!res) return item;
        return {
          ...item,
          classifiedGoalId: res.goalId,
          classifiedActionId: res.actionId,
          aiRationale: res.rationale,
          aiProviderLabel: getGeminiModelLabel(res.modelUsed),
        };
      });

      onUpdateQuickDiaryItems(updatedQuickDiary);
      const modelsLabel = Array.from(new Set(results.map((r) => r.modelUsed)))
        .map((m) => getGeminiModelLabel(m))
        .join(', ');
      onAuditLog?.(
        'Classificação do Diário Rápido com IA',
        `${results.length} ${results.length === 1 ? 'demanda analisada' : 'demandas analisadas'} · Modelo: ${modelsLabel}`,
        'ia'
      );
      showToast(
        `${results.length} ${
          results.length === 1 ? 'demanda analisada' : 'demandas analisadas'
        } com pré-sugestão de Meta.`
      );
    } catch (err: any) {
      setAiError(
        err?.message || 'Não foi possível consultar a IA para identificar as metas selecionadas.'
      );
    } finally {
      setIsIdentifyingMeta(false);
    }
  };

  // Batch Action 2: Classificar em Meta (Open Modal)
  const handleOpenBatchClassifyModal = () => {
    if (selectedDiaryIds.length === 0) return;
    const firstSelected = registros.quickDiary.find(
      (d) => selectedDiaryIds.includes(d.id) && d.classifiedGoalId
    );
    const defaultGoalId = firstSelected?.classifiedGoalId || goals[0]?.id || 'meta_01';
    const gObj = goalMap.get(defaultGoalId) || goals[0];
    const defaultActionId =
      firstSelected?.classifiedActionId &&
      gObj?.actions.some((a) => a.id === firstSelected.classifiedActionId)
        ? firstSelected.classifiedActionId
        : gObj?.actions[0]?.id || '';

    setBatchGoalId(defaultGoalId);
    setBatchActionId(defaultActionId);
    setBatchUnit('CRSC / Ecom');
    setBatchDate('');
    setBatchValidationStatus('Publicado/Concluído');
    setUseAiSuggestionsWhenAvailable(true);
    setClassifyModalOpen(true);
  };

  const handleConfirmBatchClassify = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedDiaryIds.length === 0 || !batchGoalId || !batchActionId) return;

    onBatchClassifyDiaryItems({
      diaryIds: selectedDiaryIds,
      goalId: batchGoalId,
      actionId: batchActionId,
      unitOrLocation: batchUnit.trim() || 'CRSC / Ecom',
      dateOverride: batchDate.trim() || undefined,
      validationStatus: batchValidationStatus,
      useItemSuggestions: useAiSuggestionsWhenAvailable,
    });

    const count = selectedDiaryIds.length;
    setClassifyModalOpen(false);
    setSelectedDiaryIds([]);
    showToast(
      `${count} ${count === 1 ? 'demanda classificada e contabilizada' : 'demandas classificadas e contabilizadas'}.`
    );
  };

  // Batch Action 3: Mover diretamente para Demandas Extraordinárias
  const handleBatchMoveToExtraordinary = () => {
    if (selectedDiaryIds.length === 0) return;
    const count = selectedDiaryIds.length;
    onBatchMoveDiaryToExtraordinary(selectedDiaryIds);
    setSelectedDiaryIds([]);
    showToast(
      `${count} ${
        count === 1 ? 'demanda movida' : 'demandas movidas'
      } para Demandas Extraordinárias (em Metas e Ações).`
    );
  };

  // Linked Registration handlers
  const selectedGoal = goals.find((g) => g.id === goalId) || goals[0];
  const availableActions = selectedGoal?.actions || [];

  const handleGoalSelect = (nextGoalId: string) => {
    setGoalId(nextGoalId);
    const g = goals.find((item) => item.id === nextGoalId);
    setActionId(g?.actions[0]?.id || '');
  };

  const handleSubmitLinked = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalId || !actionId) return;

    const cleanDate = date.trim() || getTodayBrDate();
    const record: ActivityRecord2027 = {
      id: `act_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      goalId,
      actionId,
      title: title.trim() || undefined,
      unitOrLocation: unitOrLocation.trim() || 'CRSC',
      date: cleanDate,
      month: extractMonthFromRecord(cleanDate),
      quantity: Math.max(1, Number(quantity) || 1),
      validationStatus,
      evidenceLink: evidenceLink.trim(),
      observations: observations.trim(),
      createdAt: new Date().toISOString(),
    };

    onAddActivityRecord(record);
    setTitle('');
    setQuantity(1);
    setEvidenceLink('');
    setObservations('');
    showToast('Entrega registrada e contabilizada na meta selecionada.');
  };

  const batchSelectedGoalObj = goals.find((g) => g.id === batchGoalId) || goals[0];
  const batchAvailableActions = batchSelectedGoalObj?.actions || [];
  const selectedHaveAnyAiSuggestion = registros.quickDiary.some(
    (d) => selectedDiaryIds.includes(d.id) && Boolean(d.classifiedGoalId)
  );

  return (
    <div className="space-y-6">
      {/* Selector de Tipo de Registro (2 Abas: 1. Diário Rápido, 2. Vinculado) */}
      <div className="bg-white rounded-xl border border-[#E7E5E4] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F8F7F6] rounded-lg border border-[#E7E5E4]">
          {(
            [
              {
                id: 'diary',
                label: `1. Diário Rápido (${registros.quickDiary.length})`,
                icon: Zap,
              },
              {
                id: 'linked',
                label: '2. Registro Vinculado a Meta/Ação',
                icon: ClipboardCheck,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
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

        <div className="flex flex-wrap items-center gap-3">
          {feedback && (
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#854D0E]">
              <Check className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>{feedback}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onGoToExtraordinaryInGoals}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#4C1D24] bg-[#FBF7EE] border border-[#854D0E]/40 hover:bg-[#F3E9D2] cursor-pointer"
          >
            <Inbox className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
            <span>
              Demandas Extraordinárias ({registros.extraordinaryDemands.length})
            </span>
          </button>
        </div>
      </div>

      {/* =====================================================================
          1ª ABA: DIÁRIO RÁPIDO (ENTRADA EM LOTE + DEMANDA PENDENTES DE CLASSIFICAÇÃO)
          ===================================================================== */}
      {activeTab === 'diary' && (
        <div className="space-y-6">
          {/* Top Card: Free-form Batch Entry */}
          <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[#1C1917]">
                Diário Rápido — Entrada Livre em Lote
              </h3>
              <p className="text-xs text-[#57534E] mt-0.5">
                Digite ou cole uma ou várias atividades realizadas de uma só vez (uma por linha, tópicos ou separadas por ponto e vírgula). Cada demanda será separada automaticamente abaixo.
              </p>
            </div>

            <form onSubmit={handleAddBatchToDiary} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#1C1917] block">
                  Atividades Realizadas
                </label>
                <textarea
                  rows={5}
                  required
                  value={diaryDescription}
                  onChange={(e) => setDiaryDescription(e.target.value)}
                  placeholder={`Ex:\n- Triagem e resposta de 40 e-mails institucionais sobre Conexão Familiar\n- Publicação de matéria sobre Oficina PROCAP em Campinas\n- Apoio na revisão do roteiro de cerimonial da Jornada da Cidadania`}
                  className="w-full p-3 text-xs text-[#1C1917] bg-[#F8F7F6]/40 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1.5 w-full sm:w-56">
                  <label className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5">
                    <Calendar size={14} className="text-[#854D0E] shrink-0" strokeWidth={1.75} />
                    <span>Data (Opcional)</span>
                  </label>
                  <SmartDateInput
                    value={diaryDate}
                    onChange={setDiaryDate}
                    placeholder="DD/MM/AAAA (opcional)"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!diaryDescription.trim()}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Adicionar às Demandas Pendentes</span>
                </button>
              </div>
            </form>
          </div>

          {/* Bottom Card: Demandas Pendentes de Classificação (Caixa de Entrada com Seleção Múltipla) */}
          <div className="bg-white rounded-xl border border-[#E7E5E4] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E7E5E4] bg-[#FBF7EE]/60 space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={toggleSelectAllDiary}
                    disabled={registros.quickDiary.length === 0}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4C1D24] hover:text-[#632630] disabled:opacity-40 cursor-pointer"
                  >
                    {allSelected ? (
                      <CheckSquare className="w-4 h-4 text-[#4C1D24]" strokeWidth={1.75} />
                    ) : (
                      <Square className="w-4 h-4 text-[#854D0E]" strokeWidth={1.75} />
                    )}
                    <span>
                      Demandas Pendentes de Classificação ({registros.quickDiary.length})
                    </span>
                  </button>
                  {selectedDiaryIds.length > 0 && (
                    <span className="text-xs font-mono font-semibold text-[#854D0E]">
                      · {selectedDiaryIds.length}{' '}
                      {selectedDiaryIds.length === 1 ? 'selecionada' : 'selecionadas'}
                    </span>
                  )}
                </div>

                {/* Gemini Model Selector */}
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="diary-model-select"
                    className="text-[11px] font-semibold text-[#57534E] flex items-center gap-1 whitespace-nowrap"
                  >
                    <Cpu className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
                    <span>Modelo Gemini:</span>
                  </label>
                  <select
                    id="diary-model-select"
                    value={selectedModel}
                    onChange={(e) => setSelectedModel(e.target.value as GeminiModelSelection)}
                    className="p-1.5 text-xs font-medium text-[#1C1917] bg-white border border-[#E7E5E4] rounded-md focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                  >
                    {GEMINI_MODEL_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.id === 'auto' ? opt.label : `${opt.label} — ${opt.description}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Exact 3 Batch Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleBatchIdentifyWithAI}
                  disabled={selectedDiaryIds.length === 0 || isIdentifyingMeta}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-[#FBF7EE] text-[#4C1D24] border border-[#854D0E] transition-colors disabled:opacity-45 cursor-pointer"
                >
                  {isIdentifyingMeta ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-[#4C1D24]/30 border-t-[#4C1D24] rounded-full animate-spin" />
                      <span>Analisando Selecionadas...</span>
                    </>
                  ) : (
                    <>
                      <Cpu className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
                      <span>Identificar Meta com IA</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleOpenBatchClassifyModal}
                  disabled={selectedDiaryIds.length === 0 || isIdentifyingMeta}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors disabled:opacity-45 cursor-pointer"
                >
                  <Tag className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Classificar em Meta</span>
                </button>

                <button
                  type="button"
                  onClick={handleBatchMoveToExtraordinary}
                  disabled={selectedDiaryIds.length === 0 || isIdentifyingMeta}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#854D0E] hover:bg-[#713F12] text-white transition-colors disabled:opacity-45 cursor-pointer"
                >
                  <Inbox className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Demandas Extraordinárias</span>
                </button>
              </div>

              {aiNotice && (
                <div className="p-2.5 rounded-lg border border-amber-300 bg-amber-50 text-xs text-amber-900">
                  {aiNotice}
                </div>
              )}

              {aiError && (
                <div className="p-2.5 rounded-lg border border-red-200 bg-red-50 text-xs text-[#991B1B] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                  <span>{aiError}</span>
                </div>
              )}
            </div>

            {registros.quickDiary.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#57534E]">
                Nenhuma demanda pendente de classificação. Cole ou digite suas atividades acima para começar.
              </div>
            ) : (
              <div className="divide-y divide-[#E7E5E4]">
                {registros.quickDiary.map((item) => {
                  const isChecked = selectedDiaryIds.includes(item.id);
                  const suggestedGoal = item.classifiedGoalId
                    ? goalMap.get(item.classifiedGoalId)
                    : undefined;
                  const suggestedAction =
                    suggestedGoal && item.classifiedActionId
                      ? suggestedGoal.actions.find((a) => a.id === item.classifiedActionId)
                      : undefined;

                  const isEditingThis = editingDiaryId === item.id;

                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        if (!isEditingThis) toggleSelectDiaryItem(item.id);
                      }}
                      className={`p-4 flex items-start gap-3 transition-colors ${
                        isEditingThis
                          ? 'bg-[#FBF7EE]/80'
                          : isChecked
                          ? 'bg-[#FBF7EE]/70 cursor-pointer'
                          : 'hover:bg-[#F8F7F6]/60 cursor-pointer'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleSelectDiaryItem(item.id)}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`Selecionar demanda: ${item.description}`}
                        className="mt-1 w-4 h-4 rounded border-[#D6D3D1] accent-[#4C1D24] cursor-pointer shrink-0"
                      />

                      {isEditingThis ? (
                        <div
                          className="flex-1 min-w-0 space-y-2.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex flex-col sm:flex-row gap-2">
                            <div className="w-full sm:w-44 shrink-0">
                              <SmartDateInput
                                value={editDiaryDate}
                                onChange={setEditDiaryDate}
                                placeholder="DD/MM/AAAA (opcional)"
                                inputClassName="py-1.5"
                              />
                            </div>
                            <input
                              type="text"
                              autoFocus
                              value={editDiaryDescription}
                              onChange={(e) => setEditDiaryDescription(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveEditDiary(item.id);
                                } else if (e.key === 'Escape') {
                                  e.preventDefault();
                                  handleCancelEditDiary();
                                }
                              }}
                              placeholder="Descrição da demanda..."
                              className="flex-1 px-3 py-1.5 text-xs text-[#1C1917] bg-white border border-[#854D0E] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#4C1D24]"
                            />
                          </div>
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={handleCancelEditDiary}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-white border border-[#E7E5E4] text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                            >
                              <X className="w-3 h-3" strokeWidth={1.75} />
                              <span>Cancelar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEditDiary(item.id)}
                              disabled={!editDiaryDescription.trim()}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white disabled:opacity-50 cursor-pointer"
                            >
                              <Check className="w-3 h-3" strokeWidth={1.75} />
                              <span>Confirmar</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="space-y-1.5 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#854D0E] font-semibold">
                                <Calendar size={14} className="text-[#854D0E] shrink-0" strokeWidth={1.75} />
                                <span>{item.date || 'Sem data'}</span>
                              </span>
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${getStatusBadgeClasses(
                                  'Pendente'
                                )}`}
                              >
                                Pendente
                              </span>
                              {suggestedGoal && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedGoalModal(suggestedGoal);
                                  }}
                                  title="Clique para abrir detalhes desta Meta"
                                  className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 font-semibold cursor-pointer transition-colors"
                                >
                                  Pré-sugerida: {suggestedGoal.number}
                                  {suggestedAction ? ` · ${suggestedAction.code}` : ''}
                                </button>
                              )}
                              {item.aiProviderLabel && (
                                <span className="text-[10px] text-[#57534E]">
                                  via {item.aiProviderLabel}
                                </span>
                              )}
                            </div>

                            <p
                              onClick={(e) => {
                                e.stopPropagation();
                                handleStartEditDiary(item);
                              }}
                              title="Clique para editar esta demanda"
                              className="text-xs text-[#1C1917] leading-relaxed font-medium hover:text-[#4C1D24] transition-colors cursor-text"
                            >
                              {item.description}
                            </p>

                            {item.aiRationale && (
                              <p className="text-[11px] text-[#57534E] leading-relaxed">
                                Justificativa IA: {item.aiRationale}
                              </p>
                            )}
                            {item.criadoPor && (
                              <p className="text-[11px] text-[#57534E]">
                                Registrado por:{' '}
                                <span className="font-medium text-[#1C1917]">
                                  {extractFirstNameLabel(item.criadoPor)}
                                </span>
                                {item.dataHoraAcao ? ` · ${item.dataHoraAcao}` : ''}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleStartEditDiary(item);
                              }}
                              className="p-1.5 rounded-lg text-[#57534E] hover:text-[#4C1D24] hover:bg-[#FBF7EE] cursor-pointer"
                              title="Editar demanda"
                              aria-label="Editar demanda"
                            >
                              <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteQuickDiary(item.id);
                              }}
                              className="p-1.5 rounded-lg text-[#57534E] hover:text-[#991B1B] hover:bg-red-50 cursor-pointer"
                              title="Excluir demanda pendente"
                              aria-label="Excluir demanda pendente"
                            >
                              <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          2ª ABA: REGISTRO VINCULADO A META / AÇÃO
          ===================================================================== */}
      {activeTab === 'linked' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSubmitLinked}
            className="lg:col-span-5 bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-4"
          >
            <div>
              <h3 className="text-sm font-semibold text-[#1C1917]">
                Contabilizar Entrega em Meta 2027
              </h3>
              <p className="text-xs text-[#57534E] mt-0.5">
                O lançamento incrementa automaticamente o contador realizado na ação selecionada.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1C1917] block">Meta</label>
              <select
                value={goalId}
                onChange={(e) => handleGoalSelect(e.target.value)}
                className="w-full p-2.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              >
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.number} — {g.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1C1917] block">Ação Específica</label>
              <select
                value={actionId}
                onChange={(e) => setActionId(e.target.value)}
                className="w-full p-2.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              >
                {availableActions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code}: {a.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1C1917] block">
                Título / Resumo da Entrega (Opcional)
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Matéria inauguração oficina de panificação"
                className="w-full p-2.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5">
                  <Calendar size={14} className="text-[#854D0E] shrink-0" strokeWidth={1.75} />
                  <span>Data (Opcional)</span>
                </label>
                <SmartDateInput value={date} onChange={setDate} placeholder="DD/MM/AAAA" />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#1C1917] block">Quantidade</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full p-2.5 text-xs font-mono text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#1C1917] block">
                  Local / Unidade
                </label>
                <input
                  type="text"
                  required
                  value={unitOrLocation}
                  onChange={(e) => setUnitOrLocation(e.target.value)}
                  placeholder="Ex: CAEF Campinas"
                  className="w-full p-2.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1C1917] block">
                Status da Validação
              </label>
              <select
                value={validationStatus}
                onChange={(e) => setValidationStatus(e.target.value as ValidationStatus)}
                className="w-full p-2.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              >
                {VALIDATION_STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1C1917] block">
                Link de Evidência (Portal, Google Drive ou Nº SEI)
              </label>
              <input
                type="text"
                value={evidenceLink}
                onChange={(e) => setEvidenceLink(e.target.value)}
                placeholder="https://... ou SEI 006.000..."
                className="w-full p-2.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1C1917] block">Observações</label>
              <textarea
                rows={3}
                value={observations}
                onChange={(e) => setObservations(e.target.value)}
                placeholder="Detalhes adicionais sobre a entrega..."
                className="w-full p-2.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors cursor-pointer"
            >
              Registrar Entrega Vinculada
            </button>
          </form>

          {/* List of Linked Deliveries */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-[#E7E5E4] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E7E5E4] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#1C1917]">
                Entregas Contabilizadas ({registros.activities.length})
              </h3>
            </div>

            {registros.activities.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#57534E]">
                Nenhuma entrega vinculada registrada ainda. Utilize o formulário ao lado ou o Diário Rápido.
              </div>
            ) : (
              <div className="divide-y divide-[#E7E5E4]">
                {registros.activities.map((rec) => {
                  const g = goalMap.get(rec.goalId);
                  const a = g?.actions.find((act) => act.id === rec.actionId);
                  return (
                    <div
                      key={rec.id}
                      onClick={() => {
                        if (g && a) setSelectedActionModal({ goal: g, action: a });
                      }}
                      className="p-4 flex items-start justify-between gap-3 hover:bg-[#F8F7F6]/80 transition-colors cursor-pointer"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (g) setSelectedGoalModal(g);
                            }}
                            title="Clique para abrir detalhes desta Meta"
                            className="px-2 py-0.5 rounded-md border border-[#854D0E]/40 bg-[#FBF7EE] hover:bg-[#F3E9D2] hover:border-[#854D0E] text-[11px] font-semibold text-[#854D0E] transition-colors cursor-pointer"
                          >
                            {g?.number || 'META'} · {a?.code || 'Ação'}
                          </button>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#57534E]">
                            <Calendar size={14} className="text-[#854D0E] shrink-0" strokeWidth={1.75} />
                            <span>{rec.date || 'Sem data'}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#1C1917]">
                            Qtd: {rec.quantity}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#57534E]">{rec.unitOrLocation}</span>
                        </div>

                        {rec.title && (
                          <div className="text-xs font-semibold text-[#1C1917]">{rec.title}</div>
                        )}
                        <div className="pt-0.5">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${getStatusBadgeClasses(
                              rec.validationStatus
                            )}`}
                          >
                            {rec.validationStatus}
                          </span>
                        </div>
                        {rec.observations && (
                          <p className="text-xs text-[#57534E] leading-relaxed">
                            {rec.observations}
                          </p>
                        )}
                        {rec.evidenceLink && (
                          <div className="text-[11px] text-[#4C1D24] flex items-center gap-1 break-all">
                            <ExternalLink className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                            <span>{rec.evidenceLink}</span>
                          </div>
                        )}
                        {rec.criadoPor && (
                          <p className="text-[11px] text-[#57534E]">
                            Registrado por:{' '}
                            <span className="font-medium text-[#1C1917]">
                              {extractFirstNameLabel(rec.criadoPor)}
                            </span>
                            {rec.dataHoraAcao ? ` · ${rec.dataHoraAcao}` : ''}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteActivityRecord(rec.id);
                        }}
                        className="p-1.5 rounded-lg text-[#57534E] hover:text-[#991B1B] hover:bg-red-50 cursor-pointer shrink-0"
                        title="Excluir registro"
                        aria-label="Excluir registro"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Batch Classify Selected Items Modal */}
      {classifyModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/50"
          onClick={() => setClassifyModalOpen(false)}
        >
          <div
            className="bg-white rounded-xl border border-[#E7E5E4] w-full max-w-lg overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-labelledby="batch-classify-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E7E5E4] bg-[#F8F7F6] flex items-center justify-between">
              <div>
                <h3 id="batch-classify-modal-title" className="text-sm font-semibold text-[#1C1917]">
                  Classificar {selectedDiaryIds.length}{' '}
                  {selectedDiaryIds.length === 1 ? 'Demanda em Meta' : 'Demandas em Meta'}
                </h3>
                <p className="text-[11px] text-[#57534E] mt-0.5">
                  Vincule os itens selecionados ao Planejamento Estratégico 2027.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setClassifyModalOpen(false)}
                className="p-1.5 rounded-lg text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                aria-label="Fechar modal"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleConfirmBatchClassify} className="p-6 space-y-4">
              {selectedHaveAnyAiSuggestion && (
                <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#FBF7EE] border border-[#854D0E]/40 text-xs text-[#1C1917] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useAiSuggestionsWhenAvailable}
                    onChange={(e) => setUseAiSuggestionsWhenAvailable(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#4C1D24]"
                  />
                  <span>
                    Aplicar automaticamente a Meta e Ação pré-sugeridas pela IA nos itens que já possuem sugestão (usando a seleção abaixo para os demais).
                  </span>
                </label>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#1C1917] block">
                  Meta 2027 {selectedHaveAnyAiSuggestion && useAiSuggestionsWhenAvailable ? '(Padrão)' : ''}
                </label>
                <select
                  value={batchGoalId}
                  onChange={(e) => {
                    const nextGId = e.target.value;
                    setBatchGoalId(nextGId);
                    const gObj = goals.find((g) => g.id === nextGId);
                    setBatchActionId(gObj?.actions[0]?.id || '');
                  }}
                  className="w-full p-2.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg"
                >
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.number} — {g.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#1C1917] block">
                  Ação Específica
                </label>
                <select
                  value={batchActionId}
                  onChange={(e) => setBatchActionId(e.target.value)}
                  className="w-full p-2.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg"
                >
                  {batchAvailableActions.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code}: {a.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#1C1917] block">
                    Data (Opcional — usa data do item ou hoje)
                  </label>
                  <SmartDateInput
                    value={batchDate}
                    onChange={setBatchDate}
                    placeholder="DD/MM/AAAA (opcional)"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#1C1917] block">
                    Unidade / Local
                  </label>
                  <input
                    type="text"
                    value={batchUnit}
                    onChange={(e) => setBatchUnit(e.target.value)}
                    className="w-full p-2.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#1C1917] block">
                  Status de Validação
                </label>
                <select
                  value={batchValidationStatus}
                  onChange={(e) => setBatchValidationStatus(e.target.value as ValidationStatus)}
                  className="w-full p-2.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg"
                >
                  {VALIDATION_STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2 border-t border-[#E7E5E4] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setClassifyModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-[#F8F7F6] border border-[#E7E5E4] text-[#57534E] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Confirmar Classificação</span>
                </button>
              </div>
            </form>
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
        onGenerateReportForDelivery={onGenerateReportForDelivery}
      />
    </div>
  );
};
