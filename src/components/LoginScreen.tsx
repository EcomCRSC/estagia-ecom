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
} from 'lucide-react';
import { CloudSyncStatus } from '../types';

interface LoginScreenProps {
  onLogin: (loginInput: string, passwordInput: string) => { ok: boolean; error?: string };
  cloudSyncStatus: CloudSyncStatus;
  isCloudLoaded: boolean;
  cloudSyncError?: string | null;
  onRetryCloudLoad: () => void;
  sessionNotice?: string | null;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLogin,
  cloudSyncStatus,
  isCloudLoaded,
  cloudSyncError,
  onRetryCloudLoad,
  sessionNotice,
}) => {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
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
                  Estag.IA Ecom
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
            {sessionNotice && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
                <AlertCircle className="w-4 h-4 text-[#854D0E] shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>{sessionNotice}</span>
              </div>
            )}

            {/* Login Error */}
            {errorMessage && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-[#991B1B]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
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
                    placeholder="Digite seu usuário (ex: augusto)"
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
