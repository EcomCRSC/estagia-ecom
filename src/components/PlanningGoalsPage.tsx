import React, { useState, useEffect } from'react';
import {
 ChevronDown,
 ChevronUp,
 Check,
 RefreshCw,
 Target,
 PlusCircle,
 Calendar,
 Inbox,
 ExternalLink,
 Trash2,
 Plus,
} from'lucide-react';
import {
 Goal2027,
 GoalAction2027,
 ActionStatus,
 PlanningRegistros2027,
 ActivityRecord2027,
 ExtraordinaryDemand2027,
} from'../types';
import { ACTION_STATUS_OPTIONS } from'../constants/defaultPlanning2027';
import { getStatusBadgeClasses } from'../utils/statusBadge';
import { isRecentOrNewAction, extractMonthFromRecord } from'../utils/dateUtils';
import { getTodayBrDate } from'../services/storageService';
import { SmartDateInput } from'./SmartDateInput';
import {
 GoalDetailModal,
 ActionExecutionsModal,
 ExtraordinaryDemandModal,
} from'./DetailModals';
import { extractFirstNameLabel } from'../utils/authUtils';

type GoalsViewTab ='all'|'goals'|'extraordinary';

interface PlanningGoalsPageProps {
 goals: Goal2027[];
 registros: PlanningRegistros2027;
 onUpdateGoals: (updated: Goal2027[]) => void;
 onAddGoalAction: (goalId: string, action: GoalAction2027) => void;
 onQuickRegisterDelivery: (goalId: string, actionId: string, title?: string) => void;
 onUpdateActivityRecord: (updated: ActivityRecord2027) => void;
 onDeleteActivityRecord: (id: string) => void;
 onAddExtraordinaryDemand: (demand: ExtraordinaryDemand2027) => void;
 onUpdateExtraordinaryDemand: (updated: ExtraordinaryDemand2027) => void;
 onDeleteExtraordinaryDemand: (id: string) => void;
 onGenerateReportForDelivery: (params: {
    goalId: string;
    actionId: string;
    prefillTopics: string;
 }) => void;
 hasAppsScriptUrl: boolean;
 isSyncingSheets: boolean;
 onSyncGoalsToSheets: () => void;
 focusedGoalId?: string | null;
 focusExtraordinarySection?: boolean;
}

export const PlanningGoalsPage: React.FC<PlanningGoalsPageProps> = ({
 goals,
 registros,
 onUpdateGoals,
 onAddGoalAction,
 onQuickRegisterDelivery,
 onUpdateActivityRecord,
 onDeleteActivityRecord,
 onAddExtraordinaryDemand,
 onUpdateExtraordinaryDemand,
 onDeleteExtraordinaryDemand,
 onGenerateReportForDelivery,
 hasAppsScriptUrl,
 isSyncingSheets,
 onSyncGoalsToSheets,
 focusedGoalId,
 focusExtraordinarySection,
}) => {
 const [viewTab, setViewTab] = useState<GoalsViewTab>('all');
 const [expandedGoalIds, setExpandedGoalIds] = useState<string[]>(['meta_01']);
 const [savedFlag, setSavedFlag] = useState(false);

 // Modals
 const [selectedGoalModal, setSelectedGoalModal] = useState<Goal2027 | null>(null);
 const [selectedActionModal, setSelectedActionModal] = useState<{
    goal: Goal2027;
    action: GoalAction2027;
 } | null>(null);
 const [selectedExtraModal, setSelectedExtraModal] =
    useState<ExtraordinaryDemand2027 | null>(null);

 // Add New Action state (per goal)
 const [addingActionGoalId, setAddingActionGoalId] = useState<string | null>(null);
 const [newActionTitle, setNewActionTitle] = useState<string>('');
 const [newActionDeadline, setNewActionDeadline] = useState<string>('Anual / Sob demanda');
 const [newActionTarget, setNewActionTarget] = useState<number>(1);
 const [newActionUnit, setNewActionUnit] = useState<string>('entregas');

 // Extraordinary Demand quick-add form (moved here from Registro de Atividades)
 const [extraRequester, setExtraRequester] = useState<string>('');
 const [extraOrigin, setExtraOrigin] = useState<string>('Setor interno CRSC');
 const [extraDescription, setExtraDescription] = useState<string>('');
 const [extraDate, setExtraDate] = useState<string>('');
 const [extraEvidenceLink, setExtraEvidenceLink] = useState<string>('');
 const [extraFeedback, setExtraFeedback] = useState<string | null>(null);

 useEffect(() => {
    if (!focusedGoalId) return;
    setViewTab('all');
    setExpandedGoalIds((prev) =>
      prev.includes(focusedGoalId) ? prev : [...prev, focusedGoalId]
    );
    const el = document.getElementById(`goal-card-${focusedGoalId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
 }, [focusedGoalId]);

 useEffect(() => {
    if (!focusExtraordinarySection) return;
    setViewTab('all');
    setTimeout(() => {
      const el = document.getElementById('extraordinary-demands-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 80);
 }, [focusExtraordinarySection]);

 const toggleExpand = (goalId: string) => {
    setExpandedGoalIds((prev) =>
      prev.includes(goalId) ? prev.filter((id) => id !== goalId) : [...prev, goalId]
    );
 };

 const expandAll = () => setExpandedGoalIds(goals.map((g) => g.id));
 const collapseAll = () => setExpandedGoalIds([]);

 const handleActionFieldChange = <K extends keyof GoalAction2027>(
    goalId: string,
    actionId: string,
    field: K,
    value: GoalAction2027[K]
 ) => {
    const updated = goals.map((g) => {
      if (g.id !== goalId) return g;
      return {
        ...g,
        actions: g.actions.map((a) => (a.id === actionId ? { ...a, [field]: value } : a)),
      };
    });
    onUpdateGoals(updated);
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 1800);
 };

 const handleCreateNewAction = (e: React.FormEvent, goal: Goal2027) => {
    e.preventDefault();
    if (!newActionTitle.trim()) return;
    const nextIdx = goal.actions.length + 1;
    const padded = String(nextIdx).padStart(2, '0');
    const newAction: GoalAction2027 = {
      id: `${goal.id}_custom_${Date.now()}`,
      code: `Ação ${padded}`,
      title: newActionTitle.trim(),
      deadlineLabel: newActionDeadline.trim() || 'Anual',
      months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      isContinuousOrMonthly: true,
      metaNumerica: Math.max(1, Number(newActionTarget) || 1),
      unitLabel: newActionUnit.trim() || 'entregas',
      realizadoAtual: 0,
      status: 'Em andamento',
      isNewlyAdded: true,
      lastActivityRegisteredAt: new Date().toISOString(),
    };
    onAddGoalAction(goal.id, newAction);
    setAddingActionGoalId(null);
    setNewActionTitle('');
    setNewActionDeadline('Anual / Sob demanda');
    setNewActionTarget(1);
    setNewActionUnit('entregas');
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 1800);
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
      month: extractMonthFromRecord(cleanDate),
      evidenceLink: extraEvidenceLink.trim(),
      createdAt: new Date().toISOString(),
    };

    onAddExtraordinaryDemand(demand);
    setExtraRequester('');
    setExtraDescription('');
    setExtraDate('');
    setExtraEvidenceLink('');
    setExtraFeedback('Demanda extraordinária registrada com sucesso.');
    setTimeout(() => setExtraFeedback(null), 3500);
 };

 // Sync live action data for modal when goals update
 const activeModalActionPair = selectedActionModal
    ? (() => {
        const g = goals.find((item) => item.id === selectedActionModal.goal.id);
        const a = g?.actions.find((act) => act.id === selectedActionModal.action.id);
        return g && a ? { goal: g, action: a } : null;
      })()
    : null;

 return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="bg-white rounded border border-zinc-200 p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900 flex items-center gap-2">
              <Target className="w-5 h-5 text-[#4C1D24]" strokeWidth={1.75} />
              <span>Metas e Ações — Planejamento 2027</span>
            </h2>
            <p className="text-xs text-zinc-500 mt-1">
              Clique em qualquer rótulo de meta ou linha de ação para ver entregas vinculadas, editar registros e gerenciar demandas extraordinárias.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs text-zinc-500 mr-2">
              <Check
                className={`w-3.5 h-3.5 ${savedFlag ? 'text-[#854D0E]' : 'text-zinc-500/60' }`}
                strokeWidth={1.75}
              />
              <span>{savedFlag ? 'Salvo' : 'Salvamento automático' }</span>
            </div>

            {viewTab !== 'extraordinary' && (
              <button
                type="button"
                onClick={expandedGoalIds.length === goals.length ? collapseAll : expandAll}
                className="px-3 py-1.5 rounded-sm text-xs font-medium bg-[#FAFAFA] hover:bg-zinc-200/60 text-zinc-900 border border-zinc-200 cursor-pointer"
              >
                {expandedGoalIds.length === goals.length ? 'Recolher todas' : 'Expandir todas' }
              </button>
            )}

            {hasAppsScriptUrl && (
              <button
                type="button"
                onClick={onSyncGoalsToSheets}
                disabled={isSyncingSheets}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-sm text-xs font-semibold bg-[#4C1D24] hover:bg-[#3A151B] text-white transition-colors disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isSyncingSheets ? 'animate-spin' : ''}`}
                  strokeWidth={1.75}
                />
                <span>{isSyncingSheets ? 'Sincronizando...' : 'Forçar Sincronização' }</span>
              </button>
            )}
          </div>
        </div>

        {/* Internal View Switcher: Metas + Demandas Extraordinárias */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#FAFAFA] rounded-sm border border-zinc-200 w-fit">
          {(
            [
              { id: 'all', label: 'Visão Completa (Metas + Extraordinárias)'},
              { id: 'goals', label: `10 Metas Estratégicas (${goals.length})` },
              {
                id: 'extraordinary',
                label: `Demandas Extraordinárias (${registros.extraordinaryDemands.length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewTab(tab.id)}
              className={`px-3 py-1.5 rounded-sm text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                viewTab === tab.id
                  ? 'bg-[#4C1D24] text-white'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 10 Goals Accordion List */}
      {viewTab !== 'extraordinary' && (
        <div className="space-y-3">
          {goals.map((goal) => {
            const isOpen = expandedGoalIds.includes(goal.id);
            const completedCount = goal.actions.filter((a) => a.status === 'Concluída').length;
            const totalDone = goal.actions.reduce((acc, a) => acc + (a.realizadoAtual || 0), 0);
            const totalTarget = goal.actions.reduce((acc, a) => acc + (a.metaNumerica || 0), 0);

            return (
              <div
                key={goal.id}
                id={`goal-card-${goal.id}`}
                className="bg-white rounded border border-zinc-200 overflow-hidden"
              >
                {/* Accordion Header */}
                <div
                  onClick={() => toggleExpand(goal.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === '') {
                      e.preventDefault();
                      toggleExpand(goal.id);
                    }
                  }}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#FAFAFA]/60 transition-colors cursor-pointer"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedGoalModal(goal);
                        }}
                        title="Abrir detalhes completos da Meta"
                        className="inline-flex items-center px-2 py-0.5 rounded-sm border border-[#854D0E]/40 bg-[#FBF7EE] hover:bg-[#F3E9D2] hover:border-[#854D0E] text-[11px] font-semibold text-[#854D0E] transition-colors cursor-pointer"
                      >
                        {goal.number}
                      </button>
                      <span className="text-xs font-mono tabular-nums text-zinc-500">
                        {completedCount}/{goal.actions.length} ações concluídas · {totalDone}/
                        {totalTarget} realizado
                      </span>
                      {goal.estimatedCost && (
                        <span className="text-xs font-medium text-[#4C1D24]">
                          · Custo previsto: {goal.estimatedCost}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-zinc-900">{goal.title}</h3>
                  </div>

                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-zinc-500 shrink-0" strokeWidth={1.75} />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-zinc-500 shrink-0" strokeWidth={1.75} />
                  )}
                </div>

                {/* Accordion Body */}
                {isOpen && (
                  <div className="px-5 pb-5 pt-2 border-t border-zinc-200 space-y-4">
                    {/* Description, Objective, Strategy */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 p-4 rounded-sm bg-[#FAFAFA] border border-zinc-200 text-xs">
                      <div className="space-y-1">
                        <span className="font-semibold text-[#4C1D24] uppercase text-[11px]">
                          Descrição
                        </span>
                        <p className="text-zinc-900 leading-relaxed">{goal.description}</p>
                      </div>
                      <div className="space-y-1">
                        <span className="font-semibold text-[#4C1D24] uppercase text-[11px]">
                          Objetivo
                        </span>
                        <p className="text-zinc-900 leading-relaxed">{goal.objective}</p>
                      </div>
                      <div className="space-y-1">
                        <span className="font-semibold text-[#4C1D24] uppercase text-[11px]">
                          Estratégia
                        </span>
                        <p className="text-zinc-900 leading-relaxed">{goal.strategy}</p>
                      </div>
                    </div>

                    {goal.milestoneNote && (
                      <div className="px-3.5 py-2.5 rounded-sm border border-[#854D0E]/50 bg-[#FBF7EE] text-xs font-medium text-zinc-900">
                        {goal.milestoneNote}
                      </div>
                    )}

                    {/* Actions Table */}
                    <div className="overflow-x-auto border border-zinc-200 rounded-sm">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#FAFAFA] border-b border-zinc-200 text-zinc-500">
                            <th className="py-2.5 px-3 font-semibold">Ação (clique para ver entregas)</th>
                            <th className="py-2.5 px-3 font-semibold w-48">
                              <span className="inline-flex items-center gap-1.5">
                                <Calendar size={14} className="text-[#854D0E]" strokeWidth={1.75} />
                                <span>Prazo</span>
                              </span>
                            </th>
                            <th className="py-2.5 px-3 font-semibold w-24">Meta</th>
                            <th className="py-2.5 px-3 font-semibold w-28">Realizado</th>
                            <th className="py-2.5 px-3 font-semibold w-44">Status</th>
                            <th className="py-2.5 px-3 font-semibold w-28 text-right">Entrega</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-200">
                          {goal.actions.map((action) => {
                            const linkedCount = registros.activities.filter(
                              (r) => r.goalId === goal.id && r.actionId === action.id
                            ).length;
                            const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
                            const hasRecentActivity = registros.activities.some((r) => {
                              if (r.goalId !== goal.id || r.actionId !== action.id) return false;
                              const ts = new Date(r.createdAt).getTime();
                              return !Number.isNaN(ts) && Date.now() - ts <= sevenDaysMs;
                            });
                            const isRecent = isRecentOrNewAction(action) || hasRecentActivity;

                            return (
                              <tr
                                key={action.id}
                                onClick={() => setSelectedActionModal({ goal, action })}
                                className="hover:bg-[#FAFAFA]/80 transition-colors cursor-pointer"
                              >
                                <td className="py-3 px-3">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold text-[#4C1D24]">
                                      {action.code}
                                    </span>
                                    {linkedCount > 0 && (
                                      <span className="text-[10px] font-mono text-zinc-500">
                                        ({linkedCount}{' '}
                                        {linkedCount === 1 ? 'registro' : 'registros' })
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-zinc-900 mt-0.5 font-medium flex flex-wrap items-center gap-2">
                                    <span>{action.title}</span>
                                    {isRecent && (
                                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-sm border border-[#4C1D24]/30 bg-[#4C1D24]/10 text-[10px] font-bold text-[#4C1D24] whitespace-nowrap">
                                        Nova ação registrada
                                      </span>
                                    )}
                                  </div>
                                  {action.criadoPor && (
                                    <div className="text-[10px] text-zinc-500 mt-0.5">
                                      Registrado por:{' '}
                                      <span className="font-medium text-zinc-900">
                                        {extractFirstNameLabel(action.criadoPor)}
                                      </span>
                                      {action.dataHoraAcao ? ` · ${action.dataHoraAcao}` : ''}
                                    </div>
                                  )}
                                </td>
                                <td className="py-3 px-3" onClick={(e) => e.stopPropagation()}>
                                  <div className="relative flex items-center">
                                    <Calendar
                                      size={14}
                                      className="text-[#854D0E] absolute left-2 pointer-events-none"
                                      strokeWidth={1.75}
                                    />
                                    <input
                                      type="text"
                                      value={action.deadlineLabel}
                                      onChange={(e) =>
                                        handleActionFieldChange(
                                          goal.id,
                                          action.id,
                                         'deadlineLabel',
                                          e.target.value
                                        )
                                      }
                                      className="w-full pl-7 pr-2 py-1.5 text-xs text-zinc-900 bg-white border border-zinc-200 rounded focus:outline-none focus:ring-1 focus:border-[#4C1D24] focus:ring-[#4C1D24]"
                                    />
                                  </div>
                                </td>
                                <td className="py-3 px-3" onClick={(e) => e.stopPropagation()}>
                                  <div className="flex items-center gap-1">
                                    <input
                                      type="number"
                                      min={0}
                                      value={action.metaNumerica}
                                      onChange={(e) =>
                                        handleActionFieldChange(
                                          goal.id,
                                          action.id,
                                         'metaNumerica',
                                          Math.max(0, Number(e.target.value) || 0)
                                        )
                                      }
                                      className="w-16 p-1.5 text-xs font-mono tabular-nums text-zinc-900 bg-white border border-zinc-200 rounded focus:outline-none focus:ring-1 focus:border-[#4C1D24] focus:ring-[#4C1D24]"
                                    />
                                  </div>
                                  <div className="text-[10px] text-zinc-500 mt-0.5">
                                    {action.unitLabel}
                                  </div>
                                </td>
                                <td className="py-3 px-3" onClick={(e) => e.stopPropagation()}>
                                  <input
                                    type="number"
                                    min={0}
                                    value={action.realizadoAtual}
                                    onChange={(e) =>
                                      handleActionFieldChange(
                                        goal.id,
                                        action.id,
                                       'realizadoAtual',
                                        Math.max(0, Number(e.target.value) || 0)
                                      )
                                    }
                                    className="w-20 p-1.5 text-xs font-mono tabular-nums font-semibold text-zinc-900 bg-white border border-zinc-200 rounded focus:outline-none focus:ring-1 focus:border-[#4C1D24] focus:ring-[#4C1D24]"
                                  />
                                </td>
                                <td className="py-3 px-3" onClick={(e) => e.stopPropagation()}>
                                  <select
                                    value={action.status}
                                    onChange={(e) =>
                                      handleActionFieldChange(
                                        goal.id,
                                        action.id,
                                       'status',
                                        e.target.value as ActionStatus
                                      )
                                    }
                                    className={`w-full px-3 py-1 text-[11px] font-semibold border rounded-sm focus:outline-none focus:ring-1 focus:border-[#4C1D24] focus:ring-[#4C1D24] cursor-pointer ${getStatusBadgeClasses(
                                      action.status
                                    )}`}
                                  >
                                    {ACTION_STATUS_OPTIONS.map((st) => (
                                      <option
                                        key={st}
                                        value={st}
                                        className="bg-white text-zinc-900"
                                      >
                                        {st}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td
                                  className="py-3 px-3 text-right"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onQuickRegisterDelivery(goal.id, action.id, action.title)
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-sm text-[11px] font-semibold text-[#4C1D24] bg-white hover:bg-[#FBF7EE] border border-[#854D0E]/60 cursor-pointer whitespace-nowrap"
                                  >
                                    <PlusCircle className="w-3 h-3" strokeWidth={1.75} />
                                    <span>Lançar</span>
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Add New Action inside Goal */}
                    {addingActionGoalId === goal.id ? (
                      <form
                        onSubmit={(e) => handleCreateNewAction(e, goal)}
                        className="p-4 rounded-sm border border-[#854D0E]/40 bg-[#FBF7EE]/60 space-y-3"
                      >
                        <div className="text-xs font-semibold text-[#4C1D24]">
                          Registrar Nova Ação em {goal.number}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
                          <input
                            type="text"
                            required
                            value={newActionTitle}
                            onChange={(e) => setNewActionTitle(e.target.value)}
                            placeholder="Título / descrição da nova ação"
                            className="md:col-span-2 p-2 text-xs bg-white border border-zinc-200 rounded-sm text-zinc-900"
                          />
                          <input
                            type="text"
                            value={newActionDeadline}
                            onChange={(e) => setNewActionDeadline(e.target.value)}
                            placeholder="Prazo (ex: Trimestral)"
                            className="p-2 text-xs bg-white border border-zinc-200 rounded-sm text-zinc-900"
                          />
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={1}
                              value={newActionTarget}
                              onChange={(e) =>
                                setNewActionTarget(Math.max(1, Number(e.target.value) || 1))
                              }
                              className="w-16 p-2 text-xs font-mono bg-white border border-zinc-200 rounded-sm text-zinc-900"
                              title="Meta numérica"
                            />
                            <input
                              type="text"
                              value={newActionUnit}
                              onChange={(e) => setNewActionUnit(e.target.value)}
                              placeholder="unidade"
                              className="flex-1 p-2 text-xs bg-white border border-zinc-200 rounded-sm text-zinc-900"
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setAddingActionGoalId(null)}
                            className="px-3 py-1.5 rounded-sm text-xs font-medium bg-white border border-zinc-200 text-zinc-500 cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="submit"
                            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-sm text-xs font-semibold bg-[#4C1D24] text-white hover:bg-[#3A151B] cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>Adicionar Ação</span>
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setAddingActionGoalId(goal.id);
                            setNewActionTitle('');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-semibold text-[#4C1D24] bg-[#FAFAFA] hover:bg-[#FBF7EE] border border-zinc-200 hover:border-[#854D0E]/50 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>Registrar Nova Ação</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* =====================================================================
          DEMANDAS EXTRAORDINÁRIAS (Movida para Metas e Ações)
          ===================================================================== */}
      {viewTab !== 'goals' && (
        <section
          id="extraordinary-demands-section"
          className="bg-white rounded border border-zinc-200 overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-zinc-200 bg-[#FBF7EE] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-[#4C1D24] flex items-center gap-2">
                <Inbox className="w-4 h-4 text-[#854D0E]" strokeWidth={1.75} />
                <span>
                  Demandas Extraordinárias ({registros.extraordinaryDemands.length})
                </span>
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Atividades relevantes não previstas nas 10 metas originais de 2027. Clique em qualquer demanda para detalhar ou editar.
              </p>
            </div>
            {extraFeedback && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#854D0E]">
                <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{extraFeedback}</span>
              </span>
            )}
          </div>

          <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Form to add Extraordinary Demand */}
            <form
              onSubmit={handleSubmitExtraordinary}
              className="lg:col-span-5 p-4 rounded border border-zinc-200 bg-[#FAFAFA]/40 space-y-3.5"
            >
              <div className="text-xs font-semibold text-zinc-900">
                Nova Demanda Extraordinária
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-zinc-500 block">
                    Solicitante
                  </label>
                  <input
                    type="text"
                    required
                    value={extraRequester}
                    onChange={(e) => setExtraRequester(e.target.value)}
                    placeholder="Nome / Diretoria"
                    className="w-full p-2 text-xs text-zinc-900 bg-white border border-zinc-200 rounded-sm focus:outline-none focus:ring-1 focus:border-[#4C1D24] focus:ring-[#4C1D24]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-zinc-500 block">Origem</label>
                  <input
                    type="text"
                    required
                    value={extraOrigin}
                    onChange={(e) => setExtraOrigin(e.target.value)}
                    placeholder="Ex: Gabinete, Ascom, Imprensa"
                    className="w-full p-2 text-xs text-zinc-900 bg-white border border-zinc-200 rounded-sm focus:outline-none focus:ring-1 focus:border-[#4C1D24] focus:ring-[#4C1D24]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-zinc-500 block">
                  Data (Opcional — assume hoje se vazia)
                </label>
                <SmartDateInput
                  value={extraDate}
                  onChange={setExtraDate}
                  placeholder="DD/MM/AAAA"
                  inputClassName="py-2"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-zinc-500 block">
                  Descrição da Demanda
                </label>
                <textarea
                  rows={3}
                  required
                  value={extraDescription}
                  onChange={(e) => setExtraDescription(e.target.value)}
                  placeholder="Descreva a solicitação, contexto e produto entregue..."
                  className="w-full p-2 text-xs text-zinc-900 bg-white border border-zinc-200 rounded-sm focus:outline-none focus:ring-1 focus:border-[#4C1D24] focus:ring-[#4C1D24]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-zinc-500 block">
                  Link de Evidência / SEI (Opcional)
                </label>
                <input
                  type="text"
                  value={extraEvidenceLink}
                  onChange={(e) => setExtraEvidenceLink(e.target.value)}
                  placeholder="https://... ou SEI"
                  className="w-full p-2 text-xs text-zinc-900 bg-white border border-zinc-200 rounded-sm focus:outline-none focus:ring-1 focus:border-[#4C1D24] focus:ring-[#4C1D24]"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-sm text-xs font-semibold bg-[#4C1D24] hover:bg-[#3A151B] text-white transition-colors cursor-pointer"
              >
                Registrar Demanda Extraordinária
              </button>
            </form>

            {/* List of Extraordinary Demands */}
            <div className="lg:col-span-7 border border-zinc-200 rounded overflow-hidden">
              {registros.extraordinaryDemands.length === 0 ? (
                <div className="p-10 text-center text-xs text-zinc-500">
                  Nenhuma demanda extraordinária registrada ainda.
                </div>
              ) : (
                <div className="divide-y divide-zinc-200">
                  {registros.extraordinaryDemands.map((d) => (
                    <div
                      key={d.id}
                      onClick={() => setSelectedExtraModal(d)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === '') {
                          e.preventDefault();
                          setSelectedExtraModal(d);
                        }
                      }}
                      className="p-4 flex items-start justify-between gap-3 hover:bg-[#FAFAFA]/80 transition-colors cursor-pointer"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-[#854D0E]">
                            <Calendar size={14} className="text-[#854D0E] shrink-0" strokeWidth={1.75} />
                            <span>{d.date || 'Sem data' }</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-zinc-900">{d.requester}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-zinc-500">{d.origin}</span>
                        </div>
                        <p className="text-xs text-zinc-900 leading-relaxed">{d.description}</p>
                        {d.evidenceLink && (
                          <div className="text-[11px] text-[#4C1D24] flex items-center gap-1 break-all">
                            <ExternalLink className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                            <span>{d.evidenceLink}</span>
                          </div>
                        )}
                        {d.criadoPor && (
                          <p className="text-[11px] text-zinc-500">
                            Registrado por:{' '}
                            <span className="font-medium text-zinc-900">
                              {extractFirstNameLabel(d.criadoPor)}
                            </span>
                            {d.dataHoraAcao ? ` · ${d.dataHoraAcao}` : ''}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteExtraordinaryDemand(d.id);
                        }}
                        className="p-1.5 rounded-sm text-zinc-500 hover:text-[#991B1B] hover:bg-red-50 cursor-pointer shrink-0"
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
        </section>
      )}

      {/* Detail Modals */}
      <GoalDetailModal
        goal={selectedGoalModal}
        onClose={() => setSelectedGoalModal(null)}
        onSelectAction={(goal, action) => {
          setSelectedGoalModal(null);
          setSelectedActionModal({ goal, action });
        }}
        onQuickRegisterDelivery={onQuickRegisterDelivery}
      />

      <ActionExecutionsModal
        goal={activeModalActionPair?.goal || null}
        action={activeModalActionPair?.action || null}
        activities={registros.activities}
        onClose={() => setSelectedActionModal(null)}
        onUpdateActivityRecord={onUpdateActivityRecord}
        onDeleteActivityRecord={onDeleteActivityRecord}
        onQuickRegisterDelivery={onQuickRegisterDelivery}
        onGenerateReportForDelivery={onGenerateReportForDelivery}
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
