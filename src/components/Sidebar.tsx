import React from 'react';
import {
  PenLine,
  PenTool,
  BookOpen,
  Inbox,
  Palette,
  LayoutDashboard,
  Target,
  ClipboardList,
  FileBarChart2,
  Settings,
  X,
  CloudCheck,
  Cloud,
  CloudOff,
  RefreshCw,
  MessageSquarePlus,
  ShieldCheck,
  LogOut,
  User,
  UserCog,
} from 'lucide-react';
import { NavPage, CloudSyncStatus, UserSession } from '../types';
import { isAdminOrMaster, getUserRoleShortLabel } from '../utils/authUtils';

interface SidebarProps {
  activePage: NavPage;
  onSelectPage: (page: NavPage) => void;
  currentUser: UserSession;
  onLogout: () => void;
  onOpenProfileModal: () => void;
  pendingRequestsCount?: number;
  pendingKbRulesCount?: number;
  pendingDiaryCount: number;
  pendingSupportCount?: number;
  pendingAccessCount?: number;
  hasAppsScriptConfigured: boolean;
  hasAnyAiConfigured: boolean;
  isCloudLoaded: boolean;
  cloudSyncStatus: CloudSyncStatus;
  cloudSyncError?: string | null;
  lastSyncAt?: string;
  onForceSync: () => void;
  onRetryCloudLoad?: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onSelectPage,
  currentUser,
  onLogout,
  onOpenProfileModal,
  pendingRequestsCount = 0,
  pendingKbRulesCount = 0,
  pendingDiaryCount,
  pendingSupportCount = 0,
  pendingAccessCount = 0,
  hasAppsScriptConfigured,
  hasAnyAiConfigured,
  isCloudLoaded,
  cloudSyncStatus,
  cloudSyncError,
  lastSyncAt,
  onForceSync,
  onRetryCloudLoad,
  mobileOpen,
  onCloseMobile,
}) => {
  const module1Items: Array<{
    id: NavPage;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    count?: number;
    isHighlightBadge?: boolean;
    isAlertBadge?: boolean;
  }> = [
    {
      id: 'pending_requests',
      label: 'Solicitações Pendentes',
      icon: Inbox,
      count: pendingRequestsCount,
      isHighlightBadge: true,
    },
    {
      id: 'production',
      label: 'Redação e Produção',
      icon: PenTool,
    },
    {
      id: 'design_studio',
      label: 'Estúdio Criativo (Design)',
      icon: Palette,
    },
    {
      id: 'knowledge',
      label: 'Base de Conhecimento',
      icon: BookOpen,
      count: isAdminOrMaster(currentUser.perfil) ? pendingKbRulesCount : 0,
      isAlertBadge: true,
    },
  ];

  const module2Items: Array<{
    id: NavPage;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    count?: number;
  }> = [
    { id: 'planning_dashboard', label: 'Painel Geral', icon: LayoutDashboard },
    { id: 'planning_goals', label: 'Metas e Ações', icon: Target },
    {
      id: 'planning_register',
      label: 'Registro de Atividades',
      icon: ClipboardList,
      count: pendingDiaryCount,
    },
    { id: 'planning_reports', label: 'Relatórios', icon: FileBarChart2 },
  ];

  const handleNavClick = (page: NavPage) => {
    onSelectPage(page);
    onCloseMobile();
  };

  const renderNavButton = (item: {
    id: NavPage;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    count?: number;
    isHighlightBadge?: boolean;
    isAlertBadge?: boolean;
  }) => {
    const Icon = item.icon;
    const isActive = activePage === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleNavClick(item.id)}
        className={`relative w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-sm text-[13px] transition-colors duration-150 cursor-pointer whitespace-nowrap ${
          isActive
            ? 'bg-zinc-200/80 text-zinc-900 font-medium'
            : 'text-zinc-600 font-normal hover:bg-zinc-200/50 hover:text-zinc-900'
        }`}
      >
        {isActive && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 bg-[#4C1D24] rounded-sm"
          />
        )}
        <span className="flex items-center gap-2 min-w-0">
          <Icon
            className={`w-4 h-4 shrink-0 ${
              isActive ? 'text-[#4C1D24]' : 'text-zinc-500'
            }`}
            strokeWidth={1.75}
          />
          <span className="truncate">{item.label}</span>
        </span>
        {typeof item.count === 'number' &&
          item.count > 0 &&
          (item.isAlertBadge ? (
            <span
              title={`${item.count} sugestão(ões) de regra aguardando autorização`}
              className="px-1.5 py-0.5 rounded-sm text-[10px] font-semibold font-mono tabular-nums bg-amber-100 text-amber-900 border border-amber-300 shrink-0 leading-none"
            >
              {item.count}
            </span>
          ) : item.isHighlightBadge ? (
            <span className="px-1.5 py-0.5 rounded-sm text-[10px] font-semibold font-mono tabular-nums bg-[#4C1D24]/10 text-[#4C1D24] border border-[#4C1D24]/20 shrink-0 leading-none">
              {item.count}
            </span>
          ) : (
            <span className="text-[11px] font-mono tabular-nums text-zinc-500 shrink-0">
              {item.count}
            </span>
          ))}
      </button>
    );
  };

  const isAdminActive = activePage === 'admin_management';
  const isSupportActive = activePage === 'support';
  const isSettingsActive = activePage === 'settings';

  const formattedSyncTime = (() => {
    if (!lastSyncAt) return '';
    try {
      return new Date(lastSyncAt).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  })();

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-zinc-900/40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-zinc-100/80 text-zinc-900 flex flex-col border-r border-zinc-200 transition-transform duration-150 lg:translate-x-0 print:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Block */}
        <div className="px-4 py-3.5 border-b border-zinc-200 flex items-center justify-between gap-2.5 bg-zinc-100">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-sm bg-[#4C1D24] flex items-center justify-center shrink-0 text-white">
              <PenLine className="w-3.5 h-3.5" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-[13px] tracking-tight text-zinc-900 truncate leading-tight">
                estag.IA_ecom
              </div>
              <div className="text-[11px] text-zinc-500 truncate leading-tight">
                CRSC · Ecom
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1 rounded-sm text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 cursor-pointer"
            aria-label="Fechar menu"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Navigation Modules */}
        <nav
          className="flex-1 px-2.5 py-3 space-y-5 overflow-y-auto"
          aria-label="Navegação principal"
        >
          {/* Módulo 1 */}
          <div className="space-y-1">
            <div className="px-2.5 pb-0.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Produção de Conteúdos
            </div>
            <div className="space-y-0.5">{module1Items.map(renderNavButton)}</div>
          </div>

          {/* Módulo 2 */}
          <div className="space-y-1">
            <div className="px-2.5 pb-0.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Planejamento 2027
            </div>
            <div className="space-y-0.5">{module2Items.map(renderNavButton)}</div>
          </div>
        </nav>

        {/* Bottom Institutional Footer */}
        <div className="p-2.5 border-t border-zinc-200 space-y-1 bg-zinc-100/90">
          {/* Cloud Sync Panel */}
          <div className="px-2.5 py-2 mb-1.5 rounded-sm bg-white border border-zinc-200 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                {cloudSyncStatus === 'syncing' ? (
                  <RefreshCw
                    className="w-3.5 h-3.5 text-[#4C1D24] animate-spin shrink-0"
                    strokeWidth={1.75}
                  />
                ) : cloudSyncStatus === 'error' ? (
                  <CloudOff
                    className="w-3.5 h-3.5 text-red-700 shrink-0"
                    strokeWidth={1.75}
                  />
                ) : cloudSyncStatus === 'unconfigured' ? (
                  <Cloud
                    className="w-3.5 h-3.5 text-zinc-400 shrink-0"
                    strokeWidth={1.75}
                  />
                ) : (
                  <CloudCheck
                    className="w-3.5 h-3.5 text-emerald-700 shrink-0"
                    strokeWidth={1.75}
                  />
                )}

                <span
                  className="text-[11px] font-medium text-zinc-700 truncate"
                  title={cloudSyncError || undefined}
                >
                  {!isCloudLoaded
                    ? cloudSyncStatus === 'error'
                      ? 'Falha ao carregar nuvem'
                      : cloudSyncStatus === 'unconfigured'
                      ? 'Somente local'
                      : 'Carregando da nuvem...'
                    : cloudSyncStatus === 'syncing'
                    ? 'Sincronizando...'
                    : cloudSyncStatus === 'error'
                    ? 'Erro ao sincronizar'
                    : cloudSyncStatus === 'unconfigured'
                    ? 'Somente local'
                    : 'Sincronizado na nuvem'}
                </span>
              </div>

              {formattedSyncTime && cloudSyncStatus !== 'syncing' && (
                <span className="text-[10px] font-mono tabular-nums text-zinc-400 shrink-0">
                  {formattedSyncTime}
                </span>
              )}
            </div>

            {hasAppsScriptConfigured &&
              (!isCloudLoaded && cloudSyncStatus === 'error' && onRetryCloudLoad ? (
                <button
                  type="button"
                  onClick={onRetryCloudLoad}
                  className="w-full flex items-center justify-center gap-1.5 py-1 px-2 rounded-sm border border-red-300 bg-red-50 hover:bg-red-100 text-[11px] font-medium text-red-800 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" strokeWidth={1.75} />
                  <span>Recarregar da Nuvem</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onForceSync}
                  disabled={!isCloudLoaded || cloudSyncStatus === 'syncing'}
                  className="w-full flex items-center justify-center gap-1.5 py-1 px-2 rounded-sm border border-zinc-300 bg-white hover:bg-zinc-50 text-[11px] font-medium text-zinc-700 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3 h-3 ${cloudSyncStatus === 'syncing' ? 'animate-spin' : ''}`}
                    strokeWidth={1.75}
                  />
                  <span>
                    {!isCloudLoaded ? 'Aguardando leitura...' : 'Forçar Sincronização'}
                  </span>
                </button>
              ))}
          </div>

          {isAdminOrMaster(currentUser.perfil) && (
            <button
              type="button"
              onClick={() => handleNavClick('admin_management')}
              className={`relative w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-sm text-[13px] transition-colors cursor-pointer ${
                isAdminActive
                  ? 'bg-zinc-200/80 text-zinc-900 font-medium'
                  : 'text-zinc-600 hover:bg-zinc-200/50 hover:text-zinc-900'
              }`}
            >
              {isAdminActive && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 bg-[#4C1D24] rounded-sm"
                />
              )}
              <span className="flex items-center gap-2 min-w-0">
                <ShieldCheck
                  className={`w-4 h-4 shrink-0 ${
                    isAdminActive ? 'text-[#4C1D24]' : 'text-zinc-500'
                  }`}
                  strokeWidth={1.75}
                />
                <span className="truncate">Gestão e Auditoria</span>
              </span>
              {pendingAccessCount > 0 && (
                <span
                  title={`${pendingAccessCount} solicitação(ões) de acesso aguardando aprovação`}
                  className="px-1.5 py-0.5 rounded-sm text-[10px] font-semibold font-mono tabular-nums bg-amber-100 text-amber-900 border border-amber-300 shrink-0 leading-none"
                >
                  {pendingAccessCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => handleNavClick('support')}
            className={`relative w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-sm text-[13px] transition-colors cursor-pointer ${
              isSupportActive
                ? 'bg-zinc-200/80 text-zinc-900 font-medium'
                : 'text-zinc-600 hover:bg-zinc-200/50 hover:text-zinc-900'
            }`}
          >
            {isSupportActive && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 bg-[#4C1D24] rounded-sm"
              />
            )}
            <span className="flex items-center gap-2 min-w-0">
              <MessageSquarePlus
                className={`w-4 h-4 shrink-0 ${
                  isSupportActive ? 'text-[#4C1D24]' : 'text-zinc-500'
                }`}
                strokeWidth={1.75}
              />
              <span className="truncate">Aprimoramento e Suporte</span>
            </span>
            {pendingSupportCount > 0 && (
              <span className="text-[11px] font-mono tabular-nums text-zinc-500 shrink-0">
                {pendingSupportCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleNavClick('settings')}
            className={`relative w-full flex items-start gap-2 px-2.5 py-1.5 rounded-sm text-left transition-colors cursor-pointer ${
              isSettingsActive
                ? 'bg-zinc-200/80 text-zinc-900 font-medium'
                : 'text-zinc-600 hover:bg-zinc-200/50 hover:text-zinc-900'
            }`}
          >
            {isSettingsActive && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 bg-[#4C1D24] rounded-sm"
              />
            )}
            <Settings
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                isSettingsActive ? 'text-[#4C1D24]' : 'text-zinc-500'
              }`}
              strokeWidth={1.75}
            />
            <div className="min-w-0">
              <div className="text-[13px] truncate leading-tight">
                Configurações e Sincronização
              </div>
              <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                {hasAppsScriptConfigured
                  ? 'Google Sheets conectado'
                  : hasAnyAiConfigured
                  ? 'API configurada · Local'
                  : 'Definir API e Planilha'}
              </div>
            </div>
          </button>

          {/* Logged-in User Footer */}
          <div className="mt-1.5 pt-2 border-t border-zinc-200 space-y-1.5">
            <div className="px-1.5 py-1 flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div className="w-6 h-6 rounded-sm bg-zinc-200 border border-zinc-300 flex items-center justify-center shrink-0 text-zinc-700">
                  <User className="w-3.5 h-3.5" strokeWidth={1.75} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-zinc-900 truncate leading-tight">
                    {currentUser.nomeCompleto}
                  </div>
                  <div className="text-[10px] text-zinc-500 font-mono truncate leading-tight mt-0.5">
                    {currentUser.usuario} · {getUserRoleShortLabel(currentUser.perfil)}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onOpenProfileModal();
                  onCloseMobile();
                }}
                title="Meu Perfil"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-sm text-[11px] font-medium bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-300 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <UserCog className="w-3 h-3" strokeWidth={1.75} />
                <span>Perfil</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-sm text-xs font-medium text-zinc-700 hover:text-zinc-900 bg-white hover:bg-zinc-50 border border-zinc-300 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span>Sair / Encerrar Sessão</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
