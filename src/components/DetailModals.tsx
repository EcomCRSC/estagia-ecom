import React, { useState, useEffect } from 'react';
import {
  X,
  Calendar,
  ExternalLink,
  Pencil,
  Trash2,
  PlusCircle,
  FileText,
  Target,
  Check,
  ArrowRight,
  Inbox,
} from 'lucide-react';
import {
  Goal2027,
  GoalAction2027,
  ActivityRecord2027,
  ExtraordinaryDemand2027,
  ValidationStatus,
} from '../types';
import { VALIDATION_STATUS_OPTIONS } from '../constants/defaultPlanning2027';
import { getStatusBadgeClasses } from '../utils/statusBadge';
import { isRecentOrNewAction, extractMonthFromRecord } from '../utils/dateUtils';
import { getTodayBrDate } from '../services/storageService';
import { SmartDateInput } from './SmartDateInput';
import { extractFirstNameLabel } from '../utils/authUtils';

/* ============================================================================
   1. MODAL DE DETALHES DA META (Descrição, Estratégia, Progresso e Ações)
   ============================================================================ */
interface GoalDetailModalProps {
  goal: Goal2027 | null;
  onClose: () => void;
  onSelectAction?: (goal: Goal2027, action: GoalAction2027) => void;
  onQuickRegisterDelivery?: (goalId: string, actionId: string, title?: string) => void;
  onGoToGoalInList?: (goalId: string) => void;
}

export const GoalDetailModal: React.FC<GoalDetailModalProps> = ({
  goal,
  onClose,
  onSelectAction,
  onQuickRegisterDelivery,
  onGoToGoalInList,
}) => {
  if (!goal) return null;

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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl border border-[#E7E5E4] w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="goal-detail-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E7E5E4] bg-[#F8F7F6] flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border border-[#854D0E]/40 bg-[#FBF7EE] text-[11px] font-semibold text-[#854D0E]">
                <Target size={12} strokeWidth={2} />
                <span>
                  {goal.number} · {goal.shortTitle}
                </span>
              </span>
              {goal.estimatedCost && (
                <span className="text-[11px] font-semibold text-[#4C1D24]">
                  Custo previsto: {goal.estimatedCost}
                </span>
              )}
            </div>
            <h2 id="goal-detail-modal-title" className="text-base font-semibold text-[#1C1917]">
              {goal.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#57534E] hover:text-[#1C1917] hover:bg-white cursor-pointer shrink-0"
            aria-label="Fechar janela"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Progress Overview */}
          <div className="p-4 rounded-xl border border-[#E7E5E4] bg-[#F8F7F6]/60 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#1C1917]">Progresso Consolidado da Meta</span>
              <span className="font-mono tabular-nums font-bold text-[#4C1D24]">
                {avgCompletionPct}% ({completedActions}/{goal.actions.length} ações concluídas ·{' '}
                {totalDone}/{totalTarget} entregas)
              </span>
            </div>
            <div className="w-full h-2.5 bg-[#E7E5E4] rounded-md overflow-hidden">
              <div
                className="h-full bg-[#4C1D24] transition-all duration-300"
                style={{ width: `${Math.min(100, avgCompletionPct)}%` }}
              />
            </div>
          </div>

          {/* Description, Objective, Strategy */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-3.5 rounded-lg border border-[#E7E5E4] bg-white space-y-1">
              <span className="text-[11px] font-semibold uppercase text-[#4C1D24]">Descrição</span>
              <p className="text-[#1C1917] leading-relaxed">{goal.description}</p>
            </div>
            <div className="p-3.5 rounded-lg border border-[#E7E5E4] bg-white space-y-1">
              <span className="text-[11px] font-semibold uppercase text-[#4C1D24]">Objetivo</span>
              <p className="text-[#1C1917] leading-relaxed">{goal.objective}</p>
            </div>
            <div className="p-3.5 rounded-lg border border-[#E7E5E4] bg-white space-y-1">
              <span className="text-[11px] font-semibold uppercase text-[#4C1D24]">Estratégia</span>
              <p className="text-[#1C1917] leading-relaxed">{goal.strategy}</p>
            </div>
          </div>

          {goal.milestoneNote && (
            <div className="px-4 py-2.5 rounded-lg border border-[#854D0E]/50 bg-[#FBF7EE] text-xs font-medium text-[#1C1917]">
              {goal.milestoneNote}
            </div>
          )}

          {/* Linked Actions List */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#57534E]">
              Ações Vinculadas ({goal.actions.length})
            </h3>
            <div className="border border-[#E7E5E4] rounded-xl divide-y divide-[#E7E5E4] overflow-hidden">
              {goal.actions.map((act) => {
                const pct =
                  act.metaNumerica > 0
                    ? Math.min(100, Math.round((act.realizadoAtual / act.metaNumerica) * 100))
                    : 0;
                const isRecent = isRecentOrNewAction(act);
                return (
                  <div
                    key={act.id}
                    onClick={() => onSelectAction && onSelectAction(goal, act)}
                    className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      onSelectAction ? 'hover:bg-[#F8F7F6] cursor-pointer' : ''
                    }`}
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#4C1D24]">{act.code}</span>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${getStatusBadgeClasses(
                            act.status
                          )}`}
                        >
                          {act.status}
                        </span>
                        {isRecent && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-[#4C1D24]/30 bg-[#4C1D24]/10 text-[10px] font-bold text-[#4C1D24] whitespace-nowrap">
                            Nova ação registrada
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-[#1C1917]">{act.title}</div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#57534E]">
                        <span className="inline-flex items-center gap-1">
                          <Calendar size={13} className="text-[#854D0E]" strokeWidth={1.75} />
                          <span>{act.deadlineLabel}</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-[#1C1917]">
                          {act.realizadoAtual} / {act.metaNumerica} {act.unitLabel} ({pct}%)
                        </span>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {onSelectAction && (
                        <button
                          type="button"
                          onClick={() => onSelectAction(goal, act)}
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-[#E7E5E4] bg-white hover:bg-[#F8F7F6] text-[#1C1917] cursor-pointer"
                        >
                          Ver Registros
                        </button>
                      )}
                      {onQuickRegisterDelivery && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onQuickRegisterDelivery(goal.id, act.id, act.title);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white cursor-pointer"
                        >
                          <PlusCircle className="w-3 h-3" strokeWidth={1.75} />
                          <span>Lançar</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[#E7E5E4] bg-[#F8F7F6] flex items-center justify-between gap-3">
          {onGoToGoalInList ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoToGoalInList(goal.id);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#4C1D24] bg-white border border-[#854D0E]/60 hover:bg-[#FBF7EE] cursor-pointer"
            >
              <span>Abrir em Metas e Ações</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   2. MODAL DE REGISTROS VINCULADOS À AÇÃO (Execução, Edição e Relatório)
   ============================================================================ */
interface ActionExecutionsModalProps {
  goal: Goal2027 | null;
  action: GoalAction2027 | null;
  activities: ActivityRecord2027[];
  onClose: () => void;
  onUpdateActivityRecord?: (updated: ActivityRecord2027) => void;
  onDeleteActivityRecord?: (id: string) => void;
  onQuickRegisterDelivery?: (goalId: string, actionId: string, title?: string) => void;
  onGenerateReportForDelivery?: (params: {
    goalId: string;
    actionId: string;
    prefillTopics: string;
  }) => void;
}

export const ActionExecutionsModal: React.FC<ActionExecutionsModalProps> = ({
  goal,
  action,
  activities,
  onClose,
  onUpdateActivityRecord,
  onDeleteActivityRecord,
  onQuickRegisterDelivery,
  onGenerateReportForDelivery,
}) => {
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState<string>('');
  const [editDate, setEditDate] = useState<string>('');
  const [editQuantity, setEditQuantity] = useState<number>(1);
  const [editLocation, setEditLocation] = useState<string>('');
  const [editStatus, setEditStatus] = useState<ValidationStatus>('Publicado/Concluído');
  const [editEvidence, setEditEvidence] = useState<string>('');
  const [editObs, setEditObs] = useState<string>('');

  useEffect(() => {
    setEditingRecordId(null);
  }, [action?.id]);

  if (!goal || !action) return null;

  const linkedRecords = activities.filter(
    (r) => r.goalId === goal.id && r.actionId === action.id
  );
  const pct =
    action.metaNumerica > 0
      ? Math.min(100, Math.round((action.realizadoAtual / action.metaNumerica) * 100))
      : 0;

  const startEditing = (rec: ActivityRecord2027) => {
    setEditingRecordId(rec.id);
    setEditTitle(rec.title || '');
    setEditDate(rec.date || '');
    setEditQuantity(rec.quantity || 1);
    setEditLocation(rec.unitOrLocation || '');
    setEditStatus(rec.validationStatus);
    setEditEvidence(rec.evidenceLink || '');
    setEditObs(rec.observations || '');
  };

  const handleSaveEdit = (rec: ActivityRecord2027) => {
    if (!onUpdateActivityRecord) return;
    const finalDate = editDate.trim() || rec.date || getTodayBrDate();
    onUpdateActivityRecord({
      ...rec,
      title: editTitle.trim() || undefined,
      date: finalDate,
      month: extractMonthFromRecord(finalDate, rec.month, rec.createdAt),
      quantity: Math.max(1, Number(editQuantity) || 1),
      unitOrLocation: editLocation.trim() || 'CRSC',
      validationStatus: editStatus,
      evidenceLink: editEvidence.trim(),
      observations: editObs.trim(),
    });
    setEditingRecordId(null);
  };

  const buildReportTopics = (rec: ActivityRecord2027) => {
    const parts = [
      `Data da entrega: ${rec.date || 'Não informada'}`,
      `Unidade / Local: ${rec.unitOrLocation}`,
      `Quantidade realizada: ${rec.quantity}`,
      `Status de validação: ${rec.validationStatus}`,
    ];
    if (rec.title) parts.push(`Título / Síntese: ${rec.title}`);
    if (rec.observations) parts.push(`Observações: ${rec.observations}`);
    if (rec.evidenceLink) parts.push(`Link / Evidência: ${rec.evidenceLink}`);
    return parts.join('\n');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl border border-[#E7E5E4] w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="action-exec-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E7E5E4] bg-[#F8F7F6] flex items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded-md border border-[#854D0E]/40 bg-[#FBF7EE] text-[11px] font-semibold text-[#854D0E]">
                {goal.number} · {action.code}
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${getStatusBadgeClasses(
                  action.status
                )}`}
              >
                {action.status}
              </span>
              {isRecentOrNewAction(action) && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-[#4C1D24]/30 bg-[#4C1D24]/10 text-[10px] font-bold text-[#4C1D24] whitespace-nowrap">
                  Nova ação registrada
                </span>
              )}
            </div>
            <h2 id="action-exec-modal-title" className="text-sm font-semibold text-[#1C1917]">
              {action.title}
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#57534E]">
              <span className="inline-flex items-center gap-1">
                <Calendar size={14} className="text-[#854D0E]" strokeWidth={1.75} />
                <span>{action.deadlineLabel}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums font-semibold text-[#1C1917]">
                Realizado: {action.realizadoAtual} / {action.metaNumerica} {action.unitLabel} ({pct}
                %)
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#57534E] hover:text-[#1C1917] hover:bg-white cursor-pointer shrink-0"
            aria-label="Fechar janela"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Records Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#57534E]">
              Registros de Execução Vinculados ({linkedRecords.length})
            </h3>
            {onQuickRegisterDelivery && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onQuickRegisterDelivery(goal.id, action.id, action.title);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Nova Entrega</span>
              </button>
            )}
          </div>

          {linkedRecords.length === 0 ? (
            <div className="p-8 text-center rounded-xl border border-[#E7E5E4] bg-[#F8F7F6]/40 text-xs text-[#57534E]">
              Ainda não há entregas individuais lançadas para esta ação. Clique em &ldquo;Nova
              Entrega&rdquo; para registrar.
            </div>
          ) : (
            <div className="border border-[#E7E5E4] rounded-xl divide-y divide-[#E7E5E4]">
              {linkedRecords.map((rec) => {
                const isEditing = editingRecordId === rec.id;
                return (
                  <div key={rec.id} className="p-4 space-y-3">
                    {isEditing ? (
                      <div className="space-y-3 bg-[#F8F7F6] p-3.5 rounded-lg border border-[#E7E5E4]">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-[#57534E] block">
                              Data (DD/MM/AAAA)
                            </label>
                            <SmartDateInput
                              value={editDate}
                              onChange={setEditDate}
                              inputClassName="py-1.5"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-[#57534E] block">
                              Quantidade
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={editQuantity}
                              onChange={(e) =>
                                setEditQuantity(Math.max(1, Number(e.target.value) || 1))
                              }
                              className="w-full p-2 text-xs font-mono text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-[#57534E] block">
                              Status
                            </label>
                            <select
                              value={editStatus}
                              onChange={(e) => setEditStatus(e.target.value as ValidationStatus)}
                              className="w-full p-2 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg"
                            >
                              {VALIDATION_STATUS_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-[#57534E] block">
                              Título / Resumo
                            </label>
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              className="w-full p-2 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-[#57534E] block">
                              Unidade / Local
                            </label>
                            <input
                              type="text"
                              value={editLocation}
                              onChange={(e) => setEditLocation(e.target.value)}
                              className="w-full p-2 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg"
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-[#57534E] block">
                            Link de Evidência / SEI
                          </label>
                          <input
                            type="text"
                            value={editEvidence}
                            onChange={(e) => setEditEvidence(e.target.value)}
                            className="w-full p-2 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-[#57534E] block">
                            Observações
                          </label>
                          <textarea
                            rows={2}
                            value={editObs}
                            onChange={(e) => setEditObs(e.target.value)}
                            className="w-full p-2 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg"
                          />
                        </div>

                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingRecordId(null)}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-[#E7E5E4] text-[#57534E] cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(rec)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#4C1D24] text-white hover:bg-[#632630] cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>Salvar Alterações</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-[#854D0E]">
                              <Calendar size={14} className="text-[#854D0E]" strokeWidth={1.75} />
                              <span>{rec.date || 'Sem data'}</span>
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[#1C1917]">
                              Qtd: {rec.quantity}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#57534E]">{rec.unitOrLocation}</span>
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${getStatusBadgeClasses(
                                rec.validationStatus
                              )}`}
                            >
                              {rec.validationStatus}
                            </span>
                          </div>

                          {rec.title && (
                            <div className="text-xs font-semibold text-[#1C1917]">{rec.title}</div>
                          )}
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

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {onGenerateReportForDelivery && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onGenerateReportForDelivery({
                                  goalId: goal.id,
                                  actionId: action.id,
                                  prefillTopics: buildReportTopics(rec),
                                });
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-[#854D0E]/60 bg-[#FBF7EE] text-[#4C1D24] hover:bg-[#F3ECEE] cursor-pointer"
                            >
                              <FileText className="w-3 h-3" strokeWidth={1.75} />
                              <span>Relatório Individual</span>
                            </button>
                          )}

                          {onUpdateActivityRecord && (
                            <button
                              type="button"
                              onClick={() => startEditing(rec)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border border-[#E7E5E4] bg-white hover:bg-[#F8F7F6] text-[#1C1917] cursor-pointer"
                            >
                              <Pencil className="w-3 h-3 text-[#854D0E]" strokeWidth={1.75} />
                              <span>Editar</span>
                            </button>
                          )}

                          {onDeleteActivityRecord && (
                            <button
                              type="button"
                              onClick={() => onDeleteActivityRecord(rec.id)}
                              className="p-1.5 rounded-lg text-[#57534E] hover:text-[#991B1B] hover:bg-red-50 cursor-pointer"
                              title="Excluir registro"
                              aria-label="Excluir registro"
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-[#E7E5E4] bg-[#F8F7F6] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   3. MODAL DE DEMANDA EXTRAORDINÁRIA (Visualização e Edição)
   ============================================================================ */
interface ExtraordinaryDemandModalProps {
  demand: ExtraordinaryDemand2027 | null;
  onClose: () => void;
  onUpdate?: (updated: ExtraordinaryDemand2027) => void;
  onDelete?: (id: string) => void;
}

export const ExtraordinaryDemandModal: React.FC<ExtraordinaryDemandModalProps> = ({
  demand,
  onClose,
  onUpdate,
  onDelete,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [requester, setRequester] = useState('');
  const [origin, setOrigin] = useState('');
  const [date, setDate] = useState('');
  const [description, setDescription] = useState('');
  const [evidenceLink, setEvidenceLink] = useState('');

  useEffect(() => {
    if (!demand) return;
    setIsEditing(false);
    setRequester(demand.requester);
    setOrigin(demand.origin);
    setDate(demand.date);
    setDescription(demand.description);
    setEvidenceLink(demand.evidenceLink || '');
  }, [demand]);

  if (!demand) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdate || !requester.trim() || !description.trim()) return;
    const finalDate = date.trim() || demand.date || getTodayBrDate();
    onUpdate({
      ...demand,
      requester: requester.trim(),
      origin: origin.trim() || 'Outro',
      date: finalDate,
      month: extractMonthFromRecord(finalDate, demand.month, demand.createdAt),
      description: description.trim(),
      evidenceLink: evidenceLink.trim(),
    });
    setIsEditing(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl border border-[#E7E5E4] w-full max-w-xl max-h-[88vh] flex flex-col overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="extra-demand-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E7E5E4] bg-[#F8F7F6] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Inbox className="w-4 h-4 text-[#854D0E]" strokeWidth={1.75} />
            <h2 id="extra-demand-modal-title" className="text-sm font-semibold text-[#1C1917]">
              Detalhes da Demanda Extraordinária
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#57534E] hover:text-[#1C1917] hover:bg-white cursor-pointer"
            aria-label="Fechar janela"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {isEditing ? (
          <form onSubmit={handleSave} className="p-6 space-y-4 overflow-y-auto">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1C1917] block">Solicitante</label>
                <input
                  type="text"
                  required
                  value={requester}
                  onChange={(e) => setRequester(e.target.value)}
                  className="w-full p-2.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1C1917] block">Origem</label>
                <input
                  type="text"
                  required
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  className="w-full p-2.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#1C1917] block">
                Data (DD/MM/AAAA)
              </label>
              <SmartDateInput value={date} onChange={setDate} />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#1C1917] block">
                Descrição da Demanda
              </label>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full p-2.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#1C1917] block">
                Link de Evidência / SEI
              </label>
              <input
                type="text"
                value={evidenceLink}
                onChange={(e) => setEvidenceLink(e.target.value)}
                className="w-full p-2.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg"
              />
            </div>

            <div className="pt-2 border-t border-[#E7E5E4] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#F8F7F6] border border-[#E7E5E4] text-[#57534E] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Salvar Alterações</span>
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="p-6 space-y-4 overflow-y-auto text-xs">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#854D0E]">
                  <Calendar size={14} className="text-[#854D0E]" strokeWidth={1.75} />
                  <span>{demand.date || 'Sem data'}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#1C1917]">{demand.requester}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#57534E]">{demand.origin}</span>
              </div>

              <div className="p-4 rounded-lg border border-[#E7E5E4] bg-[#F8F7F6]/60 text-[#1C1917] leading-relaxed whitespace-pre-wrap">
                {demand.description}
              </div>

              {demand.evidenceLink && (
                <div className="text-xs text-[#4C1D24] flex items-center gap-1.5 break-all">
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  <span>{demand.evidenceLink}</span>
                </div>
              )}
              {demand.criadoPor && (
                <p className="text-[11px] text-[#57534E]">
                  Registrado por:{' '}
                  <span className="font-medium text-[#1C1917]">
                    {extractFirstNameLabel(demand.criadoPor)}
                  </span>
                  {demand.dataHoraAcao ? ` · ${demand.dataHoraAcao}` : ''}
                </p>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-[#E7E5E4] bg-[#F8F7F6] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {onUpdate && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white border border-[#854D0E]/60 text-[#4C1D24] hover:bg-[#FBF7EE] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Editar Demanda</span>
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(demand.id);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[#991B1B] hover:bg-red-50 border border-transparent hover:border-red-200 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Excluir</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
