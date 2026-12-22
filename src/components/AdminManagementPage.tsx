import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  Users,
  ClipboardList,
  UserPlus,
  Pencil,
  Ban,
  CheckCircle2,
  Trash2,
  Search,
  X,
  AlertCircle,
  Eye,
  EyeOff,
  Check,
  Clock,
  RotateCcw,
  Crown,
} from 'lucide-react';
import {
  AuditLogCategory,
  AuditLogEntry,
  DeletedAuditPayload,
  SystemUser,
  UserProfileRole,
  UserSession,
} from '../types';
import {
  getUserRoleLabel,
  isAdminOrMaster,
  isMasterUser,
} from '../utils/authUtils';
import { inferAuditCategory } from '../constants/knowledgeRuleFields';

export type AdminTab = 'users' | 'audit';
type AuditCategoryFilter = 'todas' | AuditLogCategory;

const AUDIT_CATEGORY_FILTERS: Array<{ id: AuditCategoryFilter; label: string }> = [
  { id: 'todas', label: 'Todas' },
  { id: 'exclusoes', label: 'Exclusões' },
  { id: 'ia', label: 'Gerações de IA' },
  { id: 'solicitacoes_metas', label: 'Solicitações e Metas' },
  { id: 'base_usuarios', label: 'Base e Usuários' },
];

const AUDIT_CATEGORY_LABEL_MAP: Record<AuditLogCategory, string> = {
  exclusoes: 'Exclusões',
  ia: 'Gerações de IA',
  solicitacoes_metas: 'Solicitações e Metas',
  base_usuarios: 'Base e Usuários',
};

interface AdminManagementPageProps {
  currentUser: UserSession;
  usuarios: SystemUser[];
  auditoria: AuditLogEntry[];
  requestedTab?: { tab: AdminTab; timestamp: number } | null;
  onCreateUser: (input: {
    usuario: string;
    senha: string;
    nomeCompleto: string;
    nomeCreditos?: string;
    cargo: string;
    setor: string;
    perfil: UserProfileRole;
  }) => { ok: boolean; error?: string };
  onUpdateUser: (input: {
    id: string;
    usuario: string;
    novaSenha?: string;
    nomeCompleto: string;
    nomeCreditos?: string;
    cargo: string;
    setor: string;
    perfil: UserProfileRole;
  }) => { ok: boolean; error?: string };
  onApproveUser: (id: string) => { ok: boolean; error?: string };
  onToggleUserStatus: (id: string) => { ok: boolean; error?: string };
  onDeleteUser: (id: string) => { ok: boolean; error?: string };
  onDeleteAuditEntry: (id: string) => { ok: boolean; error?: string };
  onClearAuditLog: () => { ok: boolean; error?: string };
  onRestoreDeletedItem: (auditId: string) => { ok: boolean; error?: string };
}

interface FieldRow {
  label: string;
  value: string;
  multiline?: boolean;
}

function buildDeletedItemFields(payload: DeletedAuditPayload): FieldRow[] {
  const item = payload.item || {};
  const rows: FieldRow[] = [];
  const pushIf = (label: string, val: unknown, multiline = false) => {
    if (val === undefined || val === null) return;
    const str = String(val).trim();
    if (!str) return;
    rows.push({ label, value: str, multiline });
  };

  switch (payload.tipoRegistro) {
    case 'solicitacao_pendente':
    case 'solicitacao_arquivada':
      pushIf('Assunto / Título', item.subject);
      pushIf('Tipo', item.type);
      pushIf('Data e Horário de Recebimento', item.dataRecebimento);
      pushIf('Solicitante', item.requester);
      pushIf('Registrado por', item.criadoPor);
      pushIf('Conteúdo Completo / Briefing', item.content, true);
      break;

    case 'diario_rapido':
      pushIf('Data', item.date || 'Sem data');
      pushIf('Descrição da Demanda', item.description, true);
      pushIf('Meta Pré-sugerida', item.classifiedGoalId);
      pushIf('Ação Pré-sugerida', item.classifiedActionId);
      pushIf('Justificativa IA', item.aiRationale, true);
      pushIf('Registrado por', item.criadoPor);
      break;

    case 'registro_meta':
      pushIf('Meta', item.goalNumber || item.goalId);
      pushIf('Ação', item.actionCode ? `${item.actionCode}${item.actionTitle ? ` — ${item.actionTitle}` : ''}` : item.actionId);
      pushIf('Título / Resumo', item.title);
      pushIf('Data', item.date);
      pushIf('Quantidade', item.quantity);
      pushIf('Local / Unidade', item.unitOrLocation);
      pushIf('Status de Validação', item.validationStatus);
      pushIf('Link de Evidência / SEI', item.evidenceLink);
      pushIf('Observações', item.observations, true);
      pushIf('Registrado por', item.criadoPor);
      break;

    case 'demanda_extraordinaria':
      pushIf('Solicitante', item.requester);
      pushIf('Origem', item.origin);
      pushIf('Data', item.date);
      pushIf('Link de Evidência', item.evidenceLink);
      pushIf('Descrição', item.description, true);
      pushIf('Registrado por', item.criadoPor);
      break;

    case 'rascunho':
      pushIf('Título do Rascunho', item.title);
      pushIf('Formato', item.formatType);
      pushIf('Origem / Demanda', item.sourceLabel);
      pushIf('Modelo Utilizado', item.modelUsed);
      pushIf('Conteúdo Completo', item.content, true);
      break;

    case 'apontamento':
      pushIf('Tipo', item.type);
      pushIf('Página', item.page);
      pushIf('Seção', item.section);
      pushIf('Status', item.status);
      pushIf('Autor', item.author || item.criadoPor);
      pushIf('Descrição', item.description, true);
      break;

    case 'usuario':
      pushIf('Nome Completo', item.nomeCompleto);
      pushIf('Nome para Créditos (Notícias)', item.nomeCreditos);
      pushIf('Login / Usuário', item.usuario);
      pushIf('Cargo / Função', item.cargo);
      pushIf('Setor / Unidade', item.setor);
      pushIf('Perfil de Acesso', item.perfil ? getUserRoleLabel(item.perfil) : undefined);
      pushIf('Status Anterior', item.status);
      break;

    default:
      Object.entries(item).forEach(([key, val]) => {
        if (key === 'senhaHash' || key === 'senha') return;
        pushIf(key, typeof val === 'object' ? JSON.stringify(val) : val);
      });
      break;
  }

  return rows;
}

export const AdminManagementPage: React.FC<AdminManagementPageProps> = ({
  currentUser,
  usuarios,
  auditoria,
  requestedTab,
  onCreateUser,
  onUpdateUser,
  onApproveUser,
  onToggleUserStatus,
  onDeleteUser,
  onDeleteAuditEntry,
  onClearAuditLog,
  onRestoreDeletedItem,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>(requestedTab?.tab || 'users');
  const userIsMaster = isMasterUser(currentUser.perfil);

  useEffect(() => {
    if (requestedTab?.tab) {
      setActiveTab(requestedTab.tab);
    }
  }, [requestedTab]);

  // Create user form state
  const [newUsuario, setNewUsuario] = useState('');
  const [newSenha, setNewSenha] = useState('');
  const [showNewSenha, setShowNewSenha] = useState(false);
  const [newNomeCompleto, setNewNomeCompleto] = useState('');
  const [newNomeCreditos, setNewNomeCreditos] = useState('');
  const [newCargo, setNewCargo] = useState('');
  const [newSetor, setNewSetor] = useState('Equipe de Comunicação CRSC');
  const [newPerfil, setNewPerfil] = useState<UserProfileRole>('membro');
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  // Table feedback & confirm delete
  const [tableError, setTableError] = useState<string | null>(null);
  const [tableSuccess, setTableSuccess] = useState<string | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  // Edit user modal state
  const [editingUser, setEditingUser] = useState<SystemUser | null>(null);
  const [editUsuario, setEditUsuario] = useState('');
  const [editNovaSenha, setEditNovaSenha] = useState('');
  const [showEditSenha, setShowEditSenha] = useState(false);
  const [editNomeCompleto, setEditNomeCompleto] = useState('');
  const [editNomeCreditos, setEditNomeCreditos] = useState('');
  const [editCargo, setEditCargo] = useState('');
  const [editSetor, setEditSetor] = useState('');
  const [editPerfil, setEditPerfil] = useState<UserProfileRole>('membro');
  const [editError, setEditError] = useState<string | null>(null);

  // Audit filter, delete confirm & detail modal state
  const [auditCategoryFilter, setAuditCategoryFilter] = useState<AuditCategoryFilter>('todas');
  const [auditUserFilter, setAuditUserFilter] = useState<string>('all');
  const [auditSearch, setAuditSearch] = useState<string>('');
  const [confirmClearAudit, setConfirmClearAudit] = useState<boolean>(false);
  const [confirmDeleteAuditId, setConfirmDeleteAuditId] = useState<string | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditSuccess, setAuditSuccess] = useState<string | null>(null);
  const [inspectedAuditId, setInspectedAuditId] = useState<string | null>(null);

  const pendingUsersCount = useMemo(
    () => usuarios.filter((u) => u.status === 'pendente').length,
    [usuarios]
  );

  // Sort pending users to the top of the table
  const sortedUsers = useMemo(() => {
    const rank = (status: SystemUser['status']) => {
      if (status === 'pendente') return 0;
      if (status === 'ativo') return 1;
      return 2;
    };
    return [...usuarios].sort((a, b) => rank(a.status) - rank(b.status));
  }, [usuarios]);

  const auditUserOptions = useMemo(() => {
    const names = new Set<string>();
    auditoria.forEach((entry) => {
      if (entry.usuario?.trim()) names.add(entry.usuario.trim());
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [auditoria]);

  const filteredAuditoria = useMemo(() => {
    const query = auditSearch.trim().toLowerCase();
    return auditoria.filter((entry) => {
      const cat = inferAuditCategory(entry);
      if (auditCategoryFilter !== 'todas' && cat !== auditCategoryFilter) {
        return false;
      }
      if (auditUserFilter !== 'all' && entry.usuario.trim() !== auditUserFilter) {
        return false;
      }
      if (!query) return true;
      return (
        entry.usuario.toLowerCase().includes(query) ||
        entry.acao.toLowerCase().includes(query) ||
        entry.detalhes.toLowerCase().includes(query) ||
        entry.dataHora.toLowerCase().includes(query) ||
        (entry.dadosExcluidos?.tituloResumo || '').toLowerCase().includes(query)
      );
    });
  }, [auditoria, auditCategoryFilter, auditUserFilter, auditSearch]);

  const inspectedAuditEntry = useMemo(
    () => (inspectedAuditId ? auditoria.find((e) => e.id === inspectedAuditId) || null : null),
    [auditoria, inspectedAuditId]
  );

  if (!isAdminOrMaster(currentUser.perfil)) {
    return (
      <div className="bg-white rounded-xl border border-[#E7E5E4] p-8 text-center space-y-2">
        <ShieldCheck className="w-8 h-8 text-[#991B1B] mx-auto" strokeWidth={1.75} />
        <h2 className="text-base font-semibold text-[#1C1917]">Acesso Restrito</h2>
        <p className="text-xs text-[#57534E]">
          Apenas administradores possuem permissão para acessar a gestão de usuários e o log de auditoria.
        </p>
      </div>
    );
  }

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreateSuccess(null);

    const cleanLogin = newUsuario.trim().toLowerCase();
    if (!cleanLogin || /\s/.test(cleanLogin)) {
      setCreateError('O login de usuário é obrigatório e não pode conter espaços.');
      return;
    }
    if (newSenha.length < 4) {
      setCreateError('A senha deve conter no mínimo 4 dígitos/caracteres.');
      return;
    }
    if (!newNomeCompleto.trim()) {
      setCreateError('Informe o nome completo do servidor.');
      return;
    }

    const res = onCreateUser({
      usuario: cleanLogin,
      senha: newSenha,
      nomeCompleto: newNomeCompleto.trim(),
      nomeCreditos: newNomeCreditos.trim() || undefined,
      cargo: newCargo.trim(),
      setor: newSetor.trim() || 'Equipe de Comunicação CRSC',
      perfil: userIsMaster ? newPerfil : 'membro',
    });

    if (!res.ok) {
      setCreateError(res.error || 'Não foi possível cadastrar o usuário.');
      return;
    }

    setNewUsuario('');
    setNewSenha('');
    setNewNomeCompleto('');
    setNewNomeCreditos('');
    setNewCargo('');
    setNewSetor('Equipe de Comunicação CRSC');
    setNewPerfil('membro');
    setCreateSuccess(`Usuário "${cleanLogin}" cadastrado com sucesso.`);
    setTimeout(() => setCreateSuccess(null), 3000);
  };

  const openEditModal = (user: SystemUser) => {
    setEditingUser(user);
    setEditUsuario(user.usuario);
    setEditNovaSenha('');
    setShowEditSenha(false);
    setEditNomeCompleto(user.nomeCompleto);
    setEditNomeCreditos(user.nomeCreditos || '');
    setEditCargo(user.cargo);
    setEditSetor(user.setor || 'Equipe de Comunicação CRSC');
    setEditPerfil(user.perfil);
    setEditError(null);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditError(null);

    const cleanLogin = editUsuario.trim().toLowerCase();
    if (!cleanLogin || /\s/.test(cleanLogin)) {
      setEditError('O login de usuário é obrigatório e não pode conter espaços.');
      return;
    }
    if (editNovaSenha.length > 0 && editNovaSenha.length < 4) {
      setEditError('A nova senha deve conter no mínimo 4 dígitos/caracteres.');
      return;
    }
    if (!editNomeCompleto.trim()) {
      setEditError('Informe o nome completo do usuário.');
      return;
    }

    const res = onUpdateUser({
      id: editingUser.id,
      usuario: cleanLogin,
      novaSenha: editNovaSenha || undefined,
      nomeCompleto: editNomeCompleto.trim(),
      nomeCreditos: editNomeCreditos.trim() || undefined,
      cargo: editCargo.trim(),
      setor: editSetor.trim() || 'Equipe de Comunicação CRSC',
      perfil: userIsMaster ? editPerfil : editingUser.perfil,
    });

    if (!res.ok) {
      setEditError(res.error || 'Não foi possível atualizar os dados do usuário.');
      return;
    }

    setEditingUser(null);
  };

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl border border-[#E7E5E4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#4C1D24]/10 text-[#4C1D24] flex items-center justify-center shrink-0 mt-0.5">
            <ShieldCheck className="w-4 h-4" strokeWidth={1.75} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[#1C1917] tracking-tight">
                Gestão e Auditoria
              </h2>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                  userIsMaster
                    ? 'bg-[#854D0E] text-white'
                    : 'bg-[#4C1D24]/10 text-[#4C1D24]'
                }`}
              >
                {userIsMaster && <Crown className="w-3 h-3" strokeWidth={1.75} />}
                <span>{getUserRoleLabel(currentUser.perfil)}</span>
              </span>
            </div>
            <p className="text-xs text-[#57534E] mt-0.5">
              Controle de acessos da equipe, aprovação de novos cadastros e histórico rastreável de ações críticas na planilha.
            </p>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-[#F8F7F6] rounded-lg border border-[#E7E5E4] self-start sm:self-center">
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'users'
                ? 'bg-[#4C1D24] text-white'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <Users className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Gerenciar Usuários ({usuarios.length})</span>
            {pendingUsersCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-400 text-[#1C1917]">
                {pendingUsersCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'audit'
                ? 'bg-[#4C1D24] text-white'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Log de Auditoria Global ({auditoria.length})</span>
          </button>
        </div>
      </div>

      {/* ABA A: GERENCIAR USUÁRIOS */}
      {activeTab === 'users' && (
        <div className="space-y-6">
          {/* Alerta de cadastros pendentes */}
          {pendingUsersCount > 0 && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 flex items-center gap-3 text-xs text-amber-950">
              <Clock className="w-4 h-4 text-[#854D0E] shrink-0" strokeWidth={1.75} />
              <span>
                Há <strong>{pendingUsersCount}</strong>{' '}
                {pendingUsersCount === 1
                  ? 'solicitação de acesso aguardando aprovação'
                  : 'solicitações de acesso aguardando aprovação'}{' '}
                no topo da lista de usuários abaixo.
              </span>
            </div>
          )}

          {/* Formulário de Cadastro */}
          <div className="bg-white rounded-xl border border-[#E7E5E4] overflow-hidden">
            <div className="px-6 py-4 bg-[#F8F7F6]/70 border-b border-[#E7E5E4] flex items-center gap-2.5">
              <UserPlus className="w-4 h-4 text-[#4C1D24]" strokeWidth={1.75} />
              <h3 className="text-sm font-semibold text-[#1C1917]">
                Cadastrar Novo Usuário
              </h3>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#1C1917]">
                    Login / Usuário <span className="text-[#991B1B]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newUsuario}
                    onChange={(e) => {
                      setNewUsuario(e.target.value.replace(/\s+/g, '').toLowerCase());
                      if (createError) setCreateError(null);
                    }}
                    placeholder="Sem espaços (ex: nome.sobrenome)"
                    className="w-full px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#1C1917]">
                    Senha (mínimo 4 dígitos) <span className="text-[#991B1B]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showNewSenha ? 'text' : 'password'}
                      required
                      minLength={4}
                      value={newSenha}
                      onChange={(e) => {
                        setNewSenha(e.target.value);
                        if (createError) setCreateError(null);
                      }}
                      placeholder="Mínimo 4 caracteres"
                      className="w-full pl-3 pr-9 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewSenha((p) => !p)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                      aria-label={showNewSenha ? 'Ocultar senha' : 'Mostrar senha'}
                    >
                      {showNewSenha ? (
                        <EyeOff className="w-3.5 h-3.5" strokeWidth={1.75} />
                      ) : (
                        <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#1C1917]">
                    Nome Completo (Oficial) <span className="text-[#991B1B]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newNomeCompleto}
                    onChange={(e) => {
                      setNewNomeCompleto(e.target.value);
                      if (createError) setCreateError(null);
                    }}
                    placeholder="Nome civil completo (relatórios e registros)"
                    className="w-full px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#1C1917]">
                    Nome para Créditos <span className="font-normal text-[#57534E]">(opcional)</span>
                  </label>
                  <input
                    type="text"
                    value={newNomeCreditos}
                    onChange={(e) => setNewNomeCreditos(e.target.value)}
                    placeholder="Assinatura em notícias (ex: Nome Sobrenome)"
                    className="w-full px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                  />
                  <p className="text-[10px] text-[#57534E]">
                    Usado apenas na autoria de notícias; se vazio, utiliza o Nome Completo.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#1C1917]">
                    Cargo / Função
                  </label>
                  <input
                    type="text"
                    value={newCargo}
                    onChange={(e) => setNewCargo(e.target.value)}
                    placeholder="Ex: Policial Penal II / Estagiário"
                    className="w-full px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#1C1917]">
                    Setor / Unidade
                  </label>
                  <input
                    type="text"
                    value={newSetor}
                    onChange={(e) => setNewSetor(e.target.value)}
                    placeholder="Equipe de Comunicação CRSC"
                    className="w-full px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#1C1917]">
                    Perfil de Acesso
                  </label>
                  <select
                    value={userIsMaster ? newPerfil : 'membro'}
                    disabled={!userIsMaster}
                    onChange={(e) => setNewPerfil(e.target.value as UserProfileRole)}
                    className="w-full px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] disabled:opacity-75"
                  >
                    <option value="membro">Membro da Equipe (Padrão)</option>
                    {userIsMaster && (
                      <>
                        <option value="admin">Administrador</option>
                        <option value="master">Administrador Master</option>
                      </>
                    )}
                  </select>
                  {!userIsMaster && (
                    <p className="text-[10px] text-[#57534E]">
                      Apenas o Administrador Master pode atribuir perfis de Administrador.
                    </p>
                  )}
                </div>
              </div>

              {createError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 flex items-center gap-2 text-xs text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>{createError}</span>
                </div>
              )}

              {createSuccess && (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs text-emerald-900">
                  <Check className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>{createSuccess}</span>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Cadastrar Usuário</span>
                </button>
              </div>
            </form>
          </div>

          {/* Tabela de Usuários */}
          <div className="bg-white rounded-xl border border-[#E7E5E4] overflow-hidden">
            <div className="px-6 py-4 bg-[#F8F7F6]/70 border-b border-[#E7E5E4] flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-[#1C1917]">
                Usuários Cadastrados ({usuarios.length})
              </h3>
            </div>

            {tableError && (
              <div className="mx-6 mt-4 p-2.5 rounded-lg bg-red-50 border border-red-200 flex items-center justify-between gap-2 text-xs text-[#991B1B]">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>{tableError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setTableError(null)}
                  className="p-1 hover:bg-red-100 rounded cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            )}

            {tableSuccess && (
              <div className="mx-6 mt-4 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 text-xs text-emerald-900">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>{tableSuccess}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setTableSuccess(null)}
                  className="p-1 hover:bg-emerald-100 rounded cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E7E5E4] bg-[#F8F7F6]/40 text-[11px] font-semibold text-[#57534E] uppercase tracking-wider">
                    <th className="py-3 px-4">Nome Completo</th>
                    <th className="py-3 px-4">Login</th>
                    <th className="py-3 px-4">Cargo / Setor</th>
                    <th className="py-3 px-4">Perfil</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E5E4] text-xs">
                  {sortedUsers.map((user) => {
                    const isSelf = user.id === currentUser.id;
                    const isPending = user.status === 'pendente';
                    const isConfirmingDelete = confirmDeleteUserId === user.id;
                    const canManageTarget =
                      userIsMaster || user.perfil === 'membro';

                    return (
                      <tr
                        key={user.id}
                        className={
                          isPending
                            ? 'bg-amber-50/60 hover:bg-amber-50'
                            : 'hover:bg-[#F8F7F6]/50'
                        }
                      >
                        <td className="py-3.5 px-4 font-semibold text-[#1C1917]">
                          <div className="flex items-center gap-2">
                            <span>{user.nomeCompleto}</span>
                            {isSelf && (
                              <span className="px-1.5 py-0.5 rounded bg-[#4C1D24]/10 text-[#4C1D24] text-[10px] font-semibold">
                                Você
                              </span>
                            )}
                          </div>
                          {user.nomeCreditos?.trim() && (
                            <div className="text-[11px] font-normal text-[#57534E] mt-0.5">
                              Créditos (notícias): <span className="font-medium text-[#854D0E]">{user.nomeCreditos.trim()}</span>
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-[#57534E]">
                          {user.usuario}
                        </td>
                        <td className="py-3.5 px-4 text-[#57534E]">
                          <div className="text-[#1C1917] font-medium">
                            {user.cargo || 'Não informado'}
                          </div>
                          <div className="text-[11px] text-[#57534E]">
                            {user.setor || 'Equipe de Comunicação CRSC'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${
                              user.perfil === 'master'
                                ? 'bg-[#854D0E] text-white'
                                : user.perfil === 'admin'
                                ? 'bg-[#4C1D24] text-white'
                                : 'bg-stone-100 text-stone-700 border border-stone-200'
                            }`}
                          >
                            {user.perfil === 'master' && (
                              <Crown className="w-3 h-3" strokeWidth={1.75} />
                            )}
                            <span>{getUserRoleLabel(user.perfil)}</span>
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              user.status === 'ativo'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : user.status === 'pendente'
                                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                : 'bg-red-50 text-[#991B1B] border border-red-200'
                            }`}
                          >
                            {user.status === 'ativo'
                              ? 'Ativo'
                              : user.status === 'pendente'
                              ? 'Pendente'
                              : 'Bloqueado'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {isPending ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const res = onApproveUser(user.id);
                                    if (!res.ok) {
                                      setTableError(res.error || 'Não foi possível aprovar.');
                                    } else {
                                      setTableError(null);
                                      setTableSuccess(
                                        `Acesso de "${user.usuario}" aprovado com sucesso.`
                                      );
                                      setTimeout(() => setTableSuccess(null), 3000);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-emerald-700 hover:bg-emerald-800 text-white transition-colors cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3 h-3" strokeWidth={1.75} />
                                  <span>Aprovar Acesso</span>
                                </button>

                                {isConfirmingDelete ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const res = onDeleteUser(user.id);
                                        if (!res.ok) {
                                          setTableError(res.error || 'Não foi possível recusar.');
                                        } else {
                                          setTableError(null);
                                        }
                                        setConfirmDeleteUserId(null);
                                      }}
                                      className="px-2 py-1.5 rounded-md text-[11px] font-semibold bg-[#991B1B] text-white cursor-pointer"
                                    >
                                      Confirmar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteUserId(null)}
                                      className="px-2 py-1.5 rounded-md text-[11px] font-medium bg-white border border-[#E7E5E4] text-[#57534E] cursor-pointer"
                                    >
                                      Cancelar
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUserId(user.id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-medium bg-white hover:bg-red-50 text-[#991B1B] border border-red-200 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                                    <span>Recusar / Excluir</span>
                                  </button>
                                )}
                              </>
                            ) : canManageTarget ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(user)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-medium bg-white hover:bg-[#F8F7F6] text-[#1C1917] border border-[#E7E5E4] hover:border-[#854D0E] transition-colors cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3 text-[#854D0E]" strokeWidth={1.75} />
                                  <span>Editar Dados</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    const res = onToggleUserStatus(user.id);
                                    if (!res.ok) setTableError(res.error || 'Ação não permitida.');
                                    else setTableError(null);
                                  }}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                                    user.status === 'ativo'
                                      ? 'bg-white hover:bg-amber-50 text-amber-900 border-[#E7E5E4] hover:border-amber-300'
                                      : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-200'
                                  }`}
                                >
                                  {user.status === 'ativo' ? (
                                    <>
                                      <Ban className="w-3 h-3" strokeWidth={1.75} />
                                      <span>Bloquear Acesso</span>
                                    </>
                                  ) : (
                                    <>
                                      <CheckCircle2 className="w-3 h-3" strokeWidth={1.75} />
                                      <span>Liberar Acesso</span>
                                    </>
                                  )}
                                </button>

                                {isConfirmingDelete ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const res = onDeleteUser(user.id);
                                        if (!res.ok) {
                                          setTableError(res.error || 'Não foi possível excluir.');
                                        } else {
                                          setTableError(null);
                                        }
                                        setConfirmDeleteUserId(null);
                                      }}
                                      className="px-2 py-1.5 rounded-md text-[11px] font-semibold bg-[#991B1B] text-white cursor-pointer"
                                    >
                                      Confirmar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteUserId(null)}
                                      className="px-2 py-1.5 rounded-md text-[11px] font-medium bg-white border border-[#E7E5E4] text-[#57534E] cursor-pointer"
                                    >
                                      Cancelar
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUserId(user.id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-medium bg-white hover:bg-red-50 text-[#57534E] hover:text-[#991B1B] border border-[#E7E5E4] hover:border-red-200 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                                    <span>Excluir</span>
                                  </button>
                                )}
                              </>
                            ) : (
                              <span className="text-[11px] text-[#57534E] italic px-2 py-1">
                                {isSelf
                                  ? 'Edite seus dados em Meu Perfil'
                                  : 'Gerenciado pelo Master'}
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ABA B: LOG DE AUDITORIA E EXCLUSÕES */}
      {activeTab === 'audit' && (
        <div className="bg-white rounded-xl border border-[#E7E5E4] overflow-hidden">
          <div className="px-6 py-4 bg-[#F8F7F6]/70 border-b border-[#E7E5E4] space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#1C1917]">
                Log de Auditoria Global
              </h3>
              <p className="text-[11px] text-[#57534E] mt-0.5">
                Rastreabilidade integral de gerações de IA, exportações, solicitações, metas, base de conhecimento, usuários e exclusões.
                {!userIsMaster && ' Apenas o Administrador Master pode excluir registros deste log.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={auditUserFilter}
                onChange={(e) => setAuditUserFilter(e.target.value)}
                aria-label="Filtrar log por usuário"
                className="px-3 py-1.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              >
                <option value="all">Todos os usuários</option>
                {auditUserOptions.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-[#57534E] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Buscar no histórico..."
                  className="pl-8 pr-3 py-1.5 text-xs text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] w-52 sm:w-56"
                />
              </div>

              {userIsMaster && auditoria.length > 0 && (
                confirmClearAudit ? (
                  <div className="inline-flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1">
                    <span className="text-[11px] font-medium text-[#991B1B]">
                      Limpar todo o histórico?
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const res = onClearAuditLog();
                        if (!res.ok) {
                          setAuditError(res.error || 'Não foi possível limpar o histórico.');
                        } else {
                          setAuditError(null);
                          setAuditSuccess('Histórico de auditoria limpo com sucesso.');
                          setTimeout(() => setAuditSuccess(null), 3500);
                        }
                        setConfirmClearAudit(false);
                      }}
                      className="px-2 py-0.5 rounded bg-[#991B1B] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAudit(false)}
                      className="px-2 py-0.5 rounded bg-white border border-[#E7E5E4] text-[#57534E] text-[11px] cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAudit(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-red-50 text-[#991B1B] border border-red-200 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Limpar Auditoria</span>
                  </button>
                )
              )}
            </div>
            </div>

            {/* Filtro rápido por Categoria de Ação */}
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#E7E5E4]">
              <span className="text-[11px] font-semibold text-[#57534E] mr-1">
                Categoria:
              </span>
              {AUDIT_CATEGORY_FILTERS.map((cat) => {
                const isSelected = auditCategoryFilter === cat.id;
                const count =
                  cat.id === 'todas'
                    ? auditoria.length
                    : auditoria.filter((entry) => inferAuditCategory(entry) === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setAuditCategoryFilter(cat.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#4C1D24] text-white'
                        : 'bg-white text-[#57534E] border border-[#E7E5E4] hover:border-[#854D0E] hover:text-[#1C1917]'
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span
                      className={`font-mono tabular-nums ${
                        isSelected ? 'text-[#FDE68A]' : 'text-[#854D0E]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {auditError && (
            <div className="mx-6 mt-4 p-2.5 rounded-lg bg-red-50 border border-red-200 flex items-center justify-between gap-2 text-xs text-[#991B1B]">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>{auditError}</span>
              </div>
              <button
                type="button"
                onClick={() => setAuditError(null)}
                className="p-1 hover:bg-red-100 rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
          )}

          {auditSuccess && (
            <div className="mx-6 mt-4 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 text-xs text-emerald-900">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>{auditSuccess}</span>
              </div>
              <button
                type="button"
                onClick={() => setAuditSuccess(null)}
                className="p-1 hover:bg-emerald-100 rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
          )}

          {filteredAuditoria.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <ClipboardList className="w-8 h-8 text-[#854D0E]/70 mx-auto" strokeWidth={1.75} />
              <p className="text-sm font-semibold text-[#1C1917]">
                Nenhum registro encontrado no log
              </p>
              <p className="text-xs text-[#57534E]">
                Tente ajustar o filtro de categoria, usuário ou busca textual. Todas as ações do sistema são registradas automaticamente.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E7E5E4] bg-[#F8F7F6]/40 text-[11px] font-semibold text-[#57534E] uppercase tracking-wider">
                    <th className="py-3 px-4 whitespace-nowrap">Data e Hora</th>
                    <th className="py-3 px-4">Usuário</th>
                    <th className="py-3 px-4">Ação</th>
                    <th className="py-3 px-4">Detalhes</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E5E4] text-xs">
                  {filteredAuditoria.map((entry) => {
                    const hasSnapshot = Boolean(entry.dadosExcluidos);
                    const isRestored = Boolean(entry.dadosExcluidos?.restauradoEm);
                    const isConfirmingDelete = confirmDeleteAuditId === entry.id;

                    return (
                      <tr
                        key={entry.id}
                        onClick={() => {
                          if (hasSnapshot) setInspectedAuditId(entry.id);
                        }}
                        className={
                          hasSnapshot
                            ? 'hover:bg-[#FBF7EE]/70 cursor-pointer transition-colors'
                            : 'hover:bg-[#F8F7F6]/50'
                        }
                      >
                        <td className="py-3 px-4 font-mono tabular-nums text-[#57534E] whitespace-nowrap">
                          {entry.dataHora}
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#1C1917] whitespace-nowrap">
                          {entry.usuario}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#4C1D24]/10 text-[#4C1D24]">
                              {entry.acao}
                            </span>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#F8F7F6] text-[#57534E] border border-[#E7E5E4]">
                              {AUDIT_CATEGORY_LABEL_MAP[inferAuditCategory(entry)]}
                            </span>
                            {isRestored && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                Restaurado
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[#1C1917] leading-relaxed">
                          {entry.detalhes}
                        </td>
                        <td
                          className="py-3 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {hasSnapshot && (
                              <button
                                type="button"
                                onClick={() => setInspectedAuditId(entry.id)}
                                title="Visualizar conteúdo completo do item excluído"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-white hover:bg-[#FBF7EE] text-[#4C1D24] border border-[#E7E5E4] hover:border-[#854D0E] transition-colors cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
                                <span>Detalhes</span>
                              </button>
                            )}

                            {userIsMaster &&
                              (isConfirmingDelete ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const res = onDeleteAuditEntry(entry.id);
                                      if (!res.ok) {
                                        setAuditError(
                                          res.error || 'Não foi possível excluir o registro.'
                                        );
                                      } else {
                                        setAuditError(null);
                                      }
                                      setConfirmDeleteAuditId(null);
                                    }}
                                    className="px-2 py-1 rounded-md text-[11px] font-semibold bg-[#991B1B] text-white cursor-pointer"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteAuditId(null)}
                                    className="px-2 py-1 rounded-md text-[11px] font-medium bg-white border border-[#E7E5E4] text-[#57534E] cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteAuditId(entry.id)}
                                  title="Excluir registro do log (exclusivo Master)"
                                  aria-label="Excluir registro do log"
                                  className="p-1.5 rounded-md text-[#57534E] hover:text-[#991B1B] hover:bg-red-50 border border-transparent hover:border-red-200 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                                </button>
                              ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal: Detalhes e Restauração de Item Excluído */}
      {inspectedAuditEntry && inspectedAuditEntry.dadosExcluidos && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="audit-detail-modal-title"
          onClick={() => setInspectedAuditId(null)}
        >
          <div
            className="bg-white rounded-xl border border-[#E7E5E4] shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#4C1D24] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Eye className="w-4 h-4 text-[#FDE68A] shrink-0" strokeWidth={1.75} />
                <div className="min-w-0">
                  <h3
                    id="audit-detail-modal-title"
                    className="text-sm sm:text-base font-semibold truncate"
                  >
                    Detalhes do Registro Excluído
                  </h3>
                  <p className="text-[11px] text-stone-200 truncate">
                    {inspectedAuditEntry.dadosExcluidos.rotuloTipo}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedAuditId(null)}
                className="p-1.5 rounded-lg text-stone-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Fechar janela"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-lg bg-[#F8F7F6] border border-[#E7E5E4] text-xs">
                <div>
                  <span className="text-[11px] text-[#57534E] block">Excluído por</span>
                  <span className="font-semibold text-[#1C1917]">
                    {inspectedAuditEntry.usuario}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[#57534E] block">Data e Hora da Exclusão</span>
                  <span className="font-mono text-[#1C1917]">
                    {inspectedAuditEntry.dataHora}
                  </span>
                </div>
              </div>

              {inspectedAuditEntry.dadosExcluidos.restauradoEm && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>
                    Este item já foi restaurado em{' '}
                    <strong>{inspectedAuditEntry.dadosExcluidos.restauradoEm}</strong>.
                  </span>
                </div>
              )}

              <div className="space-y-3">
                {buildDeletedItemFields(inspectedAuditEntry.dadosExcluidos).map((field, idx) => (
                  <div
                    key={`${field.label}-${idx}`}
                    className="p-3 rounded-lg border border-[#E7E5E4] bg-white space-y-1"
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E] block">
                      {field.label}
                    </span>
                    <div
                      className={`text-xs text-[#1C1917] leading-relaxed ${
                        field.multiline ? 'whitespace-pre-wrap break-words' : 'break-words font-medium'
                      }`}
                    >
                      {field.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#E7E5E4] bg-[#F8F7F6]/60 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setInspectedAuditId(null)}
                className="px-4 py-2 rounded-lg text-xs font-medium text-[#57534E] hover:text-[#1C1917] bg-white border border-[#E7E5E4] cursor-pointer"
              >
                Fechar
              </button>

              {inspectedAuditEntry.dadosExcluidos.restauravel &&
                !inspectedAuditEntry.dadosExcluidos.restauradoEm && (
                  <button
                    type="button"
                    onClick={() => {
                      const res = onRestoreDeletedItem(inspectedAuditEntry.id);
                      if (!res.ok) {
                        setAuditError(res.error || 'Não foi possível restaurar o item.');
                      } else {
                        setAuditError(null);
                        setAuditSuccess(
                          `Item "${inspectedAuditEntry.dadosExcluidos?.tituloResumo || 'excluído'}" restaurado com sucesso.`
                        );
                        setTimeout(() => setAuditSuccess(null), 4000);
                      }
                      setInspectedAuditId(null);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Restaurar Item Excluído</span>
                  </button>
                )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Editar Dados do Usuário */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-user-modal-title"
        >
          <div className="bg-white rounded-xl border border-[#E7E5E4] shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 bg-[#4C1D24] text-white flex items-center justify-between gap-3 rounded-t-xl">
              <div className="flex items-center gap-2.5 min-w-0">
                <Pencil className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <h3
                  id="edit-user-modal-title"
                  className="text-sm sm:text-base font-semibold truncate"
                >
                  Editar Dados do Usuário
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1.5 rounded-lg text-stone-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#1C1917]">
                    Login / Usuário <span className="text-[#991B1B]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editUsuario}
                    onChange={(e) => {
                      setEditUsuario(e.target.value.replace(/\s+/g, '').toLowerCase());
                      if (editError) setEditError(null);
                    }}
                    className="w-full px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#1C1917]">
                    Nova Senha (opcional, mín. 4 dígitos)
                  </label>
                  <div className="relative">
                    <input
                      type={showEditSenha ? 'text' : 'password'}
                      value={editNovaSenha}
                      onChange={(e) => {
                        setEditNovaSenha(e.target.value);
                        if (editError) setEditError(null);
                      }}
                      placeholder="Manter senha atual"
                      className="w-full pl-3 pr-9 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowEditSenha((p) => !p)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                      aria-label={showEditSenha ? 'Ocultar senha' : 'Mostrar senha'}
                    >
                      {showEditSenha ? (
                        <EyeOff className="w-3.5 h-3.5" strokeWidth={1.75} />
                      ) : (
                        <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#1C1917]">
                  Nome Completo (Oficial) <span className="text-[#991B1B]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editNomeCompleto}
                  onChange={(e) => {
                    setEditNomeCompleto(e.target.value);
                    if (editError) setEditError(null);
                  }}
                  placeholder="Nome civil completo (relatórios e registros)"
                  className="w-full px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#1C1917]">
                  Nome para Créditos <span className="font-normal text-[#57534E]">(opcional)</span>
                </label>
                <input
                  type="text"
                  value={editNomeCreditos}
                  onChange={(e) => setEditNomeCreditos(e.target.value)}
                  placeholder="Assinatura em notícias (ex: Nome Sobrenome)"
                  className="w-full px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                />
                <p className="text-[10px] text-[#57534E]">
                  Diferenciado do nome completo. Assina a autoria das notícias; quando vazio, usa o Nome Completo.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#1C1917]">
                    Cargo / Função
                  </label>
                  <input
                    type="text"
                    value={editCargo}
                    onChange={(e) => setEditCargo(e.target.value)}
                    className="w-full px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#1C1917]">
                    Setor / Unidade
                  </label>
                  <input
                    type="text"
                    value={editSetor}
                    onChange={(e) => setEditSetor(e.target.value)}
                    className="w-full px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#1C1917]">
                  Perfil de Acesso
                </label>
                <select
                  value={editPerfil}
                  disabled={!userIsMaster}
                  onChange={(e) => setEditPerfil(e.target.value as UserProfileRole)}
                  className="w-full px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] disabled:opacity-75"
                >
                  <option value="membro">Membro da Equipe (Padrão)</option>
                  <option value="admin">Administrador</option>
                  <option value="master">Administrador Master</option>
                </select>
                {!userIsMaster && (
                  <p className="text-[10px] text-[#57534E]">
                    Somente o Administrador Master pode alterar perfis de acesso.
                  </p>
                )}
              </div>

              {editError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 flex items-center gap-2 text-xs text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>{editError}</span>
                </div>
              )}

              <div className="pt-3 border-t border-[#E7E5E4] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-[#57534E] hover:text-[#1C1917] bg-white border border-[#E7E5E4] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>Salvar Alterações</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
