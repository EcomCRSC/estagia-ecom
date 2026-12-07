/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Menu } from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { PendingRequestsPage } from './components/PendingRequestsPage';
import { ProductionPage, PrefillProductionRequest } from './components/ProductionPage';
import { DesignStudioPage, PrefillDesignRequest } from './components/DesignStudioPage';
import { KnowledgeBasePage } from './components/KnowledgeBasePage';
import { PlanningDashboardPage } from './components/PlanningDashboardPage';
import { PlanningGoalsPage } from './components/PlanningGoalsPage';
import { PlanningRegisterPage, RegisterTab } from './components/PlanningRegisterPage';
import { PlanningReportsPage } from './components/PlanningReportsPage';
import { SupportFeedbackPage } from './components/SupportFeedbackPage';
import { SettingsPage } from './components/SettingsPage';
import { RegisterDeliveryModal } from './components/RegisterDeliveryModal';
import {
  NavPage,
  FormatType,
  KnowledgeBase,
  DraftHistoryItem,
  CloudSyncStatus,
  Goal2027,
  GoalAction2027,
  PlanningRegistros2027,
  ActivityRecord2027,
  QuickDiaryItem2027,
  ExtraordinaryDemand2027,
  ValidationStatus,
  SupportRecord,
  SupportRecordStatus,
  PendingRequestItem,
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
  normalizeGoals2027,
  loadRegistros2027,
  saveRegistros2027,
  normalizeRegistros2027,
  loadApontamentos,
  saveApontamentos,
  normalizeApontamentos,
  loadSolicitacoes,
  saveSolicitacoes,
  loadSolicitacoesArquivadas,
  saveSolicitacoesArquivadas,
  normalizeSolicitacoes,
  getTodayBrDate,
} from './services/storageService';
import { extractMonthFromRecord } from './utils/dateUtils';
import { checkServerStatus, ServerStatus } from './services/geminiService';
import {
  DEFAULT_GAS_URL,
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
  const [activePage, setActivePage] = useState<NavPage>('pending_requests');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [focusedGoalId, setFocusedGoalId] = useState<string | null>(null);
  const [focusExtraordinarySection, setFocusExtraordinarySection] = useState<boolean>(false);
  const [requestedRegisterTab, setRequestedRegisterTab] = useState<RegisterTab | undefined>(
    undefined
  );
  const [prefillReportRequest, setPrefillReportRequest] = useState<{
    goalId: string;
    actionId: string;
    prefillTopics: string;
    timestamp: number;
  } | null>(null);
  const [prefillProductionRequest, setPrefillProductionRequest] =
    useState<PrefillProductionRequest | null>(null);
  const [prefillDesignRequest, setPrefillDesignRequest] =
    useState<PrefillDesignRequest | null>(null);

  const [knowledgeBase, setKnowledgeBase] = useState<KnowledgeBase>(loadKnowledgeBase);
  const [draftHistory, setDraftHistory] = useState<DraftHistoryItem[]>(loadDraftHistory);
  const [goals2027, setGoals2027] = useState<Goal2027[]>(loadGoals2027);
  const [registros2027, setRegistros2027] =
    useState<PlanningRegistros2027>(loadRegistros2027);
  const [apontamentos, setApontamentos] = useState<SupportRecord[]>(loadApontamentos);
  const [solicitacoes, setSolicitacoes] = useState<PendingRequestItem[]>(loadSolicitacoes);
  const [solicitacoesArquivadas, setSolicitacoesArquivadas] = useState<PendingRequestItem[]>(
    loadSolicitacoesArquivadas
  );
  const [isRefreshingSolicitacoes, setIsRefreshingSolicitacoes] = useState<boolean>(false);
  const [isSyncingSheets, setIsSyncingSheets] = useState<boolean>(false);
  const [isCloudLoaded, setIsCloudLoaded] = useState<boolean>(false);
  const isCloudLoadedRef = useRef<boolean>(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>(() => {
    const initialKb = loadKnowledgeBase();
    const url = (initialKb.appsScriptUrl?.trim() || DEFAULT_GAS_URL).trim();
    return url.startsWith('https://') ? 'syncing' : 'unconfigured';
  });
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);

  const latestDataRef = useRef({
    knowledgeBase,
    goals2027,
    registros2027,
    apontamentos,
    solicitacoes,
    solicitacoesArquivadas,
  });
  latestDataRef.current = {
    knowledgeBase,
    goals2027,
    registros2027,
    apontamentos,
    solicitacoes,
    solicitacoesArquivadas,
  };
  const autoSyncTimerRef = useRef<number | null>(null);
  const syncSeqRef = useRef<number>(0);
  const isSyncingSheetsRef = useRef<boolean>(false);
  isSyncingSheetsRef.current = isSyncingSheets;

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
    Partial<Record<FormatType, { modelUsed?: string }>>
  >({});
  const [cerimonialAuthoritiesText, setCerimonialAuthoritiesText] = useState<string>('');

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
    // Regra "Ler Antes de Salvar": proibição estrita de POST antes de concluir o GET inicial
    if (!isCloudLoadedRef.current) {
      return;
    }

    const snapshot = latestDataRef.current;
    const url = (snapshot.knowledgeBase.appsScriptUrl?.trim() || DEFAULT_GAS_URL).trim();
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
        apontamentos: snapshot.apontamentos,
        solicitacoes: snapshot.solicitacoes,
        solicitacoesArquivadas: snapshot.solicitacoesArquivadas,
      });
      const syncedAt = new Date().toISOString();
      setKnowledgeBase((prev) => {
        const next = { ...prev, lastSyncAt: syncedAt };
        saveKnowledgeBase(next);
        latestDataRef.current = { ...latestDataRef.current, knowledgeBase: next };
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
      // Proibição estrita: nunca disparar auto-sync (POST) enquanto isCloudLoaded for false
      if (!isCloudLoadedRef.current) {
        return;
      }

      if (autoSyncTimerRef.current !== null) {
        window.clearTimeout(autoSyncTimerRef.current);
      }

      const rawOverride =
        overrideAppsScriptUrl !== undefined
          ? overrideAppsScriptUrl.trim()
          : latestDataRef.current.knowledgeBase.appsScriptUrl?.trim() || '';
      const targetUrl = rawOverride || DEFAULT_GAS_URL;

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
        if (!isCloudLoadedRef.current) {
          return;
        }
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

  const handleUpdateApontamentos = (updatedApontamentos: SupportRecord[]) => {
    setApontamentos(updatedApontamentos);
    saveApontamentos(updatedApontamentos);
    latestDataRef.current = { ...latestDataRef.current, apontamentos: updatedApontamentos };
    scheduleAutoSync();
  };

  const handleAddSupportRecord = (record: SupportRecord) => {
    handleUpdateApontamentos([record, ...apontamentos]);
  };

  const handleUpdateSupportStatus = (id: string, status: SupportRecordStatus) => {
    const nowIso = new Date().toISOString();
    const updated = apontamentos.map((item) =>
      item.id === id ? { ...item, status, updatedAt: nowIso } : item
    );
    handleUpdateApontamentos(updated);
  };

  const handleDeleteSupportRecord = (id: string) => {
    handleUpdateApontamentos(apontamentos.filter((item) => item.id !== id));
  };

  const handleUpdateSolicitacoes = (updatedSolicitacoes: PendingRequestItem[]) => {
    const normalized = normalizeSolicitacoes(updatedSolicitacoes);
    setSolicitacoes(normalized);
    saveSolicitacoes(normalized);
    latestDataRef.current = { ...latestDataRef.current, solicitacoes: normalized };
    scheduleAutoSync();
  };

  const handleUpdateSolicitacoesArquivadas = (updatedArchived: PendingRequestItem[]) => {
    const normalized = normalizeSolicitacoes(updatedArchived);
    setSolicitacoesArquivadas(normalized);
    saveSolicitacoesArquivadas(normalized);
    latestDataRef.current = { ...latestDataRef.current, solicitacoesArquivadas: normalized };
    scheduleAutoSync();
  };

  const handleDeleteSolicitacao = (id: string) => {
    handleUpdateSolicitacoes(solicitacoes.filter((item) => item.id !== id));
  };

  const handleDeleteSolicitacaoArquivada = (id: string) => {
    handleUpdateSolicitacoesArquivadas(solicitacoesArquivadas.filter((item) => item.id !== id));
  };

  const handleArchiveSolicitacao = (id: string) => {
    const target = solicitacoes.find((item) => item.id === id);
    if (!target) return;

    const nextPending = normalizeSolicitacoes(solicitacoes.filter((item) => item.id !== id));
    const archivedItem: PendingRequestItem = {
      ...target,
      archivedAt: new Date().toISOString(),
    };
    const nextArchived = normalizeSolicitacoes([
      archivedItem,
      ...solicitacoesArquivadas.filter((item) => item.id !== id),
    ]);

    setSolicitacoes(nextPending);
    saveSolicitacoes(nextPending);
    setSolicitacoesArquivadas(nextArchived);
    saveSolicitacoesArquivadas(nextArchived);
    latestDataRef.current = {
      ...latestDataRef.current,
      solicitacoes: nextPending,
      solicitacoesArquivadas: nextArchived,
    };
    scheduleAutoSync();
  };

  const handleRestoreSolicitacao = (id: string) => {
    const target = solicitacoesArquivadas.find((item) => item.id === id);
    if (!target) return;

    const { archivedAt: _removedArchivedAt, ...restoredItem } = target;
    const nextArchived = solicitacoesArquivadas.filter((item) => item.id !== id);
    const nextPending = [
      restoredItem,
      ...solicitacoes.filter((item) => item.id !== id),
    ];

    setSolicitacoesArquivadas(nextArchived);
    saveSolicitacoesArquivadas(nextArchived);
    setSolicitacoes(nextPending);
    saveSolicitacoes(nextPending);
    latestDataRef.current = {
      ...latestDataRef.current,
      solicitacoes: nextPending,
      solicitacoesArquivadas: nextArchived,
    };
    scheduleAutoSync();
  };

  const applyCloudPayloadToState = useCallback(
    (pulled: Awaited<ReturnType<typeof pullAllFromSheets>>, activeUrl: string) => {
      if (pulled.knowledgeBase) {
        const merged = mergeKnowledgeBaseWithDefaults({
          ...pulled.knowledgeBase,
          appsScriptUrl: activeUrl,
          lastSyncAt: pulled.syncedAt || new Date().toISOString(),
        });
        setKnowledgeBase(merged);
        saveKnowledgeBase(merged);
        latestDataRef.current = { ...latestDataRef.current, knowledgeBase: merged };
      } else {
        const updated = mergeKnowledgeBaseWithDefaults({
          ...latestDataRef.current.knowledgeBase,
          appsScriptUrl: activeUrl,
          lastSyncAt: pulled.syncedAt || new Date().toISOString(),
        });
        setKnowledgeBase(updated);
        saveKnowledgeBase(updated);
        latestDataRef.current = { ...latestDataRef.current, knowledgeBase: updated };
      }

      if (pulled.goals2027 && pulled.goals2027.length > 0) {
        const normalizedGoals = normalizeGoals2027(pulled.goals2027);
        setGoals2027(normalizedGoals);
        saveGoals2027(normalizedGoals);
        latestDataRef.current = { ...latestDataRef.current, goals2027: normalizedGoals };
      }

      if (pulled.registros2027) {
        const nextReg = normalizeRegistros2027(pulled.registros2027);
        setRegistros2027(nextReg);
        saveRegistros2027(nextReg);
        latestDataRef.current = { ...latestDataRef.current, registros2027: nextReg };
      }

      if (pulled.apontamentos !== undefined) {
        const nextApont = normalizeApontamentos(pulled.apontamentos);
        setApontamentos(nextApont);
        saveApontamentos(nextApont);
        latestDataRef.current = { ...latestDataRef.current, apontamentos: nextApont };
      }

      if (pulled.solicitacoes !== undefined) {
        const nextSol = normalizeSolicitacoes(pulled.solicitacoes);
        setSolicitacoes(nextSol);
        saveSolicitacoes(nextSol);
        latestDataRef.current = { ...latestDataRef.current, solicitacoes: nextSol };
      }

      if (pulled.solicitacoesArquivadas !== undefined) {
        const nextArch = normalizeSolicitacoes(pulled.solicitacoesArquivadas);
        setSolicitacoesArquivadas(nextArch);
        saveSolicitacoesArquivadas(nextArch);
        latestDataRef.current = {
          ...latestDataRef.current,
          solicitacoesArquivadas: nextArch,
        };
      }
    },
    []
  );

  const loadInitialCloudData = useCallback(async () => {
    const url = (latestDataRef.current.knowledgeBase.appsScriptUrl?.trim() || DEFAULT_GAS_URL).trim();
    if (!url || !url.startsWith('https://')) {
      setCloudSyncStatus('unconfigured');
      return;
    }

    setIsSyncingSheets(true);
    setIsRefreshingSolicitacoes(true);
    setCloudSyncStatus('syncing');
    setCloudSyncError(null);

    try {
      const pulled = await pullAllFromSheets(url);
      applyCloudPayloadToState(pulled, url);
      isCloudLoadedRef.current = true;
      setIsCloudLoaded(true);
      setCloudSyncStatus('synced');
    } catch (err: any) {
      // Mantém isCloudLoaded = false para impedir qualquer sobrescrita (POST) na planilha
      setCloudSyncStatus('error');
      setCloudSyncError(
        err?.message ||
          'Falha ao carregar dados iniciais da planilha. Salvamento automático bloqueado por segurança.'
      );
    } finally {
      setIsSyncingSheets(false);
      setIsRefreshingSolicitacoes(false);
    }
  }, [applyCloudPayloadToState]);

  const handleRefreshSolicitacoesFromSheets = useCallback(async () => {
    // Só atualiza demandas pendentes após o carregamento inicial e sem mutação local pendente
    if (!isCloudLoadedRef.current || autoSyncTimerRef.current !== null || isSyncingSheetsRef.current) {
      return;
    }
    const url = (latestDataRef.current.knowledgeBase.appsScriptUrl?.trim() || DEFAULT_GAS_URL).trim();
    if (!url || !url.startsWith('https://')) {
      return;
    }
    const seqBefore = syncSeqRef.current;
    setIsRefreshingSolicitacoes(true);
    try {
      const pulled = await pullAllFromSheets(url);
      if (seqBefore === syncSeqRef.current && autoSyncTimerRef.current === null) {
        if (pulled.solicitacoes !== undefined) {
          const normalized = normalizeSolicitacoes(pulled.solicitacoes);
          setSolicitacoes(normalized);
          saveSolicitacoes(normalized);
          latestDataRef.current = { ...latestDataRef.current, solicitacoes: normalized };
        }
        if (pulled.solicitacoesArquivadas !== undefined) {
          const normalizedArch = normalizeSolicitacoes(pulled.solicitacoesArquivadas);
          setSolicitacoesArquivadas(normalizedArch);
          saveSolicitacoesArquivadas(normalizedArch);
          latestDataRef.current = {
            ...latestDataRef.current,
            solicitacoesArquivadas: normalizedArch,
          };
        }
      }
    } catch (err) {
      console.warn('Falha ao atualizar fila de solicitações pendentes do Google Sheets:', err);
    } finally {
      setIsRefreshingSolicitacoes(false);
    }
  }, []);

  useEffect(() => {
    loadInitialCloudData();
  }, [loadInitialCloudData]);

  // Activity & Goal linkage handlers
  const handleAddActivityRecord = (record: ActivityRecord2027) => {
    const nowIso = new Date().toISOString();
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
          if (record.validationStatus === 'Aguardando') {
            if (nextStatus !== 'Concluída') nextStatus = 'Aguardando';
          } else if (
            record.validationStatus === 'Publicado/Concluído' &&
            a.metaNumerica > 0 &&
            nextRealizado >= a.metaNumerica
          ) {
            nextStatus = 'Concluída';
          } else if (nextStatus === 'Não iniciada' || nextStatus === 'Aguardando') {
            nextStatus = 'Em andamento';
          }
          return {
            ...a,
            realizadoAtual: nextRealizado,
            status: nextStatus,
            lastActivityRegisteredAt: nowIso,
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

  const handleUpdateActivityRecord = (updated: ActivityRecord2027) => {
    const nowIso = new Date().toISOString();
    const oldRecord = registros2027.activities.find((a) => a.id === updated.id);
    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      activities: registros2027.activities.map((a) => (a.id === updated.id ? updated : a)),
    };

    const nextGoals = goals2027.map((g) => ({
      ...g,
      actions: g.actions.map((a) => {
        let delta = 0;
        let touched = false;

        if (oldRecord && oldRecord.goalId === g.id && oldRecord.actionId === a.id) {
          delta -= oldRecord.quantity || 0;
          touched = true;
        }
        if (updated.goalId === g.id && updated.actionId === a.id) {
          delta += updated.quantity || 0;
          touched = true;
        }
        if (!touched) return a;

        const nextRealizado = Math.max(0, (a.realizadoAtual || 0) + delta);
        let nextStatus = a.status;
        if (updated.goalId === g.id && updated.actionId === a.id) {
          if (updated.validationStatus === 'Aguardando' && nextStatus !== 'Concluída') {
            nextStatus = 'Aguardando';
          } else if (
            updated.validationStatus === 'Publicado/Concluído' &&
            a.metaNumerica > 0 &&
            nextRealizado >= a.metaNumerica
          ) {
            nextStatus = 'Concluída';
          }
        }
        return {
          ...a,
          realizadoAtual: nextRealizado,
          status: nextStatus,
          lastActivityRegisteredAt:
            updated.goalId === g.id && updated.actionId === a.id
              ? nowIso
              : a.lastActivityRegisteredAt,
        };
      }),
    }));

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

  const handleAddGoalAction = (goalId: string, action: GoalAction2027) => {
    const nextGoals = goals2027.map((g) => {
      if (g.id !== goalId) return g;
      return {
        ...g,
        actions: [...g.actions, action],
      };
    });
    handleUpdateGoals2027(nextGoals);
  };

  const handleAddQuickDiaryBatch = (items: QuickDiaryItem2027[]) => {
    if (items.length === 0) return;
    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      quickDiary: [...items, ...registros2027.quickDiary],
    };
    handleUpdateRegistros2027(nextRegistros);
  };

  const handleUpdateQuickDiaryItems = (updatedItems: QuickDiaryItem2027[]) => {
    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      quickDiary: updatedItems,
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

  const handleBatchClassifyDiaryItems = (params: {
    diaryIds: string[];
    goalId: string;
    actionId: string;
    unitOrLocation: string;
    dateOverride?: string;
    validationStatus: ValidationStatus;
    useItemSuggestions: boolean;
  }) => {
    const idSet = new Set(params.diaryIds);
    const selectedItems = registros2027.quickDiary.filter((d) => idSet.has(d.id));
    if (selectedItems.length === 0) return;

    const nowIso = new Date().toISOString();
    const incrementsByAction = new Map<string, { qty: number; status: ValidationStatus }>();
    const createdRecords: ActivityRecord2027[] = [];

    for (const item of selectedItems) {
      let targetGoalId = params.goalId;
      let targetActionId = params.actionId;

      if (params.useItemSuggestions && item.classifiedGoalId && item.classifiedActionId) {
        const sugGoal = goals2027.find((g) => g.id === item.classifiedGoalId);
        const sugAct = sugGoal?.actions.find((a) => a.id === item.classifiedActionId);
        if (sugGoal && sugAct) {
          targetGoalId = sugGoal.id;
          targetActionId = sugAct.id;
        }
      }

      const finalDate = params.dateOverride?.trim() || item.date?.trim() || getTodayBrDate();
      const record: ActivityRecord2027 = {
        id: `act_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        goalId: targetGoalId,
        actionId: targetActionId,
        title:
          item.description.length > 90
            ? `${item.description.slice(0, 87)}...`
            : item.description,
        unitOrLocation: params.unitOrLocation || 'CRSC / Ecom',
        date: finalDate,
        month: extractMonthFromRecord(finalDate, undefined, item.createdAt),
        quantity: 1,
        validationStatus: params.validationStatus,
        evidenceLink: '',
        observations: item.description,
        createdAt: nowIso,
      };
      createdRecords.push(record);

      const key = `${targetGoalId}::${targetActionId}`;
      const current = incrementsByAction.get(key);
      incrementsByAction.set(key, {
        qty: (current?.qty || 0) + 1,
        status: params.validationStatus,
      });
    }

    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      activities: [...createdRecords, ...registros2027.activities],
      quickDiary: registros2027.quickDiary.filter((d) => !idSet.has(d.id)),
    };

    const nextGoals = goals2027.map((g) => ({
      ...g,
      actions: g.actions.map((a) => {
        const inc = incrementsByAction.get(`${g.id}::${a.id}`);
        if (!inc) return a;
        const nextRealizado = Math.max(0, (a.realizadoAtual || 0) + inc.qty);
        let nextStatus = a.status;
        if (inc.status === 'Aguardando') {
          if (nextStatus !== 'Concluída') nextStatus = 'Aguardando';
        } else if (
          inc.status === 'Publicado/Concluído' &&
          a.metaNumerica > 0 &&
          nextRealizado >= a.metaNumerica
        ) {
          nextStatus = 'Concluída';
        } else if (nextStatus === 'Não iniciada' || nextStatus === 'Aguardando') {
          nextStatus = 'Em andamento';
        }
        return {
          ...a,
          realizadoAtual: nextRealizado,
          status: nextStatus,
          lastActivityRegisteredAt: nowIso,
        };
      }),
    }));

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

  const handleBatchMoveDiaryToExtraordinary = (diaryIds: string[]) => {
    const idSet = new Set(diaryIds);
    const selectedItems = registros2027.quickDiary.filter((d) => idSet.has(d.id));
    if (selectedItems.length === 0) return;

    const nowIso = new Date().toISOString();
    const newDemands: ExtraordinaryDemand2027[] = selectedItems.map((item) => {
      const finalDate = item.date?.trim() || getTodayBrDate();
      return {
        id: `ext_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        requester: 'Demanda não prevista (Diário Rápido)',
        origin: 'Outro',
        date: finalDate,
        month: extractMonthFromRecord(finalDate, undefined, item.createdAt),
        description: item.description,
        evidenceLink: '',
        createdAt: nowIso,
      };
    });

    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      quickDiary: registros2027.quickDiary.filter((d) => !idSet.has(d.id)),
      extraordinaryDemands: [...newDemands, ...registros2027.extraordinaryDemands],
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

  const handleUpdateExtraordinaryDemand = (updated: ExtraordinaryDemand2027) => {
    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      extraordinaryDemands: registros2027.extraordinaryDemands.map((d) =>
        d.id === updated.id ? updated : d
      ),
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

  const handleGenerateReportForDelivery = (params: {
    goalId: string;
    actionId: string;
    prefillTopics: string;
  }) => {
    setPrefillReportRequest({
      ...params,
      timestamp: Date.now(),
    });
    setActivePage('planning_reports');
  };

  // Manual / Force Google Sheets Sync Actions
  const handlePushAllToSheets = async () => {
    if (!isCloudLoadedRef.current) {
      throw new Error(
        'Aguarde ou conclua o carregamento inicial da planilha antes de enviar alterações.'
      );
    }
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
    const url = (knowledgeBase.appsScriptUrl?.trim() || DEFAULT_GAS_URL).trim();
    setIsSyncingSheets(true);
    setCloudSyncStatus('syncing');
    setCloudSyncError(null);
    try {
      const pulled = await pullAllFromSheets(url);
      applyCloudPayloadToState(pulled, url);
      isCloudLoadedRef.current = true;
      setIsCloudLoaded(true);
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
      [draft.formatType]: draft.modelUsed ? { modelUsed: draft.modelUsed } : undefined,
    }));
    setActivePage('production');
  };

  const handleChangeEditorContent = (format: FormatType, text: string) => {
    setEditorContents((prev) => ({
      ...prev,
      [format]: text,
    }));
  };

  const handleSetEditorMetaForFormat = (format: FormatType, model?: string) => {
    setEditorMeta((prev) => ({
      ...prev,
      [format]: model ? { modelUsed: model } : undefined,
    }));
  };

  const hasAnyAiConfigured = Boolean(
    knowledgeBase.gemini_key?.trim() || serverStatus.hasEnvKey
  );

  const hasAppsScriptConfigured = Boolean(
    knowledgeBase.appsScriptUrl?.trim() || DEFAULT_GAS_URL
  );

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
            setFocusExtraordinarySection(false);
          }
          if (page !== 'planning_reports') {
            setPrefillReportRequest(null);
          }
          if (page === 'pending_requests' && hasAppsScriptConfigured) {
            handleRefreshSolicitacoesFromSheets();
          }
          setActivePage(page);
          window.scrollTo(0, 0);
        }}
        pendingRequestsCount={solicitacoes.length}
        pendingDiaryCount={registros2027.quickDiary.length}
        pendingSupportCount={apontamentos.filter((a) => a.status !== 'Concluído').length}
        hasAppsScriptConfigured={hasAppsScriptConfigured}
        hasAnyAiConfigured={hasAnyAiConfigured}
        isCloudLoaded={isCloudLoaded}
        cloudSyncStatus={cloudSyncStatus}
        cloudSyncError={cloudSyncError}
        lastSyncAt={knowledgeBase.lastSyncAt}
        onForceSync={() => {
          handlePushAllToSheets().catch(() => {});
        }}
        onRetryCloudLoad={() => {
          loadInitialCloudData().catch(() => {});
        }}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Right Shell */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64 print:pl-0">
        {/* Clean Top Institutional Bar */}
        <header className="bg-white border-b border-[#E7E5E4] sticky top-0 z-30 print:hidden">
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
          {activePage === 'pending_requests' && (
            <PendingRequestsPage
              pendingRequests={solicitacoes}
              archivedRequests={solicitacoesArquivadas}
              hasAppsScriptUrl={hasAppsScriptConfigured}
              isRefreshingPendingRequests={isRefreshingSolicitacoes}
              onRefreshPendingRequests={handleRefreshSolicitacoesFromSheets}
              onArchivePendingRequest={handleArchiveSolicitacao}
              onRestoreArchivedRequest={handleRestoreSolicitacao}
              onDeletePendingRequest={handleDeleteSolicitacao}
              onDeleteArchivedRequest={handleDeleteSolicitacaoArquivada}
              onStartProductionText={(item, chosenFormats) => {
                const fullFormText = [
                  `SOLICITAÇÃO: ${item.subject}`,
                  `TIPO: ${item.type}`,
                  `RECEBIDO EM: ${item.dataRecebimento?.trim() || 'Data não informada'}`,
                  item.requester ? `SOLICITANTE: ${item.requester}` : '',
                  '',
                  item.content.trim(),
                ]
                  .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
                  .join('\n')
                  .trim();

                setSelectedFormats(chosenFormats);
                setActiveEditorFormat(chosenFormats[0]);
                setPrefillProductionRequest({
                  rawText: fullFormText,
                  subject: item.subject,
                  type: item.type,
                  formats: chosenFormats,
                  timestamp: Date.now(),
                });
                setActivePage('production');
                window.scrollTo(0, 0);
              }}
              onSendToDesign={(item) => {
                const fullBriefingText = [
                  `SOLICITAÇÃO: ${item.subject}`,
                  `TIPO: ${item.type}`,
                  `RECEBIDO EM: ${item.dataRecebimento?.trim() || 'Data não informada'}`,
                  item.requester ? `SOLICITANTE: ${item.requester}` : '',
                  '',
                  item.content.trim(),
                ]
                  .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
                  .join('\n')
                  .trim();

                setPrefillDesignRequest({
                  briefing: fullBriefingText,
                  subject: item.subject,
                  type: item.type,
                  timestamp: Date.now(),
                });
                setActivePage('design_studio');
                window.scrollTo(0, 0);
              }}
            />
          )}

          {activePage === 'production' && (
            <ProductionPage
              knowledgeBase={knowledgeBase}
              onUpdateKnowledgeBase={handleUpdateKnowledgeBase}
              cerimonialAuthoritiesText={cerimonialAuthoritiesText}
              onChangeCerimonialAuthoritiesText={setCerimonialAuthoritiesText}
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
              prefillRequest={prefillProductionRequest}
              draftHistory={draftHistory}
              onReopenDraft={handleReopenDraft}
              onDeleteDraft={handleDeleteDraft}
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

          {activePage === 'design_studio' && (
            <DesignStudioPage
              knowledgeBase={knowledgeBase}
              serverHasEnvKey={serverStatus.hasEnvKey}
              prefillRequest={prefillDesignRequest}
              onGoToSettings={() => setActivePage('settings')}
            />
          )}

          {activePage === 'knowledge' && (
            <KnowledgeBasePage
              knowledgeBase={knowledgeBase}
              onUpdateKnowledgeBase={handleUpdateKnowledgeBase}
              hasAppsScriptUrl={hasAppsScriptConfigured}
              isSyncingSheets={isSyncingSheets}
              isCloudLoaded={isCloudLoaded}
              onSyncConfigToSheets={handleSyncConfigToSheets}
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
                setFocusExtraordinarySection(false);
                setActivePage('planning_goals');
              }}
              onOpenExtraordinaryTab={() => {
                setFocusedGoalId(null);
                setFocusExtraordinarySection(true);
                setActivePage('planning_goals');
              }}
              onUpdateActivityRecord={handleUpdateActivityRecord}
              onDeleteActivityRecord={handleDeleteActivityRecord}
              onUpdateExtraordinaryDemand={handleUpdateExtraordinaryDemand}
              onDeleteExtraordinaryDemand={handleDeleteExtraordinaryDemand}
              onGenerateReportForDelivery={handleGenerateReportForDelivery}
            />
          )}

          {activePage === 'planning_goals' && (
            <PlanningGoalsPage
              goals={goals2027}
              registros={registros2027}
              onUpdateGoals={handleUpdateGoals2027}
              onAddGoalAction={handleAddGoalAction}
              onQuickRegisterDelivery={(goalId, actionId, title) =>
                setDeliveryModalState({
                  isOpen: true,
                  initialGoalId: goalId,
                  initialActionId: actionId,
                  initialTitle: title || '',
                  initialContentType: 'outro',
                })
              }
              onUpdateActivityRecord={handleUpdateActivityRecord}
              onDeleteActivityRecord={handleDeleteActivityRecord}
              onAddExtraordinaryDemand={handleAddExtraordinaryDemand}
              onUpdateExtraordinaryDemand={handleUpdateExtraordinaryDemand}
              onDeleteExtraordinaryDemand={handleDeleteExtraordinaryDemand}
              onGenerateReportForDelivery={handleGenerateReportForDelivery}
              hasAppsScriptUrl={hasAppsScriptConfigured}
              isSyncingSheets={isSyncingSheets}
              onSyncGoalsToSheets={handleSyncGoalsToSheets}
              focusedGoalId={focusedGoalId}
              focusExtraordinarySection={focusExtraordinarySection}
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
              onUpdateActivityRecord={handleUpdateActivityRecord}
              onDeleteActivityRecord={handleDeleteActivityRecord}
              onAddQuickDiaryBatch={handleAddQuickDiaryBatch}
              onUpdateQuickDiaryItems={handleUpdateQuickDiaryItems}
              onDeleteQuickDiary={handleDeleteQuickDiary}
              onBatchClassifyDiaryItems={handleBatchClassifyDiaryItems}
              onBatchMoveDiaryToExtraordinary={handleBatchMoveDiaryToExtraordinary}
              onGoToExtraordinaryInGoals={() => {
                setFocusedGoalId(null);
                setFocusExtraordinarySection(true);
                setActivePage('planning_goals');
              }}
              onGenerateReportForDelivery={handleGenerateReportForDelivery}
            />
          )}

          {activePage === 'planning_reports' && (
            <PlanningReportsPage
              goals={goals2027}
              registros={registros2027}
              knowledgeBase={knowledgeBase}
              serverHasEnvKey={serverStatus.hasEnvKey}
              prefillReportRequest={prefillReportRequest}
              onUpdateActivityRecord={handleUpdateActivityRecord}
              onDeleteActivityRecord={handleDeleteActivityRecord}
              onUpdateExtraordinaryDemand={handleUpdateExtraordinaryDemand}
              onDeleteExtraordinaryDemand={handleDeleteExtraordinaryDemand}
            />
          )}

          {/* RODAPÉ: APRIMORAMENTO E SUPORTE */}
          {activePage === 'support' && (
            <SupportFeedbackPage
              apontamentos={apontamentos}
              hasAppsScriptUrl={hasAppsScriptConfigured}
              onAddRecord={handleAddSupportRecord}
              onUpdateStatus={handleUpdateSupportStatus}
              onDeleteRecord={handleDeleteSupportRecord}
            />
          )}

          {/* RODAPÉ: CONFIGURAÇÕES E SINCRONIZAÇÃO */}
          {activePage === 'settings' && (
            <SettingsPage
              knowledgeBase={knowledgeBase}
              draftHistory={draftHistory}
              goals2027={goals2027}
              registros2027={registros2027}
              apontamentos={apontamentos}
              solicitacoes={solicitacoes}
              solicitacoesArquivadas={solicitacoesArquivadas}
              serverHasEnvKey={serverStatus.hasEnvKey}
              isSyncingSheets={isSyncingSheets}
              isCloudLoaded={isCloudLoaded}
              onUpdateKnowledgeBase={handleUpdateKnowledgeBase}
              onUpdateHistory={setDraftHistory}
              onUpdateGoals2027={handleUpdateGoals2027}
              onUpdateRegistros2027={handleUpdateRegistros2027}
              onUpdateApontamentos={handleUpdateApontamentos}
              onUpdateSolicitacoes={handleUpdateSolicitacoes}
              onUpdateSolicitacoesArquivadas={handleUpdateSolicitacoesArquivadas}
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
