import { useEffect, useState, type FormEvent } from 'react';
import { Lock, X } from 'lucide-react';
import {
  loadPinLockState,
  recordPinFailure,
  resetPinFailures,
  verifyParentalPin,
} from '../services/storage';

interface ParentalPinModalProps {
  title: string;
  description: string;
  expectedHash: string | null;
  onSuccess: () => void;
  onCancel: () => void;
}

export function ParentalPinModal({
  title,
  description,
  expectedHash,
  onSuccess,
  onCancel,
}: ParentalPinModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [lockedUntil, setLockedUntil] = useState<number>(() => loadPinLockState().lockedUntil);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const remainingLockSec = Math.max(0, Math.ceil((lockedUntil - nowMs) / 1000));
  const isLocked = remainingLockSec > 0;

  useEffect(() => {
    if (!isLocked) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(id);
  }, [isLocked]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const currentLock = loadPinLockState();
    if (currentLock.lockedUntil > Date.now()) {
      setLockedUntil(currentLock.lockedUntil);
      setNowMs(Date.now());
      return;
    }
    if (pin.trim().length < 4) {
      setError('Digite o PIN de 4 dígitos.');
      return;
    }
    setChecking(true);
    const ok = await verifyParentalPin(pin, expectedHash);
    setChecking(false);
    if (ok) {
      resetPinFailures();
      onSuccess();
    } else {
      const next = recordPinFailure();
      setLockedUntil(next.lockedUntil);
      setNowMs(Date.now());
      setError(
        next.lockedUntil > Date.now()
          ? 'Muitas tentativas incorretas. Aguarde para tentar novamente.'
          : 'PIN incorreto. Tente novamente.'
      );
      setPin('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-3xl bg-stone-900 border border-stone-700 p-6 space-y-4 shadow-2xl">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center">
              <Lock className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-100">{title}</h3>
              <p className="text-xs text-stone-400">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Fechar"
            className="p-1.5 rounded-xl text-stone-400 hover:text-stone-200 hover:bg-stone-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            autoFocus
            disabled={isLocked}
            value={pin}
            onChange={(e) => {
              setPin(e.target.value.replace(/\D/g, ''));
              setError('');
            }}
            placeholder={isLocked ? `Aguarde ${remainingLockSec}s` : 'Digite o PIN dos pais'}
            className="w-full rounded-2xl bg-stone-950 border border-stone-700 px-4 py-3 text-center text-xl font-bold tracking-[0.4em] text-stone-100 disabled:opacity-50 focus:outline-none focus:border-amber-400"
          />

          {isLocked ? (
            <p className="text-xs text-amber-400 text-center">
              Tentativas bloqueadas por {remainingLockSec}s.
            </p>
          ) : (
            error && <p className="text-xs text-red-400 text-center">{error}</p>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-xs font-semibold text-stone-300 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={checking || isLocked || pin.length < 4}
              className="py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-xs font-bold text-stone-950 cursor-pointer"
            >
              {checking ? 'Verificando...' : isLocked ? `${remainingLockSec}s` : 'Liberar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
