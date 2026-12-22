import React, { useEffect, useState } from 'react';
import {
  Palette,
  Cpu,
  Copy,
  Check,
  AlertCircle,
  ArrowRightLeft,
  Layers,
  SlidersHorizontal,
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  X,
  Printer,
  Monitor,
  CheckSquare,
  Square,
} from 'lucide-react';
import {
  AuditLogCategory,
  DesignStudioOutput,
  GeminiModelSelection,
  KnowledgeBase,
} from '../types';
import {
  buildDesignStudioWebChatPrompt,
  generateDesignStudioBriefing,
  GEMINI_MODEL_OPTIONS,
  getGeminiModelLabel,
} from '../services/geminiService';

export interface PrefillDesignRequest {
  briefing: string;
  subject: string;
  type: string;
  timestamp: number;
}

interface DesignStudioPageProps {
  knowledgeBase: KnowledgeBase;
  prefillRequest?: PrefillDesignRequest | null;
  onGoToSettings: () => void;
  onAuditLog?: (acao: string, detalhes: string, categoria?: AuditLogCategory) => void;
}

const SAMPLE_DESIGN_BRIEFING = `SOLICITAÇÃO DE ARTE GRÁFICA - CRSC / ECOM
Tipo de Peça: Cartaz A3 impresso para mural e Post para Instagram (Feed + E-flyer WhatsApp)
Título da Ação: Feira de Empregabilidade e Qualificação Profissional da CRSC
Data: 18 de junho de 2026 (Quinta-feira)
Horário: Das 9h às 16h
Local: Centro de Referência em Cidadania — Rua Líbero Badaró, 600, Centro, São Paulo/SP
Parceiros envolvidos: Prefeitura Municipal de São Paulo (Secretaria de Desenvolvimento Econômico) e SENAI-SP
Palestrantes / Presenças: Mirian Barrocal Tardim Collete (Coordenadora da CRSC) e equipe técnica do PAT/SENAI
Incluir QR Code apontando para o formulário de inscrição: https://reintegracao.sp.gov.br/inscricoes
Observações: Destacar vagas de trabalho formal, emissão de documentos e oficinas gratuitas de panificação e elétrica.`;

export const DesignStudioPage: React.FC<DesignStudioPageProps> = ({
  knowledgeBase,
  prefillRequest,
  onGoToSettings,
  onAuditLog,
}) => {
  const [briefingText, setBriefingText] = useState<string>('');
  const [loadedSubject, setLoadedSubject] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<GeminiModelSelection>(
    !knowledgeBase.defaultEditorialModel || knowledgeBase.defaultEditorialModel === 'auto'
      ? 'gemini-3.5-flash-lite'
      : knowledgeBase.defaultEditorialModel
  );
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [promptCopied, setPromptCopied] = useState<boolean>(false);
  const [result, setResult] = useState<DesignStudioOutput | null>(null);
  const [modelUsed, setModelUsed] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [checkedLogos, setCheckedLogos] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setSelectedModel(
      !knowledgeBase.defaultEditorialModel || knowledgeBase.defaultEditorialModel === 'auto'
        ? 'gemini-3.5-flash-lite'
        : knowledgeBase.defaultEditorialModel
    );
  }, [knowledgeBase.defaultEditorialModel]);

  useEffect(() => {
    if (prefillRequest && prefillRequest.briefing.trim()) {
      setBriefingText(prefillRequest.briefing);
      setLoadedSubject(prefillRequest.subject || null);
      setErrorMessage(null);
      setFallbackNotice(null);
    }
  }, [prefillRequest?.timestamp]);

  const handleCopyField = async (key: string, text: string) => {
    if (!text.trim()) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // Clipboard blocked silently
    }
  };

  const handleGenerate = async () => {
    if (!briefingText.trim()) {
      setErrorMessage(
        'Cole ou preencha os dados do pedido/briefing antes de gerar a direção criativa.'
      );
      return;
    }

    setErrorMessage(null);
    setFallbackNotice(null);
    setIsGenerating(true);

    try {
      const generated = await generateDesignStudioBriefing({
        briefingText,
        knowledgeBase,
        modelSelection: selectedModel,
        onFallbackNotice: (msg) => setFallbackNotice(msg),
      });

      setResult(generated.output);
      setModelUsed(generated.modelUsed);

      const initialLogoChecks: Record<string, boolean> = {};
      generated.output.reguaLogos.marcasObrigatorias.forEach((m) => {
        initialLogoChecks[m] = false;
      });
      setCheckedLogos(initialLogoChecks);
      const label =
        loadedSubject ||
        generated.output.copyLayers?.headline ||
        'Direção criativa';
      onAuditLog?.(
        'Geração de Briefing no Estúdio Criativo',
        `"${label}" · Modelo: ${getGeminiModelLabel(generated.modelUsed)}`,
        'ia'
      );
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'Erro ao gerar a direção criativa e o briefing técnico.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyWebPrompt = async () => {
    if (!briefingText.trim()) {
      setErrorMessage('Preencha o briefing acima antes de copiar o prompt para Chat Web.');
      return;
    }
    setErrorMessage(null);
    try {
      const prompt = buildDesignStudioWebChatPrompt({
        briefingText,
        knowledgeBase,
      });
      await navigator.clipboard.writeText(prompt);
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 2600);
    } catch {
      setErrorMessage('Não foi possível copiar o prompt automaticamente.');
    }
  };

  const behanceUrl = result
    ? `https://www.behance.net/search/projects?search=${encodeURIComponent(
        result.conceitoVisual.searchKeywords
      )}`
    : 'https://www.behance.net/';

  const adobeStockUrl = result
    ? `https://stock.adobe.com/search?k=${encodeURIComponent(
        result.conceitoVisual.searchKeywords
      )}`
    : 'https://stock.adobe.com/';

  return (
    <div className="space-y-6">
      {/* Header & Input Card */}
      <section className="bg-white rounded-xl border border-[#E7E5E4] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E7E5E4] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#1C1917] flex items-center gap-2">
              <Palette className="w-4 h-4 text-[#4C1D24] shrink-0" strokeWidth={1.75} />
              <span>Estúdio Criativo (Design)</span>
            </h2>
            <p className="text-xs text-[#57534E] mt-1">
              Estruture textos em camadas, especificações técnicas (Photoshop, Illustrator e Canva), prompts para Adobe Firefly e régua de logos institucional.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setBriefingText(SAMPLE_DESIGN_BRIEFING);
              setLoadedSubject(null);
              setErrorMessage(null);
            }}
            className="text-xs font-medium text-[#4C1D24] hover:text-[#632630] underline underline-offset-4 cursor-pointer self-start sm:self-auto shrink-0"
          >
            Carregar exemplo de briefing
          </button>
        </div>

        {loadedSubject && (
          <div className="p-3 rounded-lg border border-[#854D0E]/40 bg-[#FBF7EE] text-xs text-[#1C1917] flex items-center justify-between gap-2">
            <span>
              Briefing carregado de Solicitações Pendentes:{' '}
              <strong className="text-[#4C1D24]">{loadedSubject}</strong>
            </span>
            <button
              type="button"
              onClick={() => setLoadedSubject(null)}
              className="p-1 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
              aria-label="Ocultar aviso de solicitação carregada"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        )}

        <div className="space-y-2">
          <label
            htmlFor="design-briefing-textarea"
            className="text-xs font-semibold text-[#1C1917] block"
          >
            Briefing / Solicitação de Arte
          </label>
          <textarea
            id="design-briefing-textarea"
            rows={7}
            value={briefingText}
            onChange={(e) => setBriefingText(e.target.value)}
            placeholder="Cole aqui os dados recebidos do solicitante (peças desejadas como Cartaz A3, Folheto, E-flyer ou Post Instagram, data, horário, local, parceiros, palestrantes, links para QR Code e observações)..."
            className="w-full p-3.5 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] leading-relaxed resize-y"
          />
        </div>

        {fallbackNotice && (
          <div className="p-3.5 rounded-xl border border-[#854D0E] bg-[#FBF7EE] text-xs text-[#1C1917] flex items-start gap-2.5">
            <ArrowRightLeft
              className="w-4 h-4 text-[#854D0E] shrink-0 mt-0.5"
              strokeWidth={1.75}
            />
            <span>{fallbackNotice}</span>
          </div>
        )}

        {errorMessage && (
          <div className="p-3.5 rounded-xl border border-red-200 bg-red-50 text-xs text-[#991B1B] flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
            <div className="space-y-1">
              <p className="leading-relaxed">{errorMessage}</p>
              {(errorMessage.includes('chave') || errorMessage.includes('Configurações')) && (
                <button
                  type="button"
                  onClick={onGoToSettings}
                  className="font-semibold underline underline-offset-4 hover:text-red-950 cursor-pointer"
                >
                  Abrir Configurações e Sincronização
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <label
              htmlFor="design-model-select"
              className="text-xs font-semibold text-[#57534E] flex items-center gap-1.5 whitespace-nowrap"
            >
              <Cpu className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
              <span>Modelo Gemini:</span>
            </label>
            <select
              id="design-model-select"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value as GeminiModelSelection)}
              className="p-2 text-xs font-medium text-[#1C1917] bg-[#F8F7F6] border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
            >
              {GEMINI_MODEL_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.id === 'auto' ? opt.label : `${opt.label} — ${opt.description}`}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopyWebPrompt}
              disabled={isGenerating}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                promptCopied
                  ? 'bg-[#FBF7EE] border-[#854D0E] text-[#1C1917]'
                  : 'bg-white hover:bg-[#F8F7F6] border-[#854D0E] text-[#4C1D24]'
              }`}
            >
              {promptCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
                  <span>Prompt Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Copiar Prompt para Chat Web</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={isGenerating}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors disabled:opacity-60 cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin shrink-0" />
                  <span>Gerando Direção Criativa...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>Gerar Direção Criativa e Briefing Técnico</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Structured 4-Card Output */}
      {result && (
        <div className="space-y-5">
          {modelUsed && (
            <div className="flex items-center justify-between px-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#854D0E]/30 bg-[#FBF7EE] text-[11px] font-medium text-[#4C1D24]">
                <Cpu className="w-3 h-3 text-[#854D0E] shrink-0" strokeWidth={1.75} />
                <span>Briefing gerado com {getGeminiModelLabel(modelUsed)}</span>
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {/* Cartão 1: Hierarquia de Texto para Camadas (Copy-to-Layer) */}
            <section className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-4">
              <div className="border-b border-[#E7E5E4] pb-3 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#1C1917] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#4C1D24] shrink-0" strokeWidth={1.75} />
                  <span>1. Hierarquia de Texto para Camadas (Copy-to-Layer)</span>
                </h3>
                <span className="text-[11px] font-medium text-[#57534E]">
                  Cópia rápida por camada
                </span>
              </div>

              <div className="space-y-3">
                {(
                  [
                    {
                      key: 'cartola',
                      label: 'Cartola / Chapéu',
                      value: result.copyLayers.cartola,
                    },
                    {
                      key: 'headline',
                      label: 'Título Principal (Headline)',
                      value: result.copyLayers.headline,
                    },
                    {
                      key: 'subtituloLema',
                      label: 'Subtítulo / Lema',
                      value: result.copyLayers.subtituloLema,
                    },
                    {
                      key: 'blocoServico',
                      label: 'Bloco de Serviço (Data, Horário e Local)',
                      value: result.copyLayers.blocoServico,
                    },
                    {
                      key: 'palestrantesAutoridades',
                      label: 'Palestrantes / Autoridades',
                      value: result.copyLayers.palestrantesAutoridades,
                    },
                    {
                      key: 'alertaQrCodeLink',
                      label: 'Alerta de QR Code / Link',
                      value: result.copyLayers.alertaQrCodeLink,
                      isHighlight:
                        result.copyLayers.alertaQrCodeLink.toLowerCase().includes('http') ||
                        result.copyLayers.alertaQrCodeLink.toLowerCase().includes('qr'),
                    },
                    {
                      key: 'legendaInstagram',
                      label: 'Sugestão de Legenda para Instagram / Redes Sociais',
                      value: result.copyLayers.legendaInstagram,
                    },
                  ] as Array<{
                    key: string;
                    label: string;
                    value: string;
                    isHighlight?: boolean;
                  }>
                ).map((field) => {
                  const isCopied = copiedKey === `layer_${field.key}`;
                  return (
                    <div
                      key={field.key}
                      className={`p-3 rounded-lg border space-y-1.5 ${
                        field.isHighlight
                          ? 'bg-[#FBF7EE] border-[#854D0E]/45'
                          : 'bg-[#F8F7F6]/60 border-[#E7E5E4]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#4C1D24]">
                          {field.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyField(`layer_${field.key}`, field.value)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#E7E5E4] bg-white hover:bg-[#F8F7F6] text-[11px] font-medium text-[#1C1917] transition-colors cursor-pointer shrink-0"
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-3 h-3 text-[#854D0E]" strokeWidth={1.75} />
                              <span>Copiado</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3 text-[#57534E]" strokeWidth={1.75} />
                              <span>Copiar</span>
                            </>
                          )}
                        </button>
                      </div>
                      <p className="text-xs text-[#1C1917] whitespace-pre-wrap break-words leading-relaxed select-text">
                        {field.value}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Right Column: Cards 2, 3, 4 */}
            <div className="space-y-5">
              {/* Cartão 2: Ficha Técnica (Photoshop / Illustrator / Canva) */}
              <section className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-4">
                <div className="border-b border-[#E7E5E4] pb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#1C1917] flex items-center gap-2">
                    <SlidersHorizontal
                      className="w-4 h-4 text-[#4C1D24] shrink-0"
                      strokeWidth={1.75}
                    />
                    <span>2. Ficha Técnica (Photoshop / Illustrator / Canva)</span>
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-[#57534E] mr-1">
                    Peças identificadas:
                  </span>
                  {result.fichaTecnica.midiasIdentificadas.map((media, idx) => (
                    <span
                      key={`${media}-${idx}`}
                      className="px-2.5 py-0.5 rounded-md bg-[#4C1D24]/10 border border-[#4C1D24]/25 text-[11px] font-semibold text-[#4C1D24]"
                    >
                      {media}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Impresso */}
                  <div
                    className={`p-3.5 rounded-lg border space-y-2 ${
                      result.fichaTecnica.impresso.aplicavel
                        ? 'bg-[#F8F7F6]/70 border-[#4C1D24]/30'
                        : 'bg-[#F8F7F6]/30 border-[#E7E5E4] opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5">
                        <Printer className="w-3.5 h-3.5 text-[#4C1D24]" strokeWidth={1.75} />
                        <span>Material Impresso</span>
                      </span>
                      <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-white border border-[#E7E5E4] text-[#57534E]">
                        {result.fichaTecnica.impresso.aplicavel ? 'Aplicável' : 'Referência'}
                      </span>
                    </div>

                    <dl className="space-y-1 text-xs">
                      <div>
                        <dt className="text-[11px] text-[#57534E] inline">Software: </dt>
                        <dd className="font-semibold text-[#1C1917] inline">
                          {result.fichaTecnica.impresso.softwareRecomendado}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[#57534E] inline">Perfil de Cor: </dt>
                        <dd className="font-mono font-semibold text-[#4C1D24] inline">
                          {result.fichaTecnica.impresso.perfilCor}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[#57534E] inline">Resolução: </dt>
                        <dd className="font-mono font-semibold text-[#1C1917] inline">
                          {result.fichaTecnica.impresso.resolucao}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[#57534E] inline">Sangria: </dt>
                        <dd className="font-semibold text-[#1C1917] inline">
                          {result.fichaTecnica.impresso.sangria}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[#57534E] inline">Exportação: </dt>
                        <dd className="font-mono font-semibold text-[#1C1917] inline">
                          {result.fichaTecnica.impresso.formatoExportacao}
                        </dd>
                      </div>
                    </dl>
                    {result.fichaTecnica.impresso.observacoes && (
                      <p className="text-[11px] text-[#57534E] leading-relaxed pt-1 border-t border-[#E7E5E4]">
                        {result.fichaTecnica.impresso.observacoes}
                      </p>
                    )}
                  </div>

                  {/* Digital */}
                  <div
                    className={`p-3.5 rounded-lg border space-y-2 ${
                      result.fichaTecnica.digital.aplicavel
                        ? 'bg-[#F8F7F6]/70 border-[#854D0E]/35'
                        : 'bg-[#F8F7F6]/30 border-[#E7E5E4] opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5">
                        <Monitor className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
                        <span>Material Digital</span>
                      </span>
                      <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-white border border-[#E7E5E4] text-[#57534E]">
                        {result.fichaTecnica.digital.aplicavel ? 'Aplicável' : 'Referência'}
                      </span>
                    </div>

                    <dl className="space-y-1 text-xs">
                      <div>
                        <dt className="text-[11px] text-[#57534E] inline">Software: </dt>
                        <dd className="font-semibold text-[#1C1917] inline">
                          {result.fichaTecnica.digital.softwareRecomendado}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[#57534E] inline">Perfil de Cor: </dt>
                        <dd className="font-mono font-semibold text-[#854D0E] inline">
                          {result.fichaTecnica.digital.perfilCor}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[#57534E] block">Dimensões (px):</dt>
                        <dd className="mt-0.5 space-y-0.5">
                          {result.fichaTecnica.digital.dimensoesPx.map((dim, idx) => (
                            <div
                              key={`${dim}-${idx}`}
                              className="font-mono text-[11px] font-semibold text-[#1C1917]"
                            >
                              · {dim}
                            </div>
                          ))}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[#57534E] inline">Margem de Segurança: </dt>
                        <dd className="text-[#1C1917] inline">
                          {result.fichaTecnica.digital.margemSeguranca}
                        </dd>
                      </div>
                    </dl>
                    {result.fichaTecnica.digital.observacoes && (
                      <p className="text-[11px] text-[#57534E] leading-relaxed pt-1 border-t border-[#E7E5E4]">
                        {result.fichaTecnica.digital.observacoes}
                      </p>
                    )}
                  </div>
                </div>
              </section>

              {/* Cartão 3: Conceito Visual e Prompts para Adobe Firefly */}
              <section className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-4">
                <div className="border-b border-[#E7E5E4] pb-3">
                  <h3 className="text-sm font-semibold text-[#1C1917] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#854D0E] shrink-0" strokeWidth={1.75} />
                    <span>3. Conceito Visual e Prompts para Adobe Firefly</span>
                  </h3>
                </div>

                <div className="p-3.5 rounded-lg bg-[#F8F7F6]/70 border border-[#E7E5E4] space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#4C1D24]">
                    Direção de Arte Institucional
                  </span>
                  <p className="text-xs text-[#1C1917] leading-relaxed">
                    {result.conceitoVisual.direcaoArte}
                  </p>
                </div>

                <div className="space-y-2.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E] block">
                    Prompts Prontos em Inglês (Photoshop Generative Fill / Illustrator Text to Vector)
                  </span>

                  {result.conceitoVisual.promptsFirefly.map((promptText, idx) => {
                    const key = `firefly_${idx}`;
                    const isCopied = copiedKey === key;
                    return (
                      <div
                        key={key}
                        className="p-3 rounded-lg border border-[#E7E5E4] bg-white space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#854D0E]">
                            Prompt Firefly #{idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyField(key, promptText)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#E7E5E4] bg-[#F8F7F6] hover:bg-white text-[11px] font-medium text-[#1C1917] transition-colors cursor-pointer"
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3 h-3 text-[#854D0E]" strokeWidth={1.75} />
                                <span>Copiado</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3 text-[#57534E]" strokeWidth={1.75} />
                                <span>Copiar Prompt</span>
                              </>
                            )}
                          </button>
                        </div>
                        <p className="text-xs font-mono text-[#1C1917] leading-relaxed select-text">
                          {promptText}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-[#E7E5E4] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-[#57534E]">
                    Referências ({result.conceitoVisual.searchKeywords}):
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={behanceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-[#F8F7F6] text-[#4C1D24] border border-[#E7E5E4] hover:border-[#854D0E] transition-colors"
                    >
                      <span>Buscar no Behance</span>
                      <ExternalLink className="w-3 h-3 text-[#854D0E]" strokeWidth={1.75} />
                    </a>

                    <a
                      href={adobeStockUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-[#F8F7F6] text-[#4C1D24] border border-[#E7E5E4] hover:border-[#854D0E] transition-colors"
                    >
                      <span>Buscar no Adobe Stock</span>
                      <ExternalLink className="w-3 h-3 text-[#854D0E]" strokeWidth={1.75} />
                    </a>
                  </div>
                </div>
              </section>

              {/* Cartão 4: Checklist da Régua de Assinaturas (Logos) */}
              <section className="bg-white rounded-xl border border-[#E7E5E4] p-5 space-y-4">
                <div className="border-b border-[#E7E5E4] pb-3">
                  <h3 className="text-sm font-semibold text-[#1C1917] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#4C1D24] shrink-0" strokeWidth={1.75} />
                    <span>4. Checklist da Régua de Assinaturas (Logos)</span>
                  </h3>
                </div>

                <div className="space-y-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E] block">
                    Marcas Institucionais Obrigatórias
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {result.reguaLogos.marcasObrigatorias.map((marca) => {
                      const checked = Boolean(checkedLogos[marca]);
                      return (
                        <button
                          key={marca}
                          type="button"
                          onClick={() =>
                            setCheckedLogos((prev) => ({
                              ...prev,
                              [marca]: !prev[marca],
                            }))
                          }
                          className={`px-3 py-2 rounded-lg border text-left text-xs flex items-center gap-2 transition-colors cursor-pointer ${
                            checked
                              ? 'bg-[#FBF7EE] border-[#854D0E] text-[#1C1917] font-semibold'
                              : 'bg-[#F8F7F6]/60 border-[#E7E5E4] text-[#1C1917] hover:border-[#854D0E]/50'
                          }`}
                        >
                          {checked ? (
                            <CheckSquare
                              className="w-4 h-4 text-[#854D0E] shrink-0"
                              strokeWidth={1.75}
                            />
                          ) : (
                            <Square
                              className="w-4 h-4 text-[#57534E] shrink-0"
                              strokeWidth={1.75}
                            />
                          )}
                          <span className="leading-snug">{marca}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Alerta Dinâmico de Parceiros */}
                {result.reguaLogos.possuiParceiros ||
                result.reguaLogos.parceirosDetectados.length > 0 ? (
                  <div className="p-3.5 rounded-lg border border-[#991B1B]/40 bg-red-50/70 space-y-2">
                    <div className="flex items-start gap-2">
                      <AlertTriangle
                        className="w-4 h-4 text-[#991B1B] shrink-0 mt-0.5"
                        strokeWidth={1.75}
                      />
                      <div className="space-y-1 min-w-0">
                        <p className="text-xs font-semibold text-[#991B1B]">
                          Alerta Dinâmico de Parceiros e Hierarquia de Brasões
                        </p>
                        {result.reguaLogos.parceirosDetectados.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {result.reguaLogos.parceirosDetectados.map((p, idx) => (
                              <span
                                key={`${p}-${idx}`}
                                className="px-2 py-0.5 rounded bg-white border border-[#991B1B]/30 text-[11px] font-semibold text-[#991B1B]"
                              >
                                {p}
                              </span>
                            ))}
                          </div>
                        )}
                        <p className="text-xs text-[#1C1917] leading-relaxed">
                          {result.reguaLogos.alertaParceiros}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-lg border border-[#854D0E]/30 bg-[#FBF7EE]/60 text-xs text-[#57534E]">
                    {result.reguaLogos.alertaParceiros}
                  </div>
                )}

                <p className="text-[11px] text-[#57534E] leading-relaxed">
                  {result.reguaLogos.lembreteHierarquia}
                </p>
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
