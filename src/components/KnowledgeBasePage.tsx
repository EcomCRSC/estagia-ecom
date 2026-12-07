import React, { useState } from 'react';
import {
  Newspaper,
  Send,
  ScrollText,
  Users,
  Check,
  Upload,
  FileText,
  Trash2,
  AlertCircle,
  RefreshCw,
  Calendar,
  Building2,
  ChevronDown,
  ChevronUp,
  Palette,
} from 'lucide-react';
import {
  KnowledgeBase,
  FormatType,
  CerimonialSubtype,
  UploadedReferenceFile,
} from '../types';
import {
  DEFAULT_KNOWLEDGE_BASE,
  CERIMONIAL_SUBTYPES,
} from '../constants/defaultKnowledgeBase';
import { readFileAsText } from '../services/geminiService';
import { extractTextFromPdf, extractTextFromDocx } from '../services/pdfService';

interface KnowledgeBasePageProps {
  knowledgeBase: KnowledgeBase;
  onUpdateKnowledgeBase: (kb: KnowledgeBase) => void;
  hasAppsScriptUrl?: boolean;
  isSyncingSheets?: boolean;
  onSyncConfigToSheets?: () => void;
}

type KBTab = FormatType | 'artes' | 'geral';

export const KnowledgeBasePage: React.FC<KnowledgeBasePageProps> = ({
  knowledgeBase,
  onUpdateKnowledgeBase,
  hasAppsScriptUrl,
  isSyncingSheets,
  onSyncConfigToSheets,
}) => {
  const [activeTab, setActiveTab] = useState<KBTab>('noticia');
  const [activeCerimonialSubtype, setActiveCerimonialSubtype] =
    useState<CerimonialSubtype>('inauguracao_unidade');
  const [savedIndicator, setSavedIndicator] = useState<boolean>(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [organogramaExpanded, setOrganogramaExpanded] = useState<boolean>(true);

  const triggerSaved = () => {
    setSavedIndicator(true);
    setTimeout(() => setSavedIndicator(false), 1800);
  };

  const handleFormatFieldChange = (
    format: FormatType,
    field: 'rules' | 'legislation' | 'examples',
    value: string
  ) => {
    onUpdateKnowledgeBase({
      ...knowledgeBase,
      [format]: {
        ...knowledgeBase[format],
        [field]: value,
      },
    });
    triggerSaved();
  };

  const handleCerimonialSubtypeFieldChange = (
    subtype: CerimonialSubtype,
    field: 'rules' | 'legislation' | 'examples',
    value: string
  ) => {
    const current =
      knowledgeBase.cerimonialSubtypesConfig?.[subtype] ||
      DEFAULT_KNOWLEDGE_BASE.cerimonialSubtypesConfig[subtype];

    onUpdateKnowledgeBase({
      ...knowledgeBase,
      cerimonialSubtypesConfig: {
        ...(knowledgeBase.cerimonialSubtypesConfig || DEFAULT_KNOWLEDGE_BASE.cerimonialSubtypesConfig),
        [subtype]: {
          ...current,
          [field]: value,
        },
      },
    });
    triggerSaved();
  };

  const handleAddReferenceFiles = async (
    files: FileList | null,
    target: 'noticia' | 'release' | CerimonialSubtype
  ) => {
    if (!files || files.length === 0) return;
    setFileError(null);
    const newFiles: UploadedReferenceFile[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      let extractedText = '';
      const lower = file.name.toLowerCase();

      try {
        if (lower.endsWith('.txt') || lower.endsWith('.md')) {
          extractedText = await readFileAsText(file);
        } else if (file.type === 'application/pdf' || lower.endsWith('.pdf')) {
          const res = await extractTextFromPdf(file);
          extractedText = res.text;
        } else if (lower.endsWith('.docx')) {
          extractedText = await extractTextFromDocx(file);
        }
      } catch (err) {
        console.error('Erro ao ler arquivo de referência:', err);
      }

      if (!extractedText.trim()) {
        setFileError(
          `Não foi possível extrair texto de "${file.name}". Verifique se o arquivo não é uma imagem escaneada.`
        );
        continue;
      }

      newFiles.push({
        id: `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        name: file.name,
        size: file.size,
        mimeType: file.type || 'text/plain',
        extractedText,
        uploadedAt: new Date().toLocaleDateString('pt-BR'),
      });
    }

    if (newFiles.length === 0) return;

    if (target === 'noticia' || target === 'release') {
      const prevFiles = knowledgeBase[target].referenceFiles || [];
      onUpdateKnowledgeBase({
        ...knowledgeBase,
        [target]: {
          ...knowledgeBase[target],
          referenceFiles: [...prevFiles, ...newFiles],
        },
      });
    } else {
      const current =
        knowledgeBase.cerimonialSubtypesConfig?.[target] ||
        DEFAULT_KNOWLEDGE_BASE.cerimonialSubtypesConfig[target];
      const prevFiles = current.referenceFiles || [];
      onUpdateKnowledgeBase({
        ...knowledgeBase,
        cerimonialSubtypesConfig: {
          ...(knowledgeBase.cerimonialSubtypesConfig ||
            DEFAULT_KNOWLEDGE_BASE.cerimonialSubtypesConfig),
          [target]: {
            ...current,
            referenceFiles: [...prevFiles, ...newFiles],
          },
        },
      });
    }
    triggerSaved();
  };

  const handleRemoveReferenceFile = (
    fileId: string,
    target: 'noticia' | 'release' | CerimonialSubtype
  ) => {
    if (target === 'noticia' || target === 'release') {
      const prevFiles = knowledgeBase[target].referenceFiles || [];
      onUpdateKnowledgeBase({
        ...knowledgeBase,
        [target]: {
          ...knowledgeBase[target],
          referenceFiles: prevFiles.filter((f) => f.id !== fileId),
        },
      });
    } else {
      const current =
        knowledgeBase.cerimonialSubtypesConfig?.[target] ||
        DEFAULT_KNOWLEDGE_BASE.cerimonialSubtypesConfig[target];
      const prevFiles = current.referenceFiles || [];
      onUpdateKnowledgeBase({
        ...knowledgeBase,
        cerimonialSubtypesConfig: {
          ...(knowledgeBase.cerimonialSubtypesConfig ||
            DEFAULT_KNOWLEDGE_BASE.cerimonialSubtypesConfig),
          [target]: {
            ...current,
            referenceFiles: prevFiles.filter((f) => f.id !== fileId),
          },
        },
      });
    }
    triggerSaved();
  };

  const activeCerimonialConfig =
    knowledgeBase.cerimonialSubtypesConfig?.[activeCerimonialSubtype] ||
    DEFAULT_KNOWLEDGE_BASE.cerimonialSubtypesConfig[activeCerimonialSubtype];

  const currentSection =
    activeTab === 'noticia'
      ? knowledgeBase.noticia
      : activeTab === 'release'
      ? knowledgeBase.release
      : activeCerimonialConfig;

  const currentTarget = activeTab === 'cerimonial' ? activeCerimonialSubtype : activeTab;

  return (
    <div className="space-y-6">
      {/* Top Tabs & Discreet "Salvo" Indicator */}
      <div className="bg-white rounded-xl border border-[#E7E5E4] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F8F7F6] rounded-lg border border-[#E7E5E4]">
          {(
            [
              { id: 'noticia', label: 'Notícia', icon: Newspaper },
              { id: 'release', label: 'Release', icon: Send },
              { id: 'cerimonial', label: 'Cerimonial', icon: ScrollText },
              { id: 'artes', label: 'Artes / Design', icon: Palette },
              { id: 'geral', label: 'Manual Geral e Autoridades', icon: Users },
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

        {/* Ultra-discreet auto-save & optional Google Sheets sync */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1.5 text-xs text-[#57534E]">
            <Check
              className={`w-3.5 h-3.5 transition-opacity ${
                savedIndicator ? 'text-[#854D0E] opacity-100' : 'text-[#57534E] opacity-60'
              }`}
              strokeWidth={1.75}
            />
            <span className={savedIndicator ? 'text-[#1C1917] font-medium' : ''}>
              {savedIndicator ? 'Salvo' : 'Salvo automaticamente'}
            </span>
          </div>

          {hasAppsScriptUrl && onSyncConfigToSheets && (
            <button
              type="button"
              onClick={onSyncConfigToSheets}
              disabled={isSyncingSheets}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-[#F8F7F6] text-[#4C1D24] border border-[#854D0E] transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isSyncingSheets ? 'animate-spin' : ''}`}
                strokeWidth={1.75}
              />
              <span>Forçar Sincronização</span>
            </button>
          )}
        </div>
      </div>

      {fileError && (
        <div className="p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-[#991B1B] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>{fileError}</span>
        </div>
      )}

      {/* Global Block: Estrutura Administrativa e Organograma da CRSC */}
      <section className="bg-white rounded-xl border border-[#4C1D24]/25 overflow-hidden">
        <div className="px-5 py-3.5 bg-[#FBF7EE]/70 border-b border-[#E7E5E4] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Building2 className="w-4 h-4 text-[#4C1D24] shrink-0" strokeWidth={1.75} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-[#1C1917]">
                  Estrutura Administrativa e Organograma da CRSC
                </h2>
                <span className="px-2 py-0.5 rounded-md border border-[#4C1D24]/25 bg-[#4C1D24]/10 text-[10px] font-semibold text-[#4C1D24] whitespace-nowrap">
                  Global · Todos os Formatos
                </span>
              </div>
              <p className="text-[11px] text-[#57534E] mt-0.5">
                Quando preenchido, é enviado automaticamente à IA em Notícia, Release e Cerimonial para garantir hierarquia, nomenclaturas e regras de segurança corretas (salvo em <span className="font-mono text-[#1C1917]">organograma_crsc</span>).
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOrganogramaExpanded((prev) => !prev)}
            className="p-1.5 rounded-lg text-[#57534E] hover:text-[#1C1917] hover:bg-white border border-transparent hover:border-[#E7E5E4] cursor-pointer shrink-0"
            aria-label={organogramaExpanded ? 'Recolher organograma' : 'Expandir organograma'}
          >
            {organogramaExpanded ? (
              <ChevronUp className="w-4 h-4" strokeWidth={1.75} />
            ) : (
              <ChevronDown className="w-4 h-4" strokeWidth={1.75} />
            )}
          </button>
        </div>

        {organogramaExpanded && (
          <div className="p-5">
            <textarea
              id="organograma-crsc-textarea"
              rows={5}
              value={knowledgeBase.organograma_crsc || ''}
              onChange={(e) => {
                onUpdateKnowledgeBase({
                  ...knowledgeBase,
                  organograma_crsc: e.target.value,
                });
                triggerSaved();
              }}
              placeholder="Descreva aqui a estrutura administrativa atual, departamentos, siglas oficiais, vinculações hierárquicas e regras de segurança da CRSC..."
              className="w-full p-3.5 text-xs font-mono text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed resize-y"
            />
          </div>
        )}
      </section>

      {/* Cerimonial Subtype Selector (only when Cerimonial tab is active) */}
      {activeTab === 'cerimonial' && (
        <div className="bg-white rounded-xl border border-[#E7E5E4] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#1C1917]">
              Modalidade de Cerimonial
            </span>
            <span className="text-xs text-[#57534E]">
              {activeCerimonialConfig.subtitle}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {CERIMONIAL_SUBTYPES.map((sub) => {
              const isSelected = activeCerimonialSubtype === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setActiveCerimonialSubtype(sub.id)}
                  className={`p-2.5 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#4C1D24] text-white border-[#4C1D24] font-semibold'
                      : 'bg-[#F8F7F6] text-[#1C1917] border-[#E7E5E4] hover:border-[#854D0E]'
                  }`}
                >
                  <div className="truncate">{sub.title}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          NOTÍCIA, RELEASE E CERIMONIAL: 3 CAMPOS AMPLOS SALVOS AUTOMATICAMENTE
          ===================================================================== */}
      {activeTab === 'artes' ? (
        /* =====================================================================
           ABA ARTES / DESIGN: 3 CAMPOS ESPECÍFICOS (arte_manual, arte_decretos, arte_exemplos)
           ===================================================================== */
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-2.5">
            <div>
              <label
                htmlFor="arte-manual-textarea"
                className="text-sm font-semibold text-[#1C1917] block"
              >
                1. Manual de Identidade Visual e Diretrizes Gráficas
              </label>
              <p className="text-xs text-[#57534E] mt-0.5">
                Paleta de cores institucional (HEX/CMYK), tipografias oficiais do Governo/SAP/Polícia Penal, restrições visuais (proibição de estereótipos prisionais, foco humanizado) e estilo de texto em peças gráficas (salvo em <span className="font-mono text-[#1C1917]">arte_manual</span>).
              </p>
            </div>
            <textarea
              id="arte-manual-textarea"
              rows={9}
              value={knowledgeBase.arte_manual || ''}
              onChange={(e) => {
                onUpdateKnowledgeBase({ ...knowledgeBase, arte_manual: e.target.value });
                triggerSaved();
              }}
              className="w-full p-3.5 text-xs font-mono text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed"
              placeholder="Cole aqui o manual de identidade visual, códigos de cores, tipografia e restrições gráficas..."
            />
          </div>

          <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-2.5">
            <div>
              <label
                htmlFor="arte-decretos-textarea"
                className="text-sm font-semibold text-[#1C1917] block"
              >
                2. Regras de Aplicação de Marcas e Régua de Logos
              </label>
              <p className="text-xs text-[#57534E] mt-0.5">
                Ordem obrigatória de precedência das marcas (Governo SP, SAP, Polícia Penal, CRSC), regras para órgãos parceiros/prefeituras/ministérios e margens mínimas de proteção (salvo em <span className="font-mono text-[#1C1917]">arte_decretos</span>).
              </p>
            </div>
            <textarea
              id="arte-decretos-textarea"
              rows={7}
              value={knowledgeBase.arte_decretos || ''}
              onChange={(e) => {
                onUpdateKnowledgeBase({ ...knowledgeBase, arte_decretos: e.target.value });
                triggerSaved();
              }}
              className="w-full p-3.5 text-xs font-mono text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed"
              placeholder="Descreva a ordem da régua de logos, hierarquia de brasões e margens de proteção..."
            />
          </div>

          <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-2.5">
            <div>
              <label
                htmlFor="arte-exemplos-textarea"
                className="text-sm font-semibold text-[#1C1917] block"
              >
                3. Exemplos de Briefings e Legendas Aprovadas
              </label>
              <p className="text-xs text-[#57534E] mt-0.5">
                Modelos de headlines curtas, lemas institucionais e legendas padrão para Instagram da SAP/CRSC (salvo em <span className="font-mono text-[#1C1917]">arte_exemplos</span>).
              </p>
            </div>
            <textarea
              id="arte-exemplos-textarea"
              rows={9}
              value={knowledgeBase.arte_exemplos || ''}
              onChange={(e) => {
                onUpdateKnowledgeBase({ ...knowledgeBase, arte_exemplos: e.target.value });
                triggerSaved();
              }}
              className="w-full p-3.5 text-xs font-mono text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed"
              placeholder="Cole aqui exemplos de cartolas, headlines curtas e legendas aprovadas para redes sociais..."
            />
          </div>
        </div>
      ) : activeTab !== 'geral' ? (
        <div className="space-y-5">
          {/* 1. Manual de Estilo e Regras do Sistema */}
          <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-2.5">
            <div>
              <label className="text-sm font-semibold text-[#1C1917] block">
                1. Manual de Estilo e Regras do Sistema
              </label>
              <p className="text-xs text-[#57534E] mt-0.5">
                Tom de voz, pirâmide invertida, LGPD, Lei de Execução Penal e ocultação de nomes de internos.
              </p>
            </div>
            <textarea
              rows={9}
              value={currentSection.rules}
              onChange={(e) =>
                activeTab === 'cerimonial'
                  ? handleCerimonialSubtypeFieldChange(
                      activeCerimonialSubtype,
                      'rules',
                      e.target.value
                    )
                  : handleFormatFieldChange(activeTab, 'rules', e.target.value)
              }
              className="w-full p-3.5 text-xs font-mono text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed"
              placeholder="Cole aqui as diretrizes de estilo, restrições legais e estrutura..."
            />
          </div>

          {/* 2. Decretos e Protocolos Oficiais */}
          <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-2.5">
            <div>
              <label className="text-sm font-semibold text-[#1C1917] block">
                2. Decretos e Protocolos Oficiais
              </label>
              <p className="text-xs text-[#57534E] mt-0.5">
                Ordem de precedência protocolar, decretos federais/estaduais e normas de cerimonial.
              </p>
            </div>
            <textarea
              rows={6}
              value={currentSection.legislation}
              onChange={(e) =>
                activeTab === 'cerimonial'
                  ? handleCerimonialSubtypeFieldChange(
                      activeCerimonialSubtype,
                      'legislation',
                      e.target.value
                    )
                  : handleFormatFieldChange(activeTab, 'legislation', e.target.value)
              }
              className="w-full p-3.5 text-xs font-mono text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed"
              placeholder="Cole decretos, leis e regras de precedência..."
            />
          </div>

          {/* 3. Exemplos de Referência */}
          <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className="text-sm font-semibold text-[#1C1917] block">
                  3. Exemplos de Referência
                </label>
                <p className="text-xs text-[#57534E] mt-0.5">
                  Modelos aprovados para a IA seguir o padrão editorial e estrutural.
                </p>
              </div>

              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#4C1D24] bg-white hover:bg-[#F8F7F6] border border-[#854D0E] transition-colors cursor-pointer shrink-0 self-start sm:self-auto">
                <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Anexar Arquivo Modelo (.pdf, .docx, .txt)</span>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt,.md"
                  multiple
                  onChange={(e) =>
                    handleAddReferenceFiles(
                      e.target.files,
                      currentTarget as 'noticia' | 'release' | CerimonialSubtype
                    )
                  }
                  className="hidden"
                />
              </label>
            </div>

            {(currentSection.referenceFiles || []).length > 0 && (
              <div className="divide-y divide-[#E7E5E4] border border-[#E7E5E4] rounded-lg bg-[#F8F7F6]/50">
                {(currentSection.referenceFiles || []).map((f) => (
                  <div
                    key={f.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-[#854D0E] shrink-0" strokeWidth={1.75} />
                      <span className="font-medium text-[#1C1917] truncate">{f.name}</span>
                      <span className="inline-flex items-center gap-1 text-[#57534E] font-mono tabular-nums shrink-0">
                        <span>{(f.size / 1024).toFixed(1)} KB ·</span>
                        <Calendar size={14} className="text-[#854D0E] shrink-0" strokeWidth={1.75} />
                        <span>{f.uploadedAt}</span>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleRemoveReferenceFile(
                          f.id,
                          currentTarget as 'noticia' | 'release' | CerimonialSubtype
                        )
                      }
                      className="p-1 text-[#57534E] hover:text-[#991B1B] cursor-pointer"
                      aria-label="Remover arquivo de referência"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <textarea
              rows={12}
              value={currentSection.examples}
              onChange={(e) =>
                activeTab === 'cerimonial'
                  ? handleCerimonialSubtypeFieldChange(
                      activeCerimonialSubtype,
                      'examples',
                      e.target.value
                    )
                  : handleFormatFieldChange(activeTab, 'examples', e.target.value)
              }
              className="w-full p-3.5 text-xs font-mono text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed"
              placeholder="Cole aqui textos aprovados de referência..."
            />
          </div>
        </div>
      ) : (
        /* =====================================================================
           ABA 4: MANUAL GERAL E AUTORIDADES DA CRSC
           ===================================================================== */
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-2.5">
            <label className="text-sm font-semibold text-[#1C1917] block">
              Manual Geral de Redação Institucional (Aplicado a Todos os Formatos)
            </label>
            <p className="text-xs text-[#57534E]">
              Diretrizes globais da CRSC e Equipe de Comunicação (Ecom), vocabulário institucional, LGPD e Lei de Execução Penal.
            </p>
            <textarea
              rows={12}
              value={knowledgeBase.generalRules}
              onChange={(e) => {
                onUpdateKnowledgeBase({ ...knowledgeBase, generalRules: e.target.value });
                triggerSaved();
              }}
              className="w-full p-3.5 text-xs font-mono text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed"
            />
          </div>

          <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-2.5">
            <label className="text-sm font-semibold text-[#1C1917] block">
              Autoridades da CRSC (Referência em Texto Livre)
            </label>
            <p className="text-xs text-[#57534E]">
              Notas complementares sobre autoridades e lideranças internas da CRSC. Os itens estruturados do Cerimonial são gerenciados diretamente pelo botão Gerenciar Quadro em Redação e Produção.
            </p>
            <textarea
              rows={7}
              value={knowledgeBase.authoritiesCRSC || ''}
              onChange={(e) => {
                onUpdateKnowledgeBase({ ...knowledgeBase, authoritiesCRSC: e.target.value });
                triggerSaved();
              }}
              placeholder="Opcional: registre notas complementares ou observações de precedência interna da CRSC..."
              className="w-full p-3.5 text-xs font-mono text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed"
            />
          </div>

          <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-2.5">
            <label className="text-sm font-semibold text-[#1C1917] block">
              Autoridades PPESP e SAP (Referência em Texto Livre)
            </label>
            <p className="text-xs text-[#57534E]">
              Notas complementares sobre autoridades da Polícia Penal e da Secretaria da Administração Penitenciária.
            </p>
            <textarea
              rows={7}
              value={knowledgeBase.authoritiesOfficial || ''}
              onChange={(e) => {
                onUpdateKnowledgeBase({
                  ...knowledgeBase,
                  authoritiesOfficial: e.target.value,
                });
                triggerSaved();
              }}
              placeholder="Opcional: registre notas complementares sobre autoridades PPESP e SAP..."
              className="w-full p-3.5 text-xs font-mono text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed"
            />
          </div>
        </div>
      )}
    </div>
  );
};
