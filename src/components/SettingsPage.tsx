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
  GeminiModelSelection,
  Goal2027,
  PlanningRegistros2027,
  SupportRecord,
  PendingRequestItem,
  UserSession,
} from '../types';
import { isAdminOrMaster } from '../utils/authUtils';
import { DEFAULT_KNOWLEDGE_BASE } from '../constants/defaultKnowledgeBase';
import { DEFAULT_GOALS_2027 } from '../constants/defaultPlanning2027';
import {
  exportFullBackupJson,
  importFullBackupJson,
  saveDraftHistory,
} from '../services/storageService';
import { GEMINI_MODEL_OPTIONS } from '../services/geminiService';
import { GOOGLE_APPS_SCRIPT_TEMPLATE, DEFAULT_GAS_URL } from '../services/sheetsSyncService';

interface SettingsPageProps {
  currentUser: UserSession;
  knowledgeBase: KnowledgeBase;
  draftHistory: DraftHistoryItem[];
  goals2027: Goal2027[];
  registros2027: PlanningRegistros2027;
  apontamentos?: SupportRecord[];
  solicitacoes?: PendingRequestItem[];
  solicitacoesArquivadas?: PendingRequestItem[];
  serverHasEnvKey: boolean;
  isSyncingSheets: boolean;
  isCloudLoaded: boolean;
  onUpdateKnowledgeBase: (kb: KnowledgeBase) => void;
  onUpdateHistory: (items: DraftHistoryItem[]) => void;
  onUpdateGoals2027: (goals: Goal2027[]) => void;
  onUpdateRegistros2027: (reg: PlanningRegistros2027) => void;
  onUpdateApontamentos?: (items: SupportRecord[]) => void;
  onUpdateSolicitacoes?: (items: PendingRequestItem[]) => void;
  onUpdateSolicitacoesArquivadas?: (items: PendingRequestItem[]) => void;
  onPushAllToSheets: () => Promise<void>;
  onPullAllFromSheets: () => Promise<void>;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  currentUser,
  knowledgeBase,
  draftHistory,
  goals2027,
  registros2027,
  apontamentos,
  solicitacoes,
  solicitacoesArquivadas,
  serverHasEnvKey,
  isSyncingSheets,
  isCloudLoaded,
  onUpdateKnowledgeBase,
  onUpdateHistory,
  onUpdateGoals2027,
  onUpdateRegistros2027,
  onUpdateApontamentos,
  onUpdateSolicitacoes,
  onUpdateSolicitacoesArquivadas,
  onPushAllToSheets,
  onPullAllFromSheets,
}) => {
  const [showGeminiKey, setShowGeminiKey] = useState(false);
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
    exportFullBackupJson(
      knowledgeBase,
      draftHistory,
      goals2027,
      registros2027,
      apontamentos,
      solicitacoes,
      solicitacoesArquivadas
    );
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
      if (imported.solicitacoes && onUpdateSolicitacoes) {
        onUpdateSolicitacoes(imported.solicitacoes);
      }
      if (imported.solicitacoesArquivadas && onUpdateSolicitacoesArquivadas) {
        onUpdateSolicitacoesArquivadas(imported.solicitacoesArquivadas);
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
      organograma_crsc: knowledgeBase.organograma_crsc,
      autoridades_crsc: knowledgeBase.autoridades_crsc,
      autoridades_oficial: knowledgeBase.autoridades_oficial,
      authoritiesCRSC: knowledgeBase.authoritiesCRSC,
      authoritiesOfficial: knowledgeBase.authoritiesOfficial,
      gemini_key: knowledgeBase.gemini_key,
      defaultEditorialModel: knowledgeBase.defaultEditorialModel,
      defaultAdminModel: knowledgeBase.defaultAdminModel,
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
              <span className="font-mono text-[#1C1917]">Metas_2027</span>,{' '}
              <span className="font-mono text-[#1C1917]">Registros_2027</span>,{' '}
              <span className="font-mono text-[#1C1917]">Solicitacoes_Pendentes</span> e{' '}
              <span className="font-mono text-[#1C1917]">Solicitacoes_Arquivadas</span> na planilha compartilhada da Ecom.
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
            disabled={!isCloudLoaded || isSyncingSheets || !(knowledgeBase.appsScriptUrl?.trim() || DEFAULT_GAS_URL)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors disabled:opacity-45 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isSyncingSheets ? 'animate-spin' : ''}`}
              strokeWidth={1.75}
            />
            <span>
              {!isCloudLoaded
                ? 'Aguardando leitura inicial da nuvem...'
                : 'Forçar Sincronização para Planilha'}
            </span>
          </button>

          <button
            type="button"
            onClick={handlePullSheets}
            disabled={isSyncingSheets || !(knowledgeBase.appsScriptUrl?.trim() || DEFAULT_GAS_URL)}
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

      {/* Section 2: Google Gemini (Chave e Modelos Padrão) */}
      <section className="bg-white rounded-xl border border-[#E7E5E4] p-6 space-y-6">
        <div className="border-b border-[#E7E5E4] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#1C1917] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#4C1D24]" strokeWidth={1.75} />
              <span>Google Gemini · Chave da API e Modelos Padrão</span>
            </h2>
            <p className="text-xs text-[#57534E] mt-1">
              Operação exclusiva via Google Gemini. A chave{' '}
              <span className="font-mono text-[#1C1917]">gemini_key</span> e os modelos padrão ficam salvos localmente e sincronizados na aba{' '}
              <span className="font-mono text-[#1C1917]">Configuracoes</span> do Google Sheets.
            </p>
          </div>
          <span className="text-xs text-[#57534E] whitespace-nowrap">Salvamento automático</span>
        </div>

        {/* Google Gemini API Key */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="gemini-key-input" className="text-sm font-semibold text-[#1C1917]">
              Chave da API Google Gemini (Padrão AQ.Ab8... ou AIza...)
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
              value={knowledgeBase.gemini_key || ''}
              onChange={(e) =>
                onUpdateKnowledgeBase({ ...knowledgeBase, gemini_key: e.target.value })
              }
              placeholder={
                serverHasEnvKey
                  ? 'AQ.Ab8... ou AIzaSy... (opcional neste ambiente)'
                  : 'Cole sua chave do Google Gemini (AQ.Ab8... ou AIzaSy...)'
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
        </div>

        {/* Default Gemini Model Selectors per Module */}
        <div className="pt-4 border-t border-[#E7E5E4] grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="p-4 rounded-lg bg-[#F8F7F6] border border-[#E7E5E4] space-y-2.5">
            <label
              htmlFor="default-editorial-model-select"
              className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5"
            >
              <Cpu className="w-3.5 h-3.5 text-[#4C1D24] shrink-0" strokeWidth={1.75} />
              <span>Modelo Padrão — Módulo 1 (Produção Editorial)</span>
            </label>
            <select
              id="default-editorial-model-select"
              value={knowledgeBase.defaultEditorialModel || 'gemini-3.5-flash-lite'}
              onChange={(e) =>
                onUpdateKnowledgeBase({
                  ...knowledgeBase,
                  defaultEditorialModel: e.target.value as GeminiModelSelection,
                })
              }
              className="w-full p-2.5 text-xs font-medium text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
            >
              {GEMINI_MODEL_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.id === 'auto' ? opt.label : `${opt.label} — ${opt.description}`}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[#57534E] leading-relaxed">
              Padrão global definido em{' '}
              <span className="font-mono text-[#1C1917]">Gemini 3.5 Flash-Lite</span>, com fallback automático em caso de indisponibilidade ou limite (400, 403, 404, 429, 503): 3.5 Flash-Lite &rarr; 3.8 Flash &rarr; 4 Hydrogen.
            </p>
          </div>

          <div className="p-4 rounded-lg bg-[#F8F7F6] border border-[#E7E5E4] space-y-2.5">
            <label
              htmlFor="default-admin-model-select"
              className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5"
            >
              <Cpu className="w-3.5 h-3.5 text-[#854D0E] shrink-0" strokeWidth={1.75} />
              <span>Modelo Padrão — Módulo 2 (Relatórios e Diário Rápido)</span>
            </label>
            <select
              id="default-admin-model-select"
              value={knowledgeBase.defaultAdminModel || 'gemini-3.5-flash-lite'}
              onChange={(e) =>
                onUpdateKnowledgeBase({
                  ...knowledgeBase,
                  defaultAdminModel: e.target.value as GeminiModelSelection,
                })
              }
              className="w-full p-2.5 text-xs font-medium text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
            >
              {GEMINI_MODEL_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.id === 'auto' ? opt.label : `${opt.label} — ${opt.description}`}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[#57534E] leading-relaxed">
              Inicia por padrão no modelo mais ágil e econômico:{' '}
              <span className="font-mono text-[#1C1917]">Gemini 3.5 Flash-Lite</span> &rarr; 3.8 Flash &rarr; 4 Hydrogen.
            </p>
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

        {isAdminOrMaster(currentUser.perfil) && (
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
        )}
      </section>
    </div>
  );
};
