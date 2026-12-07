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
} from 'lucide-react';
import {
  FormatType,
  PendingRequestItem,
  PendingRequestType,
} from '../types';
import { exportPendingRequestPdf } from '../services/pdfExportService';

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
  onArchivePendingRequest: (id: string) => void;
  onRestoreArchivedRequest: (id: string) => void;
  onDeletePendingRequest: (id: string) => void;
  onDeleteArchivedRequest: (id: string) => void;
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
    case 'Arte':
      return 'bg-purple-50 text-purple-900 border-purple-200';
    case 'Sugestão de pauta':
    default:
      return 'bg-sky-50 text-sky-900 border-sky-200';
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
  onArchivePendingRequest,
  onRestoreArchivedRequest,
  onDeletePendingRequest,
  onDeleteArchivedRequest,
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
              ? 'Novos pedidos registrados na aba Solicitacoes_Pendentes da planilha sincronizada aparecerão automaticamente aqui para produção textual ou criação de arte.'
              : 'Selecione outro tipo de solicitação acima para visualizar os demais pedidos da fila.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredPendingRequests.map((item) => {
            const isExpanded = Boolean(expandedRequestIds[item.id]);
            const isArte = item.type === 'Arte';
            const canAlsoSendToDesign = item.type === 'Evento' || item.type === 'Inauguração';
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

                {/* Compact Toolbar: Format Selector (for text demands) or Design indicator + Action Buttons */}
                <div className="px-5 py-3 border-t border-[#E7E5E4] bg-[#F8F7F6]/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  {isArte ? (
                    <div className="flex items-center gap-2 text-xs text-[#57534E]">
                      <Palette className="w-3.5 h-3.5 text-purple-800 shrink-0" strokeWidth={1.75} />
                      <span>
                        Demanda gráfica direcionada ao{' '}
                        <strong className="text-[#1C1917]">Estúdio Criativo (Design)</strong>
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-[11px] font-semibold text-[#57534E]">
                        Formatos:
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {FORMAT_OPTIONS.map((fmt) => {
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
                  )}

                  {/* Flow Buttons: Iniciar Produção | (Enviar para Design) | Concluído | Exportar PDF | Excluir */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleStartProduction(item)}
                      disabled={!isArte && chosenFormats.length === 0}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors disabled:opacity-45 cursor-pointer"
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
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-[#FBF7EE] text-[#4C1D24] border border-[#854D0E]/50 transition-colors cursor-pointer"
                        title="Abrir no Estúdio Criativo (Design) com o briefing preenchido"
                      >
                        <Palette className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
                        <span>Enviar para Design</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onArchivePendingRequest(item.id)}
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
                          onClick={() => onRestoreArchivedRequest(arch.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white hover:bg-[#FBF7EE] text-[#4C1D24] border border-[#4C1D24]/30 hover:border-[#854D0E] transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                          <span>Retornar para a Fila</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => exportPendingRequestPdf(arch)}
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
  );
};
