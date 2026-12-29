import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import type { AuthSession } from '../types/rabugento';
import {
  hasAnyLocalAccount,
  loadAuthLockState,
  loginLocalAccount,
  registerLocalAccount,
} from '../services/storage';
import { RabugentoMascot } from './RabugentoMascot';

interface AuthScreenProps {
  onAuthenticated: (session: AuthSession) => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(() =>
    hasAnyLocalAccount() ? 'login' : 'signup'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lockedUntil, setLockedUntil] = useState<number>(
    () => loadAuthLockState().lockedUntil
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const remainingLockSec = Math.max(0, Math.ceil((lockedUntil - nowMs) / 1000));
  const isLocked = mode === 'login' && remainingLockSec > 0;

  useEffect(() => {
    if (!isLocked) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(id);
  }, [isLocked]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'signup') {
      if (password !== confirmPassword) {
        setError('As senhas não coincidem.');
        return;
      }
      setSubmitting(true);
      const res = await registerLocalAccount(email, password);
      setSubmitting(false);
      if (res.ok) {
        onAuthenticated(res.session);
      } else {
        setError(res.error);
      }
      return;
    }

    setSubmitting(true);
    const res = await loginLocalAccount(email, password);
    setSubmitting(false);
    if (res.ok) {
      onAuthenticated(res.session);
    } else {
      setError(res.error);
      if (res.lockedUntil) {
        setLockedUntil(res.lockedUntil);
        setNowMs(Date.now());
      }
    }
  };

  return (
    <div className="min-h-dvh bg-[#110f14] text-stone-100 flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <RabugentoMascot stage="idle" size={96} />
          <h1 className="text-3xl font-black tracking-tight text-amber-400">
            Rabugento
          </h1>
          <p className="text-xs text-stone-400">
            {mode === 'signup'
              ? 'Crie seu acesso local para começar a controlar o tempo de tela.'
              : 'Entre com seu e-mail e senha salvos neste aparelho.'}
          </p>
        </div>

        <div className="rounded-3xl bg-stone-900/90 border border-stone-800 p-6 space-y-4 shadow-2xl">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-stone-950 border border-stone-800">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                mode === 'login'
                  ? 'bg-amber-400 text-stone-950'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                mode === 'signup'
                  ? 'bg-amber-400 text-stone-950'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Criar conta
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-stone-400">E-mail</span>
              <div className="flex items-center gap-2 rounded-xl bg-stone-950 border border-stone-700 px-3 py-2.5 focus-within:border-amber-400 transition">
                <Mail className="w-4 h-4 text-stone-500 shrink-0" />
                <input
                  type="email"
                  autoComplete="email"
                  required
                  disabled={isLocked}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError('');
                  }}
                  placeholder="voce@exemplo.com"
                  className="w-full bg-transparent text-sm text-stone-100 placeholder:text-stone-600 focus:outline-none disabled:opacity-50"
                />
              </div>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-stone-400">Senha</span>
              <div className="flex items-center gap-2 rounded-xl bg-stone-950 border border-stone-700 px-3 py-2.5 focus-within:border-amber-400 transition">
                <Lock className="w-4 h-4 text-stone-500 shrink-0" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                  minLength={6}
                  disabled={isLocked}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full bg-transparent text-sm text-stone-100 placeholder:text-stone-600 focus:outline-none disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="text-stone-500 hover:text-stone-300 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </label>

            {mode === 'signup' && (
              <label className="block space-y-1">
                <span className="text-xs font-medium text-stone-400">
                  Confirmar senha
                </span>
                <div className="flex items-center gap-2 rounded-xl bg-stone-950 border border-stone-700 px-3 py-2.5 focus-within:border-amber-400 transition">
                  <Lock className="w-4 h-4 text-stone-500 shrink-0" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setError('');
                    }}
                    placeholder="Repita a senha"
                    className="w-full bg-transparent text-sm text-stone-100 placeholder:text-stone-600 focus:outline-none"
                  />
                </div>
              </label>
            )}

            {isLocked ? (
              <p className="text-xs text-amber-400 text-center">
                Tentativas bloqueadas por {remainingLockSec}s.
              </p>
            ) : (
              error && <p className="text-xs text-red-400 text-center">{error}</p>
            )}

            <button
              type="submit"
              disabled={submitting || isLocked}
              className="w-full py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-sm font-black text-stone-950 transition cursor-pointer mt-1"
            >
              {submitting
                ? 'Verificando...'
                : isLocked
                  ? `Aguarde ${remainingLockSec}s`
                  : mode === 'signup'
                    ? 'Criar conta e entrar'
                    : 'Entrar'}
            </button>
          </form>

          <p className="text-[11px] text-stone-500 text-center leading-relaxed">
            Login 100% local neste aparelho — nenhum dado é enviado para servidores externos.
          </p>
        </div>
      </div>
    </div>
  );
}
