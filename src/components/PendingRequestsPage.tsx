import React, { useMemo, useState } from 'react';
import {
  Inbox,
  RefreshCw,
  Calendar,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Play,
  CheckCircle2,
  FileDown,
  Trash2,
  Archive,
  RotateCcw,
  Palette,
  Newspaper,
  Send,
  ScrollText,
  Plus,
  X,
  Pencil,
} from 'lucide-react';
import {
  AuditLogCategory,
  FormatType,
  PendingRequestItem,
  PendingRequestType,
} from '../types';
import { exportPendingRequestPdf } from '../services/pdfExportService';
import { extractFirstNameLabel } from '../utils/authUtils';

const FORMAT_ORDER: FormatType[] = ['noticia', 'release', 'cerimonial'];

const FORMAT_OPTIONS: Array<{
  id: FormatType;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: 'noticia', label: 'Notícia', icon: Newspaper },
  { id: 'release', label: 'Release', icon: Send },
  { id: 'cerimonial', label: 'Cerimonial', icon: ScrollText },
];

interface PendingRequestsPageProps {
  pendingRequests: PendingRequestItem[];
  archivedRequests: PendingRequestItem[];
  hasAppsScriptUrl?: boolean;
  isRefreshingPendingRequests?: boolean;
  onRefreshPendingRequests?: () => Promise<void>;
  onStartProductionText: (item: PendingRequestItem, chosenFormats: FormatType[]) => void;
  onSendToDesign: (item: PendingRequestItem) => void;
  onAddManualPendingRequest: (item: PendingRequestItem) => void;
  onUpdatePendingRequest: (item: PendingRequestItem) => void;
  onArchivePendingRequest: (id: string) => void;
  onRestoreArchivedRequest: (id: string) => void;
  onDeletePendingRequest: (id: string) => void;
  onDeleteArchivedRequest: (id: string) => void;
  onAuditLog?: (acao: string, detalhes: string, categoria?: AuditLogCategory) => void;
}

const REQUEST_TYPE_OPTIONS: PendingRequestType[] = [
  'Sugestão de pauta',
  'Evento',
  'Inauguração',
  'Arte',
];

function getCurrentBrDateTimeFormatted(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} às ${hh}:${min}`;
}

function formatRequestDateTime(dataRecebimento?: string): string {
  const trimmed = typeof dataRecebimento === 'string' ? dataRecebimento.trim() : '';
  return trimmed || 'Data não informada';
}

function getPendingTypeBadgeClasses(type: PendingRequestType): string {
  switch (type) {
    case 'Inauguração':
      return 'bg-emerald-700 text-white';
    case 'Evento':
      return 'bg-amber-700 text-white';
    case 'Arte':
      return 'bg-purple-800 text-white';
    case 'Sugestão de pauta':
    default:
      return 'bg-sky-700 text-white';
  }
}

function getDefaultFormatsForRequestType(type: PendingRequestType): FormatType[] {
  if (type === 'Sugestão de pauta') return ['noticia'];
  if (type === 'Arte') return [];
  return ['release', 'cerimonial'];
}

export const PendingRequestsPage: React.FC<PendingRequestsPageProps> = ({
  pendingRequests,
  archivedRequests,
  hasAppsScriptUrl = false,
  isRefreshingPendingRequests = false,
  onRefreshPendingRequests,
  onStartProductionText,
  onSendToDesign,
  onAddManualPendingRequest,
  onUpdatePendingRequest,
  onArchivePendingRequest,
  onRestoreArchivedRequest,
  onDeletePendingRequest,
  onDeleteArchivedRequest,
  onAuditLog,
}) => {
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

  // Manual Request Modal state
  const [isManualModalOpen, setIsManualModalOpen] = useState<boolean>(false);
  const [manualType, setManualType] = useState<PendingRequestType>('Sugestão de pauta');
  const [manualSubject, setManualSubject] = useState<string>('');
  const [manualDataRecebimento, setManualDataRecebimento] = useState<string>(() =>
    getCurrentBrDateTimeFormatted()
  );
  const [manualContent, setManualContent] = useState<string>('');
  const [manualFormError, setManualFormError] = useState<string | null>(null);

  // Edit Request Modal state
  const [editingRequest, setEditingRequest] = useState<PendingRequestItem | null>(null);
  const [editType, setEditType] = useState<PendingRequestType>('Sugestão de pauta');
  const [editSubject, setEditSubject] = useState<string>('');
  const [editDataRecebimento, setEditDataRecebimento] = useState<string>('');
  const [editRequester, setEditRequester] = useState<string>('');
  const [editContent, setEditContent] = useState<string>('');
  const [editFormError, setEditFormError] = useState<string | null>(null);

  const openManualModal = () => {
    setManualType('Sugestão de pauta');
    setManualSubject('');
    setManualDataRecebimento(getCurrentBrDateTimeFormatted());
    setManualContent('');
    setManualFormError(null);
    setIsManualModalOpen(true);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSubject = manualSubject.trim();
    if (!cleanSubject) {
      setManualFormError('Informe o título ou assunto da demanda.');
      return;
    }

    const cleanDateTime =
      manualDataRecebimento.trim() || getCurrentBrDateTimeFormatted();
    const newItem: PendingRequestItem = {
      id: `sol_manual_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: manualType,
      subject: cleanSubject,
      dataRecebimento: cleanDateTime,
      content: manualContent.trim(),
      createdAt: new Date().toISOString(),
    };

    onAddManualPendingRequest(newItem);
    setPendingTypeFilter('all');
    setIsManualModalOpen(false);
  };

  const openEditModal = (item: PendingRequestItem) => {
    setEditingRequest(item);
    setEditType(item.type);
    setEditSubject(item.subject);
    setEditDataRecebimento(item.dataRecebimento || '');
    setEditRequester(item.requester || '');
    setEditContent(item.content || '');
    setEditFormError(null);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRequest) return;

    const cleanSubject = editSubject.trim();
    const cleanContent = editContent.trim();
    if (!cleanSubject) {
      setEditFormError('Informe o título ou assunto da demanda.');
      return;
    }

    onUpdatePendingRequest({
      ...editingRequest,
      type: editType,
      subject: cleanSubject,
      dataRecebimento: editDataRecebimento.trim() || editingRequest.dataRecebimento,
      requester: editRequester.trim() || undefined,
      content: cleanContent,
    });
    setEditingRequest(null);
  };

  const filteredPendingRequests = useMemo(() => {
    if (pendingTypeFilter === 'all') return pendingRequests;
    return pendingRequests.filter((item) => item.type === pendingTypeFilter);
  }, [pendingRequests, pendingTypeFilter]);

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

  const handleStartProduction = (item: PendingRequestItem) => {
    if (item.type === 'Arte') {
      onSendToDesign(item);
      return;
    }
    const chosenFormats = FORMAT_ORDER.filter((f) => getFormatsForRequest(item).includes(f));
    if (chosenFormats.length === 0) return;
    onStartProductionText(item, chosenFormats);
  };

  return (
    <section className="space-y-5">
      {/* Header Card */}
      <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[#1C1917] flex items-center gap-2">
            <Inbox className="w-4 h-4 text-[#4C1D24] shrink-0" strokeWidth={1.75} />
            <span>Solicitações Pendentes ({pendingRequests.length})</span>
          </h2>
          <p className="text-xs text-[#57534E] mt-1">
            Pedidos recebidos e sincronizados com a aba{' '}
            <span className="font-mono text-[#1C1917]">Solicitacoes_Pendentes</span> do Google Sheets (ordenados do mais recente para o mais antigo).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start sm:self-auto">
          {hasAppsScriptUrl && onRefreshPendingRequests && (
            <button
              type="button"
              onClick={() => onRefreshPendingRequests()}
              disabled={isRefreshingPendingRequests}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-[#F8F7F6] text-[#4C1D24] border border-[#854D0E] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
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

          <button
            type="button"
            onClick={openManualModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
            <span>Nova Solicitação Manual</span>
          </button>
        </div>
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
              {
                id: 'Arte',
                label: `Arte (${pendingRequests.filter((r) => r.type === 'Arte').length})`,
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

      {/* Continuous Inbox-Style List (Zebra Sutil) or Empty State */}
      {filteredPendingRequests.length === 0 ? (
        <div className="bg-white rounded-xl border border-stone-200 p-10 text-center space-y-2.5">
          <div className="w-11 h-11 mx-auto rounded-lg bg-[#F8F7F6] border border-stone-200 flex items-center justify-center text-[#854D0E]">
            <Inbox className="w-5 h-5" strokeWidth={1.75} />
          </div>
          <p className="text-sm font-semibold text-stone-800">
            {pendingRequests.length === 0
              ? 'Nenhuma solicitação pendente na fila'
              : 'Nenhuma solicitação encontrada para este filtro'}
          </p>
          <p className="text-xs text-stone-600 max-w-md mx-auto leading-relaxed">
            {pendingRequests.length === 0
              ? 'Novos pedidos registrados na aba Solicitacoes_Pendentes da planilha sincronizada aparecerão automaticamente aqui para produção textual ou criação de arte.'
              : 'Selecione outro tipo de solicitação acima para visualizar os demais pedidos da fila.'}
          </p>
        </div>
      ) : (
        <div className="bg-white border border-stone-200 rounded-xl overflow-hidden divide-y divide-stone-200">
          {filteredPendingRequests.map((item, idx) => {
            const isExpanded = Boolean(expandedRequestIds[item.id]);
            const isEvenRow = idx % 2 === 1;
            const isArte = item.type === 'Arte';
            const canAlsoSendToDesign = item.type === 'Evento' || item.type === 'Inauguração';
            const chosenFormats = getFormatsForRequest(item);
            const isConfirmingDelete = confirmDeleteId === item.id;
            const isCopied = copiedRequestId === item.id;

            return (
              <div key={item.id}>
                {/* Compact Inbox Row (Zebra Sutil + Aligned Columns) */}
                <button
                  type="button"
                  onClick={() =>
                    setExpandedRequestIds((prev) => ({
                      ...prev,
                      [item.id]: !prev[item.id],
                    }))
                  }
                  aria-expanded={isExpanded}
                  className={`w-full px-5 py-3.5 text-left flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4 transition-colors cursor-pointer ${
                    isEvenRow ? 'bg-[#FAF9F6]' : 'bg-white'
                  } hover:bg-stone-100/80`}
                >
                  {/* Esquerda (flex-1): Título da Solicitação em destaque */}
                  <div className="min-w-0 flex-1 flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-stone-900 leading-snug truncate">
                      {item.subject}
                    </h3>

                    {item.requester && (
                      <span className="text-xs text-stone-500 truncate hidden lg:inline shrink-0 max-w-[200px]">
                        · {item.requester}
                      </span>
                    )}
                  </div>

                  {/* Direita (alinhados verticalmente): Etiqueta do Tipo + Data/Horário + Chevron */}
                  <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-3 sm:gap-4 shrink-0">
                    <div className="sm:w-40 flex items-center sm:justify-end shrink-0">
                      <span
                        className={`inline-flex items-center justify-center text-xs font-semibold px-3 py-1 rounded-full whitespace-nowrap ${getPendingTypeBadgeClasses(
                          item.type
                        )}`}
                      >
                        {item.type}
                      </span>
                    </div>

                    <div className="flex items-center justify-end gap-3 shrink-0">
                      <span className="inline-flex items-center sm:justify-end gap-1.5 text-xs text-stone-600 font-mono tabular-nums whitespace-nowrap sm:w-44">
                        <Calendar
                          className="w-3.5 h-3.5 text-stone-500 shrink-0"
                          strokeWidth={1.75}
                        />
                        <span>{formatRequestDateTime(item.dataRecebimento)}</span>
                      </span>

                      <span className="text-stone-500 shrink-0">
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" strokeWidth={1.75} />
                        ) : (
                          <ChevronDown className="w-4 h-4" strokeWidth={1.75} />
                        )}
                      </span>
                    </div>
                  </div>
                </button>

                {/* Accordion Details Panel: Full Form Text + Format Selectors + Action Buttons */}
                {isExpanded && (
                  <div className="bg-stone-50/90 p-5 border-t border-stone-200 space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-stone-700">
                          Conteúdo completo do formulário
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-stone-200 bg-white hover:bg-[#FBF7EE] hover:border-[#854D0E] text-[11px] font-medium text-[#4C1D24] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Pencil className="w-3 h-3 text-[#854D0E]" strokeWidth={1.75} />
                            <span>Editar conteúdo</span>
                          </button>
                          {item.content.trim().length > 0 && (
                            <button
                              type="button"
                              onClick={() => handleCopyRequestContent(item)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-stone-200 bg-white hover:bg-stone-100 text-[11px] font-medium text-stone-800 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              {isCopied ? (
                                <>
                                  <Check className="w-3 h-3 text-[#854D0E]" strokeWidth={1.75} />
                                  <span>Copiado</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3 text-stone-600" strokeWidth={1.75} />
                                  <span>Copiar texto</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="p-3.5 rounded-lg bg-white border border-stone-200 text-xs text-stone-800 whitespace-pre-wrap break-words leading-relaxed select-text max-h-80 overflow-y-auto">
                        {item.content.trim() || '(Sem conteúdo textual informado no formulário)'}
                      </div>

                      {item.criadoPor && (
                        <p className="text-[11px] text-stone-500">
                          Registrado por:{' '}
                          <span className="font-medium text-stone-700">
                            {extractFirstNameLabel(item.criadoPor)}
                          </span>
                          {item.dataHoraAcao ? ` · ${item.dataHoraAcao}` : ''}
                        </p>
                      )}
                    </div>

                    {/* Format Selector (or Design Indicator) + Action Buttons */}
                    <div className="pt-3 border-t border-stone-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      {isArte ? (
                        <div className="flex items-center gap-2 text-xs text-stone-600">
                          <Palette className="w-3.5 h-3.5 text-purple-800 shrink-0" strokeWidth={1.75} />
                          <span>
                            Demanda gráfica direcionada ao{' '}
                            <strong className="text-stone-900 font-semibold">
                              Estúdio Criativo (Design)
                            </strong>
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-xs font-semibold text-stone-700">
                            Formatos:
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            {FORMAT_OPTIONS.map((fmt) => {
                              const checked = chosenFormats.includes(fmt.id);
                              return (
                                <label
                                  key={fmt.id}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer select-none whitespace-nowrap ${
                                    checked
                                      ? 'bg-[#4C1D24]/10 border-[#4C1D24]/45 text-[#4C1D24] font-semibold'
                                      : 'bg-white border-stone-200 text-stone-600 hover:border-[#854D0E]/50 hover:text-stone-800'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => handleToggleRequestFormat(item, fmt.id)}
                                    className="w-3.5 h-3.5 rounded border-stone-300 accent-[#4C1D24] cursor-pointer"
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
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleStartProduction(item)}
                          disabled={!isArte && chosenFormats.length === 0}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors disabled:opacity-45 cursor-pointer whitespace-nowrap"
                        >
                          {isArte ? (
                            <Palette className="w-3.5 h-3.5" strokeWidth={1.75} />
                          ) : (
                            <Play className="w-3.5 h-3.5" strokeWidth={1.75} />
                          )}
                          <span>Iniciar Produção</span>
                        </button>

                        {canAlsoSendToDesign && (
                          <button
                            type="button"
                            onClick={() => onSendToDesign(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-[#FBF7EE] text-[#4C1D24] border border-[#854D0E]/50 transition-colors cursor-pointer whitespace-nowrap"
                            title="Abrir no Estúdio Criativo (Design) com o briefing preenchido"
                          >
                            <Palette className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
                            <span>Enviar para Design</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onArchivePendingRequest(item.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>Concluído</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            void exportPendingRequestPdf(item);
                            onAuditLog?.(
                              'Exportação de Solicitação (.pdf)',
                              `[${item.type}] "${item.subject}"`,
                              'solicitacoes_metas'
                            );
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-stone-100 text-stone-800 border border-stone-200 hover:border-[#854D0E] transition-colors cursor-pointer whitespace-nowrap"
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
                                onDeletePendingRequest(item.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#991B1B] hover:bg-red-900 text-white transition-colors cursor-pointer"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1 rounded-md text-[11px] font-medium text-stone-600 hover:text-stone-800 border border-stone-200 bg-white transition-colors cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-red-50 text-stone-600 hover:text-[#991B1B] border border-stone-200 hover:border-red-200 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>Excluir</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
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
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 whitespace-nowrap ${getPendingTypeBadgeClasses(
                            arch.type
                          )}`}
                        >
                          {arch.type}
                        </span>
                        <span className="text-xs font-semibold text-[#1C1917] truncate">
                          {arch.subject}
                        </span>
                        <span className="text-[11px] text-[#57534E] font-mono tabular-nums shrink-0">
                          {formatRequestDateTime(arch.dataRecebimento)}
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
                          onClick={() => onRestoreArchivedRequest(arch.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white hover:bg-[#FBF7EE] text-[#4C1D24] border border-[#4C1D24]/30 hover:border-[#854D0E] transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                          <span>Retornar para a Fila</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            void exportPendingRequestPdf(arch);
                            onAuditLog?.(
                              'Exportação de Solicitação Arquivada (.pdf)',
                              `[${arch.type}] "${arch.subject}"`,
                              'solicitacoes_metas'
                            );
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-white hover:bg-[#F8F7F6] text-[#1C1917] border border-[#E7E5E4] hover:border-[#854D0E] transition-colors cursor-pointer"
                        >
                          <FileDown className="w-3 h-3 text-[#854D0E]" strokeWidth={1.75} />
                          <span>Exportar PDF</span>
                        </button>

                        {isConfirmingArchDelete ? (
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
                        )}
                      </div>
                    </div>

                    {isArchExpanded && (
                      <div className="px-4 pb-3 pt-2 border-t border-[#E7E5E4] bg-white space-y-2">
                        <div className="text-xs text-[#1C1917] whitespace-pre-wrap break-words leading-relaxed select-text max-h-64 overflow-y-auto">
                          {arch.content.trim() || '(Sem conteúdo textual informado)'}
                        </div>
                        {arch.criadoPor && (
                          <p className="text-[11px] text-[#57534E]">
                            Registrado por:{' '}
                            <span className="font-medium text-[#1C1917]">
                              {extractFirstNameLabel(arch.criadoPor)}
                            </span>
                            {arch.dataHoraAcao ? ` · ${arch.dataHoraAcao}` : ''}
                          </p>
                        )}
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Modal: Lançamento Manual de Solicitação */}
      {isManualModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="manual-request-modal-title"
        >
          <div className="bg-white rounded-xl border border-stone-200 shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 bg-[#4C1D24] text-white flex items-center justify-between gap-3 rounded-t-xl">
              <div className="flex items-center gap-2.5 min-w-0">
                <Plus className="w-4 h-4 shrink-0" strokeWidth={2} />
                <h3
                  id="manual-request-modal-title"
                  className="text-sm sm:text-base font-semibold truncate"
                >
                  Nova Solicitação Manual
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsManualModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Fechar janela"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleManualSubmit} className="p-6 space-y-4">
              {/* 1. Tipo da Solicitação */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-stone-800">
                  1. Tipo da Solicitação
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#F8F7F6] border border-stone-200 rounded-lg">
                  {REQUEST_TYPE_OPTIONS.map((typeOption) => {
                    const isSelected = manualType === typeOption;
                    return (
                      <button
                        key={typeOption}
                        type="button"
                        onClick={() => setManualType(typeOption)}
                        className={`px-2.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap truncate ${
                          isSelected
                            ? 'bg-[#4C1D24] text-white'
                            : 'text-stone-600 hover:bg-white hover:text-stone-900'
                        }`}
                      >
                        {typeOption}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Título / Assunto da Demanda */}
              <div className="space-y-1.5">
                <label
                  htmlFor="manual-request-subject"
                  className="block text-xs font-semibold text-stone-800"
                >
                  2. Título / Assunto da Demanda <span className="text-[#991B1B]">*</span>
                </label>
                <input
                  id="manual-request-subject"
                  type="text"
                  required
                  value={manualSubject}
                  onChange={(e) => {
                    setManualSubject(e.target.value);
                    if (manualFormError) setManualFormError(null);
                  }}
                  placeholder="Ex: Pauta urgente - Mutirão de Empregabilidade na Capital"
                  className="w-full px-3.5 py-2 text-xs text-stone-900 bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                />
              </div>

              {/* 3. Data e Horário de Recebimento */}
              <div className="space-y-1.5">
                <label
                  htmlFor="manual-request-datetime"
                  className="block text-xs font-semibold text-stone-800"
                >
                  3. Data e Horário de Recebimento
                </label>
                <input
                  id="manual-request-datetime"
                  type="text"
                  value={manualDataRecebimento}
                  onChange={(e) => setManualDataRecebimento(e.target.value)}
                  placeholder="DD/MM/AAAA às HH:mm"
                  className="w-full px-3.5 py-2 text-xs font-mono text-stone-900 bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                />
              </div>

              {/* 4. Detalhes / Briefing Completo */}
              <div className="space-y-1.5">
                <label
                  htmlFor="manual-request-content"
                  className="block text-xs font-semibold text-stone-800"
                >
                  4. Detalhes / Briefing Completo
                </label>
                <textarea
                  id="manual-request-content"
                  rows={7}
                  value={manualContent}
                  onChange={(e) => setManualContent(e.target.value)}
                  placeholder="Cole aqui mensagens de WhatsApp, e-mails avulsos ou anotações de telefone com dados do evento, local, horário, autoridades e fontes..."
                  className="w-full p-3.5 text-xs text-stone-900 bg-[#F8F7F6]/60 border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed resize-y"
                />
              </div>

              {manualFormError && (
                <p className="text-xs font-medium text-[#991B1B]">{manualFormError}</p>
              )}

              <div className="pt-2 border-t border-stone-200 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsManualModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-stone-600 hover:text-stone-900 bg-white hover:bg-stone-50 border border-stone-200 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>Adicionar à Fila</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edição de Solicitação da Fila */}
      {editingRequest && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-request-modal-title"
          onClick={() => setEditingRequest(null)}
        >
          <div
            className="bg-white rounded-xl border border-stone-200 shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#4C1D24] text-white flex items-center justify-between gap-3 rounded-t-xl">
              <div className="flex items-center gap-2.5 min-w-0">
                <Pencil className="w-4 h-4 text-[#FDE68A] shrink-0" strokeWidth={1.75} />
                <h3
                  id="edit-request-modal-title"
                  className="text-sm sm:text-base font-semibold truncate"
                >
                  Editar Solicitação da Fila
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingRequest(null)}
                className="p-1.5 rounded-lg text-stone-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Fechar janela"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="p-6 space-y-4">
              {/* 1. Tipo da Solicitação */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-stone-800">
                  1. Tipo da Solicitação
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#F8F7F6] border border-stone-200 rounded-lg">
                  {REQUEST_TYPE_OPTIONS.map((typeOption) => {
                    const isSelected = editType === typeOption;
                    return (
                      <button
                        key={typeOption}
                        type="button"
                        onClick={() => setEditType(typeOption)}
                        className={`px-2.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap truncate ${
                          isSelected
                            ? 'bg-[#4C1D24] text-white'
                            : 'text-stone-600 hover:bg-white hover:text-stone-900'
                        }`}
                      >
                        {typeOption}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Título / Assunto da Demanda */}
              <div className="space-y-1.5">
                <label
                  htmlFor="edit-request-subject"
                  className="block text-xs font-semibold text-stone-800"
                >
                  2. Título / Assunto da Demanda <span className="text-[#991B1B]">*</span>
                </label>
                <input
                  id="edit-request-subject"
                  type="text"
                  required
                  value={editSubject}
                  onChange={(e) => {
                    setEditSubject(e.target.value);
                    if (editFormError) setEditFormError(null);
                  }}
                  className="w-full px-3.5 py-2 text-xs text-stone-900 bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                />
              </div>

              {/* 3. Data/Horário e Solicitante */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-request-datetime"
                    className="block text-xs font-semibold text-stone-800"
                  >
                    3. Data e Horário de Recebimento
                  </label>
                  <input
                    id="edit-request-datetime"
                    type="text"
                    value={editDataRecebimento}
                    onChange={(e) => setEditDataRecebimento(e.target.value)}
                    placeholder="DD/MM/AAAA às HH:mm"
                    className="w-full px-3.5 py-2 text-xs font-mono text-stone-900 bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-request-requester"
                    className="block text-xs font-semibold text-stone-800"
                  >
                    4. Solicitante <span className="font-normal text-stone-500">(opcional)</span>
                  </label>
                  <input
                    id="edit-request-requester"
                    type="text"
                    value={editRequester}
                    onChange={(e) => setEditRequester(e.target.value)}
                    placeholder="Unidade, diretoria ou servidor solicitante"
                    className="w-full px-3.5 py-2 text-xs text-stone-900 bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                  />
                </div>
              </div>

              {/* 5. Conteúdo / Briefing Completo */}
              <div className="space-y-1.5">
                <label
                  htmlFor="edit-request-content"
                  className="block text-xs font-semibold text-stone-800"
                >
                  5. Conteúdo Completo do Formulário / Briefing
                </label>
                <textarea
                  id="edit-request-content"
                  rows={10}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  placeholder="Edite ou complemente as informações, datas, locais, autoridades e falas da solicitação..."
                  className="w-full p-3.5 text-xs text-stone-900 bg-[#F8F7F6]/60 border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed resize-y"
                />
              </div>

              {editFormError && (
                <p className="text-xs font-medium text-[#991B1B]">{editFormError}</p>
              )}

              <div className="pt-2 border-t border-stone-200 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingRequest(null)}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-stone-600 hover:text-stone-900 bg-white hover:bg-stone-50 border border-stone-200 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>Salvar Alterações</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
