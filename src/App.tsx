/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Menu } from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { ProductionPage } from './components/ProductionPage';
import { KnowledgeBasePage } from './components/KnowledgeBasePage';
import { HistoryPage } from './components/HistoryPage';
import { PlanningDashboardPage } from './components/PlanningDashboardPage';
import { PlanningGoalsPage } from './components/PlanningGoalsPage';
import { PlanningRegisterPage, RegisterTab } from './components/PlanningRegisterPage';
import { PlanningReportsPage } from './components/PlanningReportsPage';
import { SettingsPage } from './components/SettingsPage';
import { RegisterDeliveryModal } from './components/RegisterDeliveryModal';
import {
  NavPage,
  FormatType,
  KnowledgeBase,
  DraftHistoryItem,
  AIProvider,
  CloudSyncStatus,
  Goal2027,
  PlanningRegistros2027,
  ActivityRecord2027,
  QuickDiaryItem2027,
  ExtraordinaryDemand2027,
} from './types';
import {
  loadKnowledgeBase,
  saveKnowledgeBase,
  mergeKnowledgeBaseWithDefaults,
  loadDraftHistory,
  addDraftToHistory,
  removeDraftFromHistory,
  loadGoals2027,
  saveGoals2027,
  loadRegistros2027,
  saveRegistros2027,
} from './services/storageService';
import { checkServerStatus, ServerStatus } from './services/geminiService';
import {
  pullAllFromSheets,
  pushAllToSheets,
} from './services/sheetsSyncService';

const EMPTY_CONTENTS: Record<FormatType, string> = {
  noticia: '',
  release: '',
  cerimonial: '',
};

function inferDefaultGoalAndAction(formatType: FormatType, title: string): {
  goalId: string;
  actionId: string;
} {
  const lower = title.toLowerCase();
  if (formatType === 'cerimonial') {
    if (lower.includes('jornada') || lower.includes('mutirão') || lower.includes('mutirao')) {
      return { goalId: 'meta_04', actionId: 'm04_a02' };
    }
    return { goalId: 'meta_05', actionId: 'm05_a05' };
  }
  if (formatType === 'release') {
    if (lower.includes('inaugura') || lower.includes('procap') || lower.includes('oficina')) {
      return { goalId: 'meta_05', actionId: 'm05_a04' };
    }
    return { goalId: 'meta_01', actionId: 'm01_a01' };
  }
  // Notícia
  if (lower.includes('inaugura') || lower.includes('procap')) {
    return { goalId: 'meta_05', actionId: 'm05_a07' };
  }
  if (lower.includes('jornada') || lower.includes('mutirão') || lower.includes('mutirao')) {
    return { goalId: 'meta_04', actionId: 'm04_a06' };
  }
  return { goalId: 'meta_01', actionId: 'm01_a01' };
}

export default function App() {
  const [activePage, setActivePage] = useState<NavPage>('production');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [focusedGoalId, setFocusedGoalId] = useState<string | null>(null);
  const [requestedRegisterTab, setRequestedRegisterTab] = useState<RegisterTab | undefined>(
    undefined
  );

  const [knowledgeBase, setKnowledgeBase] = useState<KnowledgeBase>(loadKnowledgeBase);
  const [draftHistory, setDraftHistory] = useState<DraftHistoryItem[]>(loadDraftHistory);
  const [goals2027, setGoals2027] = useState<Goal2027[]>(loadGoals2027);
  const [registros2027, setRegistros2027] =
    useState<PlanningRegistros2027>(loadRegistros2027);
  const [isSyncingSheets, setIsSyncingSheets] = useState<boolean>(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>(() => {
    const initialKb = loadKnowledgeBase();
    return initialKb.appsScriptUrl?.trim().startsWith('https://')
      ? 'synced'
      : 'unconfigured';
  });
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);

  const latestDataRef = useRef({ knowledgeBase, goals2027, registros2027 });
  latestDataRef.current = { knowledgeBase, goals2027, registros2027 };
  const autoSyncTimerRef = useRef<number | null>(null);
  const syncSeqRef = useRef<number>(0);

  const [serverStatus, setServerStatus] = useState<ServerStatus>({
    online: false,
    hasEnvKey: false,
    mode: 'static',
  });

  // Lifted multi-format editor state
  const [selectedFormats, setSelectedFormats] = useState<FormatType[]>(['noticia']);
  const [activeEditorFormat, setActiveEditorFormat] = useState<FormatType>('noticia');
  const [editorContents, setEditorContents] = useState<Record<FormatType, string>>(EMPTY_CONTENTS);
  const [editorMeta, setEditorMeta] = useState<
    Partial<Record<FormatType, { providerUsed?: AIProvider; modelUsed?: string }>>
  >({});

  // Register Delivery Modal state
  const [deliveryModalState, setDeliveryModalState] = useState<{
    isOpen: boolean;
    initialGoalId?: string;
    initialActionId?: string;
    initialTitle?: string;
    initialContentType?: FormatType | 'outro';
    initialObservations?: string;
  }>({ isOpen: false });

  useEffect(() => {
    checkServerStatus().then((status) => {
      setServerStatus(status);
    });
  }, []);

  useEffect(() => {
    return () => {
      if (autoSyncTimerRef.current !== null) {
        window.clearTimeout(autoSyncTimerRef.current);
      }
    };
  }, []);

  const performCloudPush = useCallback(async (seqAtDispatch?: number) => {
    const snapshot = latestDataRef.current;
    const url = snapshot.knowledgeBase.appsScriptUrl?.trim() || '';
    if (!url || !url.startsWith('https://')) {
      setCloudSyncStatus('unconfigured');
      return;
    }

    setIsSyncingSheets(true);
    setCloudSyncStatus('syncing');
    setCloudSyncError(null);

    try {
      await pushAllToSheets(url, {
        knowledgeBase: snapshot.knowledgeBase,
        goals2027: snapshot.goals2027,
        registros2027: snapshot.registros2027,
      });
      const syncedAt = new Date().toISOString();
      setKnowledgeBase((prev) => {
        const next = { ...prev, lastSyncAt: syncedAt };
        saveKnowledgeBase(next);
        return next;
      });
      if (seqAtDispatch === undefined || syncSeqRef.current === seqAtDispatch) {
        setCloudSyncStatus('synced');
      }
    } catch (err: any) {
      if (seqAtDispatch === undefined || syncSeqRef.current === seqAtDispatch) {
        setCloudSyncStatus('error');
        setCloudSyncError(err?.message || 'Erro ao sincronizar na nuvem.');
      }
      throw err;
    } finally {
      setIsSyncingSheets(false);
    }
  }, []);

  const scheduleAutoSync = useCallback(
    (overrideAppsScriptUrl?: string) => {
      if (autoSyncTimerRef.current !== null) {
        window.clearTimeout(autoSyncTimerRef.current);
      }

      const targetUrl = (
        overrideAppsScriptUrl !== undefined
          ? overrideAppsScriptUrl
          : latestDataRef.current.knowledgeBase.appsScriptUrl || ''
      ).trim();

      if (!targetUrl || !targetUrl.startsWith('https://')) {
        setCloudSyncStatus('unconfigured');
        setCloudSyncError(null);
        return;
      }

      syncSeqRef.current += 1;
      const currentSeq = syncSeqRef.current;
      setCloudSyncStatus('syncing');
      setCloudSyncError(null);

      autoSyncTimerRef.current = window.setTimeout(() => {
        autoSyncTimerRef.current = null;
        performCloudPush(currentSeq).catch(() => {
          // Error state already captured in performCloudPush
        });
      }, 1500);
    },
    [performCloudPush]
  );

  const handleUpdateKnowledgeBase = (updatedKb: KnowledgeBase) => {
    setKnowledgeBase(updatedKb);
    saveKnowledgeBase(updatedKb);
    latestDataRef.current = { ...latestDataRef.current, knowledgeBase: updatedKb };
    scheduleAutoSync(updatedKb.appsScriptUrl);
  };

  const handleUpdateGoals2027 = (updatedGoals: Goal2027[]) => {
    setGoals2027(updatedGoals);
    saveGoals2027(updatedGoals);
    latestDataRef.current = { ...latestDataRef.current, goals2027: updatedGoals };
    scheduleAutoSync();
  };

  const handleUpdateRegistros2027 = (updatedRegistros: PlanningRegistros2027) => {
    setRegistros2027(updatedRegistros);
    saveRegistros2027(updatedRegistros);
    latestDataRef.current = { ...latestDataRef.current, registros2027: updatedRegistros };
    scheduleAutoSync();
  };

  // Activity & Goal linkage handlers
  const handleAddActivityRecord = (record: ActivityRecord2027) => {
    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      activities: [record, ...registros2027.activities],
    };
    const nextGoals = goals2027.map((g) => {
      if (g.id !== record.goalId) return g;
      return {
        ...g,
        actions: g.actions.map((a) => {
          if (a.id !== record.actionId) return a;
          const nextRealizado = Math.max(0, (a.realizadoAtual || 0) + record.quantity);
          let nextStatus = a.status;
          if (record.validationStatus === 'Aguardando Aprovação Imprensa SAP/Ascom PPESP') {
            if (nextStatus !== 'Concluída') nextStatus = 'Aguardando Aprovação SAP/PPESP';
          } else if (
            record.validationStatus === 'Publicado/Concluído' &&
            a.metaNumerica > 0 &&
            nextRealizado >= a.metaNumerica
          ) {
            nextStatus = 'Concluída';
          } else if (nextStatus === 'Não iniciada' || nextStatus === 'Aguardando Aprovação SAP/PPESP') {
            nextStatus = 'Em andamento';
          }
          return {
            ...a,
            realizadoAtual: nextRealizado,
            status: nextStatus,
          };
        }),
      };
    });

    setRegistros2027(nextRegistros);
    saveRegistros2027(nextRegistros);
    setGoals2027(nextGoals);
    saveGoals2027(nextGoals);
    latestDataRef.current = {
      ...latestDataRef.current,
      registros2027: nextRegistros,
      goals2027: nextGoals,
    };
    scheduleAutoSync();
  };

  const handleDeleteActivityRecord = (id: string) => {
    const target = registros2027.activities.find((a) => a.id === id);
    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      activities: registros2027.activities.filter((a) => a.id !== id),
    };
    setRegistros2027(nextRegistros);
    saveRegistros2027(nextRegistros);

    let nextGoals = goals2027;
    if (target) {
      nextGoals = goals2027.map((g) => {
        if (g.id !== target.goalId) return g;
        return {
          ...g,
          actions: g.actions.map((a) => {
            if (a.id !== target.actionId) return a;
            return {
              ...a,
              realizadoAtual: Math.max(0, (a.realizadoAtual || 0) - target.quantity),
            };
          }),
        };
      });
      setGoals2027(nextGoals);
      saveGoals2027(nextGoals);
    }

    latestDataRef.current = {
      ...latestDataRef.current,
      registros2027: nextRegistros,
      goals2027: nextGoals,
    };
    scheduleAutoSync();
  };

  const handleAddQuickDiary = (item: QuickDiaryItem2027) => {
    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      quickDiary: [item, ...registros2027.quickDiary],
    };
    handleUpdateRegistros2027(nextRegistros);
  };

  const handleDeleteQuickDiary = (id: string) => {
    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      quickDiary: registros2027.quickDiary.filter((d) => d.id !== id),
    };
    handleUpdateRegistros2027(nextRegistros);
  };

  const handleAddExtraordinaryDemand = (demand: ExtraordinaryDemand2027) => {
    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      extraordinaryDemands: [demand, ...registros2027.extraordinaryDemands],
    };
    handleUpdateRegistros2027(nextRegistros);
  };

  const handleDeleteExtraordinaryDemand = (id: string) => {
    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      extraordinaryDemands: registros2027.extraordinaryDemands.filter((d) => d.id !== id),
    };
    handleUpdateRegistros2027(nextRegistros);
  };

  // Manual / Force Google Sheets Sync Actions
  const handlePushAllToSheets = async () => {
    if (autoSyncTimerRef.current !== null) {
      window.clearTimeout(autoSyncTimerRef.current);
      autoSyncTimerRef.current = null;
    }
    syncSeqRef.current += 1;
    await performCloudPush(syncSeqRef.current);
  };

  const handlePullAllFromSheets = async () => {
    if (autoSyncTimerRef.current !== null) {
      window.clearTimeout(autoSyncTimerRef.current);
      autoSyncTimerRef.current = null;
    }
    const url = knowledgeBase.appsScriptUrl?.trim() || '';
    setIsSyncingSheets(true);
    setCloudSyncStatus('syncing');
    setCloudSyncError(null);
    try {
      const pulled = await pullAllFromSheets(url);
      if (pulled.knowledgeBase) {
        const merged = mergeKnowledgeBaseWithDefaults({
          ...pulled.knowledgeBase,
          appsScriptUrl: url,
          lastSyncAt: pulled.syncedAt || new Date().toISOString(),
        });
        setKnowledgeBase(merged);
        saveKnowledgeBase(merged);
      } else {
        const updated = {
          ...knowledgeBase,
          lastSyncAt: pulled.syncedAt || new Date().toISOString(),
        };
        setKnowledgeBase(updated);
        saveKnowledgeBase(updated);
      }
      if (pulled.goals2027 && pulled.goals2027.length > 0) {
        setGoals2027(pulled.goals2027);
        saveGoals2027(pulled.goals2027);
      }
      if (pulled.registros2027) {
        const nextReg: PlanningRegistros2027 = {
          activities: Array.isArray(pulled.registros2027.activities)
            ? pulled.registros2027.activities
            : [],
          quickDiary: Array.isArray(pulled.registros2027.quickDiary)
            ? pulled.registros2027.quickDiary
            : [],
          extraordinaryDemands: Array.isArray(pulled.registros2027.extraordinaryDemands)
            ? pulled.registros2027.extraordinaryDemands
            : [],
        };
        setRegistros2027(nextReg);
        saveRegistros2027(nextReg);
      }
      setCloudSyncStatus('synced');
    } catch (err: any) {
      setCloudSyncStatus('error');
      setCloudSyncError(err?.message || 'Erro ao carregar dados da planilha.');
      throw err;
    } finally {
      setIsSyncingSheets(false);
    }
  };

  const handleSyncConfigToSheets = async () => {
    await handlePushAllToSheets().catch(() => {});
  };

  const handleSyncGoalsToSheets = async () => {
    await handlePushAllToSheets().catch(() => {});
  };

  // History handlers
  const handleSaveToHistory = (params: {
    formatType: FormatType;
    content: string;
    sourceLabel?: string;
    providerUsed?: AIProvider;
    modelUsed?: string;
  }) => {
    const updated = addDraftToHistory(params);
    setDraftHistory(updated);
  };

  const handleDeleteDraft = (id: string) => {
    const updated = removeDraftFromHistory(id);
    setDraftHistory(updated);
  };

  const handleReopenDraft = (draft: DraftHistoryItem) => {
    setSelectedFormats((prev) =>
      prev.includes(draft.formatType) ? prev : [...prev, draft.formatType]
    );
    setActiveEditorFormat(draft.formatType);
    setEditorContents((prev) => ({
      ...prev,
      [draft.formatType]: draft.content,
    }));
    setEditorMeta((prev) => ({
      ...prev,
      [draft.formatType]: {
        providerUsed: draft.providerUsed,
        modelUsed: draft.modelUsed,
      },
    }));
    setActivePage('production');
  };

  const handleChangeEditorContent = (format: FormatType, text: string) => {
    setEditorContents((prev) => ({
      ...prev,
      [format]: text,
    }));
  };

  const handleSetEditorMetaForFormat = (
    format: FormatType,
    provider?: AIProvider,
    model?: string
  ) => {
    setEditorMeta((prev) => ({
      ...prev,
      [format]: provider ? { providerUsed: provider, modelUsed: model } : undefined,
    }));
  };

  const hasAnyAiConfigured = Boolean(
    knowledgeBase.apiKey?.trim() ||
      knowledgeBase.claudeApiKey?.trim() ||
      knowledgeBase.openaiApiKey?.trim() ||
      serverStatus.hasEnvKey
  );

  const hasAppsScriptConfigured = Boolean(knowledgeBase.appsScriptUrl?.trim());

  return (
    <div className="min-h-screen bg-[#F8F7F6] text-[#1C1917] font-sans selection:bg-[#4C1D24] selection:text-white flex">
      {/* Fixed Left Sidebar (2 Modules + Settings Footer) */}
      <Sidebar
        activePage={activePage}
        onSelectPage={(page) => {
          if (page !== 'planning_register') {
            setRequestedRegisterTab(undefined);
          }
          if (page !== 'planning_goals') {
            setFocusedGoalId(null);
          }
          setActivePage(page);
        }}
        historyCount={draftHistory.length}
        pendingDiaryCount={registros2027.quickDiary.length}
        hasAppsScriptConfigured={hasAppsScriptConfigured}
        hasAnyAiConfigured={hasAnyAiConfigured}
        cloudSyncStatus={cloudSyncStatus}
        cloudSyncError={cloudSyncError}
        lastSyncAt={knowledgeBase.lastSyncAt}
        onForceSync={() => {
          handlePushAllToSheets().catch(() => {});
        }}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Right Shell */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Clean Top Institutional Bar */}
        <header className="bg-white border-b border-[#E7E5E4] sticky top-0 z-30">
          <div className="px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-[#E7E5E4] text-[#1C1917] hover:bg-[#F8F7F6] cursor-pointer shrink-0"
                aria-label="Abrir menu lateral"
              >
                <Menu className="w-5 h-5" strokeWidth={1.75} />
              </button>

              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#1C1917] truncate">
                  estag.IA_ecom
                </h1>
                <p className="text-xs text-[#57534E] truncate">
                  Hub de Comunicação Institucional | Redação e Planejamento Estratégico da CRSC
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Active Page Content */}
        <main className="flex-1 px-4 sm:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {/* MÓDULO 1: PRODUÇÃO DE CONTEÚDOS */}
          {activePage === 'production' && (
            <ProductionPage
              knowledgeBase={knowledgeBase}
              serverHasEnvKey={serverStatus.hasEnvKey}
              selectedFormats={selectedFormats}
              onChangeSelectedFormats={setSelectedFormats}
              activeEditorFormat={activeEditorFormat}
              onChangeActiveEditorFormat={setActiveEditorFormat}
              editorContents={editorContents}
              onChangeEditorContent={handleChangeEditorContent}
              editorMeta={editorMeta}
              onSetEditorMeta={handleSetEditorMetaForFormat}
              onSaveToHistory={handleSaveToHistory}
              onGoToSettings={() => setActivePage('settings')}
              onRegisterInPlanning={({ title, formatType }) => {
                const inferred = inferDefaultGoalAndAction(formatType, title);
                setDeliveryModalState({
                  isOpen: true,
                  initialGoalId: inferred.goalId,
                  initialActionId: inferred.actionId,
                  initialTitle: title,
                  initialContentType: formatType,
                  initialObservations: `Peça produzida no estag.IA_ecom (${formatType.toUpperCase()}).`,
                });
              }}
            />
          )}

          {activePage === 'knowledge' && (
            <KnowledgeBasePage
              knowledgeBase={knowledgeBase}
              onUpdateKnowledgeBase={handleUpdateKnowledgeBase}
              hasAppsScriptUrl={hasAppsScriptConfigured}
              isSyncingSheets={isSyncingSheets}
              onSyncConfigToSheets={handleSyncConfigToSheets}
            />
          )}

          {activePage === 'history' && (
            <HistoryPage
              history={draftHistory}
              onReopenDraft={handleReopenDraft}
              onDeleteDraft={handleDeleteDraft}
              onGoToProduction={() => setActivePage('production')}
            />
          )}

          {/* MÓDULO 2: PLANEJAMENTO 2027 */}
          {activePage === 'planning_dashboard' && (
            <PlanningDashboardPage
              goals={goals2027}
              registros={registros2027}
              onQuickRegisterDelivery={(goalId, actionId, title) =>
                setDeliveryModalState({
                  isOpen: true,
                  initialGoalId: goalId,
                  initialActionId: actionId,
                  initialTitle: title || '',
                  initialContentType: 'outro',
                })
              }
              onOpenGoalInList={(goalId) => {
                setFocusedGoalId(goalId || null);
                setActivePage('planning_goals');
              }}
              onOpenExtraordinaryTab={() => {
                setRequestedRegisterTab('extraordinary');
                setActivePage('planning_register');
              }}
            />
          )}

          {activePage === 'planning_goals' && (
            <PlanningGoalsPage
              goals={goals2027}
              onUpdateGoals={handleUpdateGoals2027}
              onQuickRegisterDelivery={(goalId, actionId, title) =>
                setDeliveryModalState({
                  isOpen: true,
                  initialGoalId: goalId,
                  initialActionId: actionId,
                  initialTitle: title || '',
                  initialContentType: 'outro',
                })
              }
              hasAppsScriptUrl={hasAppsScriptConfigured}
              isSyncingSheets={isSyncingSheets}
              onSyncGoalsToSheets={handleSyncGoalsToSheets}
              focusedGoalId={focusedGoalId}
            />
          )}

          {activePage === 'planning_register' && (
            <PlanningRegisterPage
              goals={goals2027}
              registros={registros2027}
              knowledgeBase={knowledgeBase}
              serverHasEnvKey={serverStatus.hasEnvKey}
              requestedTab={requestedRegisterTab}
              onAddActivityRecord={handleAddActivityRecord}
              onDeleteActivityRecord={handleDeleteActivityRecord}
              onAddQuickDiary={handleAddQuickDiary}
              onDeleteQuickDiary={handleDeleteQuickDiary}
              onAddExtraordinaryDemand={handleAddExtraordinaryDemand}
              onDeleteExtraordinaryDemand={handleDeleteExtraordinaryDemand}
            />
          )}

          {activePage === 'planning_reports' && (
            <PlanningReportsPage
              goals={goals2027}
              registros={registros2027}
              knowledgeBase={knowledgeBase}
              serverHasEnvKey={serverStatus.hasEnvKey}
            />
          )}

          {/* RODAPÉ: CONFIGURAÇÕES E SINCRONIZAÇÃO */}
          {activePage === 'settings' && (
            <SettingsPage
              knowledgeBase={knowledgeBase}
              draftHistory={draftHistory}
              goals2027={goals2027}
              registros2027={registros2027}
              serverHasEnvKey={serverStatus.hasEnvKey}
              isSyncingSheets={isSyncingSheets}
              onUpdateKnowledgeBase={handleUpdateKnowledgeBase}
              onUpdateHistory={setDraftHistory}
              onUpdateGoals2027={handleUpdateGoals2027}
              onUpdateRegistros2027={handleUpdateRegistros2027}
              onPushAllToSheets={handlePushAllToSheets}
              onPullAllFromSheets={handlePullAllFromSheets}
            />
          )}
        </main>
      </div>

      {/* Modal Shared Across Production & Planning */}
      <RegisterDeliveryModal
        isOpen={deliveryModalState.isOpen}
        onClose={() => setDeliveryModalState({ isOpen: false })}
        goals={goals2027}
        initialGoalId={deliveryModalState.initialGoalId}
        initialActionId={deliveryModalState.initialActionId}
        initialTitle={deliveryModalState.initialTitle}
        initialContentType={deliveryModalState.initialContentType}
        initialObservations={deliveryModalState.initialObservations}
        onSubmit={handleAddActivityRecord}
      />
    </div>
  );
}
