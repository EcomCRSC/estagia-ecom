import React, { useState, useMemo } from 'react';
import {
  Target,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Hourglass,
  Inbox,
  Calendar,
  PlusCircle,
  ArrowRight,
  Search,
  X,
  ArrowUpDown,
} from 'lucide-react';
import { Goal2027, GoalAction2027, PlanningRegistros2027, ActionStatus } from '../types';
import { MONTH_NAMES_PT, ACTION_STATUS_OPTIONS } from '../constants/defaultPlanning2027';
import { getStatusBadgeClasses } from '../utils/statusBadge';

type KpiModalCategory =
  | 'all_goals'
  | 'in_progress'
  | 'completed'
  | 'delayed'
  | 'awaiting_approval'
  | 'extraordinary'
  | null;

type SortMode = 'goal_number' | 'urgency' | 'status';

interface PlanningDashboardPageProps {
  goals: Goal2027[];
  registros: PlanningRegistros2027;
  onQuickRegisterDelivery: (goalId: string, actionId: string, title?: string) => void;
  onOpenGoalInList: (goalId?: string) => void;
  onOpenExtraordinaryTab: () => void;
}

// Status pill badge classes imported from ../utils/statusBadge

const STATUS_SORT_WEIGHT: Record<ActionStatus, number> = {
  Atrasada: 0,
  'Aguardando Aprovação SAP/PPESP': 1,
  'Em andamento': 2,
  'Não iniciada': 3,
  Concluída: 4,
};

export const PlanningDashboardPage: React.FC<PlanningDashboardPageProps> = ({
  goals,
  registros,
  onQuickRegisterDelivery,
  onOpenGoalInList,
  onOpenExtraordinaryTab,
}) => {
  // Regra do Mês de Referência: se ano === 2027 usa mês corrente; se !== 2027 (ex: 2026), inicia em Janeiro (1).
  const [selectedMonth, setSelectedMonth] = useState<number>(() => {
    const now = new Date();
    return now.getFullYear() === 2027 ? now.getMonth() + 1 : 1;
  });

  // Controls for "Ações para este Mês"
  const [filterGoalId, setFilterGoalId] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | ActionStatus>('all');
  const [searchText, setSearchText] = useState<string>('');
  const [sortMode, setSortMode] = useState<SortMode>('goal_number');

  // Clickable KPI Modal state
  const [activeKpiModal, setActiveKpiModal] = useState<KpiModalCategory>(null);

  const allActionEntries = useMemo(() => {
    const list: Array<{ goal: Goal2027; action: GoalAction2027 }> = [];
    for (const g of goals) {
      for (const a of g.actions) {
        list.push({ goal: g, action: a });
      }
    }
    return list;
  }, [goals]);

  const stats = useMemo(() => {
    return {
      totalGoals: goals.length,
      inProgress: allActionEntries.filter((e) => e.action.status === 'Em andamento').length,
      completed: allActionEntries.filter((e) => e.action.status === 'Concluída').length,
      delayed: allActionEntries.filter((e) => e.action.status === 'Atrasada').length,
      awaitingApproval: allActionEntries.filter(
        (e) => e.action.status === 'Aguardando Aprovação SAP/PPESP'
      ).length,
      extraordinaryCount: registros.extraordinaryDemands.length,
    };
  }, [goals.length, allActionEntries, registros.extraordinaryDemands.length]);

  // Actions scheduled for selectedMonth + user Filters & Sort
  const filteredMonthActions = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const base = allActionEntries
      .filter(({ goal, action }) => {
        if (!action.months.includes(selectedMonth)) return false;
        if (filterGoalId !== 'all' && goal.id !== filterGoalId) return false;
        if (filterStatus !== 'all' && action.status !== filterStatus) return false;
        if (q) {
          const hay = `${goal.number} ${goal.shortTitle} ${goal.title} ${action.code} ${action.title} ${action.deadlineLabel}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((entry) => ({
        ...entry,
        isSpecificDeadline: !entry.action.isContinuousOrMonthly,
      }));

    base.sort((a, b) => {
      if (sortMode === 'urgency') {
        const aDelayed = a.action.status === 'Atrasada' ? 0 : 1;
        const bDelayed = b.action.status === 'Atrasada' ? 0 : 1;
        if (aDelayed !== bDelayed) return aDelayed - bDelayed;
        if (a.isSpecificDeadline !== b.isSpecificDeadline) {
          return Number(b.isSpecificDeadline) - Number(a.isSpecificDeadline);
        }
        return a.goal.number.localeCompare(b.goal.number);
      }
      if (sortMode === 'status') {
        const diff =
          STATUS_SORT_WEIGHT[a.action.status] - STATUS_SORT_WEIGHT[b.action.status];
        if (diff !== 0) return diff;
        return a.goal.number.localeCompare(b.goal.number);
      }
      // Default: goal_number
      const goalCmp = a.goal.number.localeCompare(b.goal.number);
      if (goalCmp !== 0) return goalCmp;
      return a.action.code.localeCompare(b.action.code);
    });

    return base;
  }, [allActionEntries, selectedMonth, filterGoalId, filterStatus, searchText, sortMode]);

  const monthLabel = MONTH_NAMES_PT[selectedMonth - 1] || 'Janeiro';

  const modalTitle = useMemo(() => {
    switch (activeKpiModal) {
      case 'all_goals':
        return `Total de Metas do Planejamento 2027 (${stats.totalGoals})`;
      case 'in_progress':
        return `Ações em Andamento (${stats.inProgress})`;
      case 'completed':
        return `Ações Concluídas (${stats.completed})`;
      case 'delayed':
        return `Ações Atrasadas (${stats.delayed})`;
      case 'awaiting_approval':
        return `Ações Aguardando Aprovação SAP/PPESP (${stats.awaitingApproval})`;
      case 'extraordinary':
        return `Demandas Extraordinárias Registradas (${stats.extraordinaryCount})`;
      default:
        return '';
    }
  }, [activeKpiModal, stats]);

  const modalActionsList = useMemo(() => {
    if (activeKpiModal === 'in_progress') {
      return allActionEntries.filter((e) => e.action.status === 'Em andamento');
    }
    if (activeKpiModal === 'completed') {
      return allActionEntries.filter((e) => e.action.status === 'Concluída');
    }
    if (activeKpiModal === 'delayed') {
      return allActionEntries.filter((e) => e.action.status === 'Atrasada');
    }
    if (activeKpiModal === 'awaiting_approval') {
      return allActionEntries.filter(
        (e) => e.action.status === 'Aguardando Aprovação SAP/PPESP'
      );
    }
    return [];
  }, [activeKpiModal, allActionEntries]);

  return (
    <div className="space-y-6">
      {/* Top Bar: Reference Month Selector */}
      <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#1C1917]">
            Painel Geral — Planejamento Estratégico 2027
          </h2>
          <p className="text-xs text-[#57534E] mt-0.5">
            Clique nos indicadores abaixo para inspecionar as metas e ações que compõem cada totalizador.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <label
            htmlFor="dashboard-month-select"
            className="text-xs font-semibold text-[#57534E] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Calendar className="w-4 h-4 text-[#854D0E]" strokeWidth={1.75} />
            <span>Mês de Referência:</span>
          </label>
          <select
            id="dashboard-month-select"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="px-3 py-2 text-xs font-semibold text-[#1C1917] bg-[#F8F7F6] border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
          >
            {MONTH_NAMES_PT.map((name, idx) => (
              <option key={name} value={idx + 1}>
                {name} / 2027
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 6 Clickable KPI Indicator Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <button
          type="button"
          onClick={() => setActiveKpiModal('all_goals')}
          className="bg-white rounded-xl border border-[#E7E5E4] hover:border-[#4C1D24] p-4 space-y-1.5 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#57534E]">
            <span>Total de Metas</span>
            <Target className="w-4 h-4 text-[#4C1D24]" strokeWidth={1.75} />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#1C1917]">
            {stats.totalGoals}
          </div>
          <div className="text-[11px] text-[#854D0E] font-medium">Ver todas as metas</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveKpiModal('in_progress')}
          className="bg-white rounded-xl border border-[#E7E5E4] hover:border-[#4C1D24] p-4 space-y-1.5 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#57534E]">
            <span>Em Andamento</span>
            <Clock className="w-4 h-4 text-[#4C1D24]" strokeWidth={1.75} />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#1C1917]">
            {stats.inProgress}
          </div>
          <div className="text-[11px] text-[#854D0E] font-medium">Listar ações</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveKpiModal('completed')}
          className="bg-white rounded-xl border border-[#E7E5E4] hover:border-[#4C1D24] p-4 space-y-1.5 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#57534E]">
            <span>Concluídas</span>
            <CheckCircle2 className="w-4 h-4 text-[#166534]" strokeWidth={1.75} />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#1C1917]">
            {stats.completed}
          </div>
          <div className="text-[11px] text-[#854D0E] font-medium">Listar ações</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveKpiModal('delayed')}
          className="bg-white rounded-xl border border-[#E7E5E4] hover:border-[#4C1D24] p-4 space-y-1.5 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#57534E]">
            <span>Atrasadas</span>
            <AlertTriangle className="w-4 h-4 text-[#991B1B]" strokeWidth={1.75} />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#1C1917]">
            {stats.delayed}
          </div>
          <div className="text-[11px] text-[#854D0E] font-medium">Listar ações</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveKpiModal('awaiting_approval')}
          className="bg-white rounded-xl border border-[#E7E5E4] hover:border-[#4C1D24] p-4 space-y-1.5 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#57534E]">
            <span>Aguardando Aprovação</span>
            <Hourglass className="w-4 h-4 text-[#854D0E]" strokeWidth={1.75} />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#1C1917]">
            {stats.awaitingApproval}
          </div>
          <div className="text-[11px] text-[#854D0E] font-medium">Listar ações</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveKpiModal('extraordinary')}
          className="bg-white rounded-xl border border-[#E7E5E4] hover:border-[#4C1D24] p-4 space-y-1.5 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#57534E]">
            <span>Extraordinárias</span>
            <Inbox className="w-4 h-4 text-[#854D0E]" strokeWidth={1.75} />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#1C1917]">
            {stats.extraordinaryCount}
          </div>
          <div className="text-[11px] text-[#854D0E] font-medium">Ver demandas</div>
        </button>
      </div>

      {/* Main Highlight Card: Ações para este Mês (with Filters & Sorting) */}
      <section className="bg-white rounded-xl border border-[#854D0E]/50 overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E7E5E4] bg-[#FBF7EE] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-[#4C1D24]">
                Ações para este Mês ({monthLabel} / 2027)
              </h3>
              <p className="text-xs text-[#57534E] mt-0.5">
                Ações com prazo específico em {monthLabel.toLowerCase()} e rotinas mensais ou contínuas ativas no período.
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums font-semibold text-[#854D0E]">
              {filteredMonthActions.length} exibidas
            </span>
          </div>

          {/* Filter & Sorting Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-[#57534E] absolute left-3 top-1/2 -translate-y-1/2"
                strokeWidth={1.75}
              />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Buscar ação ou meta..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-[#E7E5E4] rounded-lg text-[#1C1917] focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              />
            </div>

            <select
              value={filterGoalId}
              onChange={(e) => setFilterGoalId(e.target.value)}
              aria-label="Filtrar por Meta"
              className="w-full px-3 py-2 text-xs font-medium bg-white border border-[#E7E5E4] rounded-lg text-[#1C1917] focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
            >
              <option value="all">Todas as Metas (01 a 10)</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.number} · {g.shortTitle}
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as 'all' | ActionStatus)}
              aria-label="Filtrar por Status"
              className="w-full px-3 py-2 text-xs font-medium bg-white border border-[#E7E5E4] rounded-lg text-[#1C1917] focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
            >
              <option value="all">Todos os Status</option>
              {ACTION_STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2 bg-white border border-[#E7E5E4] rounded-lg px-3 py-1.5">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#854D0E] shrink-0" strokeWidth={1.75} />
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                aria-label="Ordenar ações"
                className="w-full text-xs font-medium bg-transparent text-[#1C1917] focus:outline-none"
              >
                <option value="goal_number">Ordenar: Número da Meta</option>
                <option value="urgency">Ordenar: Prazo / Urgência</option>
                <option value="status">Ordenar: Status</option>
              </select>
            </div>
          </div>
        </div>

        {filteredMonthActions.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#57534E]">
            Nenhuma ação encontrada para os filtros selecionados neste mês.
          </div>
        ) : (
          <div className="divide-y divide-[#E7E5E4]">
            {filteredMonthActions.map(({ goal, action, isSpecificDeadline }) => {
              const pct =
                action.metaNumerica > 0
                  ? Math.min(100, Math.round((action.realizadoAtual / action.metaNumerica) * 100))
                  : 0;
              return (
                <div
                  key={action.id}
                  className="px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#F8F7F6]/60 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-[#854D0E]/40 bg-[#FBF7EE] text-[11px] font-semibold text-[#854D0E]">
                        {goal.number} · {goal.shortTitle}
                      </span>

                      <span className="text-[11px] font-medium text-[#57534E]">
                        {isSpecificDeadline ? 'Prazo específico' : 'Rotina contínua/mensal'}
                      </span>

                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${getStatusBadgeClasses(
                          action.status
                        )}`}
                      >
                        {action.status}
                      </span>
                    </div>

                    <div className="text-sm font-semibold text-[#1C1917]">
                      {action.code}: {action.title}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar size={14} className="text-[#854D0E] shrink-0" strokeWidth={1.75} />
                        <span>Prazo / Periodicidade: {action.deadlineLabel}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-[#1C1917]">
                        Realizado: {action.realizadoAtual} / {action.metaNumerica} {action.unitLabel} ({pct}%)
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0">
                    <button
                      type="button"
                      onClick={() => onQuickRegisterDelivery(goal.id, action.id, action.title)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Registrar Entrega</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Overall Progress of the 10 Goals */}
      <section className="bg-white rounded-xl border border-[#E7E5E4] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E7E5E4] pb-4">
          <div>
            <h3 className="text-base font-semibold text-[#1C1917]">
              Progresso Geral das 10 Metas (2027)
            </h3>
            <p className="text-xs text-[#57534E] mt-0.5">
              Percentual calculado sobre as entregas realizadas em cada objetivo estratégico.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenGoalInList()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4C1D24] hover:text-[#632630] cursor-pointer self-start sm:self-auto"
          >
            <span>Gerenciar Metas e Ações</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.map((goal) => {
            const totalTarget = goal.actions.reduce((acc, a) => acc + (a.metaNumerica || 0), 0);
            const totalDone = goal.actions.reduce((acc, a) => acc + (a.realizadoAtual || 0), 0);
            const avgCompletionPct =
              goal.actions.length > 0
                ? Math.round(
                    goal.actions.reduce((acc, a) => {
                      if (a.status === 'Concluída') return acc + 100;
                      if (a.metaNumerica <= 0) return acc;
                      return acc + Math.min(100, (a.realizadoAtual / a.metaNumerica) * 100);
                    }, 0) / goal.actions.length
                  )
                : 0;

            const completedActions = goal.actions.filter((a) => a.status === 'Concluída').length;

            return (
              <div
                key={goal.id}
                className="p-4 rounded-xl border border-[#E7E5E4] bg-[#F8F7F6]/40 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#854D0E] uppercase tracking-wide">
                      {goal.number} · {goal.shortTitle}
                    </div>
                    <h4 className="text-xs font-semibold text-[#1C1917] mt-0.5 line-clamp-2">
                      {goal.title}
                    </h4>
                  </div>
                  <span className="text-sm font-bold font-mono tabular-nums text-[#4C1D24] shrink-0">
                    {avgCompletionPct}%
                  </span>
                </div>

                <div className="w-full h-2 bg-[#E7E5E4] rounded-md overflow-hidden">
                  <div
                    className="h-full bg-[#4C1D24] transition-all duration-300"
                    style={{ width: `${Math.min(100, avgCompletionPct)}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#57534E] font-mono tabular-nums">
                  <span>
                    Realizado: {totalDone} de {totalTarget} entregas
                  </span>
                  <span>
                    {completedActions}/{goal.actions.length} ações concluídas
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Clickable KPI Breakdown Modal */}
      {activeKpiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/50">
          <div
            className="bg-white rounded-xl border border-[#E7E5E4] w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-labelledby="kpi-modal-title"
          >
            <div className="px-6 py-4 border-b border-[#E7E5E4] flex items-center justify-between gap-3 bg-[#F8F7F6]">
              <h3 id="kpi-modal-title" className="text-sm font-semibold text-[#1C1917]">
                {modalTitle}
              </h3>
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
              {activeKpiModal === 'all_goals' &&
                goals.map((goal) => (
                  <div
                    key={goal.id}
                    className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F8F7F6]/60"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-[#854D0E]">
                        {goal.number} · {goal.actions.length} ações
                      </div>
                      <div className="text-xs font-semibold text-[#1C1917] mt-0.5">
                        {goal.title}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveKpiModal(null);
                        onOpenGoalInList(goal.id);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white shrink-0 cursor-pointer"
                    >
                      <span>Ir para Meta</span>
                      <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                ))}

              {(activeKpiModal === 'in_progress' ||
                activeKpiModal === 'completed' ||
                activeKpiModal === 'delayed' ||
                activeKpiModal === 'awaiting_approval') &&
                (modalActionsList.length === 0 ? (
                  <div className="p-10 text-center text-xs text-[#57534E]">
                    Nenhuma ação se encontra neste status no momento.
                  </div>
                ) : (
                  modalActionsList.map(({ goal, action }) => (
                    <div
                      key={action.id}
                      className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8F7F6]/60"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="font-semibold text-[#854D0E]">
                            {goal.number} · {action.code}
                          </span>
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${getStatusBadgeClasses(
                              action.status
                            )}`}
                          >
                            {action.status}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[#57534E]">
                            <Calendar size={14} className="text-[#854D0E] shrink-0" strokeWidth={1.75} />
                            <span>Prazo: {action.deadlineLabel}</span>
                          </span>
                          <span className="font-mono tabular-nums text-[#1C1917]">
                            · {action.realizadoAtual}/{action.metaNumerica} {action.unitLabel}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-[#1C1917]">{action.title}</div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setActiveKpiModal(null);
                          onOpenGoalInList(goal.id);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white shrink-0 cursor-pointer self-start sm:self-auto"
                      >
                        <span>Ir para Item</span>
                        <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  ))
                ))}

              {activeKpiModal === 'extraordinary' &&
                (registros.extraordinaryDemands.length === 0 ? (
                  <div className="p-10 text-center text-xs text-[#57534E]">
                    Nenhuma demanda extraordinária registrada ainda.
                  </div>
                ) : (
                  registros.extraordinaryDemands.map((d) => (
                    <div
                      key={d.id}
                      className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8F7F6]/60"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-[#854D0E]">
                          <Calendar size={14} className="text-[#854D0E] shrink-0" strokeWidth={1.75} />
                          <span>{d.date}</span>
                          <span>· {d.requester} ({d.origin})</span>
                        </div>
                        <div className="text-xs text-[#1C1917]">{d.description}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveKpiModal(null);
                          onOpenExtraordinaryTab();
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white shrink-0 cursor-pointer self-start sm:self-auto"
                      >
                        <span>Ir para Registro</span>
                        <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  ))
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
