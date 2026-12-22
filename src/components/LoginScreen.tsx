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
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 flex items-center justify-center p-4 font-sans selection:bg-[#4C1D24] selection:text-white">
      <div className="w-full max-w-md space-y-4">
        <div className="bg-white rounded border border-zinc-200 overflow-hidden">
          {/* Clean Institutional Header */}
          <div className="px-6 py-5 bg-white border-b border-zinc-200">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-sm bg-[#4C1D24] flex items-center justify-center shrink-0 text-white">
                <PenLine className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-semibold tracking-tight text-zinc-900 leading-tight">
                  estag.IA_ecom
                </h1>
                <p className="text-xs text-zinc-500 mt-0.5 leading-tight">
                  CRSC · Hub de Comunicação e Planejamento Institucional
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-4">
            {/* Cloud Sync Feedback */}
            {!isCloudLoaded && cloudSyncStatus === 'syncing' && (
              <div className="p-2.5 rounded-sm bg-zinc-50 border border-zinc-200 flex items-center gap-2 text-xs text-zinc-700">
                <RefreshCw className="w-3.5 h-3.5 text-[#4C1D24] animate-spin shrink-0" strokeWidth={1.75} />
                <span>Carregando base de usuários e configurações da nuvem...</span>
              </div>
            )}

            {!isCloudLoaded && cloudSyncStatus === 'error' && (
              <div className="p-3 rounded-sm bg-red-50 border border-red-200 space-y-2 text-xs text-red-900">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-700" strokeWidth={1.75} />
                  <span>
                    {cloudSyncError ||
                      'Não foi possível conectar à planilha na nuvem. Você pode tentar recarregar ou entrar usando o cache local.'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onRetryCloudLoad}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-white border border-red-300 text-red-800 hover:bg-red-100/60 font-medium transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Tentar Recarregar</span>
                </button>
              </div>
            )}

            {/* Session Expiration / Revocation Notice */}
            {sessionNotice && mode === 'login' && (
              <div className="p-2.5 rounded-sm bg-amber-50 border border-amber-200 flex items-start gap-2 text-xs text-amber-900">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>{sessionNotice}</span>
              </div>
            )}

            {/* Self-registration success banner */}
            {registerSuccessMessage && mode === 'login' && (
              <div className="p-2.5 rounded-sm bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>{registerSuccessMessage}</span>
              </div>
            )}

            {mode === 'login' ? (
              <>
                {errorMessage && (
                  <div className="p-2.5 rounded-sm bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-900">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" strokeWidth={1.75} />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <form onSubmit={handleSubmitLogin} className="space-y-3.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="login-usuario-input"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500"
                    >
                      Login (Usuário)
                    </label>
                    <div className="relative">
                      <User
                        className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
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
                        className="w-full pl-9 pr-3 py-2 text-sm text-zinc-900 bg-white border border-zinc-300 rounded-sm focus:outline-none focus:border-[#4C1D24] focus:ring-1 focus:ring-[#4C1D24] transition-colors"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="login-senha-input"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500"
                    >
                      Senha
                    </label>
                    <div className="relative">
                      <Lock
                        className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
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
                        className="w-full pl-9 pr-10 py-2 text-sm text-zinc-900 bg-white border border-zinc-300 rounded-sm focus:outline-none focus:border-[#4C1D24] focus:ring-1 focus:ring-[#4C1D24] transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-sm text-zinc-500 hover:text-zinc-900 cursor-pointer"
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
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-sm text-sm font-medium bg-[#4C1D24] hover:bg-[#3A151B] text-white transition-colors cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" strokeWidth={1.75} />
                    <span>Entrar</span>
                  </button>
                </form>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMessage(null);
                      setRegError(null);
                      setRegisterSuccessMessage(null);
                      setMode('register');
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-sm text-xs font-medium text-zinc-700 bg-white hover:bg-zinc-50 border border-zinc-300 transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
                    <span>Solicitar Cadastro / Novo Acesso</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-zinc-200">
                  <div>
                    <h2 className="text-sm font-semibold text-zinc-900">
                      Solicitar Novo Acesso
                    </h2>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      O cadastro ficará pendente até a aprovação do administrador.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRegError(null);
                      setMode('login');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm text-xs font-medium text-zinc-700 hover:bg-zinc-50 bg-white border border-zinc-300 cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Voltar</span>
                  </button>
                </div>

                {regError && (
                  <div className="p-2.5 rounded-sm bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-900">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" strokeWidth={1.75} />
                    <span>{regError}</span>
                  </div>
                )}

                <form onSubmit={handleSubmitRegister} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Login / Usuário <span className="text-red-700">*</span>
                      </label>
                      <div className="relative">
                        <User
                          className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                          className="w-full pl-8 pr-2.5 py-1.5 text-xs text-zinc-900 bg-white border border-zinc-300 rounded-sm focus:outline-none focus:border-[#4C1D24] focus:ring-1 focus:ring-[#4C1D24]"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Senha <span className="text-red-700">*</span>
                      </label>
                      <div className="relative">
                        <Lock
                          className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                          className="w-full pl-8 pr-8 py-1.5 text-xs text-zinc-900 bg-white border border-zinc-300 rounded-sm focus:outline-none focus:border-[#4C1D24] focus:ring-1 focus:ring-[#4C1D24]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegSenha((p) => !p)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-zinc-500 hover:text-zinc-900 cursor-pointer"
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
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Nome Completo (Oficial) <span className="text-red-700">*</span>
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
                      className="w-full px-2.5 py-1.5 text-xs text-zinc-900 bg-white border border-zinc-300 rounded-sm focus:outline-none focus:border-[#4C1D24] focus:ring-1 focus:ring-[#4C1D24]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Nome para Créditos <span className="font-normal normal-case tracking-normal text-zinc-400">(opcional)</span>
                    </label>
                    <input
                      type="text"
                      value={regNomeCreditos}
                      onChange={(e) => setRegNomeCreditos(e.target.value)}
                      placeholder="Assinatura em notícias (ex: Nome Sobrenome)"
                      className="w-full px-2.5 py-1.5 text-xs text-zinc-900 bg-white border border-zinc-300 rounded-sm focus:outline-none focus:border-[#4C1D24] focus:ring-1 focus:ring-[#4C1D24]"
                    />
                    <p className="text-[10px] text-zinc-500">
                      Diferente do nome completo. Se vazio, usa o Nome Completo na autoria de notícias.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Cargo / Função <span className="text-red-700">*</span>
                    </label>
                    <div className="relative">
                      <Briefcase
                        className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                        className="w-full pl-8 pr-2.5 py-1.5 text-xs text-zinc-900 bg-white border border-zinc-300 rounded-sm focus:outline-none focus:border-[#4C1D24] focus:ring-1 focus:ring-[#4C1D24]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Setor / Unidade
                    </label>
                    <div className="relative">
                      <Building2
                        className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        strokeWidth={1.75}
                      />
                      <input
                        type="text"
                        value={regSetor}
                        onChange={(e) => setRegSetor(e.target.value)}
                        placeholder="Equipe de Comunicação CRSC"
                        className="w-full pl-8 pr-2.5 py-1.5 text-xs text-zinc-900 bg-white border border-zinc-300 rounded-sm focus:outline-none focus:border-[#4C1D24] focus:ring-1 focus:ring-[#4C1D24]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-sm text-xs font-medium bg-[#4C1D24] hover:bg-[#3A151B] text-white transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Enviar Solicitação de Cadastro</span>
                  </button>
                </form>
              </>
            )}

            <div className="pt-3 border-t border-zinc-200 text-center">
              <p className="text-[11px] text-zinc-500 leading-relaxed">
                Acesso restrito à equipe da Comunicação CRSC. A sessão é encerrada automaticamente na virada do dia.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
