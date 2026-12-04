import React, { useState, useEffect } from 'react';
import {
  ClipboardCheck,
  Zap,
  Inbox,
  Check,
  Trash2,
  ArrowRightCircle,
  ExternalLink,
  Cpu,
  AlertCircle,
  CheckCircle2,
  Calendar,
} from 'lucide-react';
import {
  Goal2027,
  KnowledgeBase,
  PlanningRegistros2027,
  ActivityRecord2027,
  QuickDiaryItem2027,
  ExtraordinaryDemand2027,
  ValidationStatus,
  AIProvider,
} from '../types';
import { VALIDATION_STATUS_OPTIONS } from '../constants/defaultPlanning2027';
import { getTodayBrDate, parseBrDateMonth } from '../services/storageService';
import { classifyDiaryEntryWithAI, PROVIDER_LABELS } from '../services/geminiService';
import { getStatusBadgeClasses } from '../utils/statusBadge';

export type RegisterTab = 'diary' | 'linked' | 'extraordinary';

interface PlanningRegisterPageProps {
  goals: Goal2027[];
  registros: PlanningRegistros2027;
  knowledgeBase: KnowledgeBase;
  serverHasEnvKey: boolean;
  requestedTab?: RegisterTab;
  onAddActivityRecord: (record: ActivityRecord2027) => void;
  onDeleteActivityRecord: (id: string) => void;
  onAddQuickDiary: (item: QuickDiaryItem2027) => void;
  onDeleteQuickDiary: (id: string) => void;
  onAddExtraordinaryDemand: (demand: ExtraordinaryDemand2027) => void;
  onDeleteExtraordinaryDemand: (id: string) => void;
}

export const PlanningRegisterPage: React.FC<PlanningRegisterPageProps> = ({
  goals,
  registros,
  knowledgeBase,
  serverHasEnvKey,
  requestedTab,
  onAddActivityRecord,
  onDeleteActivityRecord,
  onAddQuickDiary,
  onDeleteQuickDiary,
  onAddExtraordinaryDemand,
  onDeleteExtraordinaryDemand,
}) => {
  // Ordem estrita de prioridade: 1ª Diário Rápido, 2ª Registro Vinculado, 3ª Demandas Extraordinárias
  const [activeTab, setActiveTab] = useState<RegisterTab>(requestedTab || 'diary');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (requestedTab) {
      setActiveTab(requestedTab);
    }
  }, [requestedTab]);

  // 1. Diário Rápido (Caixa de Entrada Inteligente)
  const [diaryDescription, setDiaryDescription] = useState<string>('');
  const [diaryDate, setDiaryDate] = useState<string>(getTodayBrDate());
  const [manualProvider, setManualProvider] = useState<'auto' | AIProvider>('auto');
  const [isIdentifyingMeta, setIsIdentifyingMeta] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [aiSuggestion, setAiSuggestion] = useState<{
    goalId: string;
    actionId: string;
    rationale: string;
    providerLabel: string;
  } | null>(null);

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
  const [convertingDiaryId, setConvertingDiaryId] = useState<string | null>(null);

  // 3. Demandas Extraordinárias
  const [extraRequester, setExtraRequester] = useState<string>('');
  const [extraOrigin, setExtraOrigin] = useState<string>('Setor interno CRSC');
  const [extraDescription, setExtraDescription] = useState<string>('');
  const [extraDate, setExtraDate] = useState<string>(getTodayBrDate());
  const [extraEvidenceLink, setExtraEvidenceLink] = useState<string>('');

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleIdentifyMetaWithAI = async () => {
    if (!diaryDescription.trim()) {
      setAiError('Digite uma breve descrição da atividade antes de identificar a meta.');
      return;
    }
    setAiError(null);
    setAiNotice(null);
    setIsIdentifyingMeta(true);
    try {
      const result = await classifyDiaryEntryWithAI({
        description: diaryDescription,
        goals,
        knowledgeBase,
        serverHasEnvKey,
        manualProvider,
        onFallbackNotice: (msg) => setAiNotice(msg),
      });
      setAiSuggestion({
        goalId: result.goalId,
        actionId: result.actionId,
        rationale: result.rationale,
        providerLabel: PROVIDER_LABELS[result.providerUsed],
      });
    } catch (err: any) {
      setAiError(err?.message || 'Não foi possível consultar a IA para classificar a atividade.');
    } finally {
      setIsIdentifyingMeta(false);
    }
  };

  const handleConfirmAndLinkSuggested = () => {
    if (!aiSuggestion || !diaryDescription.trim()) return;
    const cleanDate = diaryDate.trim() || getTodayBrDate();

    const record: ActivityRecord2027 = {
      id: `act_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      goalId: aiSuggestion.goalId,
      actionId: aiSuggestion.actionId,
      title: diaryDescription.trim().slice(0, 120),
      unitOrLocation: 'CRSC / Ecom',
      date: cleanDate,
      month: parseBrDateMonth(cleanDate),
      quantity: 1,
      validationStatus: 'Publicado/Concluído',
      evidenceLink: '',
      observations: diaryDescription.trim(),
      createdAt: new Date().toISOString(),
    };

    onAddActivityRecord(record);
    setDiaryDescription('');
    setAiSuggestion(null);
    showToast('Atividade confirmada e contabilizada diretamente na meta sugerida.');
  };

  const handleSaveToDiaryInbox = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!diaryDescription.trim()) return;

    const item: QuickDiaryItem2027 = {
      id: `diary_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      description: diaryDescription.trim(),
      date: diaryDate.trim() || getTodayBrDate(),
      classifiedGoalId: aiSuggestion?.goalId,
      createdAt: new Date().toISOString(),
    };

    onAddQuickDiary(item);
    setDiaryDescription('');
    setAiSuggestion(null);
    setAiError(null);
    showToast('Anotação salva na Caixa de Entrada do Diário Rápido.');
  };

  const handleClassifyDiaryItem = (item: QuickDiaryItem2027) => {
    setTitle(item.description);
    setDate(item.date);
    if (item.classifiedGoalId) {
      const g = goals.find((itemGoal) => itemGoal.id === item.classifiedGoalId);
      if (g) {
        setGoalId(g.id);
        setActionId(g.actions[0]?.id || '');
      }
    }
    setConvertingDiaryId(item.id);
    setActiveTab('linked');
  };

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
      month: parseBrDateMonth(cleanDate),
      quantity: Math.max(1, Number(quantity) || 1),
      validationStatus,
      evidenceLink: evidenceLink.trim(),
      observations: observations.trim(),
      createdAt: new Date().toISOString(),
    };

    onAddActivityRecord(record);

    if (convertingDiaryId) {
      onDeleteQuickDiary(convertingDiaryId);
      setConvertingDiaryId(null);
    }

    setTitle('');
    setQuantity(1);
    setEvidenceLink('');
    setObservations('');
    showToast('Entrega registrada e contabilizada na meta selecionada.');
  };

  const handleSubmitExtraordinary = (e: React.FormEvent) => {
    e.preventDefault();
    if (!extraRequester.trim() || !extraDescription.trim()) return;

    const cleanDate = extraDate.trim() || getTodayBrDate();
    const demand: ExtraordinaryDemand2027 = {
      id: `ext_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      requester: extraRequester.trim(),
      origin: extraOrigin.trim() || 'Outro',
      description: extraDescription.trim(),
      date: cleanDate,
      month: parseBrDateMonth(cleanDate),
      evidenceLink: extraEvidenceLink.trim(),
      createdAt: new Date().toISOString(),
    };

    onAddExtraordinaryDemand(demand);
    setExtraRequester('');
    setExtraDescription('');
    setExtraEvidenceLink('');
    showToast('Demanda extraordinária registrada.');
  };

  const goalMap = new Map<string, Goal2027>(goals.map((g) => [g.id, g]));
  const suggestedGoal = aiSuggestion ? goalMap.get(aiSuggestion.goalId) : undefined;
  const suggestedAction = suggestedGoal?.actions.find((a) => a.id === aiSuggestion?.actionId);

  return (
    <div className="space-y-6">
      {/* Selector de Tipo de Registro (Ordem Estrita: 1. Diário Rápido, 2. Vinculado, 3. Extraordinárias) */}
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
              {
                id: 'extraordinary',
                label: `3. Demandas Extraordinárias (${registros.extraordinaryDemands.length})`,
                icon: Inbox,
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

        {feedback && (
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#854D0E]">
            <Check className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>{feedback}</span>
          </div>
        )}
      </div>

      {/* =====================================================================
          1ª ABA: DIÁRIO RÁPIDO (CAIXA DE ENTRADA INTELIGENTE)
          ===================================================================== */}
      {activeTab === 'diary' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[#1C1917]">
                Diário Rápido — Caixa de Entrada Inteligente
              </h3>
              <p className="text-xs text-[#57534E] mt-0.5">
                Anote demandas do dia em segundos e utilize a IA para sugerir automaticamente a Meta e Ação compatíveis.
              </p>
            </div>

            <form onSubmit={handleSaveToDiaryInbox} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5">
                  <Calendar size={14} className="text-[#854D0E] shrink-0" strokeWidth={1.75} />
                  <span>Data (DD/MM/AAAA)</span>
                </label>
                <div className="relative w-full sm:w-44">
                  <Calendar
                    size={14}
                    className="text-[#854D0E] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.75}
                  />
                  <input
                    type="text"
                    required
                    value={diaryDate}
                    onChange={(e) => setDiaryDate(e.target.value)}
                    placeholder="DD/MM/AAAA"
                    className="w-full pl-8 pr-2.5 py-2.5 text-xs font-mono text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#1C1917] block">
                  Descrição da Atividade
                </label>
                <textarea
                  rows={4}
                  required
                  value={diaryDescription}
                  onChange={(e) => {
                    setDiaryDescription(e.target.value);
                    if (aiSuggestion) setAiSuggestion(null);
                  }}
                  placeholder="Ex: Triagem e resposta de 40 e-mails institucionais da CRSC sobre inscrições do Conexão Familiar..."
                  className="w-full p-3 text-xs text-[#1C1917] bg-[#F8F7F6]/40 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                />
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 p-2.5 rounded-lg bg-[#F8F7F6] border border-[#E7E5E4]">
                  <label
                    htmlFor="diary-provider-select"
                    className="text-[11px] font-semibold text-[#57534E] flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Cpu className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
                    <span>Motor IA:</span>
                  </label>
                  <select
                    id="diary-provider-select"
                    value={manualProvider}
                    onChange={(e) => setManualProvider(e.target.value as 'auto' | AIProvider)}
                    className="flex-1 p-1.5 text-xs font-medium text-[#1C1917] bg-white border border-[#E7E5E4] rounded-md focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                  >
                    <option value="auto">
                      Automático (Fila Planejamento: Gemini &rarr; ChatGPT &rarr; Claude)
                    </option>
                    <option value="gemini">Forçar Google Gemini</option>
                    <option value="chatgpt">Forçar ChatGPT (OpenAI)</option>
                    <option value="claude">Forçar Claude (Anthropic)</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleIdentifyMetaWithAI}
                    disabled={isIdentifyingMeta || !diaryDescription.trim()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-[#FBF7EE] text-[#4C1D24] border border-[#854D0E] transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {isIdentifyingMeta ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-[#4C1D24]/30 border-t-[#4C1D24] rounded-full animate-spin" />
                        <span>Identificando Meta...</span>
                      </>
                    ) : (
                      <>
                        <Cpu className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
                        <span>Identificar Meta com IA</span>
                      </>
                    )}
                  </button>

                  <button
                    type="submit"
                    disabled={!diaryDescription.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <span>Deixar na Caixa de Entrada</span>
                  </button>
                </div>
              </div>
            </form>

            {aiNotice && (
              <div className="p-3 rounded-lg border border-amber-300 bg-amber-50 text-xs text-amber-900">
                {aiNotice}
              </div>
            )}

            {aiError && (
              <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-[#991B1B] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>{aiError}</span>
              </div>
            )}

            {/* Pré-sugestão em 1 Clique */}
            {aiSuggestion && suggestedGoal && suggestedAction && (
              <div className="p-4 rounded-xl border border-[#854D0E]/60 bg-[#FBF7EE] space-y-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[#854D0E]">
                      Sugestão: {suggestedGoal.number} · {suggestedAction.code} — {suggestedGoal.shortTitle}
                    </span>
                    <span className="text-[11px] text-[#57534E]">
                      via {aiSuggestion.providerLabel}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-[#1C1917]">
                    {suggestedAction.title}
                  </div>
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    {aiSuggestion.rationale}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleConfirmAndLinkSuggested}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Confirmar e Vincular Agora</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSaveToDiaryInbox()}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-[#F8F7F6] text-[#1C1917] border border-[#E7E5E4] transition-colors cursor-pointer"
                  >
                    Deixar na Caixa de Entrada
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 bg-white rounded-xl border border-[#E7E5E4] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E7E5E4] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#1C1917]">
                Caixa de Entrada Pendente ({registros.quickDiary.length})
              </h3>
            </div>

            {registros.quickDiary.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#57534E]">
                Caixa de entrada vazia. Registre notas rápidas do dia ao lado.
              </div>
            ) : (
              <div className="divide-y divide-[#E7E5E4]">
                {registros.quickDiary.map((item) => {
                  const suggested = item.classifiedGoalId
                    ? goalMap.get(item.classifiedGoalId)
                    : undefined;
                  return (
                    <div
                      key={item.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8F7F6]/60"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#854D0E] font-semibold">
                            <Calendar size={14} className="text-[#854D0E] shrink-0" strokeWidth={1.75} />
                            <span>{item.date}</span>
                          </span>
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${getStatusBadgeClasses(
                              'Pendente'
                            )}`}
                          >
                            Pendente
                          </span>
                          {suggested && (
                            <span className="px-2.5 py-0.5 rounded-full border border-amber-300 bg-amber-50 text-amber-800 font-semibold">
                              Pré-sugerida: {suggested.number}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#1C1917] leading-relaxed">{item.description}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleClassifyDiaryItem(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-[#FBF7EE] text-[#4C1D24] border border-[#854D0E] cursor-pointer whitespace-nowrap"
                        >
                          <ArrowRightCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>Classificar em Meta</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteQuickDiary(item.id)}
                          className="p-1.5 rounded-lg text-[#57534E] hover:text-[#991B1B] hover:bg-red-50 cursor-pointer"
                          title="Excluir anotação"
                          aria-label="Excluir anotação"
                        >
                          <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                        </button>
                      </div>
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

            {convertingDiaryId && (
              <div className="p-2.5 rounded-lg bg-[#FBF7EE] border border-[#854D0E]/40 text-xs text-[#1C1917] flex items-center justify-between gap-2">
                <span>Classificando anotação do Diário Rápido.</span>
                <button
                  type="button"
                  onClick={() => setConvertingDiaryId(null)}
                  className="text-[11px] font-semibold text-[#4C1D24] underline cursor-pointer"
                >
                  Desvincular
                </button>
              </div>
            )}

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
                  <span>Data (DD/MM/AAAA)</span>
                </label>
                <div className="relative">
                  <Calendar
                    size={14}
                    className="text-[#854D0E] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.75}
                  />
                  <input
                    type="text"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    placeholder="DD/MM/AAAA"
                    className="w-full pl-8 pr-2.5 py-2.5 text-xs font-mono text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                  />
                </div>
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
                      className="p-4 flex items-start justify-between gap-3 hover:bg-[#F8F7F6]/60"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="px-2 py-0.5 rounded-md border border-[#854D0E]/40 bg-[#FBF7EE] text-[11px] font-semibold text-[#854D0E]">
                            {g?.number || 'META'} · {a?.code || 'Ação'}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#57534E]">
                            <Calendar size={14} className="text-[#854D0E] shrink-0" strokeWidth={1.75} />
                            <span>{rec.date}</span>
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
                      </div>

                      <button
                        type="button"
                        onClick={() => onDeleteActivityRecord(rec.id)}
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

      {/* =====================================================================
          3ª ABA: DEMANDAS EXTRAORDINÁRIAS
          ===================================================================== */}
      {activeTab === 'extraordinary' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSubmitExtraordinary}
            className="lg:col-span-5 bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-4"
          >
            <div>
              <h3 className="text-sm font-semibold text-[#1C1917]">Demandas Extraordinárias</h3>
              <p className="text-xs text-[#57534E] mt-0.5">
                Registro separado para atividades relevantes não previstas nas 10 metas originais de 2027.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#1C1917] block">Solicitante</label>
                <input
                  type="text"
                  required
                  value={extraRequester}
                  onChange={(e) => setExtraRequester(e.target.value)}
                  placeholder="Nome / Diretoria"
                  className="w-full p-2.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#1C1917] block">Origem</label>
                <input
                  type="text"
                  required
                  value={extraOrigin}
                  onChange={(e) => setExtraOrigin(e.target.value)}
                  placeholder="Ex: Gabinete, Ascom, Imprensa"
                  className="w-full p-2.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5">
                <Calendar size={14} className="text-[#854D0E] shrink-0" strokeWidth={1.75} />
                <span>Data (DD/MM/AAAA)</span>
              </label>
              <div className="relative">
                <Calendar
                  size={14}
                  className="text-[#854D0E] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  type="text"
                  required
                  value={extraDate}
                  onChange={(e) => setExtraDate(e.target.value)}
                  placeholder="DD/MM/AAAA"
                  className="w-full pl-8 pr-2.5 py-2.5 text-xs font-mono text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1C1917] block">
                Descrição da Demanda
              </label>
              <textarea
                rows={4}
                required
                value={extraDescription}
                onChange={(e) => setExtraDescription(e.target.value)}
                placeholder="Descreva a solicitação, contexto e produto entregue..."
                className="w-full p-2.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1C1917] block">
                Link de Evidência (Opcional)
              </label>
              <input
                type="text"
                value={extraEvidenceLink}
                onChange={(e) => setExtraEvidenceLink(e.target.value)}
                placeholder="https://... ou SEI"
                className="w-full p-2.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors cursor-pointer"
            >
              Registrar Demanda Extraordinária
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-xl border border-[#E7E5E4] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E7E5E4] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#1C1917]">
                Demandas Extraordinárias Registradas ({registros.extraordinaryDemands.length})
              </h3>
            </div>

            {registros.extraordinaryDemands.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#57534E]">
                Nenhuma demanda extraordinária registrada ainda.
              </div>
            ) : (
              <div className="divide-y divide-[#E7E5E4]">
                {registros.extraordinaryDemands.map((d) => (
                  <div
                    key={d.id}
                    className="p-4 flex items-start justify-between gap-3 hover:bg-[#F8F7F6]/60"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-[#854D0E]">
                          <Calendar size={14} className="text-[#854D0E] shrink-0" strokeWidth={1.75} />
                          <span>{d.date}</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#1C1917]">{d.requester}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#57534E]">{d.origin}</span>
                      </div>
                      <p className="text-xs text-[#1C1917] leading-relaxed">{d.description}</p>
                      {d.evidenceLink && (
                        <div className="text-[11px] text-[#4C1D24] flex items-center gap-1 break-all">
                          <ExternalLink className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                          <span>{d.evidenceLink}</span>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteExtraordinaryDemand(d.id)}
                      className="p-1.5 rounded-lg text-[#57534E] hover:text-[#991B1B] hover:bg-red-50 cursor-pointer shrink-0"
                      title="Excluir demanda"
                      aria-label="Excluir demanda"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
