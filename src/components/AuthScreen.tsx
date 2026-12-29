import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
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
  onCancel?: () => void;
  lockedParentEmail?: string | null;
  requireAdultGateOnSignup?: boolean;
}

function createAdultChallenge(): { question: string; answer: number } {
  const a = 6 + Math.floor(Math.random() * 4); // 6..9
  const b = 4 + Math.floor(Math.random() * 6); // 4..9
  const c = 3 + Math.floor(Math.random() * 7); // 3..9
  return {
    question: `${a} × ${b} + ${c}`,
    answer: a * b + c,
  };
}

export function AuthScreen({
  onAuthenticated,
  onCancel,
  lockedParentEmail = null,
  requireAdultGateOnSignup = true,
}: AuthScreenProps) {
  const signupBlocked = Boolean(lockedParentEmail);
  const [mode, setMode] = useState<'login' | 'signup'>(() =>
    signupBlocked || hasAnyLocalAccount() ? 'login' : 'signup'
  );
  const [email, setEmail] = useState(() => lockedParentEmail ?? '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lockedUntil, setLockedUntil] = useState<number>(
    () => loadAuthLockState().lockedUntil
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [adultVerified, setAdultVerified] = useState(!requireAdultGateOnSignup);
  const [challenge, setChallenge] = useState(() => createAdultChallenge());
  const [challengeInput, setChallengeInput] = useState('');

  const remainingLockSec = Math.max(0, Math.ceil((lockedUntil - nowMs) / 1000));
  const isLocked = mode === 'login' && remainingLockSec > 0;
  const needsAdultGate =
    mode === 'signup' && requireAdultGateOnSignup && !adultVerified;

  useEffect(() => {
    if (!isLocked) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(id);
  }, [isLocked]);

  const handleVerifyAdult = (e: FormEvent) => {
    e.preventDefault();
    if (Number(challengeInput.trim()) === challenge.answer) {
      setAdultVerified(true);
      setError('');
    } else {
      setError('Resposta incorreta. Entregue o celular a um adulto responsável.');
      setChallenge(createAdultChallenge());
      setChallengeInput('');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'signup') {
      if (signupBlocked) {
        setError('Já existe uma conta dos pais cadastrada neste aparelho.');
        return;
      }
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

    if (
      lockedParentEmail &&
      email.trim().toLowerCase() !== lockedParentEmail.toLowerCase()
    ) {
      setError('Entre com a conta dos pais vinculada a este aparelho.');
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
      <div className="w-full max-w-sm space-y-5">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-400 hover:text-amber-300 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar para o app (continuar sem login)
          </button>
        )}

        <div className="flex flex-col items-center text-center space-y-2">
          <RabugentoMascot stage="idle" size={90} />
          <h1 className="text-3xl font-black tracking-tight text-amber-400">
            Rabugento
          </h1>
          <p className="text-xs text-stone-400">
            {signupBlocked
              ? `Conta dos pais vinculada: ${lockedParentEmail}`
              : mode === 'signup'
                ? 'Crie a conta dos pais (opcional) para proteger o Modo Pais com senha.'
                : 'Entre com seu e-mail e senha salvos neste aparelho.'}
          </p>
        </div>

        <div className="rounded-3xl bg-stone-900/90 border border-stone-800 p-6 space-y-4 shadow-2xl">
          {!signupBlocked && (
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
          )}

          {needsAdultGate ? (
            <form onSubmit={handleVerifyAdult} className="space-y-3">
              <div className="rounded-2xl bg-amber-400/10 border border-amber-400/30 p-3.5 space-y-1.5 text-center">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                  <ShieldCheck className="w-4 h-4" />
                  Verificação de responsável
                </div>
                <p className="text-[11px] text-stone-300 leading-relaxed">
                  Para evitar que crianças criem o PIN no lugar dos pais, resolva a conta abaixo:
                </p>
                <div className="text-xl font-black text-amber-300 pt-1">
                  {challenge.question} = ?
                </div>
              </div>

              <input
                type="number"
                inputMode="numeric"
                required
                autoFocus
                value={challengeInput}
                onChange={(e) => {
                  setChallengeInput(e.target.value);
                  setError('');
                }}
                placeholder="Digite o resultado"
                className="w-full rounded-xl bg-stone-950 border border-stone-700 px-3 py-2.5 text-center text-base font-bold text-stone-100 focus:outline-none focus:border-amber-400"
              />

              {error && <p className="text-xs text-red-400 text-center">{error}</p>}

              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-sm font-black text-stone-950 transition cursor-pointer"
              >
                Confirmar que sou responsável
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-stone-400">E-mail</span>
                <div className="flex items-center gap-2 rounded-xl bg-stone-950 border border-stone-700 px-3 py-2.5 focus-within:border-amber-400 transition">
                  <Mail className="w-4 h-4 text-stone-500 shrink-0" />
                  <input
                    type="email"
                    autoComplete="email"
                    required
                    disabled={isLocked || Boolean(lockedParentEmail)}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setError('');
                    }}
                    placeholder="voce@exemplo.com"
                    className="w-full bg-transparent text-sm text-stone-100 placeholder:text-stone-600 focus:outline-none disabled:opacity-60"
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
          )}

          <p className="text-[11px] text-stone-500 text-center leading-relaxed">
            Login 100% local neste aparelho — nenhum dado é enviado para servidores externos.
          </p>
        </div>
      </div>
    </div>
  );
}
