import React, { useState, useEffect } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Check,
  RefreshCw,
  Target,
  PlusCircle,
  Calendar,
} from 'lucide-react';
import { Goal2027, GoalAction2027, ActionStatus } from '../types';
import { ACTION_STATUS_OPTIONS } from '../constants/defaultPlanning2027';
import { getStatusBadgeClasses } from '../utils/statusBadge';

interface PlanningGoalsPageProps {
  goals: Goal2027[];
  onUpdateGoals: (updated: Goal2027[]) => void;
  onQuickRegisterDelivery: (goalId: string, actionId: string, title?: string) => void;
  hasAppsScriptUrl: boolean;
  isSyncingSheets: boolean;
  onSyncGoalsToSheets: () => void;
  focusedGoalId?: string | null;
}

export const PlanningGoalsPage: React.FC<PlanningGoalsPageProps> = ({
  goals,
  onUpdateGoals,
  onQuickRegisterDelivery,
  hasAppsScriptUrl,
  isSyncingSheets,
  onSyncGoalsToSheets,
  focusedGoalId,
}) => {
  const [expandedGoalIds, setExpandedGoalIds] = useState<string[]>(['meta_01']);
  const [savedFlag, setSavedFlag] = useState(false);

  useEffect(() => {
    if (!focusedGoalId) return;
    setExpandedGoalIds((prev) =>
      prev.includes(focusedGoalId) ? prev : [...prev, focusedGoalId]
    );
    const el = document.getElementById(`goal-card-${focusedGoalId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [focusedGoalId]);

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

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#1C1917] flex items-center gap-2">
            <Target className="w-5 h-5 text-[#4C1D24]" strokeWidth={1.75} />
            <span>Metas e Ações — Planejamento 2027</span>
          </h2>
          <p className="text-xs text-[#57534E] mt-1">
            Edite prazos, metas numéricas, quantidades realizadas e status de cada uma das 10 metas estratégicas da CRSC.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-[#57534E] mr-2">
            <Check
              className={`w-3.5 h-3.5 ${savedFlag ? 'text-[#854D0E]' : 'text-[#57534E]/60'}`}
              strokeWidth={1.75}
            />
            <span>{savedFlag ? 'Salvo' : 'Salvamento local automático'}</span>
          </div>

          <button
            type="button"
            onClick={expandedGoalIds.length === goals.length ? collapseAll : expandAll}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#F8F7F6] hover:bg-[#E7E5E4]/60 text-[#1C1917] border border-[#E7E5E4] cursor-pointer"
          >
            {expandedGoalIds.length === goals.length ? 'Recolher todas' : 'Expandir todas'}
          </button>

          {hasAppsScriptUrl && (
            <button
              type="button"
              onClick={onSyncGoalsToSheets}
              disabled={isSyncingSheets}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isSyncingSheets ? 'animate-spin' : ''}`}
                strokeWidth={1.75}
              />
              <span>{isSyncingSheets ? 'Sincronizando...' : 'Forçar Sincronização'}</span>
            </button>
          )}
        </div>
      </div>

      {/* 10 Goals Accordion List */}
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
              className="bg-white rounded-xl border border-[#E7E5E4] overflow-hidden"
            >
              {/* Accordion Header */}
              <button
                type="button"
                onClick={() => toggleExpand(goal.id)}
                className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#F8F7F6]/60 transition-colors cursor-pointer"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-[#854D0E]/40 bg-[#FBF7EE] text-[11px] font-semibold text-[#854D0E]">
                      {goal.number}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-[#57534E]">
                      {completedCount}/{goal.actions.length} ações concluídas · {totalDone}/{totalTarget} realizado
                    </span>
                    {goal.estimatedCost && (
                      <span className="text-xs font-medium text-[#4C1D24]">
                        · Custo previsto: {goal.estimatedCost}
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-semibold text-[#1C1917]">{goal.title}</h3>
                </div>

                {isOpen ? (
                  <ChevronUp className="w-4 h-4 text-[#57534E] shrink-0" strokeWidth={1.75} />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#57534E] shrink-0" strokeWidth={1.75} />
                )}
              </button>

              {/* Accordion Body */}
              {isOpen && (
                <div className="px-5 pb-5 pt-2 border-t border-[#E7E5E4] space-y-4">
                  {/* Description, Objective, Strategy */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 p-4 rounded-lg bg-[#F8F7F6] border border-[#E7E5E4] text-xs">
                    <div className="space-y-1">
                      <span className="font-semibold text-[#4C1D24] uppercase text-[11px]">
                        Descrição
                      </span>
                      <p className="text-[#1C1917] leading-relaxed">{goal.description}</p>
                    </div>
                    <div className="space-y-1">
                      <span className="font-semibold text-[#4C1D24] uppercase text-[11px]">
                        Objetivo
                      </span>
                      <p className="text-[#1C1917] leading-relaxed">{goal.objective}</p>
                    </div>
                    <div className="space-y-1">
                      <span className="font-semibold text-[#4C1D24] uppercase text-[11px]">
                        Estratégia
                      </span>
                      <p className="text-[#1C1917] leading-relaxed">{goal.strategy}</p>
                    </div>
                  </div>

                  {goal.milestoneNote && (
                    <div className="px-3.5 py-2.5 rounded-lg border border-[#854D0E]/50 bg-[#FBF7EE] text-xs font-medium text-[#1C1917]">
                      {goal.milestoneNote}
                    </div>
                  )}

                  {/* Actions Table */}
                  <div className="overflow-x-auto border border-[#E7E5E4] rounded-lg">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F8F7F6] border-b border-[#E7E5E4] text-[#57534E]">
                          <th className="py-2.5 px-3 font-semibold">Ação</th>
                          <th className="py-2.5 px-3 font-semibold w-48">
                            <span className="inline-flex items-center gap-1.5">
                              <Calendar size={14} className="text-[#854D0E]" strokeWidth={1.75} />
                              <span>Prazo</span>
                            </span>
                          </th>
                          <th className="py-2.5 px-3 font-semibold w-24">Meta</th>
                          <th className="py-2.5 px-3 font-semibold w-28">Realizado</th>
                          <th className="py-2.5 px-3 font-semibold w-56">Status</th>
                          <th className="py-2.5 px-3 font-semibold w-28 text-right">Entrega</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7E5E4]">
                        {goal.actions.map((action) => (
                          <tr key={action.id} className="hover:bg-[#F8F7F6]/40">
                            <td className="py-3 px-3">
                              <div className="font-semibold text-[#4C1D24]">{action.code}</div>
                              <div className="text-[#1C1917] mt-0.5">{action.title}</div>
                            </td>
                            <td className="py-3 px-3">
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
                                  className="w-full pl-7 pr-2 py-1.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                                />
                              </div>
                            </td>
                            <td className="py-3 px-3">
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
                                  className="w-16 p-1.5 text-xs font-mono tabular-nums text-[#1C1917] bg-white border border-[#E7E5E4] rounded focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                                />
                              </div>
                              <div className="text-[10px] text-[#57534E] mt-0.5">
                                {action.unitLabel}
                              </div>
                            </td>
                            <td className="py-3 px-3">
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
                                className="w-20 p-1.5 text-xs font-mono tabular-nums font-semibold text-[#1C1917] bg-white border border-[#E7E5E4] rounded focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                              />
                            </td>
                            <td className="py-3 px-3">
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
                                className={`w-full px-3 py-1 text-[11px] font-semibold border rounded-full focus:outline-none focus:ring-1 focus:ring-[#854D0E] cursor-pointer ${getStatusBadgeClasses(
                                  action.status
                                )}`}
                              >
                                {ACTION_STATUS_OPTIONS.map((st) => (
                                  <option key={st} value={st} className="bg-white text-[#1C1917]">
                                    {st}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3 px-3 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  onQuickRegisterDelivery(goal.id, action.id, action.title)
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-semibold text-[#4C1D24] bg-white hover:bg-[#FBF7EE] border border-[#854D0E]/60 cursor-pointer whitespace-nowrap"
                              >
                                <PlusCircle className="w-3 h-3" strokeWidth={1.75} />
                                <span>Lançar</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
