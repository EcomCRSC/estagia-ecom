import React, { useState, useEffect } from'react';
import { X, CheckCircle2, Calendar } from'lucide-react';
import {
 Goal2027,
 ActivityRecord2027,
 ValidationStatus,
 FormatType,
} from'../types';
import { VALIDATION_STATUS_OPTIONS } from'../constants/defaultPlanning2027';
import { getTodayBrDate } from'../services/storageService';
import { extractMonthFromRecord } from'../utils/dateUtils';
import { SmartDateInput } from'./SmartDateInput';

interface RegisterDeliveryModalProps {
 isOpen: boolean;
 onClose: () => void;
 goals: Goal2027[];
 initialGoalId?: string;
 initialActionId?: string;
 initialTitle?: string;
 initialContentType?: FormatType |'outro';
 initialObservations?: string;
 onSubmit: (record: ActivityRecord2027) => void;
}

export const RegisterDeliveryModal: React.FC<RegisterDeliveryModalProps> = ({
 isOpen,
 onClose,
 goals,
 initialGoalId,
 initialActionId,
 initialTitle,
 initialContentType,
 initialObservations,
 onSubmit,
}) => {
 const [goalId, setGoalId] = useState<string>(initialGoalId || goals[0]?.id || 'meta_01');
 const [actionId, setActionId] = useState<string>(initialActionId || '');
 const [title, setTitle] = useState<string>(initialTitle || '');
 const [unitOrLocation, setUnitOrLocation] = useState<string>('CRSC / Sede');
 const [date, setDate] = useState<string>(getTodayBrDate());
 const [quantity, setQuantity] = useState<number>(1);
 const [validationStatus, setValidationStatus] = useState<ValidationStatus>(
   'Publicado/Concluído'
 );
 const [evidenceLink, setEvidenceLink] = useState<string>('');
 const [observations, setObservations] = useState<string>(initialObservations || '');

 useEffect(() => {
    if (!isOpen) return;
    const chosenGoalId = initialGoalId || goals[0]?.id || 'meta_01';
    setGoalId(chosenGoalId);
    const goalObj = goals.find((g) => g.id === chosenGoalId) || goals[0];
    const validAction =
      goalObj?.actions.find((a) => a.id === initialActionId)?.id ||
      goalObj?.actions[0]?.id ||
     '';
    setActionId(validAction);
    setTitle(initialTitle || '');
    setObservations(initialObservations || '');
    setDate(getTodayBrDate());
    setQuantity(1);
    setValidationStatus('Publicado/Concluído');
    setEvidenceLink('');
 }, [isOpen, initialGoalId, initialActionId, initialTitle, initialObservations, goals]);

 if (!isOpen) return null;

 const selectedGoal = goals.find((g) => g.id === goalId) || goals[0];
 const actions = selectedGoal?.actions || [];

 const handleGoalChange = (nextGoalId: string) => {
    setGoalId(nextGoalId);
    const g = goals.find((item) => item.id === nextGoalId);
    setActionId(g?.actions[0]?.id || '');
 };

 const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalId || !actionId) return;

    const cleanDate = date.trim() || getTodayBrDate();
    const record: ActivityRecord2027 = {
      id: `act_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      goalId,
      actionId,
      title: title.trim() || undefined,
      contentType: initialContentType,
      unitOrLocation: unitOrLocation.trim() || 'CRSC',
      date: cleanDate,
      month: extractMonthFromRecord(cleanDate),
      quantity: Math.max(1, Number(quantity) || 1),
      validationStatus,
      evidenceLink: evidenceLink.trim(),
      observations: observations.trim(),
      createdAt: new Date().toISOString(),
    };

    onSubmit(record);
    onClose();
 };

 return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/50">
      <div
        className="bg-white rounded border border-zinc-200 w-full max-w-xl max-h-[90vh] overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-register-delivery-title"
      >
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-3">
          <div>
            <h2
              id="modal-register-delivery-title"
              className="text-base font-semibold text-zinc-900"
            >
              Registrar Entrega no Planejamento 2027
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Contabilize a entrega diretamente na meta e ação correspondente.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-sm text-zinc-500 hover:text-zinc-900 hover:bg-[#FAFAFA] cursor-pointer"
            aria-label="Fechar modal"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {title !== undefined && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-900 block">
                Título / Descrição da Entrega
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Matéria sobre Oficina PROCAP em Bauru"
                className="w-full p-2.5 text-xs text-zinc-900 bg-[#FAFAFA]/50 border border-zinc-200 rounded-sm focus:outline-none focus:ring-1 focus:border-[#4C1D24] focus:ring-[#4C1D24]"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-900 block">
                Meta 2027
              </label>
              <select
                value={goalId}
                onChange={(e) => handleGoalChange(e.target.value)}
                className="w-full p-2.5 text-xs text-zinc-900 bg-white border border-zinc-200 rounded-sm focus:outline-none focus:ring-1 focus:border-[#4C1D24] focus:ring-[#4C1D24]"
              >
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.number} — {g.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-900 block">
                Ação Específica
              </label>
              <select
                value={actionId}
                onChange={(e) => setActionId(e.target.value)}
                className="w-full p-2.5 text-xs text-zinc-900 bg-white border border-zinc-200 rounded-sm focus:outline-none focus:ring-1 focus:border-[#4C1D24] focus:ring-[#4C1D24]"
              >
                {actions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code}: {a.title} ({a.realizadoAtual}/{a.metaNumerica} {a.unitLabel})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5 sm:col-span-1">
              <label className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                <Calendar size={14} className="text-[#854D0E] shrink-0" strokeWidth={1.75} />
                <span>Data (Opcional)</span>
              </label>
              <SmartDateInput
                value={date}
                onChange={setDate}
                placeholder="DD/MM/AAAA"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-1">
              <label className="text-xs font-semibold text-zinc-900 block">
                Quantidade
              </label>
              <input
                type="number"
                min={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                className="w-full p-2.5 text-xs font-mono text-zinc-900 bg-white border border-zinc-200 rounded-sm focus:outline-none focus:ring-1 focus:border-[#4C1D24] focus:ring-[#4C1D24]"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-1">
              <label className="text-xs font-semibold text-zinc-900 block">
                Local / Unidade
              </label>
              <input
                type="text"
                required
                value={unitOrLocation}
                onChange={(e) => setUnitOrLocation(e.target.value)}
                placeholder="Ex: CAEF Bauru / Sede"
                className="w-full p-2.5 text-xs text-zinc-900 bg-white border border-zinc-200 rounded-sm focus:outline-none focus:ring-1 focus:border-[#4C1D24] focus:ring-[#4C1D24]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-900 block">
              Status da Validação
            </label>
            <select
              value={validationStatus}
              onChange={(e) => setValidationStatus(e.target.value as ValidationStatus)}
              className="w-full p-2.5 text-xs text-zinc-900 bg-white border border-zinc-200 rounded-sm focus:outline-none focus:ring-1 focus:border-[#4C1D24] focus:ring-[#4C1D24]"
            >
              {VALIDATION_STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-900 block">
              Link de Evidência (Portal, Google Drive ou Nº SEI)
            </label>
            <input
              type="text"
              value={evidenceLink}
              onChange={(e) => setEvidenceLink(e.target.value)}
              placeholder="https://... ou Processo SEI nº ..."
              className="w-full p-2.5 text-xs text-zinc-900 bg-white border border-zinc-200 rounded-sm focus:outline-none focus:ring-1 focus:border-[#4C1D24] focus:ring-[#4C1D24]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-900 block">
              Observações (Opcional)
            </label>
            <textarea
              rows={2}
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              placeholder="Notas complementares sobre a publicação ou aprovação..."
              className="w-full p-2.5 text-xs text-zinc-900 bg-white border border-zinc-200 rounded-sm focus:outline-none focus:ring-1 focus:border-[#4C1D24] focus:ring-[#4C1D24]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-zinc-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-sm text-xs font-medium text-zinc-500 bg-[#FAFAFA] hover:text-zinc-900 border border-zinc-200 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm text-xs font-semibold bg-[#4C1D24] hover:bg-[#3A151B] text-white transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Salvar e Contabilizar na Meta</span>
            </button>
          </div>
        </form>
      </div>
    </div>
 );
};
