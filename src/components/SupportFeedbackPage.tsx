import React, { useState, useMemo } from 'react';
import {
  MessageSquarePlus,
  Bug,
  Lightbulb,
  SlidersHorizontal,
  Send,
  Trash2,
  Calendar,
  User,
  CheckCircle2,
  MapPin,
  CloudCheck,
} from 'lucide-react';
import {
  SupportRecord,
  SupportRecordType,
  SupportRecordStatus,
  UserSession,
} from '../types';
import { loadReportSignature } from '../services/storageService';
import { getStatusBadgeClasses } from '../utils/statusBadge';
import { extractFirstNameLabel } from '../utils/authUtils';

interface SupportFeedbackPageProps {
  apontamentos: SupportRecord[];
  currentUser?: UserSession | null;
  hasAppsScriptUrl: boolean;
  onAddRecord: (record: SupportRecord) => void;
  onUpdateStatus: (id: string, status: SupportRecordStatus) => void;
  onDeleteRecord: (id: string) => void;
}

const PAGE_SECTIONS_MAP: Record<string, string[]> = {
  'Solicitações Pendentes': [
    'Listagem e Filtro de Demandas',
    'Roteamento para Redação ou Design',
    'Solicitações Arquivadas / Restauração',
    'Exportação em PDF',
    'Geral da Página',
  ],
  'Redação e Produção': [
    'Seleção de Formatos (Notícia / Release / Cerimonial)',
    'Entrada de Pauta / Upload de Documentos',
    'Geração com IA / Motor IA',
    'Editor de Texto e Formatação',
    'Exportação Word (.docx) / ZIP',
    'Histórico de Rascunhos (Rodapé)',
    'Registrar Entrega no Planejamento',
    'Geral da Página',
  ],
  'Estúdio Criativo (Design)': [
    'Entrada de Briefing / Pré-preenchimento',
    'Hierarquia de Texto para Camadas',
    'Ficha Técnica (Photoshop / Illustrator / Canva)',
    'Conceito Visual e Prompts Firefly',
    'Checklist da Régua de Logos e Parceiros',
    'Geral da Página',
  ],
  'Base de Conhecimento': [
    'Estrutura Administrativa e Organograma da CRSC',
    'Notícia / Release',
    'Cerimonial (Subtipos)',
    'Artes / Design',
    'Manual Geral e Autoridades',
    'Anexos de Referência',
    'Geral da Página',
  ],
  'Painel Geral 2027': [
    'Mês de Referência e Cards KPI',
    'Ações para este Mês',
    'Impressão Seletiva de Ações',
    'Progresso Geral das 10 Metas',
    'Modais de Detalhes',
    'Geral da Página',
  ],
  'Metas e Ações': [
    'Lista das 10 Metas Estratégicas',
    'Tabela de Ações / Status / Nova Ação',
    'Modais de Execução e Edição',
    'Demandas Extraordinárias',
    'Geral da Página',
  ],
  'Registro de Atividades': [
    'Diário Rápido (Entrada em Lote)',
    'Demandas Pendentes de Classificação (Caixa de Entrada)',
    'Identificação de Meta com IA / Classificação em Lote',
    'Registro Vinculado a Meta/Ação',
    'Entregas Contabilizadas',
    'Geral da Página',
  ],
  Relatórios: [
    'Relatório Gerencial Consolidado',
    'Cards de Indicadores / Modais',
    'Relatório Individual / Circunstanciado',
    'Upload de Evidências / Assinatura',
    'Exportação Word (.docx) / PDF',
    'Geral da Página',
  ],
  Configurações: [
    'Sincronização Google Sheets (Apps Script)',
    'Chaves de API e Roteamento de IA',
    'Backup / Restauração JSON',
    'Geral da Página',
  ],
  Geral: [
    'Barra Lateral (Sidebar)',
    'Cabeçalho / Layout Responsivo',
    'Sincronização Automática na Nuvem',
    'Desempenho / Outro',
  ],
};

const PAGE_OPTIONS = Object.keys(PAGE_SECTIONS_MAP);

const RECORD_TYPES: Array<{
  id: SupportRecordType;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: 'Erro / Falha Técnica', icon: Bug },
  { id: 'Sugestão de Melhoria', icon: Lightbulb },
  { id: 'Ajuste de Texto / Regra', icon: SlidersHorizontal },
];

const STATUS_OPTIONS: SupportRecordStatus[] = ['Pendente', 'Em Análise', 'Concluído'];

function formatDateTimeBr(isoStr: string): string {
  try {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return isoStr;
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoStr;
  }
}

export const SupportFeedbackPage: React.FC<SupportFeedbackPageProps> = ({
  apontamentos,
  currentUser,
  hasAppsScriptUrl,
  onAddRecord,
  onUpdateStatus,
  onDeleteRecord,
}) => {
  const [recordType, setRecordType] = useState<SupportRecordType>('Sugestão de Melhoria');
  const [selectedPage, setSelectedPage] = useState<string>(PAGE_OPTIONS[0]);
  const [selectedSection, setSelectedSection] = useState<string>(
    PAGE_SECTIONS_MAP[PAGE_OPTIONS[0]][0]
  );
  const [description, setDescription] = useState<string>('');
  const [author, setAuthor] = useState<string>(
    () => currentUser?.nomeCompleto || loadReportSignature().serverName || ''
  );
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | SupportRecordStatus>('all');

  const availableSections = PAGE_SECTIONS_MAP[selectedPage] || ['Geral da Página'];

  const handlePageChange = (nextPage: string) => {
    setSelectedPage(nextPage);
    const nextSections = PAGE_SECTIONS_MAP[nextPage] || ['Geral da Página'];
    setSelectedSection(nextSections[0]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;

    const newRecord: SupportRecord = {
      id: `sup_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      type: recordType,
      page: selectedPage,
      section: selectedSection,
      description: description.trim(),
      author: author.trim() || undefined,
      status: 'Pendente',
      createdAt: new Date().toISOString(),
    };

    onAddRecord(newRecord);
    setDescription('');
    setFeedbackMsg(
      hasAppsScriptUrl
        ? 'Apontamento registrado e enviado para sincronização automática na planilha.'
        : 'Apontamento registrado localmente com sucesso.'
    );
    setTimeout(() => setFeedbackMsg(null), 4000);
  };

  const supportOnlyRecords = useMemo(
    () => apontamentos.filter((item) => !item.isRegraBase),
    [apontamentos]
  );

  const filteredRecords = useMemo(() => {
    if (statusFilter === 'all') return supportOnlyRecords;
    return supportOnlyRecords.filter((item) => item.status === statusFilter);
  }, [supportOnlyRecords, statusFilter]);

  const counts = useMemo(
    () => ({
      total: supportOnlyRecords.length,
      pendente: supportOnlyRecords.filter((a) => a.status === 'Pendente').length,
      emAnalise: supportOnlyRecords.filter((a) => a.status === 'Em Análise').length,
      concluido: supportOnlyRecords.filter((a) => a.status === 'Concluído').length,
    }),
    [supportOnlyRecords]
  );

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Page Header */}
      <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#1C1917] flex items-center gap-2">
            <MessageSquarePlus className="w-5 h-5 text-[#4C1D24]" strokeWidth={1.75} />
            <span>Aprimoramento e Suporte</span>
          </h2>
          <p className="text-xs text-[#57534E] mt-1">
            Canal interno da equipe Ecom para registrar erros técnicos, sugestões de melhoria e ajustes de regras ou textos do aplicativo.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E7E5E4] bg-[#F8F7F6] text-[11px] font-medium text-[#57534E] shrink-0">
          <CloudCheck className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
          <span>
            {hasAppsScriptUrl
              ? 'Sincronizado na planilha (apontamentos)'
              : 'Salvo localmente (sem URL Sheets)'}
          </span>
        </div>
      </div>

      {/* Registration Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl border border-[#E7E5E4] p-6 space-y-5"
      >
        <div className="border-b border-[#E7E5E4] pb-3">
          <h3 className="text-sm font-semibold text-[#1C1917]">
            Registrar Novo Apontamento
          </h3>
          <p className="text-xs text-[#57534E] mt-0.5">
            Indique o tipo de ocorrência, o local exato no sistema e descreva o que aconteceu ou o ajuste desejado.
          </p>
        </div>

        {feedbackMsg && (
          <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>{feedbackMsg}</span>
          </div>
        )}

        {/* 1. Segmented Type Selector */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[#1C1917] block">
            1. Tipo de Registro
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {RECORD_TYPES.map((opt) => {
              const Icon = opt.icon;
              const active = recordType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRecordType(opt.id)}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#4C1D24] text-white border-[#4C1D24]'
                      : 'bg-[#F8F7F6] text-[#57534E] border-[#E7E5E4] hover:border-[#854D0E]/60 hover:text-[#1C1917]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  <span>{opt.id}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Cascading Location Selectors */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
            <span>2. Localização no Sistema</span>
          </label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-[#57534E] block">
                Módulo / Página
              </span>
              <select
                value={selectedPage}
                onChange={(e) => handlePageChange(e.target.value)}
                className="w-full p-2.5 text-xs font-medium text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              >
                {PAGE_OPTIONS.map((pageName) => (
                  <option key={pageName} value={pageName}>
                    {pageName}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <span className="text-[11px] font-medium text-[#57534E] block">
                Aba / Seção Específica
              </span>
              <select
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                className="w-full p-2.5 text-xs font-medium text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              >
                {availableSections.map((secName) => (
                  <option key={secName} value={secName}>
                    {secName}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* 3. Detailed Description */}
        <div className="space-y-1.5">
          <label htmlFor="support-description" className="text-xs font-semibold text-[#1C1917] block">
            3. Descrição Detalhada
          </label>
          <textarea
            id="support-description"
            rows={4}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descreva com clareza o erro encontrado, a melhoria sugerida ou a alteração de texto/regra necessária..."
            className="w-full p-3 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed"
          />
        </div>

        {/* 4. Optional Author + Submit */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
          <div className="space-y-1.5 w-full sm:w-72">
            <label
              htmlFor="support-author"
              className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5"
            >
              <User className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
              <span>4. Autor / Servidor (Opcional)</span>
            </label>
            <input
              id="support-author"
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Nome do servidor"
              className="w-full p-2.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
            />
          </div>

          <button
            type="submit"
            disabled={!description.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Enviar Apontamento</span>
          </button>
        </div>
      </form>

      {/* History List */}
      <section className="bg-white rounded-xl border border-[#E7E5E4] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E7E5E4] bg-[#F8F7F6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#1C1917]">
              Histórico de Apontamentos ({counts.total})
            </h3>
            <p className="text-[11px] text-[#57534E] mt-0.5">
              {counts.pendente} pendente(s) · {counts.emAnalise} em análise · {counts.concluido}{' '}
              concluído(s)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-white rounded-lg border border-[#E7E5E4]">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'Pendente', label: 'Pendente' },
                { id: 'Em Análise', label: 'Em Análise' },
                { id: 'Concluído', label: 'Concluído' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                  statusFilter === f.id
                    ? 'bg-[#4C1D24] text-white'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#57534E]">
            Nenhum apontamento encontrado neste filtro.
          </div>
        ) : (
          <div className="divide-y divide-[#E7E5E4]">
            {filteredRecords.map((item) => (
              <div
                key={item.id}
                className="p-5 flex flex-col md:flex-row md:items-start justify-between gap-4 hover:bg-[#F8F7F6]/60 transition-colors"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md border border-[#854D0E]/40 bg-[#FBF7EE] font-semibold text-[#4C1D24]">
                      {item.type}
                    </span>

                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${getStatusBadgeClasses(
                        item.status
                      )}`}
                    >
                      {item.status}
                    </span>

                    <span className="inline-flex items-center gap-1 font-mono text-[#854D0E] font-medium">
                      <Calendar size={13} strokeWidth={1.75} />
                      <span>{formatDateTimeBr(item.createdAt)}</span>
                    </span>

                    {item.author && (
                      <span className="inline-flex items-center gap-1 text-[#57534E]">
                        <User className="w-3 h-3" strokeWidth={1.75} />
                        <span>{item.author}</span>
                      </span>
                    )}
                  </div>

                  <div className="text-[11px] font-semibold text-[#57534E]">
                    Local: <span className="text-[#1C1917]">{item.page}</span> ·{' '}
                    <span className="text-[#4C1D24]">{item.section}</span>
                  </div>

                  <p className="text-xs text-[#1C1917] leading-relaxed whitespace-pre-wrap">
                    {item.description}
                  </p>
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

                {/* Admin Controls: Status + Delete */}
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={item.status}
                    onChange={(e) =>
                      onUpdateStatus(item.id, e.target.value as SupportRecordStatus)
                    }
                    aria-label="Alterar status do apontamento"
                    className={`px-3 py-1.5 text-[11px] font-semibold border rounded-full focus:outline-none focus:ring-1 focus:ring-[#854D0E] cursor-pointer ${getStatusBadgeClasses(
                      item.status
                    )}`}
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st} className="bg-white text-[#1C1917]">
                        {st}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => onDeleteRecord(item.id)}
                    className="p-1.5 rounded-lg text-[#57534E] hover:text-[#991B1B] hover:bg-red-50 cursor-pointer"
                    title="Excluir apontamento"
                    aria-label="Excluir apontamento"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
