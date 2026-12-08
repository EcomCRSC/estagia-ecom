import React, { useEffect, useState } from 'react';
import { UserCog, X, Eye, EyeOff, AlertCircle, Check } from 'lucide-react';
import { UserSession } from '../types';
import { getUserRoleLabel } from '../utils/authUtils';

interface ProfileModalProps {
  isOpen: boolean;
  currentUser: UserSession;
  onClose: () => void;
  onSaveProfile: (input: {
    usuario: string;
    novaSenha?: string;
    nomeCompleto: string;
    nomeCreditos?: string;
    cargo: string;
    setor: string;
  }) => { ok: boolean; error?: string };
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  currentUser,
  onClose,
  onSaveProfile,
}) => {
  const [usuario, setUsuario] = useState(currentUser.usuario);
  const [novaSenha, setNovaSenha] = useState('');
  const [showSenha, setShowSenha] = useState(false);
  const [nomeCompleto, setNomeCompleto] = useState(currentUser.nomeCompleto);
  const [nomeCreditos, setNomeCreditos] = useState(currentUser.nomeCreditos || '');
  const [cargo, setCargo] = useState(currentUser.cargo);
  const [setor, setSetor] = useState(currentUser.setor || 'Equipe de Comunicação CRSC');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setUsuario(currentUser.usuario);
    setNovaSenha('');
    setShowSenha(false);
    setNomeCompleto(currentUser.nomeCompleto);
    setNomeCreditos(currentUser.nomeCreditos || '');
    setCargo(currentUser.cargo);
    setSetor(currentUser.setor || 'Equipe de Comunicação CRSC');
    setErrorMsg(null);
    setSuccessMsg(null);
  }, [isOpen, currentUser]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanLogin = usuario.trim().toLowerCase();
    if (!cleanLogin || /\s/.test(cleanLogin)) {
      setErrorMsg('O login de usuário é obrigatório e não pode conter espaços.');
      return;
    }
    if (novaSenha.length > 0 && novaSenha.length < 4) {
      setErrorMsg('A nova senha deve conter no mínimo 4 dígitos/caracteres.');
      return;
    }
    if (!nomeCompleto.trim()) {
      setErrorMsg('Informe seu nome completo.');
      return;
    }

    const res = onSaveProfile({
      usuario: cleanLogin,
      novaSenha: novaSenha || undefined,
      nomeCompleto: nomeCompleto.trim(),
      nomeCreditos: nomeCreditos.trim() || undefined,
      cargo: cargo.trim(),
      setor: setor.trim() || 'Equipe de Comunicação CRSC',
    });

    if (!res.ok) {
      setErrorMsg(res.error || 'Não foi possível salvar suas alterações.');
      return;
    }

    setNovaSenha('');
    setSuccessMsg('Seus dados foram atualizados e sincronizados.');
    setTimeout(() => {
      onClose();
    }, 900);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="my-profile-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl border border-[#E7E5E4] shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#4C1D24] text-white flex items-center justify-between gap-3 rounded-t-xl">
          <div className="flex items-center gap-2.5 min-w-0">
            <UserCog className="w-4 h-4 text-[#FDE68A] shrink-0" strokeWidth={1.75} />
            <h3
              id="my-profile-modal-title"
              className="text-sm sm:text-base font-semibold truncate"
            >
              Meu Perfil
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Fechar janela"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3 rounded-lg bg-[#F8F7F6] border border-[#E7E5E4] flex items-center justify-between gap-2 text-xs">
            <span className="text-[#57534E]">
              Perfil de acesso:{' '}
              <strong className="text-[#1C1917]">
                {getUserRoleLabel(currentUser.perfil)}
              </strong>
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
              Ativo
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#1C1917]">
                Login / Usuário <span className="text-[#991B1B]">*</span>
              </label>
              <input
                type="text"
                required
                value={usuario}
                onChange={(e) => {
                  setUsuario(e.target.value.replace(/\s+/g, '').toLowerCase());
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Sem espaços"
                className="w-full px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#1C1917]">
                Nova Senha (opcional, mín. 4 dígitos)
              </label>
              <div className="relative">
                <input
                  type={showSenha ? 'text' : 'password'}
                  value={novaSenha}
                  onChange={(e) => {
                    setNovaSenha(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Manter senha atual"
                  className="w-full pl-3 pr-9 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
                />
                <button
                  type="button"
                  onClick={() => setShowSenha((p) => !p)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                  aria-label={showSenha ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {showSenha ? (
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
              value={nomeCompleto}
              onChange={(e) => {
                setNomeCompleto(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Nome civil completo (usado em relatórios oficiais)"
              className="w-full px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#1C1917]">
              Nome para Créditos <span className="font-normal text-[#57534E]">(opcional)</span>
            </label>
            <input
              type="text"
              value={nomeCreditos}
              onChange={(e) => setNomeCreditos(e.target.value)}
              placeholder="Ex: Nome Sobrenome (usado para assinar notícias)"
              className="w-full px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
            />
            <p className="text-[11px] text-[#57534E]">
              Diferente do Nome Completo oficial: quando preenchido, assina a autoria das notícias geradas; se vazio, usa o Nome Completo.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#1C1917]">
                Cargo / Função
              </label>
              <input
                type="text"
                value={cargo}
                onChange={(e) => setCargo(e.target.value)}
                placeholder="Ex: Policial Penal / Estagiário"
                className="w-full px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#1C1917]">
                Setor / Unidade
              </label>
              <input
                type="text"
                value={setor}
                onChange={(e) => setSetor(e.target.value)}
                placeholder="Equipe de Comunicação CRSC"
                className="w-full px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
              />
            </div>
          </div>

          <p className="text-[11px] text-[#57534E]">
            Esses dados também atualizam automaticamente sua assinatura nos relatórios individuais do Planejamento 2027.
          </p>

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 flex items-center gap-2 text-xs text-[#991B1B]">
              <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs text-emerald-900">
              <Check className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="pt-3 border-t border-[#E7E5E4] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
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
  );
};
