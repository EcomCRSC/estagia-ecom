/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Menu, Clock, ArrowRight } from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { LoginScreen } from './components/LoginScreen';
import { PendingRequestsPage } from './components/PendingRequestsPage';
import { ProductionPage, PrefillProductionRequest } from './components/ProductionPage';
import { DesignStudioPage, PrefillDesignRequest } from './components/DesignStudioPage';
import { KnowledgeBasePage, MainKnowledgeTab } from './components/KnowledgeBasePage';
import { PlanningDashboardPage } from './components/PlanningDashboardPage';
import { PlanningGoalsPage } from './components/PlanningGoalsPage';
import { PlanningRegisterPage, RegisterTab } from './components/PlanningRegisterPage';
import { PlanningReportsPage } from './components/PlanningReportsPage';
import { AdminManagementPage, AdminTab } from './components/AdminManagementPage';
import { SupportFeedbackPage } from './components/SupportFeedbackPage';
import { SettingsPage } from './components/SettingsPage';
import { RegisterDeliveryModal } from './components/RegisterDeliveryModal';
import { ProfileModal } from './components/ProfileModal';
import {
  NavPage,
  FormatType,
  KnowledgeBase,
  KnowledgeRuleFieldKey,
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
  SystemUser,
  UserSession,
  UserProfileRole,
  UserStatus,
  AuditLogCategory,
  AuditLogEntry,
  DeletedAuditPayload,
} from './types';
import {
  applyKnowledgeRuleToBase,
  getKnowledgeRuleFieldLabel,
} from './constants/knowledgeRuleFields';
import {
  loadKnowledgeBase,
  saveKnowledgeBase,
  mergeKnowledgeBaseWithDefaults,
  loadDraftHistory,
  saveDraftHistory,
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
  loadUsuarios,
  saveUsuarios,
  normalizeUsuarios,
  loadAuditoria,
  saveAuditoria,
  normalizeAuditoria,
  loadUserSession,
  saveUserSession,
  clearUserSession,
  getTodayBrDate,
  saveReportSignature,
} from './services/storageService';
import {
  buildSessionFromUser,
  createBootstrapAdminUser,
  formatUserAttribution,
  getCurrentActionDateTimeBr,
  getTodayBrDateFormatted,
  hashUserPassword,
  verifyUserPassword,
  isAdminOrMaster,
  isMasterUser,
} from './utils/authUtils';
import { extractMonthFromRecord } from './utils/dateUtils';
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
  const [initialSessionCheck] = useState(() => loadUserSession());
  const [currentUser, setCurrentUser] = useState<UserSession | null>(
    initialSessionCheck.session
  );
  const [sessionNotice, setSessionNotice] = useState<string | null>(
    initialSessionCheck.expiredByDay
      ? 'Sua sessão diária expirou com a virada do dia. Faça login novamente.'
      : null
  );
  const currentUserRef = useRef<UserSession | null>(currentUser);
  currentUserRef.current = currentUser;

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
  const [requestedKnowledgeTab, setRequestedKnowledgeTab] = useState<{
    tab: MainKnowledgeTab;
    timestamp: number;
  } | null>(null);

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
  const [usuarios, setUsuarios] = useState<SystemUser[]>(() => {
    const loaded = loadUsuarios();
    return loaded.length > 0 ? loaded : [];
  });
  const [auditoria, setAuditoria] = useState<AuditLogEntry[]>(loadAuditoria);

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
    usuarios,
    auditoria,
  });
  latestDataRef.current = {
    knowledgeBase,
    goals2027,
    registros2027,
    apontamentos,
    solicitacoes,
    solicitacoesArquivadas,
    usuarios,
    auditoria,
  };
  const autoSyncTimerRef = useRef<number | null>(null);
  const syncSeqRef = useRef<number>(0);
  const isSyncingSheetsRef = useRef<boolean>(false);
  isSyncingSheetsRef.current = isSyncingSheets;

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
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);
  const [requestedAdminTab, setRequestedAdminTab] = useState<{
    tab: AdminTab;
    timestamp: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (autoSyncTimerRef.current !== null) {
        window.clearTimeout(autoSyncTimerRef.current);
      }
    };
  }, []);

  // Daily session expiration check (if midnight passes while tab stays open)
  useEffect(() => {
    const checkDailyRollover = () => {
      const session = currentUserRef.current;
      if (!session) return;
      const today = getTodayBrDateFormatted();
      if (session.dataLogin !== today) {
        clearUserSession();
        setCurrentUser(null);
        setSessionNotice('Sua sessão diária expirou com a virada do dia. Faça login novamente.');
      }
    };

    const intervalId = window.setInterval(checkDailyRollover, 60000);
    window.addEventListener('focus', checkDailyRollover);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', checkDailyRollover);
    };
  }, []);

  // Redirect non-admins away from admin_management
  useEffect(() => {
    if (activePage === 'admin_management' && !isAdminOrMaster(currentUser?.perfil)) {
      setActivePage('pending_requests');
    }
  }, [activePage, currentUser]);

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
        usuarios: snapshot.usuarios,
        auditoria: snapshot.auditoria,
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

  const appendAuditLog = useCallback(
    (
      acao: string,
      detalhes: string,
      overrideUsuario?: string,
      dadosExcluidos?: DeletedAuditPayload,
      categoria?: AuditLogCategory
    ) => {
      const entry: AuditLogEntry = {
        id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        dataHora: getCurrentActionDateTimeBr(),
        usuario: overrideUsuario || formatUserAttribution(currentUserRef.current),
        acao,
        detalhes,
        ...(categoria ? { categoria } : {}),
        ...(dadosExcluidos ? { dadosExcluidos } : {}),
      };
      const nextAudit = [entry, ...latestDataRef.current.auditoria].slice(0, 500);
      setAuditoria(nextAudit);
      saveAuditoria(nextAudit);
      latestDataRef.current = { ...latestDataRef.current, auditoria: nextAudit };
      scheduleAutoSync();
    },
    [scheduleAutoSync]
  );

  const handlePageAuditLog = useCallback(
    (acao: string, detalhes: string, categoria?: AuditLogCategory) => {
      appendAuditLog(acao, detalhes, undefined, undefined, categoria);
    },
    [appendAuditLog]
  );

  const getActionStamp = () => ({
    criadoPor: formatUserAttribution(currentUserRef.current),
    dataHoraAcao: getCurrentActionDateTimeBr(),
  });

  const handleUpdateKnowledgeBase = (updatedKb: KnowledgeBase) => {
    const stampedKb: KnowledgeBase = {
      ...updatedKb,
      ...getActionStamp(),
    };
    setKnowledgeBase(stampedKb);
    saveKnowledgeBase(stampedKb);
    latestDataRef.current = { ...latestDataRef.current, knowledgeBase: stampedKb };
    scheduleAutoSync(stampedKb.appsScriptUrl);
  };

  const handleApproveDirectRule = (params: {
    campoDestino: KnowledgeRuleFieldKey;
    textoFormatado: string;
    textoOriginal: string;
    modelUsed?: string;
  }) => {
    if (!isAdminOrMaster(currentUserRef.current?.perfil)) return;
    const updatedKb = applyKnowledgeRuleToBase(
      latestDataRef.current.knowledgeBase,
      params.campoDestino,
      params.textoFormatado
    );
    const stampedKb: KnowledgeBase = {
      ...updatedKb,
      ...getActionStamp(),
    };
    setKnowledgeBase(stampedKb);
    saveKnowledgeBase(stampedKb);
    latestDataRef.current = { ...latestDataRef.current, knowledgeBase: stampedKb };

    const fieldLabel = getKnowledgeRuleFieldLabel(params.campoDestino);
    const snippet =
      params.textoFormatado.length > 140
        ? `${params.textoFormatado.slice(0, 137)}...`
        : params.textoFormatado;
    appendAuditLog(
      'Incorporação de Regra via IA',
      `Regra incorporada em "${fieldLabel}"${
        params.modelUsed ? ` (IA: ${params.modelUsed})` : ''
      }: "${snippet}"`,
      undefined,
      undefined,
      'base_usuarios'
    );
  };

  const handleSubmitRuleSuggestion = (params: {
    campoDestino: KnowledgeRuleFieldKey;
    textoFormatado: string;
    textoOriginal: string;
    modelUsed?: string;
  }) => {
    const nowIso = new Date().toISOString();
    const authorName =
      currentUserRef.current?.nomeCompleto ||
      currentUserRef.current?.usuario ||
      'Servidor';
    const fieldLabel = getKnowledgeRuleFieldLabel(params.campoDestino);
    const record: SupportRecord = {
      id: `regkb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'Sugestão de Melhoria',
      page: 'Base de Conhecimento',
      section: 'Incorporar Regra com IA',
      description: params.textoFormatado,
      author: authorName,
      status: 'Pendente',
      createdAt: nowIso,
      updatedAt: nowIso,
      isRegraBase: true,
      regraBase: {
        campoDestino: params.campoDestino,
        nomeAmigavelCampo: fieldLabel,
        textoOriginal: params.textoOriginal,
        textoFormatado: params.textoFormatado,
        modeloIa: params.modelUsed,
        statusValidacao: 'Aguardando Validação',
      },
      ...getActionStamp(),
    };

    const nextApontamentos = [record, ...latestDataRef.current.apontamentos];
    setApontamentos(nextApontamentos);
    saveApontamentos(nextApontamentos);
    latestDataRef.current = { ...latestDataRef.current, apontamentos: nextApontamentos };

    const snippet =
      params.textoFormatado.length > 130
        ? `${params.textoFormatado.slice(0, 127)}...`
        : params.textoFormatado;
    appendAuditLog(
      'Sugestão de Regra para Validação',
      `Sugestão enviada para "${fieldLabel}" (status: Aguardando Validação): "${snippet}"`,
      undefined,
      undefined,
      'base_usuarios'
    );
  };

  const handleAuthorizeRuleSuggestion = (params: {
    recordId: string;
    campoDestino: KnowledgeRuleFieldKey;
    textoFormatado: string;
  }) => {
    if (!isAdminOrMaster(currentUserRef.current?.perfil)) return;
    const target = latestDataRef.current.apontamentos.find((a) => a.id === params.recordId);

    const updatedKb = applyKnowledgeRuleToBase(
      latestDataRef.current.knowledgeBase,
      params.campoDestino,
      params.textoFormatado
    );
    const stampedKb: KnowledgeBase = {
      ...updatedKb,
      ...getActionStamp(),
    };
    setKnowledgeBase(stampedKb);
    saveKnowledgeBase(stampedKb);

    const nextApontamentos = latestDataRef.current.apontamentos.filter(
      (a) => a.id !== params.recordId
    );
    setApontamentos(nextApontamentos);
    saveApontamentos(nextApontamentos);
    latestDataRef.current = {
      ...latestDataRef.current,
      knowledgeBase: stampedKb,
      apontamentos: nextApontamentos,
    };

    const fieldLabel = getKnowledgeRuleFieldLabel(params.campoDestino);
    const snippet =
      params.textoFormatado.length > 130
        ? `${params.textoFormatado.slice(0, 127)}...`
        : params.textoFormatado;
    appendAuditLog(
      'Autorização de Regra na Base',
      `Sugestão${target?.author ? ` de ${target.author}` : ''} aprovada e incorporada em "${fieldLabel}": "${snippet}"`,
      undefined,
      undefined,
      'base_usuarios'
    );
  };

  const handleRejectRuleSuggestion = (recordId: string) => {
    if (!isAdminOrMaster(currentUserRef.current?.perfil)) return;
    const target = latestDataRef.current.apontamentos.find((a) => a.id === recordId);
    const nextApontamentos = latestDataRef.current.apontamentos.filter(
      (a) => a.id !== recordId
    );
    setApontamentos(nextApontamentos);
    saveApontamentos(nextApontamentos);
    latestDataRef.current = { ...latestDataRef.current, apontamentos: nextApontamentos };

    const fieldLabel =
      target?.regraBase?.nomeAmigavelCampo ||
      (target?.regraBase?.campoDestino
        ? getKnowledgeRuleFieldLabel(target.regraBase.campoDestino)
        : 'Base de Conhecimento');
    appendAuditLog(
      'Recusa de Sugestão na Base',
      `Sugestão${target?.author ? ` de ${target.author}` : ''} destinada a "${fieldLabel}" foi recusada/descartada.`,
      undefined,
      undefined,
      'base_usuarios'
    );
  };

  const handleUpdateGoals2027 = (updatedGoals: Goal2027[]) => {
    const prevGoals = latestDataRef.current.goals2027;
    const stamp = getActionStamp();
    const statusChanges: Array<{ goalNumber: string; code: string; title: string; from: string; to: string }> = [];
    const otherChanges: string[] = [];

    const stampedGoals = updatedGoals.map((g) => {
      const prevGoal = prevGoals.find((pg) => pg.id === g.id);
      return {
        ...g,
        actions: g.actions.map((a) => {
          const prevAction = prevGoal?.actions.find((pa) => pa.id === a.id);
          if (!prevAction) {
            return { ...a, ...stamp };
          }
          const changed =
            prevAction.status !== a.status ||
            prevAction.deadlineLabel !== a.deadlineLabel ||
            prevAction.metaNumerica !== a.metaNumerica ||
            prevAction.realizadoAtual !== a.realizadoAtual ||
            prevAction.title !== a.title;

          if (prevAction.status !== a.status) {
            statusChanges.push({
              goalNumber: g.number,
              code: a.code,
              title: a.title,
              from: prevAction.status,
              to: a.status,
            });
          } else if (changed) {
            otherChanges.push(`${g.number} · ${a.code} ("${a.title}")`);
          }

          return changed ? { ...a, ...stamp } : a;
        }),
      };
    });

    setGoals2027(stampedGoals);
    saveGoals2027(stampedGoals);
    latestDataRef.current = { ...latestDataRef.current, goals2027: stampedGoals };

    if (statusChanges.length > 0) {
      const details = statusChanges
        .map((c) => `${c.goalNumber} · ${c.code} ("${c.title}"): "${c.from}" -> "${c.to}"`)
        .join(' | ');
      appendAuditLog('Alteração de Status de Ação', details, undefined, undefined, 'solicitacoes_metas');
    } else if (otherChanges.length > 0) {
      appendAuditLog(
        'Edição de Meta / Ação',
        `Campos atualizados em: ${otherChanges.join(' | ')}`,
        undefined,
        undefined,
        'solicitacoes_metas'
      );
    } else {
      scheduleAutoSync();
    }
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
    const stamp = getActionStamp();
    const stampedRecord: SupportRecord = {
      ...record,
      author: record.author?.trim() || currentUserRef.current?.nomeCompleto || undefined,
      ...stamp,
    };
    handleUpdateApontamentos([stampedRecord, ...apontamentos]);
    const snippet =
      stampedRecord.description.length > 90
        ? `${stampedRecord.description.slice(0, 87)}...`
        : stampedRecord.description;
    appendAuditLog(
      'Registro de Apontamento de Suporte',
      `[${stampedRecord.type}] ${stampedRecord.page} · ${stampedRecord.section}: "${snippet}"`,
      undefined,
      undefined,
      'base_usuarios'
    );
  };

  const handleUpdateSupportStatus = (id: string, status: SupportRecordStatus) => {
    const nowIso = new Date().toISOString();
    const stamp = getActionStamp();
    const target = apontamentos.find((item) => item.id === id);
    const updated = apontamentos.map((item) =>
      item.id === id ? { ...item, status, updatedAt: nowIso, ...stamp } : item
    );
    handleUpdateApontamentos(updated);
    if (target) {
      appendAuditLog(
        'Atualização de Status de Apontamento',
        `[${target.type}] ${target.page} · ${target.section}: "${target.status}" -> "${status}"`,
        undefined,
        undefined,
        'base_usuarios'
      );
    }
  };

  const handleDeleteSupportRecord = (id: string) => {
    const target = apontamentos.find((item) => item.id === id);
    const nextList = apontamentos.filter((item) => item.id !== id);
    setApontamentos(nextList);
    saveApontamentos(nextList);
    latestDataRef.current = { ...latestDataRef.current, apontamentos: nextList };
    if (target) {
      const snippet = target.description.length > 90 ? `${target.description.slice(0, 87)}...` : target.description;
      appendAuditLog(
        'Exclusão de Apontamento de Suporte',
        `[${target.type}] ${target.page} · ${target.section}: "${snippet}"`,
        undefined,
        {
          tipoRegistro: 'apontamento',
          rotuloTipo: 'Apontamento de Suporte',
          tituloResumo: `[${target.type}] ${target.page} · ${target.section}`,
          restauravel: true,
          item: { ...target },
        },
        'exclusoes'
      );
    } else {
      scheduleAutoSync();
    }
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

  const handleAddManualSolicitacao = (newItem: PendingRequestItem) => {
    const stampedItem: PendingRequestItem = {
      ...newItem,
      ...getActionStamp(),
    };
    const nextPending = [
      stampedItem,
      ...solicitacoes.filter((item) => item.id !== stampedItem.id),
    ];
    setSolicitacoes(nextPending);
    saveSolicitacoes(nextPending);
    latestDataRef.current = { ...latestDataRef.current, solicitacoes: nextPending };
    appendAuditLog(
      'Criação de Solicitação Manual',
      `[${stampedItem.type}] "${stampedItem.subject}" (Recebida em: ${stampedItem.dataRecebimento || 'Data não informada'})`,
      undefined,
      undefined,
      'solicitacoes_metas'
    );
  };

  const handleUpdateSolicitacao = (updatedItem: PendingRequestItem) => {
    const stamp = getActionStamp();
    const nextPending = normalizeSolicitacoes(
      solicitacoes.map((item) =>
        item.id === updatedItem.id
          ? {
              ...item,
              type: updatedItem.type,
              subject: updatedItem.subject,
              dataRecebimento: updatedItem.dataRecebimento,
              requester: updatedItem.requester,
              content: updatedItem.content,
              ...stamp,
            }
          : item
      )
    );
    setSolicitacoes(nextPending);
    saveSolicitacoes(nextPending);
    latestDataRef.current = { ...latestDataRef.current, solicitacoes: nextPending };
    appendAuditLog(
      'Edição de Solicitação',
      `[${updatedItem.type}] "${updatedItem.subject}" atualizada na fila de solicitações.`,
      undefined,
      undefined,
      'solicitacoes_metas'
    );
  };

  const handleDeleteSolicitacao = (id: string) => {
    const target = solicitacoes.find((item) => item.id === id);
    const nextList = normalizeSolicitacoes(solicitacoes.filter((item) => item.id !== id));
    setSolicitacoes(nextList);
    saveSolicitacoes(nextList);
    latestDataRef.current = { ...latestDataRef.current, solicitacoes: nextList };
    if (target) {
      appendAuditLog(
        'Exclusão de Solicitação Pendente',
        `[${target.type}] "${target.subject}" (Recebida em: ${target.dataRecebimento || 'Data não informada'})`,
        undefined,
        {
          tipoRegistro: 'solicitacao_pendente',
          rotuloTipo: 'Solicitação Pendente',
          tituloResumo: target.subject,
          restauravel: true,
          item: { ...target },
        },
        'exclusoes'
      );
    } else {
      scheduleAutoSync();
    }
  };

  const handleDeleteSolicitacaoArquivada = (id: string) => {
    const target = solicitacoesArquivadas.find((item) => item.id === id);
    const nextList = normalizeSolicitacoes(
      solicitacoesArquivadas.filter((item) => item.id !== id)
    );
    setSolicitacoesArquivadas(nextList);
    saveSolicitacoesArquivadas(nextList);
    latestDataRef.current = { ...latestDataRef.current, solicitacoesArquivadas: nextList };
    if (target) {
      appendAuditLog(
        'Exclusão de Solicitação Arquivada',
        `[${target.type}] "${target.subject}" (Recebida em: ${target.dataRecebimento || 'Data não informada'})`,
        undefined,
        {
          tipoRegistro: 'solicitacao_arquivada',
          rotuloTipo: 'Solicitação Arquivada',
          tituloResumo: target.subject,
          restauravel: true,
          item: { ...target },
        },
        'exclusoes'
      );
    } else {
      scheduleAutoSync();
    }
  };

  const handleArchiveSolicitacao = (id: string) => {
    const target = solicitacoes.find((item) => item.id === id);
    if (!target) return;

    const nextPending = normalizeSolicitacoes(solicitacoes.filter((item) => item.id !== id));
    const archivedItem: PendingRequestItem = {
      ...target,
      archivedAt: new Date().toISOString(),
      ...getActionStamp(),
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
    appendAuditLog(
      'Arquivamento de Solicitação (Concluída)',
      `[${target.type}] "${target.subject}" marcada como concluída e movida para o arquivo.`,
      undefined,
      undefined,
      'solicitacoes_metas'
    );
  };

  const handleRestoreSolicitacao = (id: string) => {
    const target = solicitacoesArquivadas.find((item) => item.id === id);
    if (!target) return;

    const { archivedAt: _removedArchivedAt, ...restoredBase } = target;
    const restoredItem: PendingRequestItem = {
      ...restoredBase,
      ...getActionStamp(),
    };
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
    appendAuditLog(
      'Restauração de Solicitação para a Fila',
      `[${target.type}] "${target.subject}" retornada do arquivo para a fila pendente.`,
      undefined,
      undefined,
      'solicitacoes_metas'
    );
  };

  // User authentication & Admin CRUD handlers
  const handleLogin = (
    loginInput: string,
    passwordInput: string
  ): { ok: boolean; error?: string } => {
    const cleanLogin = loginInput.trim().toLowerCase();
    let pool = latestDataRef.current.usuarios;
    if (pool.length === 0) {
      const seeded = [createBootstrapAdminUser()];
      setUsuarios(seeded);
      saveUsuarios(seeded);
      latestDataRef.current = { ...latestDataRef.current, usuarios: seeded };
      pool = seeded;
    }

    const found = pool.find((u) => u.usuario.toLowerCase() === cleanLogin);
    if (!found || !verifyUserPassword(passwordInput, found)) {
      return { ok: false, error: 'Login ou senha inválidos.' };
    }
    if (found.status === 'pendente') {
      return {
        ok: false,
        error:
          'Seu cadastro está pendente de aprovação. Aguarde a liberação do administrador.',
      };
    }
    if (found.status === 'bloqueado') {
      return {
        ok: false,
        error: 'Este acesso está bloqueado pelo administrador.',
      };
    }

    const session = buildSessionFromUser(found);
    saveUserSession(session);
    setCurrentUser(session);
    setSessionNotice(null);
    setActivePage('pending_requests');
    return { ok: true };
  };

  const handleLogout = () => {
    clearUserSession();
    setCurrentUser(null);
    setIsProfileModalOpen(false);
    setActivePage('pending_requests');
  };

  const handleRequestAccess = (input: {
    usuario: string;
    senha: string;
    nomeCompleto: string;
    nomeCreditos?: string;
    cargo: string;
    setor: string;
  }): { ok: boolean; error?: string } => {
    if (!isCloudLoadedRef.current && cloudSyncStatus === 'error') {
      return {
        ok: false,
        error:
          'Não foi possível conectar à planilha na nuvem. Clique em "Tentar Recarregar" antes de enviar sua solicitação.',
      };
    }

    const cleanLogin = input.usuario.trim().toLowerCase();
    const cleanName = input.nomeCompleto.trim();
    const cleanCredit = input.nomeCreditos?.trim();
    const cleanCargo = input.cargo.trim();
    const cleanSetor = input.setor.trim() || 'Equipe de Comunicação CRSC';

    if (!cleanLogin || /\s/.test(cleanLogin)) {
      return { ok: false, error: 'O login não pode ser vazio nem conter espaços.' };
    }
    if (input.senha.length < 4) {
      return { ok: false, error: 'A senha deve ter no mínimo 4 dígitos/caracteres.' };
    }
    if (!cleanName) {
      return { ok: false, error: 'Informe seu nome completo.' };
    }
    if (!cleanCargo) {
      return { ok: false, error: 'Informe seu cargo ou função.' };
    }

    const pool = latestDataRef.current.usuarios;
    if (pool.some((u) => u.usuario.toLowerCase() === cleanLogin)) {
      return {
        ok: false,
        error: `O login "${cleanLogin}" já está em uso. Escolha outro login.`,
      };
    }

    const newUser: SystemUser = {
      id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      usuario: cleanLogin,
      senhaHash: hashUserPassword(input.senha),
      nomeCompleto: cleanName,
      ...(cleanCredit ? { nomeCreditos: cleanCredit } : {}),
      cargo: cleanCargo,
      setor: cleanSetor,
      perfil: 'membro',
      status: 'pendente',
      createdAt: new Date().toISOString(),
    };

    const nextUsers = [...pool, newUser];
    setUsuarios(nextUsers);
    saveUsuarios(nextUsers);
    latestDataRef.current = { ...latestDataRef.current, usuarios: nextUsers };

    appendAuditLog(
      'Solicitação de Acesso',
      `Solicitação de autocadastro enviada por "${newUser.usuario}" (${newUser.nomeCompleto} · ${newUser.cargo}).`,
      formatUserAttribution({ usuario: newUser.usuario, nomeCompleto: newUser.nomeCompleto }),
      undefined,
      'base_usuarios'
    );
    return { ok: true };
  };

  const handleCreateUser = (input: {
    usuario: string;
    senha: string;
    nomeCompleto: string;
    nomeCreditos?: string;
    cargo: string;
    setor: string;
    perfil: UserProfileRole;
  }): { ok: boolean; error?: string } => {
    const callerPerfil = currentUserRef.current?.perfil;
    if (!isAdminOrMaster(callerPerfil)) {
      return { ok: false, error: 'Apenas administradores podem cadastrar usuários.' };
    }
    if (!isMasterUser(callerPerfil) && input.perfil !== 'membro') {
      return {
        ok: false,
        error: 'Apenas o Administrador Master pode cadastrar perfis de Administrador ou Master.',
      };
    }
    const cleanLogin = input.usuario.trim().toLowerCase();
    if (!cleanLogin || /\s/.test(cleanLogin)) {
      return { ok: false, error: 'O login não pode ser vazio nem conter espaços.' };
    }
    if (input.senha.length < 4) {
      return { ok: false, error: 'A senha deve ter no mínimo 4 caracteres.' };
    }
    if (usuarios.some((u) => u.usuario.toLowerCase() === cleanLogin)) {
      return { ok: false, error: `Já existe um usuário com o login "${cleanLogin}".` };
    }

    const cleanCredit = input.nomeCreditos?.trim();
    const newUser: SystemUser = {
      id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      usuario: cleanLogin,
      senhaHash: hashUserPassword(input.senha),
      nomeCompleto: input.nomeCompleto.trim(),
      ...(cleanCredit ? { nomeCreditos: cleanCredit } : {}),
      cargo: input.cargo.trim(),
      setor: input.setor.trim() || 'Equipe de Comunicação CRSC',
      perfil: isMasterUser(callerPerfil) ? input.perfil : 'membro',
      status: 'ativo',
      createdAt: new Date().toISOString(),
    };

    const nextUsers = [...usuarios, newUser];
    setUsuarios(nextUsers);
    saveUsuarios(nextUsers);
    latestDataRef.current = { ...latestDataRef.current, usuarios: nextUsers };
    appendAuditLog(
      'Cadastro de Usuário',
      `Usuário "${newUser.usuario}" (${newUser.nomeCompleto}, perfil: ${newUser.perfil}) cadastrado.`,
      undefined,
      undefined,
      'base_usuarios'
    );
    return { ok: true };
  };

  const handleUpdateUser = (input: {
    id: string;
    usuario: string;
    novaSenha?: string;
    nomeCompleto: string;
    nomeCreditos?: string;
    cargo: string;
    setor: string;
    perfil: UserProfileRole;
  }): { ok: boolean; error?: string } => {
    const callerPerfil = currentUserRef.current?.perfil;
    if (!isAdminOrMaster(callerPerfil)) {
      return { ok: false, error: 'Apenas administradores podem editar usuários.' };
    }
    const target = usuarios.find((u) => u.id === input.id);
    if (!target) return { ok: false, error: 'Usuário não encontrado.' };

    const callerIsMaster = isMasterUser(callerPerfil);
    if (!callerIsMaster) {
      if (target.perfil !== 'membro') {
        return {
          ok: false,
          error: 'Apenas o Administrador Master pode editar contas de Administrador ou Master.',
        };
      }
      if (input.perfil !== target.perfil) {
        return {
          ok: false,
          error: 'Apenas o Administrador Master pode promover ou alterar perfis de acesso.',
        };
      }
    }

    const cleanLogin = input.usuario.trim().toLowerCase();
    if (!cleanLogin || /\s/.test(cleanLogin)) {
      return { ok: false, error: 'O login não pode ser vazio nem conter espaços.' };
    }
    if (usuarios.some((u) => u.id !== input.id && u.usuario.toLowerCase() === cleanLogin)) {
      return { ok: false, error: `Já existe outro usuário com o login "${cleanLogin}".` };
    }
    if (input.novaSenha && input.novaSenha.length < 4) {
      return { ok: false, error: 'A nova senha deve ter no mínimo 4 caracteres.' };
    }

    // Protege o último Administrador Master ativo contra rebaixamento
    if (target.perfil === 'master' && input.perfil !== 'master') {
      const otherActiveMasters = usuarios.filter(
        (u) => u.id !== target.id && u.perfil === 'master' && u.status === 'ativo'
      );
      if (otherActiveMasters.length === 0) {
        return {
          ok: false,
          error: 'Não é possível remover o perfil Master do último Administrador Master ativo.',
        };
      }
    }

    const cleanCredit = input.nomeCreditos?.trim();
    const updatedUser: SystemUser = {
      ...target,
      usuario: cleanLogin,
      senhaHash: input.novaSenha ? hashUserPassword(input.novaSenha) : target.senhaHash,
      nomeCompleto: input.nomeCompleto.trim(),
      cargo: input.cargo.trim(),
      setor: input.setor.trim() || 'Equipe de Comunicação CRSC',
      perfil: callerIsMaster ? input.perfil : target.perfil,
      updatedAt: new Date().toISOString(),
    };
    if (cleanCredit) {
      updatedUser.nomeCreditos = cleanCredit;
    } else {
      delete updatedUser.nomeCreditos;
    }
    delete updatedUser.senha;

    const nextUsers = usuarios.map((u) => (u.id === input.id ? updatedUser : u));
    setUsuarios(nextUsers);
    saveUsuarios(nextUsers);
    latestDataRef.current = { ...latestDataRef.current, usuarios: nextUsers };

    // Update current session in real time if editing self
    if (currentUserRef.current?.id === updatedUser.id) {
      const updatedSession = buildSessionFromUser(
        updatedUser,
        currentUserRef.current.dataLogin
      );
      saveUserSession(updatedSession);
      setCurrentUser(updatedSession);
    }

    appendAuditLog(
      'Edição de Usuário',
      `Dados de "${updatedUser.usuario}" (${updatedUser.nomeCompleto}) atualizados${
        input.novaSenha ? ' (com redefinição de senha)' : ''
      }.`,
      undefined,
      undefined,
      'base_usuarios'
    );
    return { ok: true };
  };

  const handleToggleUserStatus = (id: string): { ok: boolean; error?: string } => {
    const callerPerfil = currentUserRef.current?.perfil;
    if (!isAdminOrMaster(callerPerfil)) {
      return { ok: false, error: 'Apenas administradores podem alterar status de acesso.' };
    }
    const target = usuarios.find((u) => u.id === id);
    if (!target) return { ok: false, error: 'Usuário não encontrado.' };

    if (!isMasterUser(callerPerfil) && target.perfil !== 'membro') {
      return {
        ok: false,
        error: 'Apenas o Administrador Master pode bloquear ou liberar contas administrativas.',
      };
    }

    const nextStatus: UserStatus = target.status === 'ativo' ? 'bloqueado' : 'ativo';
    if (nextStatus === 'bloqueado' && target.perfil === 'master') {
      const otherActiveMasters = usuarios.filter(
        (u) => u.id !== target.id && u.perfil === 'master' && u.status === 'ativo'
      );
      if (otherActiveMasters.length === 0) {
        return {
          ok: false,
          error: 'Não é possível bloquear o último Administrador Master ativo do sistema.',
        };
      }
    }

    const nextUsers = usuarios.map((u) =>
      u.id === id ? { ...u, status: nextStatus, updatedAt: new Date().toISOString() } : u
    );
    setUsuarios(nextUsers);
    saveUsuarios(nextUsers);
    latestDataRef.current = { ...latestDataRef.current, usuarios: nextUsers };

    if (nextStatus === 'bloqueado' && currentUserRef.current?.id === target.id) {
      clearUserSession();
      setCurrentUser(null);
    }

    appendAuditLog(
      nextStatus === 'bloqueado' ? 'Bloqueio de Usuário' : 'Liberação de Usuário',
      `Acesso de "${target.usuario}" (${target.nomeCompleto}) alterado para ${nextStatus}.`,
      undefined,
      undefined,
      'base_usuarios'
    );
    return { ok: true };
  };

  const handleApproveUser = (id: string): { ok: boolean; error?: string } => {
    if (!isAdminOrMaster(currentUserRef.current?.perfil)) {
      return { ok: false, error: 'Apenas administradores podem aprovar solicitações de acesso.' };
    }
    const target = usuarios.find((u) => u.id === id);
    if (!target) return { ok: false, error: 'Usuário não encontrado.' };

    const nextUsers = usuarios.map((u) =>
      u.id === id
        ? { ...u, status: 'ativo' as UserStatus, updatedAt: new Date().toISOString() }
        : u
    );
    setUsuarios(nextUsers);
    saveUsuarios(nextUsers);
    latestDataRef.current = { ...latestDataRef.current, usuarios: nextUsers };

    appendAuditLog(
      'Aprovação de Acesso',
      `Solicitação de acesso de "${target.usuario}" (${target.nomeCompleto}) aprovada pelo administrador.`,
      undefined,
      undefined,
      'base_usuarios'
    );
    return { ok: true };
  };

  const handleUpdateOwnProfile = (input: {
    usuario: string;
    novaSenha?: string;
    nomeCompleto: string;
    nomeCreditos?: string;
    cargo: string;
    setor: string;
  }): { ok: boolean; error?: string } => {
    const activeSession = currentUserRef.current;
    if (!activeSession) {
      return { ok: false, error: 'Nenhuma sessão ativa encontrada.' };
    }
    const target = usuarios.find(
      (u) =>
        u.id === activeSession.id ||
        u.usuario.toLowerCase() === activeSession.usuario.toLowerCase()
    );
    if (!target) {
      return { ok: false, error: 'Cadastro do usuário não localizado.' };
    }

    const cleanLogin = input.usuario.trim().toLowerCase();
    const cleanName = input.nomeCompleto.trim();
    const cleanCredit = input.nomeCreditos?.trim();
    const cleanCargo = input.cargo.trim();
    const cleanSetor = input.setor.trim() || 'Equipe de Comunicação CRSC';

    if (!cleanLogin || /\s/.test(cleanLogin)) {
      return { ok: false, error: 'O login não pode ser vazio nem conter espaços.' };
    }
    if (usuarios.some((u) => u.id !== target.id && u.usuario.toLowerCase() === cleanLogin)) {
      return { ok: false, error: `O login "${cleanLogin}" já está em uso por outro usuário.` };
    }
    if (input.novaSenha && input.novaSenha.length < 4) {
      return { ok: false, error: 'A nova senha deve ter no mínimo 4 dígitos/caracteres.' };
    }
    if (!cleanName) {
      return { ok: false, error: 'O nome completo é obrigatório.' };
    }
    if (!cleanCargo) {
      return { ok: false, error: 'O cargo ou função é obrigatório.' };
    }

    // Preserva rigorosamente perfil e status originais
    const updatedUser: SystemUser = {
      ...target,
      usuario: cleanLogin,
      senhaHash: input.novaSenha ? hashUserPassword(input.novaSenha) : target.senhaHash,
      nomeCompleto: cleanName,
      cargo: cleanCargo,
      setor: cleanSetor,
      perfil: target.perfil,
      status: target.status,
      updatedAt: new Date().toISOString(),
    };
    if (cleanCredit) {
      updatedUser.nomeCreditos = cleanCredit;
    } else {
      delete updatedUser.nomeCreditos;
    }
    delete updatedUser.senha;

    const nextUsers = usuarios.map((u) => (u.id === target.id ? updatedUser : u));
    setUsuarios(nextUsers);
    saveUsuarios(nextUsers);
    latestDataRef.current = { ...latestDataRef.current, usuarios: nextUsers };

    const updatedSession = buildSessionFromUser(updatedUser, activeSession.dataLogin);
    saveUserSession(updatedSession);
    setCurrentUser(updatedSession);
    saveReportSignature({
      serverName: updatedUser.nomeCompleto,
      role: updatedUser.cargo,
      sector: updatedUser.setor,
    });

    appendAuditLog(
      'Atualização de Perfil',
      `Usuário "${updatedUser.usuario}" (${updatedUser.nomeCompleto}) atualizou seus dados cadastrais${
        input.novaSenha ? ' e redefiniu a senha' : ''
      }.`,
      undefined,
      undefined,
      'base_usuarios'
    );
    return { ok: true };
  };

  const handleDeleteUser = (id: string): { ok: boolean; error?: string } => {
    const callerPerfil = currentUserRef.current?.perfil;
    if (!isAdminOrMaster(callerPerfil)) {
      return { ok: false, error: 'Apenas administradores podem excluir usuários.' };
    }
    const target = usuarios.find((u) => u.id === id);
    if (!target) return { ok: false, error: 'Usuário não encontrado.' };

    if (!isMasterUser(callerPerfil) && target.perfil !== 'membro') {
      return {
        ok: false,
        error: 'Apenas o Administrador Master pode excluir contas de Administrador ou Master.',
      };
    }

    if (target.perfil === 'master' && target.status === 'ativo') {
      const otherActiveMasters = usuarios.filter(
        (u) => u.id !== target.id && u.perfil === 'master' && u.status === 'ativo'
      );
      if (otherActiveMasters.length === 0) {
        return {
          ok: false,
          error: 'Não é possível excluir o último Administrador Master ativo do sistema.',
        };
      }
    }

    const nextUsers = usuarios.filter((u) => u.id !== id);
    setUsuarios(nextUsers);
    saveUsuarios(nextUsers);
    latestDataRef.current = { ...latestDataRef.current, usuarios: nextUsers };

    const { senhaHash: _strippedHash, senha: _strippedPlain, ...safeUserSnapshot } = target;
    appendAuditLog(
      'Exclusão de Usuário',
      `Usuário "${target.usuario}" (${target.nomeCompleto}) removido do sistema.`,
      undefined,
      {
        tipoRegistro: 'usuario',
        rotuloTipo: 'Usuário do Sistema',
        tituloResumo: `${target.nomeCompleto} (${target.usuario})`,
        restauravel: false,
        item: safeUserSnapshot,
      },
      'exclusoes'
    );

    if (currentUserRef.current?.id === target.id) {
      clearUserSession();
      setCurrentUser(null);
    }
    return { ok: true };
  };

  const handleDeleteAuditEntry = (id: string): { ok: boolean; error?: string } => {
    if (!isMasterUser(currentUserRef.current?.perfil)) {
      return {
        ok: false,
        error: 'Apenas o Administrador Master pode excluir registros do Log de Auditoria.',
      };
    }
    const nextAudit = latestDataRef.current.auditoria.filter((entry) => entry.id !== id);
    setAuditoria(nextAudit);
    saveAuditoria(nextAudit);
    latestDataRef.current = { ...latestDataRef.current, auditoria: nextAudit };
    scheduleAutoSync();
    return { ok: true };
  };

  const handleClearAuditLog = (): { ok: boolean; error?: string } => {
    if (!isMasterUser(currentUserRef.current?.perfil)) {
      return {
        ok: false,
        error: 'Apenas o Administrador Master pode limpar o histórico do Log de Auditoria.',
      };
    }
    setAuditoria([]);
    saveAuditoria([]);
    latestDataRef.current = { ...latestDataRef.current, auditoria: [] };
    scheduleAutoSync();
    return { ok: true };
  };

  const handleRestoreDeletedItem = (auditId: string): { ok: boolean; error?: string } => {
    if (!isAdminOrMaster(currentUserRef.current?.perfil)) {
      return { ok: false, error: 'Apenas administradores podem restaurar itens excluídos.' };
    }
    const entry = latestDataRef.current.auditoria.find((a) => a.id === auditId);
    const payload = entry?.dadosExcluidos;
    if (!entry || !payload || !payload.restauravel) {
      return { ok: false, error: 'Este registro não possui dados restauráveis.' };
    }
    if (payload.restauradoEm) {
      return { ok: false, error: 'Este item já foi restaurado anteriormente.' };
    }

    const stamp = getActionStamp();
    const rawItem = payload.item || {};

    switch (payload.tipoRegistro) {
      case 'solicitacao_pendente': {
        const restoredItem = rawItem as PendingRequestItem;
        const nextList = normalizeSolicitacoes([
          { ...restoredItem, ...stamp },
          ...latestDataRef.current.solicitacoes.filter((s) => s.id !== restoredItem.id),
        ]);
        setSolicitacoes(nextList);
        saveSolicitacoes(nextList);
        latestDataRef.current = { ...latestDataRef.current, solicitacoes: nextList };
        break;
      }
      case 'solicitacao_arquivada': {
        const restoredItem = rawItem as PendingRequestItem;
        const nextList = normalizeSolicitacoes([
          { ...restoredItem, ...stamp },
          ...latestDataRef.current.solicitacoesArquivadas.filter(
            (s) => s.id !== restoredItem.id
          ),
        ]);
        setSolicitacoesArquivadas(nextList);
        saveSolicitacoesArquivadas(nextList);
        latestDataRef.current = {
          ...latestDataRef.current,
          solicitacoesArquivadas: nextList,
        };
        break;
      }
      case 'diario_rapido': {
        const restoredItem = rawItem as QuickDiaryItem2027;
        const nextReg: PlanningRegistros2027 = {
          ...latestDataRef.current.registros2027,
          quickDiary: [
            { ...restoredItem, ...stamp },
            ...latestDataRef.current.registros2027.quickDiary.filter(
              (d) => d.id !== restoredItem.id
            ),
          ],
        };
        setRegistros2027(nextReg);
        saveRegistros2027(nextReg);
        latestDataRef.current = { ...latestDataRef.current, registros2027: nextReg };
        break;
      }
      case 'demanda_extraordinaria': {
        const restoredItem = rawItem as ExtraordinaryDemand2027;
        const nextReg: PlanningRegistros2027 = {
          ...latestDataRef.current.registros2027,
          extraordinaryDemands: [
            { ...restoredItem, ...stamp },
            ...latestDataRef.current.registros2027.extraordinaryDemands.filter(
              (d) => d.id !== restoredItem.id
            ),
          ],
        };
        setRegistros2027(nextReg);
        saveRegistros2027(nextReg);
        latestDataRef.current = { ...latestDataRef.current, registros2027: nextReg };
        break;
      }
      case 'registro_meta': {
        const {
          goalNumber: _gn,
          actionCode: _ac,
          actionTitle: _at,
          ...activityBase
        } = rawItem;
        const restoredRec = activityBase as ActivityRecord2027;
        const alreadyExists = latestDataRef.current.registros2027.activities.some(
          (a) => a.id === restoredRec.id
        );
        const nextReg: PlanningRegistros2027 = {
          ...latestDataRef.current.registros2027,
          activities: [
            { ...restoredRec, ...stamp },
            ...latestDataRef.current.registros2027.activities.filter(
              (a) => a.id !== restoredRec.id
            ),
          ],
        };
        setRegistros2027(nextReg);
        saveRegistros2027(nextReg);

        let nextGoals = latestDataRef.current.goals2027;
        if (!alreadyExists) {
          nextGoals = nextGoals.map((g) => {
            if (g.id !== restoredRec.goalId) return g;
            return {
              ...g,
              actions: g.actions.map((a) => {
                if (a.id !== restoredRec.actionId) return a;
                return {
                  ...a,
                  realizadoAtual: Math.max(
                    0,
                    (a.realizadoAtual || 0) + (Number(restoredRec.quantity) || 1)
                  ),
                };
              }),
            };
          });
          setGoals2027(nextGoals);
          saveGoals2027(nextGoals);
        }

        latestDataRef.current = {
          ...latestDataRef.current,
          registros2027: nextReg,
          goals2027: nextGoals,
        };
        break;
      }
      case 'apontamento': {
        const restoredItem = rawItem as SupportRecord;
        const nextList = [
          { ...restoredItem, ...stamp },
          ...latestDataRef.current.apontamentos.filter((a) => a.id !== restoredItem.id),
        ];
        setApontamentos(nextList);
        saveApontamentos(nextList);
        latestDataRef.current = { ...latestDataRef.current, apontamentos: nextList };
        break;
      }
      case 'rascunho': {
        const restoredItem = rawItem as DraftHistoryItem;
        const nextHistory = [
          restoredItem,
          ...draftHistory.filter((d) => d.id !== restoredItem.id),
        ].slice(0, 20);
        setDraftHistory(nextHistory);
        saveDraftHistory(nextHistory);
        break;
      }
      default:
        return { ok: false, error: 'Tipo de registro não suportado para restauração.' };
    }

    const restoredAt = getCurrentActionDateTimeBr();
    const markedAudit = latestDataRef.current.auditoria.map((a) =>
      a.id === auditId && a.dadosExcluidos
        ? {
            ...a,
            dadosExcluidos: {
              ...a.dadosExcluidos,
              restauradoEm: restoredAt,
            },
          }
        : a
    );
    latestDataRef.current = { ...latestDataRef.current, auditoria: markedAudit };
    setAuditoria(markedAudit);
    saveAuditoria(markedAudit);

    appendAuditLog(
      'Restauração de Item Excluído',
      `[${payload.rotuloTipo}] "${payload.tituloResumo || entry.detalhes}" restaurado a partir do log de auditoria.`,
      undefined,
      undefined,
      'base_usuarios'
    );
    return { ok: true };
  };

  const applyCloudPayloadToState = useCallback(
    (
      pulled: Awaited<ReturnType<typeof pullAllFromSheets>>,
      activeUrl: string
    ): { seededBootstrapAdmin: boolean } => {
      let seededBootstrapAdmin = false;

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

      // Usuários e validação/revogação em tempo real da sessão ativa
      let nextUsers: SystemUser[] | null = null;
      if (pulled.usuarios !== undefined) {
        const normalizedUsers = normalizeUsuarios(pulled.usuarios);
        if (normalizedUsers.length > 0) {
          nextUsers = normalizedUsers;
        } else {
          nextUsers = [createBootstrapAdminUser()];
          seededBootstrapAdmin = true;
        }
      } else if (latestDataRef.current.usuarios.length === 0) {
        nextUsers = [createBootstrapAdminUser()];
        seededBootstrapAdmin = true;
      }

      if (nextUsers) {
        setUsuarios(nextUsers);
        saveUsuarios(nextUsers);
        latestDataRef.current = { ...latestDataRef.current, usuarios: nextUsers };

        const activeSession = currentUserRef.current;
        if (activeSession) {
          const matchedUser = nextUsers.find(
            (u) =>
              u.id === activeSession.id ||
              u.usuario.toLowerCase() === activeSession.usuario.toLowerCase()
          );
          if (!matchedUser || matchedUser.status !== 'ativo') {
            clearUserSession();
            setCurrentUser(null);
            setIsProfileModalOpen(false);
            setSessionNotice(
              'Seu acesso não está ativo ou foi removido pelo administrador.'
            );
          } else {
            const refreshedSession = buildSessionFromUser(
              matchedUser,
              activeSession.dataLogin
            );
            const changed =
              refreshedSession.id !== activeSession.id ||
              refreshedSession.usuario !== activeSession.usuario ||
              refreshedSession.nomeCompleto !== activeSession.nomeCompleto ||
              (refreshedSession.nomeCreditos || '') !== (activeSession.nomeCreditos || '') ||
              refreshedSession.cargo !== activeSession.cargo ||
              refreshedSession.setor !== activeSession.setor ||
              refreshedSession.perfil !== activeSession.perfil;
            if (changed) {
              saveUserSession(refreshedSession);
              setCurrentUser(refreshedSession);
            }
          }
        }
      }

      if (pulled.auditoria !== undefined) {
        const nextAudit = normalizeAuditoria(pulled.auditoria);
        setAuditoria(nextAudit);
        saveAuditoria(nextAudit);
        latestDataRef.current = { ...latestDataRef.current, auditoria: nextAudit };
      }

      return { seededBootstrapAdmin };
    },
    []
  );

  const loadInitialCloudData = useCallback(async () => {
    const url = (latestDataRef.current.knowledgeBase.appsScriptUrl?.trim() || DEFAULT_GAS_URL).trim();
    if (!url || !url.startsWith('https://')) {
      setCloudSyncStatus('unconfigured');
      if (latestDataRef.current.usuarios.length === 0) {
        const seeded = [createBootstrapAdminUser()];
        setUsuarios(seeded);
        saveUsuarios(seeded);
        latestDataRef.current = { ...latestDataRef.current, usuarios: seeded };
      }
      return;
    }

    setIsSyncingSheets(true);
    setIsRefreshingSolicitacoes(true);
    setCloudSyncStatus('syncing');
    setCloudSyncError(null);

    try {
      const pulled = await pullAllFromSheets(url);
      const { seededBootstrapAdmin } = applyCloudPayloadToState(pulled, url);
      isCloudLoadedRef.current = true;
      setIsCloudLoaded(true);
      setCloudSyncStatus('synced');
      if (seededBootstrapAdmin) {
        scheduleAutoSync(url);
      }
    } catch (err: any) {
      // Mantém isCloudLoaded = false para impedir qualquer sobrescrita (POST) na planilha
      setCloudSyncStatus('error');
      setCloudSyncError(
        err?.message ||
          'Falha ao carregar dados iniciais da planilha. Salvamento automático bloqueado por segurança.'
      );
      if (latestDataRef.current.usuarios.length === 0) {
        const fallbackAdmin = [createBootstrapAdminUser()];
        setUsuarios(fallbackAdmin);
        saveUsuarios(fallbackAdmin);
        latestDataRef.current = { ...latestDataRef.current, usuarios: fallbackAdmin };
      }
    } finally {
      setIsSyncingSheets(false);
      setIsRefreshingSolicitacoes(false);
    }
  }, [applyCloudPayloadToState, scheduleAutoSync]);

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
    const stamp = getActionStamp();
    const stampedRecord: ActivityRecord2027 = {
      ...record,
      ...stamp,
    };
    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      activities: [stampedRecord, ...registros2027.activities],
    };
    const nextGoals = goals2027.map((g) => {
      if (g.id !== stampedRecord.goalId) return g;
      return {
        ...g,
        actions: g.actions.map((a) => {
          if (a.id !== stampedRecord.actionId) return a;
          const nextRealizado = Math.max(0, (a.realizadoAtual || 0) + stampedRecord.quantity);
          let nextStatus = a.status;
          if (stampedRecord.validationStatus === 'Aguardando') {
            if (nextStatus !== 'Concluída') nextStatus = 'Aguardando';
          } else if (
            stampedRecord.validationStatus === 'Publicado/Concluído' &&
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
            ...(nextStatus !== a.status ? stamp : {}),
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
    const goalObj = nextGoals.find((g) => g.id === stampedRecord.goalId);
    const actObj = goalObj?.actions.find((a) => a.id === stampedRecord.actionId);
    appendAuditLog(
      'Registro Vinculado a Meta/Ação',
      `${goalObj?.number || stampedRecord.goalId} · ${actObj?.code || stampedRecord.actionId} | "${stampedRecord.title || actObj?.title || 'Entrega'}" (Qtd: ${stampedRecord.quantity})`,
      undefined,
      undefined,
      'solicitacoes_metas'
    );
  };

  const handleUpdateActivityRecord = (updated: ActivityRecord2027) => {
    const nowIso = new Date().toISOString();
    const stamp = getActionStamp();
    const stampedUpdated: ActivityRecord2027 = {
      ...updated,
      ...stamp,
    };
    const oldRecord = registros2027.activities.find((a) => a.id === stampedUpdated.id);
    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      activities: registros2027.activities.map((a) =>
        a.id === stampedUpdated.id ? stampedUpdated : a
      ),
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
        if (stampedUpdated.goalId === g.id && stampedUpdated.actionId === a.id) {
          delta += stampedUpdated.quantity || 0;
          touched = true;
        }
        if (!touched) return a;

        const nextRealizado = Math.max(0, (a.realizadoAtual || 0) + delta);
        let nextStatus = a.status;
        if (stampedUpdated.goalId === g.id && stampedUpdated.actionId === a.id) {
          if (stampedUpdated.validationStatus === 'Aguardando' && nextStatus !== 'Concluída') {
            nextStatus = 'Aguardando';
          } else if (
            stampedUpdated.validationStatus === 'Publicado/Concluído' &&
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
            stampedUpdated.goalId === g.id && stampedUpdated.actionId === a.id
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
    const updGoal = nextGoals.find((g) => g.id === stampedUpdated.goalId);
    const updAct = updGoal?.actions.find((a) => a.id === stampedUpdated.actionId);
    appendAuditLog(
      'Edição de Registro de Meta',
      `${updGoal?.number || stampedUpdated.goalId} · ${updAct?.code || stampedUpdated.actionId} | "${stampedUpdated.title || updAct?.title || 'Entrega'}" (Qtd: ${stampedUpdated.quantity})`,
      undefined,
      undefined,
      'solicitacoes_metas'
    );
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

    if (target) {
      const targetGoal = goals2027.find((g) => g.id === target.goalId);
      const targetAct = targetGoal?.actions.find((a) => a.id === target.actionId);
      const label = target.title || target.observations || targetAct?.title || target.actionId;
      appendAuditLog(
        'Exclusão de Registro de Meta',
        `${targetGoal?.number || target.goalId} · ${targetAct?.code || target.actionId} | "${label}" (Qtd: ${target.quantity}, Data: ${target.date || 'Sem data'})`,
        undefined,
        {
          tipoRegistro: 'registro_meta',
          rotuloTipo: 'Registro de Meta 2027',
          tituloResumo: label,
          restauravel: true,
          item: {
            ...target,
            goalNumber: targetGoal?.number,
            actionCode: targetAct?.code,
            actionTitle: targetAct?.title,
          },
        },
        'exclusoes'
      );
    } else {
      scheduleAutoSync();
    }
  };

  const handleAddGoalAction = (goalId: string, action: GoalAction2027) => {
    const stampedAction: GoalAction2027 = {
      ...action,
      ...getActionStamp(),
    };
    const targetGoal = goals2027.find((g) => g.id === goalId);
    const nextGoals = goals2027.map((g) => {
      if (g.id !== goalId) return g;
      return {
        ...g,
        actions: [...g.actions, stampedAction],
      };
    });
    setGoals2027(nextGoals);
    saveGoals2027(nextGoals);
    latestDataRef.current = { ...latestDataRef.current, goals2027: nextGoals };
    appendAuditLog(
      'Criação de Ação em Meta',
      `${targetGoal?.number || goalId} · ${stampedAction.code} ("${stampedAction.title}")`,
      undefined,
      undefined,
      'solicitacoes_metas'
    );
  };

  const handleAddQuickDiaryBatch = (items: QuickDiaryItem2027[]) => {
    if (items.length === 0) return;
    const stamp = getActionStamp();
    const stampedItems = items.map((item) => ({
      ...item,
      ...stamp,
    }));
    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      quickDiary: [...stampedItems, ...registros2027.quickDiary],
    };
    handleUpdateRegistros2027(nextRegistros);
    const firstSnippet =
      stampedItems[0].description.length > 80
        ? `${stampedItems[0].description.slice(0, 77)}...`
        : stampedItems[0].description;
    appendAuditLog(
      'Lançamento no Diário Rápido',
      `${stampedItems.length} ${stampedItems.length === 1 ? 'item adicionado' : 'itens adicionados'} (ex.: "${firstSnippet}").`,
      undefined,
      undefined,
      'solicitacoes_metas'
    );
  };

  const handleUpdateQuickDiaryItems = (updatedItems: QuickDiaryItem2027[]) => {
    const prevMap = new Map(registros2027.quickDiary.map((d) => [d.id, d]));
    const stamp = getActionStamp();
    const stamped = updatedItems.map((item) => {
      const prev = prevMap.get(item.id);
      if (
        !prev ||
        prev.description !== item.description ||
        prev.date !== item.date ||
        prev.classifiedActionId !== item.classifiedActionId
      ) {
        return { ...item, ...stamp };
      }
      return item;
    });
    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      quickDiary: stamped,
    };
    handleUpdateRegistros2027(nextRegistros);
  };

  const handleDeleteQuickDiary = (id: string) => {
    const target = registros2027.quickDiary.find((d) => d.id === id);
    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      quickDiary: registros2027.quickDiary.filter((d) => d.id !== id),
    };
    setRegistros2027(nextRegistros);
    saveRegistros2027(nextRegistros);
    latestDataRef.current = { ...latestDataRef.current, registros2027: nextRegistros };
    if (target) {
      const snippet =
        target.description.length > 90
          ? `${target.description.slice(0, 87)}...`
          : target.description;
      appendAuditLog(
        'Exclusão do Diário Rápido',
        `"${snippet}" (Data: ${target.date || 'Sem data'})`,
        undefined,
        {
          tipoRegistro: 'diario_rapido',
          rotuloTipo: 'Item do Diário Rápido',
          tituloResumo: snippet,
          restauravel: true,
          item: { ...target },
        },
        'exclusoes'
      );
    } else {
      scheduleAutoSync();
    }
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
    const stamp = getActionStamp();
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
        ...stamp,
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
    appendAuditLog(
      'Vinculação de Diário Rápido a Meta/Ação',
      `${createdRecords.length} ${createdRecords.length === 1 ? 'item vinculado' : 'itens vinculados'} a metas do Planejamento 2027 (status: ${params.validationStatus}).`,
      undefined,
      undefined,
      'solicitacoes_metas'
    );
  };

  const handleBatchMoveDiaryToExtraordinary = (diaryIds: string[]) => {
    const idSet = new Set(diaryIds);
    const selectedItems = registros2027.quickDiary.filter((d) => idSet.has(d.id));
    if (selectedItems.length === 0) return;

    const nowIso = new Date().toISOString();
    const stamp = getActionStamp();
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
        ...stamp,
      };
    });

    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      quickDiary: registros2027.quickDiary.filter((d) => !idSet.has(d.id)),
      extraordinaryDemands: [...newDemands, ...registros2027.extraordinaryDemands],
    };
    handleUpdateRegistros2027(nextRegistros);
    appendAuditLog(
      'Transferência para Demandas Extraordinárias',
      `${newDemands.length} ${newDemands.length === 1 ? 'item movido' : 'itens movidos'} do Diário Rápido para Demandas Extraordinárias.`,
      undefined,
      undefined,
      'solicitacoes_metas'
    );
  };

  const handleAddExtraordinaryDemand = (demand: ExtraordinaryDemand2027) => {
    const stampedDemand: ExtraordinaryDemand2027 = {
      ...demand,
      ...getActionStamp(),
    };
    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      extraordinaryDemands: [stampedDemand, ...registros2027.extraordinaryDemands],
    };
    handleUpdateRegistros2027(nextRegistros);
    const snippet =
      stampedDemand.description.length > 90
        ? `${stampedDemand.description.slice(0, 87)}...`
        : stampedDemand.description;
    appendAuditLog(
      'Criação de Demanda Extraordinária',
      `${stampedDemand.requester} (${stampedDemand.origin}): "${snippet}"`,
      undefined,
      undefined,
      'solicitacoes_metas'
    );
  };

  const handleUpdateExtraordinaryDemand = (updated: ExtraordinaryDemand2027) => {
    const stampedUpdated: ExtraordinaryDemand2027 = {
      ...updated,
      ...getActionStamp(),
    };
    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      extraordinaryDemands: registros2027.extraordinaryDemands.map((d) =>
        d.id === stampedUpdated.id ? stampedUpdated : d
      ),
    };
    handleUpdateRegistros2027(nextRegistros);
    const snippet =
      stampedUpdated.description.length > 90
        ? `${stampedUpdated.description.slice(0, 87)}...`
        : stampedUpdated.description;
    appendAuditLog(
      'Edição de Demanda Extraordinária',
      `${stampedUpdated.requester} (${stampedUpdated.origin}): "${snippet}"`,
      undefined,
      undefined,
      'solicitacoes_metas'
    );
  };

  const handleDeleteExtraordinaryDemand = (id: string) => {
    const target = registros2027.extraordinaryDemands.find((d) => d.id === id);
    const nextRegistros: PlanningRegistros2027 = {
      ...registros2027,
      extraordinaryDemands: registros2027.extraordinaryDemands.filter((d) => d.id !== id),
    };
    setRegistros2027(nextRegistros);
    saveRegistros2027(nextRegistros);
    latestDataRef.current = { ...latestDataRef.current, registros2027: nextRegistros };
    if (target) {
      const snippet =
        target.description.length > 90
          ? `${target.description.slice(0, 87)}...`
          : target.description;
      appendAuditLog(
        'Exclusão de Demanda Extraordinária',
        `${target.requester} (${target.origin}): "${snippet}" (Data: ${target.date || 'Sem data'})`,
        undefined,
        {
          tipoRegistro: 'demanda_extraordinaria',
          rotuloTipo: 'Demanda Extraordinária',
          tituloResumo: `${target.requester}: ${snippet}`,
          restauravel: true,
          item: { ...target },
        },
        'exclusoes'
      );
    } else {
      scheduleAutoSync();
    }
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
      const { seededBootstrapAdmin } = applyCloudPayloadToState(pulled, url);
      isCloudLoadedRef.current = true;
      setIsCloudLoaded(true);
      setCloudSyncStatus('synced');
      if (seededBootstrapAdmin) {
        scheduleAutoSync(url);
      }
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
    const target = draftHistory.find((d) => d.id === id);
    const updated = removeDraftFromHistory(id);
    setDraftHistory(updated);
    if (target) {
      appendAuditLog(
        'Exclusão de Rascunho',
        `[${target.formatType}] "${target.title}"`,
        undefined,
        {
          tipoRegistro: 'rascunho',
          rotuloTipo: 'Rascunho de Produção',
          tituloResumo: target.title,
          restauravel: true,
          item: { ...target },
        },
        'exclusoes'
      );
    }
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

  const hasAnyAiConfigured = Boolean(knowledgeBase.gemini_key?.trim());

  const hasAppsScriptConfigured = Boolean(
    knowledgeBase.appsScriptUrl?.trim() || DEFAULT_GAS_URL
  );

  // Enforce Login Screen before rendering main workspace
  if (!currentUser) {
    return (
      <LoginScreen
        onLogin={handleLogin}
        onRequestAccess={handleRequestAccess}
        cloudSyncStatus={cloudSyncStatus}
        isCloudLoaded={isCloudLoaded}
        cloudSyncError={cloudSyncError}
        onRetryCloudLoad={() => {
          loadInitialCloudData().catch(() => {});
        }}
        sessionNotice={sessionNotice}
      />
    );
  }

  const pendingAccessCount = usuarios.filter((u) => u.status === 'pendente').length;
  const pendingKbRuleSuggestions = apontamentos.filter(
    (a) => a.isRegraBase && a.regraBase?.statusValidacao === 'Aguardando Validação'
  );
  const pendingSupportCount = apontamentos.filter(
    (a) => !a.isRegraBase && a.status !== 'Concluído'
  ).length;

  return (
    <div className="min-h-screen bg-[#F8F7F6] text-[#1C1917] font-sans selection:bg-[#4C1D24] selection:text-white flex">
      {/* Fixed Left Sidebar (2 Modules + Admin/Support/Settings Footer) */}
      <Sidebar
        activePage={activePage}
        onSelectPage={(page) => {
          if (page === 'admin_management' && !isAdminOrMaster(currentUser.perfil)) {
            return;
          }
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
          if (page !== 'knowledge') {
            setRequestedKnowledgeTab(null);
          }
          if (page === 'pending_requests' && hasAppsScriptConfigured) {
            handleRefreshSolicitacoesFromSheets();
          }
          setActivePage(page);
          window.scrollTo(0, 0);
        }}
        currentUser={currentUser}
        onLogout={handleLogout}
        onOpenProfileModal={() => setIsProfileModalOpen(true)}
        pendingRequestsCount={solicitacoes.length}
        pendingDiaryCount={registros2027.quickDiary.length}
        pendingSupportCount={pendingSupportCount}
        pendingAccessCount={pendingAccessCount}
        pendingKbRulesCount={pendingKbRuleSuggestions.length}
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

        {/* Discreet Pending Access Request Banner for Admin / Master */}
        {isAdminOrMaster(currentUser.perfil) && pendingAccessCount > 0 && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div className="flex items-center gap-2 text-xs text-amber-950">
              <Clock className="w-4 h-4 text-[#854D0E] shrink-0" strokeWidth={1.75} />
              <span>
                Há <strong>{pendingAccessCount}</strong>{' '}
                {pendingAccessCount === 1
                  ? 'solicitação de acesso aguardando aprovação.'
                  : 'solicitações de acesso aguardando aprovação.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setRequestedAdminTab({ tab: 'users', timestamp: Date.now() });
                setActivePage('admin_management');
                window.scrollTo(0, 0);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors cursor-pointer"
            >
              <span>Revisar Solicitações</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        )}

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
              onAddManualPendingRequest={handleAddManualSolicitacao}
              onUpdatePendingRequest={handleUpdateSolicitacao}
              onArchivePendingRequest={handleArchiveSolicitacao}
              onRestoreArchivedRequest={handleRestoreSolicitacao}
              onDeletePendingRequest={handleDeleteSolicitacao}
              onDeleteArchivedRequest={handleDeleteSolicitacaoArquivada}
              onAuditLog={handlePageAuditLog}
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
              currentUser={currentUser}
              knowledgeBase={knowledgeBase}
              onUpdateKnowledgeBase={handleUpdateKnowledgeBase}
              cerimonialAuthoritiesText={cerimonialAuthoritiesText}
              onChangeCerimonialAuthoritiesText={setCerimonialAuthoritiesText}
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
              onAuditLog={handlePageAuditLog}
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
              prefillRequest={prefillDesignRequest}
              onGoToSettings={() => setActivePage('settings')}
              onAuditLog={handlePageAuditLog}
            />
          )}

          {activePage === 'knowledge' && (
            <KnowledgeBasePage
              currentUser={currentUser}
              knowledgeBase={knowledgeBase}
              pendingRuleSuggestions={pendingKbRuleSuggestions}
              requestedTab={requestedKnowledgeTab}
              onUpdateKnowledgeBase={handleUpdateKnowledgeBase}
              onApproveDirectRule={handleApproveDirectRule}
              onSubmitRuleSuggestion={handleSubmitRuleSuggestion}
              onAuthorizeRuleSuggestion={handleAuthorizeRuleSuggestion}
              onRejectRuleSuggestion={handleRejectRuleSuggestion}
              onAuditLog={handlePageAuditLog}
              onGoToSettings={() => setActivePage('settings')}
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
              onAuditLog={handlePageAuditLog}
            />
          )}

          {activePage === 'planning_reports' && (
            <PlanningReportsPage
              goals={goals2027}
              registros={registros2027}
              knowledgeBase={knowledgeBase}
              currentUser={currentUser}
              prefillReportRequest={prefillReportRequest}
              onUpdateActivityRecord={handleUpdateActivityRecord}
              onDeleteActivityRecord={handleDeleteActivityRecord}
              onUpdateExtraordinaryDemand={handleUpdateExtraordinaryDemand}
              onDeleteExtraordinaryDemand={handleDeleteExtraordinaryDemand}
              onAuditLog={handlePageAuditLog}
            />
          )}

          {/* RODAPÉ: GESTÃO E AUDITORIA (SOMENTE ADMIN / MASTER) */}
          {activePage === 'admin_management' && isAdminOrMaster(currentUser.perfil) && (
            <AdminManagementPage
              currentUser={currentUser}
              usuarios={usuarios}
              auditoria={auditoria}
              requestedTab={requestedAdminTab}
              onCreateUser={handleCreateUser}
              onUpdateUser={handleUpdateUser}
              onApproveUser={handleApproveUser}
              onToggleUserStatus={handleToggleUserStatus}
              onDeleteUser={handleDeleteUser}
              onDeleteAuditEntry={handleDeleteAuditEntry}
              onClearAuditLog={handleClearAuditLog}
              onRestoreDeletedItem={handleRestoreDeletedItem}
            />
          )}

          {/* RODAPÉ: APRIMORAMENTO E SUPORTE */}
          {activePage === 'support' && (
            <SupportFeedbackPage
              apontamentos={apontamentos}
              currentUser={currentUser}
              hasAppsScriptUrl={hasAppsScriptConfigured}
              onAddRecord={handleAddSupportRecord}
              onUpdateStatus={handleUpdateSupportStatus}
              onDeleteRecord={handleDeleteSupportRecord}
            />
          )}

          {/* RODAPÉ: CONFIGURAÇÕES E SINCRONIZAÇÃO */}
          {activePage === 'settings' && (
            <SettingsPage
              currentUser={currentUser}
              knowledgeBase={knowledgeBase}
              draftHistory={draftHistory}
              goals2027={goals2027}
              registros2027={registros2027}
              apontamentos={apontamentos}
              solicitacoes={solicitacoes}
              solicitacoesArquivadas={solicitacoesArquivadas}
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

      <ProfileModal
        isOpen={isProfileModalOpen}
        currentUser={currentUser}
        onClose={() => setIsProfileModalOpen(false)}
        onSaveProfile={handleUpdateOwnProfile}
      />
    </div>
  );
}
