import { useState } from 'react';
import { BellRing, Clock, Flame, Lock, ShieldBan, Smartphone, Volume2, Zap } from 'lucide-react';
import type { RabugentoSettings, ReasonId } from '../types/rabugento';
import { REASON_OPTIONS } from '../services/dialogues';
import { isAndroidNative, SOCIAL_APP_PRESETS } from '../services/appBlocker';
import { RabugentoMascot } from './RabugentoMascot';

interface RequestScreenProps {
  settings: RabugentoSettings;
  todayScandals: number;
  streak: number;
  onUpdateSettings: (next: RabugentoSettings) => void;
  onStartSession: (params: {
    requestedSeconds: number;
    reasonId: ReasonId;
    reasonLabel: string;
    isDemoMode: boolean;
    immediateBlock?: boolean;
  }) => void;
}

const PRESET_MINUTES = [15, 30, 60, 120, 180, 300];

function formatDurationLabel(totalMinutes: number): string {
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hrs === 0) return `${mins} min`;
  if (mins === 0) return hrs === 1 ? '1 hora' : `${hrs} horas`;
  return `${hrs}h ${mins}m`;
}

function formatDelayLabel(sec: number): string {
  if (sec < 60) return `+${sec}s`;
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  if (rem === 0) return `+${min} min`;
  return `+${min}m ${rem}s`;
}

export function RequestScreen({
  settings,
  todayScandals,
  streak,
  onUpdateSettings,
  onStartSession,
}: RequestScreenProps) {
  const [hoursInput, setHoursInput] = useState<string>('0');
  const [minutesInput, setMinutesInput] = useState<string>('15');
  const [reasonId, setReasonId] = useState<ReasonId>('redes');
  const [showAllApps, setShowAllApps] = useState<boolean>(false);

  const parentalLocked = Boolean(
    settings.parentalLockEnabled && settings.parentalPinHash
  );

  const toggleGuardedApp = (appId: string) => {
    if (parentalLocked) return;
    const exists = settings.guardedApps.includes(appId);
    const guardedApps = exists
      ? settings.guardedApps.filter((id) => id !== appId)
      : [...settings.guardedApps, appId];
    onUpdateSettings({ ...settings, guardedApps });
  };

  const handleSelectAllApps = () => {
    if (parentalLocked) return;
    const allSelected = settings.guardedApps.length === SOCIAL_APP_PRESETS.length;
    onUpdateSettings({
      ...settings,
      guardedApps: allSelected ? [] : SOCIAL_APP_PRESETS.map((a) => a.id),
    });
  };

  const hours = Math.min(24, Math.max(0, parseInt(hoursInput || '0', 10) || 0));
  const rawMins = Math.min(59, Math.max(0, parseInt(minutesInput || '0', 10) || 0));
  const mins = hours === 24 ? 0 : rawMins;
  const totalMinutes = hours * 60 + mins;

  const setTotalMinutes = (total: number) => {
    const clamped = Math.min(24 * 60, Math.max(0, total));
    setHoursInput(String(Math.floor(clamped / 60)));
    setMinutesInput(String(clamped % 60));
  };

  const selectedReason =
    REASON_OPTIONS.find((r) => r.id === reasonId) ?? REASON_OPTIONS[0];

  const speechText =
    totalMinutes >= 180
      ? `${formatDurationLabel(totalMinutes)}?! Vai morar dentro da tela agora? Tá bom, mas passou 1 segundo eu começo a cobrar!`
      : selectedReason.grumpyReply;

  const handleStartNormal = () => {
    if (totalMinutes <= 0) return;
    onStartSession({
      requestedSeconds: totalMinutes * 60,
      reasonId: selectedReason.id,
      reasonLabel: selectedReason.label,
      isDemoMode: false,
    });
  };

  const handleStartImmediateBlock = () => {
    if (totalMinutes <= 0 || settings.guardedApps.length === 0) return;
    onStartSession({
      requestedSeconds: totalMinutes * 60,
      reasonId: selectedReason.id,
      reasonLabel: selectedReason.label,
      isDemoMode: false,
      immediateBlock: true,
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
          “{speechText}”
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
            {totalMinutes > 0 ? formatDurationLabel(totalMinutes) : '0 min'}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {PRESET_MINUTES.map((preset) => {
            const active = totalMinutes === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => setTotalMinutes(preset)}
                className={`py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-stone-950 shadow-md shadow-amber-500/20'
                    : 'bg-stone-800/80 text-stone-300 hover:bg-stone-800 border border-stone-700/60'
                }`}
              >
                {formatDurationLabel(preset)}
              </button>
            );
          })}
        </div>

        {/* Custom hours + minutes inputs */}
        <div className="pt-1">
          <p className="text-xs text-stone-400 mb-2">
            Ou digite o tempo que quiser (até 24h):
          </p>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center justify-between rounded-xl bg-stone-800/90 border border-stone-700/80 px-3.5 py-2.5 focus-within:border-amber-400 transition">
              <span className="text-xs font-medium text-stone-400">Horas</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={24}
                value={hoursInput}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 2);
                  if (val === '') {
                    setHoursInput('');
                  } else {
                    const nextHours = Math.min(24, Number(val));
                    setHoursInput(String(nextHours));
                    if (nextHours === 24) setMinutesInput('0');
                  }
                }}
                onBlur={() => {
                  if (hoursInput === '') setHoursInput('0');
                }}
                aria-label="Horas"
                className="w-14 bg-transparent text-right text-lg font-bold text-stone-100 tabular-nums focus:outline-none"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl bg-stone-800/90 border border-stone-700/80 px-3.5 py-2.5 focus-within:border-amber-400 transition">
              <span className="text-xs font-medium text-stone-400">Minutos</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={hours === 24 ? 0 : 59}
                disabled={hours === 24}
                value={hours === 24 ? '0' : minutesInput}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 2);
                  if (val === '') {
                    setMinutesInput('');
                  } else {
                    setMinutesInput(String(Math.min(59, Number(val))));
                  }
                }}
                onBlur={() => {
                  if (minutesInput === '') setMinutesInput('0');
                }}
                aria-label="Minutos"
                className="w-14 bg-transparent text-right text-lg font-bold text-stone-100 tabular-nums focus:outline-none"
              />
            </label>
          </div>
          {totalMinutes === 0 && (
            <p className="text-xs text-amber-400 mt-2">
              Digite pelo menos 1 minuto para começar.
            </p>
          )}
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

      {/* Guarded apps selector (Android blocker — unlimited apps) */}
      <section className="rounded-3xl bg-stone-900/80 border border-stone-800 p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
            <ShieldBan className="w-4 h-4 text-red-400" />
            Apps para bloquear
          </h2>
          <div className="flex items-center gap-2">
            {parentalLocked ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 bg-amber-400/10 border border-amber-400/30 px-2 py-0.5 rounded-full">
                <Lock className="w-3 h-3" /> Modo Pais
              </span>
            ) : (
              <button
                type="button"
                onClick={handleSelectAllApps}
                className="text-[11px] font-semibold text-stone-400 hover:text-amber-300 cursor-pointer"
              >
                {settings.guardedApps.length === SOCIAL_APP_PRESETS.length
                  ? 'Limpar'
                  : 'Selecionar todos'}
              </button>
            )}
            <span className="text-xs font-semibold text-amber-300">
              {settings.guardedApps.length} {settings.guardedApps.length === 1 ? 'app' : 'apps'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(showAllApps ? SOCIAL_APP_PRESETS : SOCIAL_APP_PRESETS.slice(0, 8)).map((app) => {
            const selected = settings.guardedApps.includes(app.id);
            return (
              <button
                key={app.id}
                type="button"
                disabled={parentalLocked}
                onClick={() => toggleGuardedApp(app.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                  parentalLocked ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer'
                } ${
                  selected
                    ? 'bg-red-500/20 text-red-200 border border-red-400/70'
                    : 'bg-stone-800/70 text-stone-300 border border-stone-700/60 hover:bg-stone-800'
                }`}
              >
                {selected ? '✓ ' : ''}
                {app.label}
              </button>
            );
          })}
          {!showAllApps && (
            <button
              type="button"
              onClick={() => setShowAllApps(true)}
              className="px-3 py-1.5 rounded-full text-xs font-medium bg-stone-800/40 text-stone-400 border border-stone-700/50 hover:text-stone-200 cursor-pointer"
            >
              +{SOCIAL_APP_PRESETS.length - 8} mais
            </button>
          )}
        </div>

        <p className="text-[11px] text-stone-400 leading-snug">
          {isAndroidNative()
            ? 'Escolha quantos apps quiser. Ative as permissões em Ajustes para fechar apps, bloquear sites no navegador e silenciar notificações.'
            : 'Escolha quantos apps quiser — no app Android o Rabugento fecha os apps, bloqueia os sites no navegador e silencia notificações.'}
        </p>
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
          disabled={totalMinutes <= 0}
          className="w-full py-4 rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.99] text-stone-950 font-bold text-base shadow-lg shadow-amber-500/20 transition cursor-pointer"
        >
          {totalMinutes > 0
            ? `Pedir ${formatDurationLabel(totalMinutes)} ao Rabugento`
            : 'Escolha um tempo acima'}
        </button>

        <button
          type="button"
          onClick={handleStartImmediateBlock}
          disabled={totalMinutes <= 0 || settings.guardedApps.length === 0}
          className="w-full py-3.5 rounded-2xl bg-red-600/90 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.99] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-red-600/20 transition cursor-pointer"
        >
          <ShieldBan className="w-4 h-4" />
          {totalMinutes > 0 && settings.guardedApps.length > 0
            ? `Bloqueio imediato por ${formatDurationLabel(totalMinutes)} (${settings.guardedApps.length} ${settings.guardedApps.length === 1 ? 'app' : 'apps'})`
            : 'Selecione apps acima para Bloqueio Imediato'}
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
