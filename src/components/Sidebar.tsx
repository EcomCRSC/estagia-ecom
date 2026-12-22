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
        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
          isActive
            ? 'bg-[#632630] text-white ring-1 ring-[#854D0E]/80'
            : 'text-[#E7E5E4]/85 hover:bg-[#632630]/60 hover:text-white'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon
            className={`w-4 h-4 shrink-0 ${
              isActive ? 'text-[#FDE68A]' : 'text-[#E7E5E4]/75'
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
              className="px-2 py-0.5 rounded-full text-[11px] font-bold font-mono tabular-nums bg-amber-400 text-[#1C1917] shrink-0"
            >
              {item.count}
            </span>
          ) : item.isHighlightBadge ? (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold font-mono tabular-nums bg-[#854D0E] text-[#FDE68A] border border-[#FDE68A]/35 shrink-0">
              {item.count}
            </span>
          ) : (
            <span className="text-[11px] font-mono tabular-nums text-[#E7E5E4]/80 shrink-0">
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
          className="fixed inset-0 z-40 bg-[#1C1917]/50 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#4C1D24] text-white flex flex-col border-r border-[#3B151B] transition-transform duration-200 lg:translate-x-0 print:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Block */}
        <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#632630] border border-[#854D0E]/60 flex items-center justify-center shrink-0 text-[#FDE68A]">
              <PenLine className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-base tracking-tight text-white truncate">
                estag.IA_ecom
              </div>
              <div className="text-[11px] text-[#E7E5E4]/75 truncate">
                CRSC · Ecom
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-md text-[#E7E5E4]/80 hover:text-white hover:bg-[#632630] cursor-pointer"
            aria-label="Fechar menu"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Navigation Modules */}
        <nav
          className="flex-1 px-3 py-4 space-y-6 overflow-y-auto"
          aria-label="Navegação principal"
        >
          {/* Módulo 1 */}
          <div className="space-y-1.5">
            <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-[#FDE68A]/80">
              Produção de Conteúdos
            </div>
            <div className="space-y-1">{module1Items.map(renderNavButton)}</div>
          </div>

          {/* Módulo 2 */}
          <div className="space-y-1.5">
            <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-[#FDE68A]/80">
              Planejamento 2027
            </div>
            <div className="space-y-1">{module2Items.map(renderNavButton)}</div>
          </div>
        </nav>

        {/* Bottom Institutional Footer: Cloud Sync, Admin, Support, Settings & User Session */}
        <div className="p-3 border-t border-white/10 space-y-1.5">
          {/* Discreet Real-Time Cloud Sync Indicator + Contingency Force Sync */}
          <div className="px-3 py-2 rounded-lg bg-[#3B151B]/70 border border-white/10 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {cloudSyncStatus === 'syncing' ? (
                  <RefreshCw
                    className="w-3.5 h-3.5 text-[#FDE68A] animate-spin shrink-0"
                    strokeWidth={1.75}
                  />
                ) : cloudSyncStatus === 'error' ? (
                  <CloudOff
                    className="w-3.5 h-3.5 text-red-300 shrink-0"
                    strokeWidth={1.75}
                  />
                ) : cloudSyncStatus === 'unconfigured' ? (
                  <Cloud
                    className="w-3.5 h-3.5 text-[#E7E5E4]/60 shrink-0"
                    strokeWidth={1.75}
                  />
                ) : (
                  <CloudCheck
                    className="w-3.5 h-3.5 text-emerald-300 shrink-0"
                    strokeWidth={1.75}
                  />
                )}

                <span
                  className="text-[11px] font-medium text-[#E7E5E4] truncate"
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
                <span className="text-[10px] font-mono tabular-nums text-[#E7E5E4]/55 shrink-0">
                  {formattedSyncTime}
                </span>
              )}
            </div>

            {hasAppsScriptConfigured &&
              (!isCloudLoaded && cloudSyncStatus === 'error' && onRetryCloudLoad ? (
                <button
                  type="button"
                  onClick={onRetryCloudLoad}
                  className="w-full flex items-center justify-center gap-1.5 py-1 px-2 rounded border border-red-300/40 bg-red-950/40 hover:bg-red-900/50 text-[10px] font-medium text-red-100 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" strokeWidth={1.75} />
                  <span>Recarregar da Nuvem</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onForceSync}
                  disabled={!isCloudLoaded || cloudSyncStatus === 'syncing'}
                  className="w-full flex items-center justify-center gap-1.5 py-1 px-2 rounded border border-white/15 bg-[#4C1D24]/60 hover:bg-[#632630] text-[10px] font-medium text-[#FDE68A] transition-colors disabled:opacity-50 cursor-pointer"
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
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                isAdminActive
                  ? 'bg-[#632630] text-white ring-1 ring-[#854D0E]/80'
                  : 'text-[#FDE68A] hover:bg-[#632630]/60 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <ShieldCheck
                  className="w-4 h-4 shrink-0 text-[#FDE68A]"
                  strokeWidth={1.75}
                />
                <span className="truncate">Gestão e Auditoria</span>
              </span>
              {pendingAccessCount > 0 && (
                <span
                  title={`${pendingAccessCount} solicitação(ões) de acesso aguardando aprovação`}
                  className="px-2 py-0.5 rounded-full text-[11px] font-bold font-mono tabular-nums bg-amber-400 text-[#1C1917] shrink-0"
                >
                  {pendingAccessCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => handleNavClick('support')}
            className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              isSupportActive
                ? 'bg-[#632630] text-white ring-1 ring-[#854D0E]/80'
                : 'text-[#E7E5E4]/85 hover:bg-[#632630]/60 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <MessageSquarePlus
                className={`w-4 h-4 shrink-0 ${
                  isSupportActive ? 'text-[#FDE68A]' : 'text-[#E7E5E4]/75'
                }`}
                strokeWidth={1.75}
              />
              <span className="truncate">Aprimoramento e Suporte</span>
            </span>
            {pendingSupportCount > 0 && (
              <span className="text-[11px] font-mono tabular-nums text-[#FDE68A] shrink-0">
                {pendingSupportCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleNavClick('settings')}
            className={`w-full flex items-start gap-2.5 px-3 py-2 rounded-lg text-left transition-colors cursor-pointer ${
              isSettingsActive
                ? 'bg-[#632630] text-white ring-1 ring-[#854D0E]/80'
                : 'text-[#E7E5E4]/85 hover:bg-[#632630]/60 hover:text-white'
            }`}
          >
            <Settings
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                isSettingsActive ? 'text-[#FDE68A]' : 'text-[#E7E5E4]/75'
              }`}
              strokeWidth={1.75}
            />
            <div className="min-w-0">
              <div className="text-xs font-medium truncate">
                Configurações e Sincronização
              </div>
              <div className="text-[11px] text-[#E7E5E4]/65 truncate mt-0.5">
                {hasAppsScriptConfigured
                  ? 'Google Sheets conectado'
                  : hasAnyAiConfigured
                  ? 'API configurada · Local'
                  : 'Definir API e Planilha'}
              </div>
            </div>
          </button>

          {/* Logged-in User Card, Meu Perfil & Logout */}
          <div className="mt-1 pt-2 border-t border-white/10 space-y-1.5">
            <div className="px-2 py-1.5 flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div className="w-7 h-7 rounded-full bg-[#632630] border border-[#854D0E]/70 flex items-center justify-center shrink-0 text-[#FDE68A]">
                  <User className="w-3.5 h-3.5" strokeWidth={1.75} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-white truncate">
                    {currentUser.nomeCompleto}
                  </div>
                  <div className="text-[10px] text-[#E7E5E4]/75 font-mono truncate">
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
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold bg-[#632630] hover:bg-[#7A2F3B] text-[#FDE68A] border border-[#854D0E]/60 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <UserCog className="w-3 h-3" strokeWidth={1.75} />
                <span>Meu Perfil</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg text-[11px] font-medium text-[#E7E5E4]/85 hover:text-white bg-[#3B151B]/60 hover:bg-[#632630] border border-white/10 transition-colors cursor-pointer"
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
