import React, { useRef, useState } from 'react';
import {
  KeyRound,
  Cpu,
  Download,
  Upload,
  RotateCcw,
  Check,
  AlertCircle,
  Eye,
  EyeOff,
  ArrowRightLeft,
  Sheet,
  RefreshCw,
  Copy,
  ChevronDown,
  ChevronUp,
  Calendar,
} from 'lucide-react';
import {
  KnowledgeBase,
  DraftHistoryItem,
  FallbackOrderPreset,
  Goal2027,
  PlanningRegistros2027,
  SupportRecord,
} from '../types';
import { DEFAULT_KNOWLEDGE_BASE } from '../constants/defaultKnowledgeBase';
import { DEFAULT_GOALS_2027 } from '../constants/defaultPlanning2027';
import {
  exportFullBackupJson,
  importFullBackupJson,
  saveDraftHistory,
} from '../services/storageService';
import { FALLBACK_ORDER_LABELS } from '../services/geminiService';
import { GOOGLE_APPS_SCRIPT_TEMPLATE, DEFAULT_GAS_URL } from '../services/sheetsSyncService';

interface SettingsPageProps {
  knowledgeBase: KnowledgeBase;
  draftHistory: DraftHistoryItem[];
  goals2027: Goal2027[];
  registros2027: PlanningRegistros2027;
  apontamentos?: SupportRecord[];
  serverHasEnvKey: boolean;
  isSyncingSheets: boolean;
  onUpdateKnowledgeBase: (kb: KnowledgeBase) => void;
  onUpdateHistory: (items: DraftHistoryItem[]) => void;
  onUpdateGoals2027: (goals: Goal2027[]) => void;
  onUpdateRegistros2027: (reg: PlanningRegistros2027) => void;
  onUpdateApontamentos?: (items: SupportRecord[]) => void;
  onPushAllToSheets: () => Promise<void>;
  onPullAllFromSheets: () => Promise<void>;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  knowledgeBase,
  draftHistory,
  goals2027,
  registros2027,
  apontamentos,
  serverHasEnvKey,
  isSyncingSheets,
  onUpdateKnowledgeBase,
  onUpdateHistory,
  onUpdateGoals2027,
  onUpdateRegistros2027,
  onUpdateApontamentos,
  onPushAllToSheets,
  onPullAllFromSheets,
}) => {
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [showClaudeKey, setShowClaudeKey] = useState(false);
  const [showOpenaiKey, setShowOpenaiKey] = useState(false);
  const [showScriptCode, setShowScriptCode] = useState(false);
  const [scriptCopied, setScriptCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmResetGoals, setConfirmResetGoals] = useState(false);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const notifyStatus = (type: 'success' | 'error', text: string) => {
    setStatusMessage({ type, text });
    setTimeout(() => {
      setStatusMessage(null);
    }, 4500);
  };

  const handlePushSheets = async () => {
    try {
      await onPushAllToSheets();
      notifyStatus(
        'success',
        'Abas Configuracoes, Metas_2027 e Registros_2027 sincronizadas para a planilha.'
      );
    } catch (err: any) {
      notifyStatus('error', err?.message || 'Erro ao enviar dados ao Google Sheets.');
    }
  };

  const handlePullSheets = async () => {
    try {
      await onPullAllFromSheets();
      notifyStatus(
        'success',
        'Dados carregados da planilha Google Sheets (Configuracoes, Metas_2027 e Registros_2027).'
      );
    } catch (err: any) {
      notifyStatus('error', err?.message || 'Erro ao baixar dados do Google Sheets.');
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_TEMPLATE);
      setScriptCopied(true);
      setTimeout(() => setScriptCopied(false), 2200);
    } catch {
      notifyStatus('error', 'Não foi possível copiar o script.');
    }
  };

  const handleExportBackup = () => {
    exportFullBackupJson(knowledgeBase, draftHistory, goals2027, registros2027, apontamentos);
    notifyStatus('success', 'Backup completo (.json) exportado com sucesso.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = await importFullBackupJson(file);
      onUpdateKnowledgeBase(imported.knowledgeBase);
      if (imported.draftHistory) {
        saveDraftHistory(imported.draftHistory);
        onUpdateHistory(imported.draftHistory);
      }
      if (imported.goals2027) {
        onUpdateGoals2027(imported.goals2027);
      }
      if (imported.registros2027) {
        onUpdateRegistros2027(imported.registros2027);
      }
      if (imported.apontamentos && onUpdateApontamentos) {
        onUpdateApontamentos(imported.apontamentos);
      }
      notifyStatus(
        'success',
        'Backup importado com sucesso. Regras, metas e registros atualizados.'
      );
    } catch (err: any) {
      notifyStatus('error', err?.message || 'Arquivo JSON inválido.');
    } finally {
      if (backupInputRef.current) {
        backupInputRef.current.value = '';
      }
    }
  };

  const handleResetDefaults = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    onUpdateKnowledgeBase({
      ...DEFAULT_KNOWLEDGE_BASE,
      apiKey: knowledgeBase.apiKey,
      selectedModel: knowledgeBase.selectedModel,
      claudeApiKey: knowledgeBase.claudeApiKey,
      claudeModel: knowledgeBase.claudeModel,
      openaiApiKey: knowledgeBase.openaiApiKey,
      openaiModel: knowledgeBase.openaiModel,
      fallbackOrder: knowledgeBase.fallbackOrder,
      appsScriptUrl: knowledgeBase.appsScriptUrl,
    });
    setConfirmReset(false);
    notifyStatus('success', 'Manuais, decretos e exemplos restaurados para o padrão CRSC.');
  };

  const handleResetGoalsDefaults = () => {
    if (!confirmResetGoals) {
      setConfirmResetGoals(true);
      return;
    }
    onUpdateGoals2027(DEFAULT_GOALS_2027);
    setConfirmResetGoals(false);
    notifyStatus('success', 'Estrutura das 10 Metas 2027 restaurada para o padrão inicial.');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Status Banner */}
      {statusMessage && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2.5 ${
            statusMessage.type === 'success'
              ? 'bg-white border-[#854D0E] text-[#1C1917]'
              : 'bg-red-50 border-red-300 text-[#991B1B]'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <Check className="w-4 h-4 text-[#854D0E] shrink-0" strokeWidth={1.75} />
          ) : (
            <AlertCircle className="w-4 h-4 text-[#991B1B] shrink-0" strokeWidth={1.75} />
          )}
          <span className="font-medium">{statusMessage.text}</span>
        </div>
      )}

      {/* Section 1: Google Sheets Sincronização (Apps Script) */}
      <section className="bg-white rounded-xl border border-[#E7E5E4] p-6 space-y-5">
        <div className="border-b border-[#E7E5E4] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#1C1917] flex items-center gap-2">
              <Sheet className="w-4 h-4 text-[#4C1D24]" strokeWidth={1.75} />
              <span>Sincronização Google Sheets (Apps Script)</span>
            </h2>
            <p className="text-xs text-[#57534E] mt-1">
              Sincronize as abas <span className="font-mono text-[#1C1917]">Configuracoes</span>,{' '}
              <span className="font-mono text-[#1C1917]">Metas_2027</span> e{' '}
              <span className="font-mono text-[#1C1917]">Registros_2027</span> na planilha compartilhada da Ecom.
            </p>
          </div>
          {knowledgeBase.lastSyncAt && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#57534E] whitespace-nowrap">
              <Calendar size={14} className="text-[#854D0E] shrink-0" strokeWidth={1.75} />
              <span>Última sinc.: {new Date(knowledgeBase.lastSyncAt).toLocaleString('pt-BR')}</span>
            </span>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="apps-script-url-input" className="text-xs font-semibold text-[#1C1917] block">
            URL do Google Apps Script (Web App)
          </label>
          <input
            id="apps-script-url-input"
            type="url"
            value={knowledgeBase.appsScriptUrl || ''}
            onChange={(e) =>
              onUpdateKnowledgeBase({ ...knowledgeBase, appsScriptUrl: e.target.value })
            }
            placeholder={DEFAULT_GAS_URL}
            className="w-full p-2.5 text-xs font-mono text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
          />
          <p className="text-[11px] text-[#57534E]">
            As alterações feitas no sistema são enviadas automaticamente para a planilha após 1,5 segundo de inatividade.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handlePushSheets}
            disabled={isSyncingSheets || !knowledgeBase.appsScriptUrl?.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors disabled:opacity-45 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isSyncingSheets ? 'animate-spin' : ''}`}
              strokeWidth={1.75}
            />
            <span>Forçar Sincronização para Planilha</span>
          </button>

          <button
            type="button"
            onClick={handlePullSheets}
            disabled={isSyncingSheets || !knowledgeBase.appsScriptUrl?.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-white hover:bg-[#F8F7F6] text-[#4C1D24] border border-[#854D0E] transition-colors disabled:opacity-45 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Carregar Dados da Planilha</span>
          </button>
        </div>

        {/* Collapsible Google Apps Script Snippet */}
        <div className="border border-[#E7E5E4] rounded-lg overflow-hidden">
          <button
            type="button"
            onClick={() => setShowScriptCode(!showScriptCode)}
            className="w-full px-3.5 py-2.5 bg-[#F8F7F6] flex items-center justify-between text-xs font-medium text-[#57534E] hover:text-[#1C1917] cursor-pointer"
          >
            <span>Código do Google Apps Script (para implantar na planilha)</span>
            {showScriptCode ? (
              <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.75} />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} />
            )}
          </button>
          {showScriptCode && (
            <div className="p-3.5 bg-white border-t border-[#E7E5E4] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] text-[#57534E]">
                  Na planilha, acesse Extensões &gt; Apps Script, cole o código abaixo e implante como App da Web.
                </p>
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#E7E5E4] text-xs font-medium text-[#1C1917] hover:bg-[#F8F7F6] cursor-pointer shrink-0"
                >
                  {scriptCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Copiar Código</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3 rounded-lg bg-[#F8F7F6] border border-[#E7E5E4] text-[11px] font-mono text-[#1C1917] overflow-x-auto max-h-56 leading-relaxed">
                {GOOGLE_APPS_SCRIPT_TEMPLATE}
              </pre>
            </div>
          )}
        </div>
      </section>

      {/* Section 2: Conexões de IA (Chaves Compartilhadas) */}
      <section className="bg-white rounded-xl border border-[#E7E5E4] p-6 space-y-6">
        <div className="border-b border-[#E7E5E4] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#1C1917] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#4C1D24]" strokeWidth={1.75} />
              <span>Conexões de IA e Chaves Compartilhadas</span>
            </h2>
            <p className="text-xs text-[#57534E] mt-1">
              Chaves salvas localmente no navegador e sincronizáveis na aba Configuracoes. Priorizamos a chave gratuita do Google Gemini.
            </p>
          </div>
          <span className="text-xs text-[#57534E] whitespace-nowrap">Salvamento automático</span>
        </div>

        {/* Fallback Order Selector */}
        <div className="p-4 rounded-lg bg-[#F8F7F6] border border-[#E7E5E4] space-y-2">
          <label
            htmlFor="fallback-order-select"
            className="text-xs font-semibold text-[#1C1917] flex items-center gap-2"
          >
            <ArrowRightLeft className="w-4 h-4 text-[#854D0E]" strokeWidth={1.75} />
            <span>Ordem de Prioridade e Fallback Automático</span>
          </label>
          <select
            id="fallback-order-select"
            value={knowledgeBase.fallbackOrder || 'smart_auto'}
            onChange={(e) =>
              onUpdateKnowledgeBase({
                ...knowledgeBase,
                fallbackOrder: e.target.value as FallbackOrderPreset,
                routingCustomized: true,
              })
            }
            className="w-full p-2.5 text-xs font-medium text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
          >
            {(Object.keys(FALLBACK_ORDER_LABELS) as FallbackOrderPreset[]).map((preset) => (
              <option key={preset} value={preset}>
                {FALLBACK_ORDER_LABELS[preset]}
              </option>
            ))}
          </select>
          <div className="text-[11px] text-[#57534E] space-y-0.5 pt-1 leading-relaxed">
            <p>
              <strong className="text-[#1C1917]">Fila 1 · Produção Editorial (Módulo 1):</strong>{' '}
              Claude &rarr; ChatGPT &rarr; Gemini
            </p>
            <p>
              <strong className="text-[#1C1917]">Fila 2 · Diário Rápido e Relatórios (Módulo 2):</strong>{' '}
              Gemini &rarr; ChatGPT &rarr; Claude
            </p>
          </div>
        </div>

        {/* Google Gemini */}
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="gemini-key-input" className="text-sm font-semibold text-[#1C1917]">
              Google Gemini (Chave Gratuita · Padrão AQ. / AIza)
            </label>
            <span className="text-xs text-[#57534E]">
              {serverHasEnvKey
                ? 'Chave do ambiente servidor disponível'
                : 'Cabeçalho x-goog-api-key direto no navegador'}
            </span>
          </div>

          <div className="flex gap-2">
            <input
              id="gemini-key-input"
              type={showGeminiKey ? 'text' : 'password'}
              value={knowledgeBase.apiKey || ''}
              onChange={(e) =>
                onUpdateKnowledgeBase({ ...knowledgeBase, apiKey: e.target.value })
              }
              placeholder={
                serverHasEnvKey
                  ? 'AQ.Ab8... ou AIzaSy... (opcional neste ambiente)'
                  : 'Cole sua chave do Google AI Studio (AQ.Ab8... ou AIzaSy...)'
              }
              className="flex-1 p-2.5 text-xs font-mono text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
            />
            <button
              type="button"
              onClick={() => setShowGeminiKey(!showGeminiKey)}
              className="px-3 rounded-lg border border-[#E7E5E4] text-[#57534E] hover:text-[#1C1917] bg-[#F8F7F6] cursor-pointer"
              aria-label={showGeminiKey ? 'Ocultar chave Gemini' : 'Mostrar chave Gemini'}
            >
              {showGeminiKey ? (
                <EyeOff className="w-4 h-4" strokeWidth={1.75} />
              ) : (
                <Eye className="w-4 h-4" strokeWidth={1.75} />
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-[#57534E] flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" strokeWidth={1.75} />
              Modelo Gemini:
            </span>
            <select
              value={knowledgeBase.selectedModel || 'gemini-2.5-flash'}
              onChange={(e) =>
                onUpdateKnowledgeBase({ ...knowledgeBase, selectedModel: e.target.value })
              }
              className="p-2 text-xs font-mono text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
            >
              <option value="gemini-2.5-flash">gemini-2.5-flash (Recomendado)</option>
              <option value="gemini-3.5-flash">gemini-3.5-flash</option>
              <option value="gemini-4-hydrogen">gemini-4-hydrogen</option>
            </select>
          </div>
        </div>

        {/* Claude & ChatGPT */}
        <div className="pt-4 border-t border-[#E7E5E4] grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label htmlFor="claude-key-input" className="text-xs font-semibold text-[#1C1917]">
                Claude · Anthropic (Opcional)
              </label>
              <span className="text-[11px] font-mono text-[#57534E]">api.anthropic.com</span>
            </div>
            <div className="flex gap-2">
              <input
                id="claude-key-input"
                type={showClaudeKey ? 'text' : 'password'}
                value={knowledgeBase.claudeApiKey || ''}
                onChange={(e) =>
                  onUpdateKnowledgeBase({ ...knowledgeBase, claudeApiKey: e.target.value })
                }
                placeholder="sk-ant-api03-..."
                className="flex-1 p-2.5 text-xs font-mono text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              />
              <button
                type="button"
                onClick={() => setShowClaudeKey(!showClaudeKey)}
                className="px-2.5 rounded-lg border border-[#E7E5E4] text-[#57534E] hover:text-[#1C1917] bg-[#F8F7F6] cursor-pointer"
                aria-label={showClaudeKey ? 'Ocultar chave Claude' : 'Mostrar chave Claude'}
              >
                {showClaudeKey ? (
                  <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                ) : (
                  <Eye className="w-4 h-4" strokeWidth={1.75} />
                )}
              </button>
            </div>
            <select
              value={knowledgeBase.claudeModel || 'claude-sonnet-4-20250514'}
              onChange={(e) =>
                onUpdateKnowledgeBase({ ...knowledgeBase, claudeModel: e.target.value })
              }
              className="w-full p-2 text-xs font-mono text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
            >
              <option value="claude-sonnet-4-20250514">claude-sonnet-4-20250514</option>
              <option value="claude-3-7-sonnet-20250219">claude-3-7-sonnet-20250219</option>
              <option value="claude-3-5-haiku-20241022">claude-3-5-haiku-20241022</option>
            </select>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label htmlFor="openai-key-input" className="text-xs font-semibold text-[#1C1917]">
                ChatGPT · OpenAI (Opcional)
              </label>
              <span className="text-[11px] font-mono text-[#57534E]">api.openai.com</span>
            </div>
            <div className="flex gap-2">
              <input
                id="openai-key-input"
                type={showOpenaiKey ? 'text' : 'password'}
                value={knowledgeBase.openaiApiKey || ''}
                onChange={(e) =>
                  onUpdateKnowledgeBase({ ...knowledgeBase, openaiApiKey: e.target.value })
                }
                placeholder="sk-proj-..."
                className="flex-1 p-2.5 text-xs font-mono text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              />
              <button
                type="button"
                onClick={() => setShowOpenaiKey(!showOpenaiKey)}
                className="px-2.5 rounded-lg border border-[#E7E5E4] text-[#57534E] hover:text-[#1C1917] bg-[#F8F7F6] cursor-pointer"
                aria-label={showOpenaiKey ? 'Ocultar chave OpenAI' : 'Mostrar chave OpenAI'}
              >
                {showOpenaiKey ? (
                  <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                ) : (
                  <Eye className="w-4 h-4" strokeWidth={1.75} />
                )}
              </button>
            </div>
            <select
              value={knowledgeBase.openaiModel || 'gpt-4o'}
              onChange={(e) =>
                onUpdateKnowledgeBase({ ...knowledgeBase, openaiModel: e.target.value })
              }
              className="w-full p-2 text-xs font-mono text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
            >
              <option value="gpt-4o">gpt-4o</option>
              <option value="gpt-4o-mini">gpt-4o-mini</option>
              <option value="gpt-4.1">gpt-4.1</option>
            </select>
          </div>
        </div>
      </section>

      {/* Section 3: Portabilidade de Dados (.json) */}
      <section className="bg-white rounded-xl border border-[#E7E5E4] p-6 space-y-5">
        <div className="border-b border-[#E7E5E4] pb-4">
          <h2 className="text-base font-semibold text-[#1C1917]">Portabilidade e Backup (.json)</h2>
          <p className="text-xs text-[#57534E] mt-1">
            Exporte ou importe todas as regras, exemplos, histórico de rascunhos, metas e registros do Planejamento 2027 em arquivo JSON.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" strokeWidth={1.75} />
            <span>Exportar Backup Completo (.json)</span>
          </button>

          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-white hover:bg-[#F8F7F6] text-[#4C1D24] border border-[#854D0E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4" strokeWidth={1.75} />
            <span>Importar Backup (.json)</span>
          </button>
          <input
            ref={backupInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>

        <div className="pt-4 border-t border-[#E7E5E4] flex flex-wrap items-center gap-3">
          {confirmReset ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#57534E]">Restaurar manuais padrão?</span>
              <button
                type="button"
                onClick={handleResetDefaults}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#991B1B] text-white hover:bg-red-800 cursor-pointer"
              >
                Confirmar
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#F8F7F6] text-[#57534E] border border-[#E7E5E4] cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[#57534E] hover:text-[#1C1917] border border-[#E7E5E4] hover:bg-[#F8F7F6] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Restaurar Manuais CRSC</span>
            </button>
          )}

          {confirmResetGoals ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#57534E]">Restaurar 10 Metas 2027?</span>
              <button
                type="button"
                onClick={handleResetGoalsDefaults}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#991B1B] text-white hover:bg-red-800 cursor-pointer"
              >
                Confirmar
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetGoals(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#F8F7F6] text-[#57534E] border border-[#E7E5E4] cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleResetGoalsDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[#57534E] hover:text-[#1C1917] border border-[#E7E5E4] hover:bg-[#F8F7F6] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Restaurar Estrutura Metas 2027</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
