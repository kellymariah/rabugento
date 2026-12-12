import { useState } from 'react';
import { BellRing, Clock, Flame, Smartphone, Volume2, Zap } from 'lucide-react';
import type { RabugentoSettings, ReasonId } from '../types/rabugento';
import { REASON_OPTIONS } from '../services/dialogues';
import { RabugentoMascot } from './RabugentoMascot';

interface RequestScreenProps {
  settings: RabugentoSettings;
  todayScandals: number;
  streak: number;
  onStartSession: (params: {
    requestedSeconds: number;
    reasonId: ReasonId;
    reasonLabel: string;
    isDemoMode: boolean;
  }) => void;
}

const PRESET_MINUTES = [5, 10, 15, 30, 45, 60];

function formatDelayLabel(sec: number): string {
  if (sec < 60) return `+${sec}s`;
  const min = Math.round(sec / 60);
  return `+${min} min`;
}

export function RequestScreen({
  settings,
  todayScandals,
  streak,
  onStartSession,
}: RequestScreenProps) {
  const [minutes, setMinutes] = useState<number>(15);
  const [reasonId, setReasonId] = useState<ReasonId>('redes');

  const selectedReason =
    REASON_OPTIONS.find((r) => r.id === reasonId) ?? REASON_OPTIONS[0];

  const handleStartNormal = () => {
    onStartSession({
      requestedSeconds: minutes * 60,
      reasonId: selectedReason.id,
      reasonLabel: selectedReason.label,
      isDemoMode: false,
    });
  };

  const handleStartDemo = () => {
    onStartSession({
      requestedSeconds: 5,
      reasonId: selectedReason.id,
      reasonLabel: `${selectedReason.label} (Teste)`,
      isDemoMode: true,
    });
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Mascot & speech bubble */}
      <div className="relative rounded-3xl bg-stone-900/80 border border-stone-800 p-5 flex flex-col items-center text-center shadow-lg">
        <div className="w-full flex items-center justify-between text-xs text-stone-400 mb-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-800/90 px-2.5 py-1 text-amber-300 font-medium">
            <Flame className="w-3.5 h-3.5" />
            Sequência: {streak}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-800/90 px-2.5 py-1 text-stone-300">
            Escândalos hoje: <strong className={todayScandals > 0 ? 'text-red-400' : 'text-emerald-400'}>{todayScandals}</strong>
          </span>
        </div>

        <RabugentoMascot stage="idle" size={124} />

        <div className="mt-3 relative rounded-2xl bg-stone-800/90 border border-stone-700/70 px-4 py-3 text-sm text-stone-200 leading-snug max-w-sm">
          “{selectedReason.grumpyReply}”
        </div>
      </div>

      {/* Duration picker */}
      <section className="rounded-3xl bg-stone-900/80 border border-stone-800 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-400" />
            Quanto tempo você pede?
          </h2>
          <span className="text-2xl font-bold text-amber-400 tabular-nums">
            {minutes >= 60
              ? `${Math.floor(minutes / 60)}h${minutes % 60 > 0 ? ` ${minutes % 60}m` : ''}`
              : `${minutes} min`}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {PRESET_MINUTES.map((preset) => {
            const active = minutes === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => setMinutes(preset)}
                className={`py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-stone-950 shadow-md shadow-amber-500/20'
                    : 'bg-stone-800/80 text-stone-300 hover:bg-stone-800 border border-stone-700/60'
                }`}
              >
                {preset === 60 ? '1 hora' : `${preset} min`}
              </button>
            );
          })}
        </div>

        <div className="pt-1">
          <input
            type="range"
            min={1}
            max={120}
            step={1}
            value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value))}
            aria-label="Escolher tempo personalizado em minutos"
            className="w-full accent-amber-400 cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-stone-500 mt-1">
            <span>1 min</span>
            <span>60 min</span>
            <span>120 min</span>
          </div>
        </div>
      </section>

      {/* Reason selector */}
      <section className="rounded-3xl bg-stone-900/80 border border-stone-800 p-5 space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400">
          O que vai fazer na tela?
        </h2>
        <div className="flex flex-wrap gap-2">
          {REASON_OPTIONS.map((opt) => {
            const active = opt.id === reasonId;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setReasonId(opt.id)}
                className={`px-3.5 py-2 rounded-full text-xs font-medium transition cursor-pointer ${
                  active
                    ? 'bg-amber-400/20 text-amber-300 border border-amber-400/60'
                    : 'bg-stone-800/70 text-stone-300 border border-stone-700/60 hover:bg-stone-800'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* 3-stage escalation summary */}
      <section className="rounded-2xl bg-stone-900/60 border border-stone-800/80 p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-3">
          Regra do Rabugento se você passar do tempo
        </p>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-stone-800/60 p-2.5 border border-stone-700/50">
            <Smartphone className="w-4 h-4 text-amber-400 mx-auto mb-1" />
            <div className="text-xs font-semibold text-stone-200">1º Aviso</div>
            <div className="text-[11px] text-stone-400">No limite • Vibra</div>
          </div>
          <div className="rounded-xl bg-stone-800/60 p-2.5 border border-orange-500/30">
            <BellRing className="w-4 h-4 text-orange-400 mx-auto mb-1" />
            <div className="text-xs font-semibold text-orange-300">2º Aviso</div>
            <div className="text-[11px] text-stone-400">
              {formatDelayLabel(settings.warn2DelaySec)} • Vibra forte
            </div>
          </div>
          <div className="rounded-xl bg-red-950/50 p-2.5 border border-red-500/40">
            <Volume2 className="w-4 h-4 text-red-400 mx-auto mb-1" />
            <div className="text-xs font-semibold text-red-300">3º Aviso</div>
            <div className="text-[11px] text-red-300/80">
              {formatDelayLabel(settings.warn2DelaySec + settings.scandalDelaySec)} • ESCÂNDALO
            </div>
          </div>
        </div>
      </section>

      {/* Action buttons */}
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={handleStartNormal}
          className="w-full py-4 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.99] text-stone-950 font-bold text-base shadow-lg shadow-amber-500/20 transition cursor-pointer"
        >
          Pedir {minutes === 60 ? '1 hora' : `${minutes} min`} ao Rabugento
        </button>

        <button
          type="button"
          onClick={handleStartDemo}
          className="w-full py-3 rounded-2xl bg-stone-800/80 hover:bg-stone-800 border border-stone-700 text-stone-200 font-medium text-sm flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <Zap className="w-4 h-4 text-amber-400" />
          Modo teste rápido (5s + avisos a cada 5s)
        </button>
      </div>
    </div>
  );
}
