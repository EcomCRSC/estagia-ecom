import React, { useState } from 'react';
import {
  PenLine,
  User,
  Lock,
  LogIn,
  Eye,
  EyeOff,
  AlertCircle,
  RefreshCw,
  ShieldAlert,
  UserPlus,
  ArrowLeft,
  CheckCircle2,
  Briefcase,
  Building2,
} from 'lucide-react';
import { CloudSyncStatus } from '../types';

interface LoginScreenProps {
  onLogin: (loginInput: string, passwordInput: string) => { ok: boolean; error?: string };
  onRequestAccess: (input: {
    usuario: string;
    senha: string;
    nomeCompleto: string;
    nomeCreditos?: string;
    cargo: string;
    setor: string;
  }) => { ok: boolean; error?: string };
  cloudSyncStatus: CloudSyncStatus;
  isCloudLoaded: boolean;
  cloudSyncError?: string | null;
  onRetryCloudLoad: () => void;
  sessionNotice?: string | null;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLogin,
  onRequestAccess,
  cloudSyncStatus,
  isCloudLoaded,
  cloudSyncError,
  onRetryCloudLoad,
  sessionNotice,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');

  // Login form state
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [registerSuccessMessage, setRegisterSuccessMessage] = useState<string | null>(null);

  // Self-registration form state
  const [regUsuario, setRegUsuario] = useState('');
  const [regSenha, setRegSenha] = useState('');
  const [showRegSenha, setShowRegSenha] = useState(false);
  const [regNomeCompleto, setRegNomeCompleto] = useState('');
  const [regNomeCreditos, setRegNomeCreditos] = useState('');
  const [regCargo, setRegCargo] = useState('');
  const [regSetor, setRegSetor] = useState('Equipe de Comunicação CRSC');
  const [regError, setRegError] = useState<string | null>(null);

  const handleSubmitLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setRegisterSuccessMessage(null);
    const cleanLogin = login.trim().replace(/\s+/g, '').toLowerCase();
    if (!cleanLogin) {
      setErrorMessage('Informe seu login de usuário.');
      return;
    }
    if (password.length < 4) {
      setErrorMessage('A senha deve conter no mínimo 4 caracteres.');
      return;
    }

    const result = onLogin(cleanLogin, password);
    if (!result.ok) {
      setErrorMessage(result.error || 'Usuário ou senha inválidos.');
    } else {
      setErrorMessage(null);
    }
  };

  const handleSubmitRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);

    const cleanLogin = regUsuario.trim().toLowerCase();
    if (!cleanLogin || /\s/.test(cleanLogin)) {
      setRegError('O login de usuário é obrigatório e não pode conter espaços.');
      return;
    }
    if (regSenha.length < 4) {
      setRegError('A senha deve conter no mínimo 4 dígitos.');
      return;
    }
    if (!regNomeCompleto.trim()) {
      setRegError('Informe seu nome completo.');
      return;
    }
    if (!regCargo.trim()) {
      setRegError('Informe seu cargo ou função.');
      return;
    }

    const res = onRequestAccess({
      usuario: cleanLogin,
      senha: regSenha,
      nomeCompleto: regNomeCompleto.trim(),
      nomeCreditos: regNomeCreditos.trim() || undefined,
      cargo: regCargo.trim(),
      setor: regSetor.trim() || 'Equipe de Comunicação CRSC',
    });

    if (!res.ok) {
      setRegError(res.error || 'Não foi possível enviar a solicitação de cadastro.');
      return;
    }

    setRegUsuario('');
    setRegSenha('');
    setRegNomeCompleto('');
    setRegNomeCreditos('');
    setRegCargo('');
    setRegSetor('Equipe de Comunicação CRSC');
    setErrorMessage(null);
    setRegisterSuccessMessage(
      'Solicitação enviada com sucesso. Aguarde a liberação do administrador para acessar o sistema.'
    );
    setMode('login');
  };

  return (
    <div className="min-h-screen bg-[#F8F7F6] text-[#1C1917] flex items-center justify-center p-4 font-sans selection:bg-[#4C1D24] selection:text-white">
      <div className="w-full max-w-md space-y-4">
        <div className="bg-white rounded-xl border border-[#E7E5E4] shadow-sm overflow-hidden">
          {/* Header Institucional */}
          <div className="bg-[#4C1D24] px-6 py-6 text-white border-b border-[#3B151B]">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-lg bg-[#632630] border border-[#854D0E]/70 flex items-center justify-center shrink-0 text-[#FDE68A]">
                <PenLine className="w-6 h-6" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg font-bold tracking-tight text-white">
                  estag.IA_ecom
                </h1>
                <p className="text-xs text-[#E7E5E4]/80 mt-0.5">
                  CRSC · Hub de Comunicação e Planejamento Institucional
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {/* Cloud Sync Feedback */}
            {!isCloudLoaded && cloudSyncStatus === 'syncing' && (
              <div className="p-3 rounded-lg bg-[#FBF7EE] border border-[#854D0E]/30 flex items-center gap-2.5 text-xs text-[#4C1D24]">
                <RefreshCw className="w-4 h-4 text-[#854D0E] animate-spin shrink-0" strokeWidth={1.75} />
                <span>Carregando base de usuários e configurações da nuvem...</span>
              </div>
            )}

            {!isCloudLoaded && cloudSyncStatus === 'error' && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 space-y-2 text-xs text-[#991B1B]">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                  <span>
                    {cloudSyncError ||
                      'Não foi possível conectar à planilha na nuvem. Você pode tentar recarregar ou entrar usando o cache local.'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onRetryCloudLoad}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-red-300 text-[#991B1B] hover:bg-red-100/60 font-semibold transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Tentar Recarregar</span>
                </button>
              </div>
            )}

            {/* Session Expiration / Revocation Notice */}
            {sessionNotice && mode === 'login' && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
                <AlertCircle className="w-4 h-4 text-[#854D0E] shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>{sessionNotice}</span>
              </div>
            )}

            {/* Self-registration success banner */}
            {registerSuccessMessage && mode === 'login' && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>{registerSuccessMessage}</span>
              </div>
            )}

            {mode === 'login' ? (
              <>
                {errorMessage && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-[#991B1B]">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <form onSubmit={handleSubmitLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="login-usuario-input"
                      className="block text-xs font-semibold text-[#1C1917]"
                    >
                      Login (Usuário)
                    </label>
                    <div className="relative">
                      <User
                        className="w-4 h-4 text-[#57534E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        strokeWidth={1.75}
                      />
                      <input
                        id="login-usuario-input"
                        type="text"
                        autoComplete="username"
                        autoFocus
                        value={login}
                        onChange={(e) => {
                          setLogin(e.target.value.replace(/\s+/g, ''));
                          if (errorMessage) setErrorMessage(null);
                        }}
                        placeholder="Digite seu login de usuário"
                        className="w-full pl-9 pr-3.5 py-2.5 text-sm text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] focus:bg-white transition-colors"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="login-senha-input"
                      className="block text-xs font-semibold text-[#1C1917]"
                    >
                      Senha
                    </label>
                    <div className="relative">
                      <Lock
                        className="w-4 h-4 text-[#57534E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        strokeWidth={1.75}
                      />
                      <input
                        id="login-senha-input"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        minLength={4}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        placeholder="Mínimo de 4 dígitos"
                        className="w-full pl-9 pr-10 py-2.5 text-sm text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] focus:bg-white transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                        aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                        ) : (
                          <Eye className="w-4 h-4" strokeWidth={1.75} />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" strokeWidth={1.75} />
                    <span>Entrar</span>
                  </button>
                </form>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMessage(null);
                      setRegError(null);
                      setRegisterSuccessMessage(null);
                      setMode('register');
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-[#4C1D24] bg-[#F8F7F6] hover:bg-[#FBF7EE] border border-[#E7E5E4] hover:border-[#854D0E]/50 transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-[#854D0E]" strokeWidth={1.75} />
                    <span>Solicitar Cadastro / Novo Acesso</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E7E5E4]">
                  <div>
                    <h2 className="text-sm font-semibold text-[#1C1917]">
                      Solicitar Novo Acesso
                    </h2>
                    <p className="text-[11px] text-[#57534E] mt-0.5">
                      O cadastro ficará pendente até a aprovação do administrador.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRegError(null);
                      setMode('login');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#57534E] hover:text-[#1C1917] bg-[#F8F7F6] border border-[#E7E5E4] cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Voltar</span>
                  </button>
                </div>

                {regError && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-[#991B1B]">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                    <span>{regError}</span>
                  </div>
                )}

                <form onSubmit={handleSubmitRegister} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-[#1C1917]">
                        Login / Usuário <span className="text-[#991B1B]">*</span>
                      </label>
                      <div className="relative">
                        <User
                          className="w-3.5 h-3.5 text-[#57534E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          strokeWidth={1.75}
                        />
                        <input
                          type="text"
                          required
                          value={regUsuario}
                          onChange={(e) => {
                            setRegUsuario(e.target.value.replace(/\s+/g, '').toLowerCase());
                            if (regError) setRegError(null);
                          }}
                          placeholder="Sem espaços"
                          className="w-full pl-8 pr-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] focus:bg-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-[#1C1917]">
                        Senha <span className="text-[#991B1B]">*</span>
                      </label>
                      <div className="relative">
                        <Lock
                          className="w-3.5 h-3.5 text-[#57534E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          strokeWidth={1.75}
                        />
                        <input
                          type={showRegSenha ? 'text' : 'password'}
                          required
                          minLength={4}
                          value={regSenha}
                          onChange={(e) => {
                            setRegSenha(e.target.value);
                            if (regError) setRegError(null);
                          }}
                          placeholder="Mínimo 4 dígitos"
                          className="w-full pl-8 pr-8 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] focus:bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegSenha((p) => !p)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                          aria-label={showRegSenha ? 'Ocultar senha' : 'Mostrar senha'}
                        >
                          {showRegSenha ? (
                            <EyeOff className="w-3.5 h-3.5" strokeWidth={1.75} />
                          ) : (
                            <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[#1C1917]">
                      Nome Completo (Oficial) <span className="text-[#991B1B]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={regNomeCompleto}
                      onChange={(e) => {
                        setRegNomeCompleto(e.target.value);
                        if (regError) setRegError(null);
                      }}
                      placeholder="Nome completo do servidor"
                      className="w-full px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] focus:bg-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[#1C1917]">
                      Nome para Créditos <span className="font-normal text-[#57534E]">(opcional)</span>
                    </label>
                    <input
                      type="text"
                      value={regNomeCreditos}
                      onChange={(e) => setRegNomeCreditos(e.target.value)}
                      placeholder="Assinatura em notícias (ex: Nome Sobrenome)"
                      className="w-full px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] focus:bg-white"
                    />
                    <p className="text-[10px] text-[#57534E]">
                      Diferente do nome completo. Se vazio, usa o Nome Completo na autoria de notícias.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[#1C1917]">
                      Cargo / Função <span className="text-[#991B1B]">*</span>
                    </label>
                    <div className="relative">
                      <Briefcase
                        className="w-3.5 h-3.5 text-[#57534E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        strokeWidth={1.75}
                      />
                      <input
                        type="text"
                        required
                        value={regCargo}
                        onChange={(e) => {
                          setRegCargo(e.target.value);
                          if (regError) setRegError(null);
                        }}
                        placeholder="Ex: Policial Penal / Estagiário de Comunicação"
                        className="w-full pl-8 pr-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[#1C1917]">
                      Setor / Unidade
                    </label>
                    <div className="relative">
                      <Building2
                        className="w-3.5 h-3.5 text-[#57534E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        strokeWidth={1.75}
                      />
                      <input
                        type="text"
                        value={regSetor}
                        onChange={(e) => setRegSetor(e.target.value)}
                        placeholder="Equipe de Comunicação CRSC"
                        className="w-full pl-8 pr-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6]/60 border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] focus:bg-white"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Enviar Solicitação de Cadastro</span>
                  </button>
                </form>
              </>
            )}

            <div className="pt-3 border-t border-[#E7E5E4] text-center">
              <p className="text-[11px] text-[#57534E] leading-relaxed">
                Acesso restrito à equipe da Comunicação CRSC. A sessão é encerrada automaticamente na virada do dia.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
