import React, { useState, useMemo } from 'react';
import {
  History,
  FolderOpen,
  FileDown,
  Trash2,
  Search,
  Newspaper,
  Send,
  ScrollText,
  Calendar,
  X,
  Eye,
} from 'lucide-react';
import { DraftHistoryItem, FormatType } from '../types';
import { FORMAT_METADATA } from '../constants/defaultKnowledgeBase';
import { exportToDocx } from '../services/docxService';
import { getGeminiModelLabel } from '../services/geminiService';
import { FormattedContentPreview } from './FormattedContentPreview';

interface HistoryPageProps {
  history: DraftHistoryItem[];
  onReopenDraft: (draft: DraftHistoryItem) => void;
  onDeleteDraft: (id: string) => void;
  onGoToProduction?: () => void;
  embedded?: boolean;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({
  history,
  onReopenDraft,
  onDeleteDraft,
  onGoToProduction,
  embedded = false,
}) => {
  const [filterFormat, setFilterFormat] = useState<'all' | FormatType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [previewDraft, setPreviewDraft] = useState<DraftHistoryItem | null>(null);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return history.filter((item) => {
      if (filterFormat !== 'all' && item.formatType !== filterFormat) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        (item.sourceLabel && item.sourceLabel.toLowerCase().includes(q))
      );
    });
  }, [history, filterFormat, searchQuery]);

  const handleDownloadDocx = async (draft: DraftHistoryItem) => {
    try {
      setExportingId(draft.id);
      await exportToDocx(
        draft.content,
        draft.formatType,
        FORMAT_METADATA[draft.formatType].defaultFormatting,
        draft.title
      );
    } finally {
      setExportingId(null);
    }
  };

  const formatDateTime = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  const getFormatIcon = (fmt: FormatType) => {
    if (fmt === 'noticia') return Newspaper;
    if (fmt === 'release') return Send;
    return ScrollText;
  };

  const getOpeningSnippet = (content: string) => {
    const lines = content
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));
    const joined = lines.join(' ').replace(/\*\*/g, '').replace(/\*/g, '');
    return joined.slice(0, 180) + (joined.length > 180 ? '...' : '');
  };

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#1C1917] flex items-center gap-2">
            <History className="w-5 h-5 text-[#4C1D24]" strokeWidth={1.75} />
            <span>Histórico de Rascunhos</span>
          </h2>
          <p className="text-xs text-[#57534E] mt-1">
            Últimos 20 textos gerados ou salvos localmente. Clique em qualquer card para pré-visualizar na íntegra.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Format Filter */}
          <div className="flex items-center gap-1 p-1 bg-[#F8F7F6] rounded-lg border border-[#E7E5E4]">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'noticia', label: 'Notícia' },
                { id: 'release', label: 'Release' },
                { id: 'cerimonial', label: 'Cerimonial' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterFormat(opt.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterFormat === opt.id
                    ? 'bg-[#4C1D24] text-white'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#57534E] absolute left-3 top-1/2 -translate-y-1/2"
              strokeWidth={1.75}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar no histórico..."
              className="pl-9 pr-3 py-2 text-xs bg-[#F8F7F6] border border-[#E7E5E4] rounded-lg text-[#1C1917] focus:outline-none focus:ring-1 focus:ring-[#854D0E] w-52"
            />
          </div>
        </div>
      </div>

      {/* List or Empty State */}
      {filteredItems.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E7E5E4] p-12 text-center flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-xl bg-[#F8F7F6] border border-[#E7E5E4] flex items-center justify-center text-[#57534E] mb-4">
            <History className="w-6 h-6" strokeWidth={1.75} />
          </div>
          <h3 className="text-base font-semibold text-[#1C1917] mb-1">
            {history.length === 0
              ? 'Nenhum rascunho salvo ainda'
              : 'Nenhum rascunho encontrado para este filtro'}
          </h3>
          <p className="text-xs text-[#57534E] max-w-md mx-auto mb-5 leading-relaxed">
            Os textos gerados via API são armazenados automaticamente aqui, ou você pode salvar qualquer texto colado manualmente clicando em Salvar no Histórico.
          </p>
          {!embedded && onGoToProduction && (
            <button
              type="button"
              onClick={onGoToProduction}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors cursor-pointer"
            >
              Ir para Redação e Produção
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-[#E7E5E4] divide-y divide-[#E7E5E4]">
          {filteredItems.map((draft) => {
            const Icon = getFormatIcon(draft.formatType);
            const fmtMeta = FORMAT_METADATA[draft.formatType];
            const snippet = getOpeningSnippet(draft.content);
            return (
              <div
                key={draft.id}
                onClick={() => setPreviewDraft(draft)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setPreviewDraft(draft);
                  }
                }}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#F8F7F6]/80 transition-colors cursor-pointer"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#4C1D24]">
                      <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                      {fmtMeta.shortLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Calendar size={14} className="text-[#854D0E] shrink-0" strokeWidth={1.75} />
                      <span>{formatDateTime(draft.updatedAt)}</span>
                    </span>
                    {draft.modelUsed && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{getGeminiModelLabel(draft.modelUsed)}</span>
                      </>
                    )}
                    {draft.sourceLabel && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-xs">{draft.sourceLabel}</span>
                      </>
                    )}
                  </div>

                  <h3 className="text-sm font-semibold text-[#1C1917] truncate flex items-center gap-2">
                    <span className="truncate">{draft.title}</span>
                    <Eye className="w-3.5 h-3.5 text-[#854D0E] shrink-0 opacity-75" strokeWidth={1.75} />
                  </h3>

                  {snippet && (
                    <p className="text-xs text-[#57534E] line-clamp-2 leading-relaxed">
                      {snippet}
                    </p>
                  )}
                </div>

                <div
                  className="flex items-center gap-2 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => onReopenDraft(draft)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Restaurar no Editor</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadDocx(draft)}
                    disabled={exportingId === draft.id}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-[#F8F7F6] text-[#1C1917] border border-[#E7E5E4] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <FileDown className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
                    <span>{exportingId === draft.id ? 'Baixando...' : 'Baixar .docx'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteDraft(draft.id)}
                    className="p-2 rounded-lg text-[#57534E] hover:text-[#991B1B] hover:bg-red-50 border border-transparent hover:border-red-200 transition-colors cursor-pointer"
                    title="Excluir rascunho"
                    aria-label="Excluir rascunho"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Draft Preview Modal */}
      {previewDraft && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/50"
          onClick={() => setPreviewDraft(null)}
        >
          <div
            className="bg-white rounded-xl border border-[#E7E5E4] w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-labelledby="draft-preview-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E7E5E4] bg-[#F8F7F6] flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                  <span className="font-semibold text-[#4C1D24]">
                    {FORMAT_METADATA[previewDraft.formatType].shortLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Calendar size={14} className="text-[#854D0E]" strokeWidth={1.75} />
                    <span>{formatDateTime(previewDraft.updatedAt)}</span>
                  </span>
                  {previewDraft.modelUsed && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{getGeminiModelLabel(previewDraft.modelUsed)}</span>
                    </>
                  )}
                </div>
                <h2
                  id="draft-preview-modal-title"
                  className="text-base font-semibold text-[#1C1917]"
                >
                  {previewDraft.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setPreviewDraft(null)}
                className="p-1.5 rounded-lg text-[#57534E] hover:text-[#1C1917] hover:bg-white cursor-pointer shrink-0"
                aria-label="Fechar pré-visualização"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <div className="p-6 rounded-xl border border-[#E7E5E4] bg-white">
                <FormattedContentPreview
                  text={previewDraft.content}
                  formatType={previewDraft.formatType}
                />
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-[#E7E5E4] bg-[#F8F7F6] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setPreviewDraft(null)}
                className="px-4 py-2 rounded-lg text-xs font-medium bg-white border border-[#E7E5E4] text-[#57534E] hover:text-[#1C1917] cursor-pointer"
              >
                Fechar
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadDocx(previewDraft)}
                  disabled={exportingId === previewDraft.id}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-[#FBF7EE] text-[#4C1D24] border border-[#854D0E] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <FileDown className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{exportingId === previewDraft.id ? 'Baixando...' : 'Baixar .docx'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const target = previewDraft;
                    setPreviewDraft(null);
                    onReopenDraft(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Restaurar no Editor</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
