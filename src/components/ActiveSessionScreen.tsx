import { useEffect, useRef, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  FastForward,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  ActiveSession,
  EscalationStage,
  RabugentoSettings,
} from '../types/rabugento';
import { pickMessage } from '../services/dialogues';
import {
  sendAlertNotification,
  stopVibration,
  triggerVibration,
} from '../services/nativeBridge';
import { getNativeGuardStatus, isAndroidNative, startAppGuard } from '../services/appBlocker';
import { soundEngine } from '../services/soundEngine';
import { ParentalPinModal } from './ParentalPinModal';
import { RabugentoMascot } from './RabugentoMascot';

interface ActiveSessionScreenProps {
  session: ActiveSession;
  settings: RabugentoSettings;
  parentEmail?: string | null;
  nativeGuardActive?: boolean | null;
  onFinishSession: (result: {
    actualSeconds: number;
    warningsTriggered: 0 | 1 | 2 | 3;
  }) => void;
}

function formatClock(totalSeconds: number): string {
  const abs = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(abs / 3600);
  const mins = Math.floor((abs % 3600) / 60);
  const secs = abs % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function ActiveSessionScreen({
  session,
  settings,
  parentEmail = null,
  nativeGuardActive = null,
  onFinishSession,
}: ActiveSessionScreenProps) {
  const [timeOffsetSec, setTimeOffsetSec] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isBuzzing, setIsBuzzing] = useState(false);
  const [isMutedTemporarily, setIsMutedTemporarily] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [showExitPinModal, setShowExitPinModal] = useState(false);
  const [nativeUsedSec, setNativeUsedSec] = useState<number>(0);
  const [nativeViolations, setNativeViolations] = useState<number>(0);

  const prevStageRef = useRef<EscalationStage>('watching');
  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<number | null>(null);
  const finishedRef = useRef<boolean>(false);

  const warn1At = session.requestedSeconds;
  const warn2At = session.requestedSeconds + session.warn2DelaySec;
  const scandalAt = warn2At + session.scandalDelaySec;

  const isImmediateBlock = Boolean(session.immediateBlock || session.mode === 'no_open');
  const isNativeAppTime =
    !isImmediateBlock && isAndroidNative() && nativeGuardActive === true && !session.isDemoMode;
  const effectiveElapsedSec = isNativeAppTime ? nativeUsedSec : elapsedSec;
  const immediateDone = isImmediateBlock && elapsedSec >= session.requestedSeconds;

  const stage: EscalationStage = isImmediateBlock
    ? 'watching'
    : isNativeAppTime
      ? nativeUsedSec >= session.requestedSeconds
        ? 'scandal'
        : 'watching'
      : elapsedSec >= scandalAt
        ? 'scandal'
        : elapsedSec >= warn2At
          ? 'warn2'
          : elapsedSec >= warn1At
            ? 'warn1'
            : 'watching';

  const warningsTriggered: 0 | 1 | 2 | 3 =
    stage === 'scandal' ? 3 : stage === 'warn2' ? 2 : stage === 'warn1' ? 1 : 0;

  // Poll native Android guard status (app usage counter, PIN unlock on overlay, completion)
  useEffect(() => {
    if (!isAndroidNative() || !nativeGuardActive) return;
    const poll = async () => {
      const status = await getNativeGuardStatus();
      if (!status || finishedRef.current || status.sessionId !== session.id) return;
      setNativeUsedSec(status.usedSeconds);
      setNativeViolations(status.violationAttempts);
      if (status.unlockedByPin || status.completed) {
        finishedRef.current = true;
        onFinishSession({
          actualSeconds:
            status.mode === 'app_time'
              ? status.usedSeconds
              : Math.max(1, Math.floor((Date.now() - session.startedAt) / 1000)),
          warningsTriggered:
            status.violationAttempts > 0
              ? status.mode === 'app_time'
                ? 3
                : 1
              : 0,
        });
      }
    };
    void poll();
    const id = window.setInterval(() => void poll(), 1500);
    return () => window.clearInterval(id);
  }, [nativeGuardActive, onFinishSession, session.startedAt]);

  // Wall-clock accurate timer
  useEffect(() => {
    const tick = () => {
      const realElapsed = Math.floor((Date.now() - session.startedAt) / 1000);
      setElapsedSec(realElapsed + timeOffsetSec);
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [session.startedAt, timeOffsetSec]);

  // Trigger stage transitions (vibration on 1 & 2, full scandal sound + vibration on 3)
  useEffect(() => {
    if (prevStageRef.current === stage) return;
    prevStageRef.current = stage;

    let buzzResetId: number | null = null;
    let scandalVibInterval: number | null = null;

    if (stage === 'warn1') {
      setIsBuzzing(true);
      void triggerVibration('warn1');
      if (settings.notificationsEnabled) {
        void sendAlertNotification(
          'Rabugento — 1º aviso',
          'Seu tempo acabou! Só vibrei de leve. Larga a tela!',
          101
        );
      }
      buzzResetId = window.setTimeout(() => setIsBuzzing(false), 1200);
    } else if (stage === 'warn2') {
      setIsBuzzing(true);
      void triggerVibration('warn2');
      if (settings.notificationsEnabled) {
        void sendAlertNotification(
          'Rabugento — 2º aviso!',
          'Ainda na tela?! No próximo aviso eu faço escândalo!',
          102
        );
      }
      buzzResetId = window.setTimeout(() => setIsBuzzing(false), 1600);
    } else if (stage === 'scandal') {
      setIsBuzzing(true);
      // When native Android guard is active, RabugentoGuardService plays the native whistle
      // only when the user tries to open/stay in a blocked app.
      if (!isNativeAppTime) {
        void triggerVibration('scandal');
        if (!isMutedTemporarily) {
          soundEngine.startScandal(settings.soundStyle, settings.volume);
        }
        scandalVibInterval = window.setInterval(() => {
          void triggerVibration('scandal');
        }, 2200);
      }
      if (settings.notificationsEnabled) {
        void sendAlertNotification(
          'RABUGENTO — LIMITE ATINGIDO!',
          'Seu tempo nos apps acabou! Se abrir um app bloqueado, o apito toca.',
          103
        );
      }
    }

    return () => {
      if (buzzResetId !== null) window.clearTimeout(buzzResetId);
      if (scandalVibInterval !== null) window.clearInterval(scandalVibInterval);
    };
  }, [
    stage,
    settings.notificationsEnabled,
    settings.soundStyle,
    settings.volume,
    isMutedTemporarily,
  ]);

  // Cleanup sound & vibration on unmount
  useEffect(() => {
    return () => {
      soundEngine.stopScandal();
      stopVibration();
      if (holdTimerRef.current !== null) window.clearInterval(holdTimerRef.current);
    };
  }, []);

  const handleToggleMute = () => {
    if (stage !== 'scandal') return;
    if (isMutedTemporarily) {
      setIsMutedTemporarily(false);
      soundEngine.startScandal(settings.soundStyle, settings.volume);
    } else {
      setIsMutedTemporarily(true);
      soundEngine.stopScandal();
    }
  };

  const handleEndNow = () => {
    soundEngine.stopScandal();
    stopVibration();
    const liveElapsed = Math.max(
      0,
      Math.floor((Date.now() - session.startedAt) / 1000) + timeOffsetSec
    );
    const liveWarnings: 0 | 1 | 2 | 3 = isImmediateBlock
      ? 0
      : liveElapsed >= scandalAt
        ? 3
        : liveElapsed >= warn2At
          ? 2
          : liveElapsed >= warn1At
            ? 1
            : 0;
    onFinishSession({
      actualSeconds: liveElapsed,
      warningsTriggered: liveWarnings,
    });
  };

  const requiresPinToExit = Boolean(
    settings.parentalLockEnabled &&
      settings.parentalPinHash &&
      !(isImmediateBlock && immediateDone)
  );

  const requestEndSession = () => {
    if (requiresPinToExit) {
      setShowExitPinModal(true);
    } else {
      handleEndNow();
    }
  };

  const handleSkipToNextStage = () => {
    const targetSec =
      stage === 'watching'
        ? warn1At
        : stage === 'warn1'
          ? warn2At
          : stage === 'warn2'
            ? scandalAt
            : elapsedSec;
    if (targetSec > elapsedSec) {
      const nextOffsetSec = timeOffsetSec + (targetSec - elapsedSec);
      setTimeOffsetSec(nextOffsetSec);

      if (settings.guardedApps.length > 0) {
        const ejectOffsetSec =
          settings.ejectStage === 'warn1'
            ? session.requestedSeconds
            : session.requestedSeconds + session.warn2DelaySec + session.scandalDelaySec;
        void startAppGuard({
          selectedAppIds: settings.guardedApps,
          blockBrowsers: settings.blockBrowsers,
          blockNotifications: settings.blockNotifications,
          blockAtMillis: session.startedAt + (ejectOffsetSec - nextOffsetSec) * 1000,
          sessionId: session.id,
          keepAliveOnSwipe: Boolean(
            settings.parentalLockEnabled && settings.parentalPinHash
          ),
          sessionLabel: session.reasonLabel,
        });
      }
    }
  };

  // Hold-to-stop handlers for scandal mode
  const startHold = () => {
    if (!settings.holdToStopScandal || stage !== 'scandal') {
      requestEndSession();
      return;
    }
    holdStartRef.current = Date.now();
    setHoldProgress(0);
    if (holdTimerRef.current !== null) window.clearInterval(holdTimerRef.current);
    holdTimerRef.current = window.setInterval(() => {
      if (holdStartRef.current === null) return;
      const pct = Math.min(100, ((Date.now() - holdStartRef.current) / 2000) * 100);
      setHoldProgress(pct);
      if (pct >= 100) {
        if (holdTimerRef.current !== null) window.clearInterval(holdTimerRef.current);
        holdTimerRef.current = null;
        requestEndSession();
      }
    }, 30);
  };

  const cancelHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    holdStartRef.current = null;
    setHoldProgress(0);
  };

  const remainingSec = Math.max(0, session.requestedSeconds - effectiveElapsedSec);
  const overtimeSec = Math.max(0, effectiveElapsedSec - session.requestedSeconds);
  const progressRatio = Math.min(
    1,
    effectiveElapsedSec / Math.max(1, session.requestedSeconds)
  );

  const ringRadius = 92;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = ringCircumference * (1 - progressRatio);

  const ringColor =
    stage === 'scandal'
      ? '#ef4444'
      : stage === 'warn2'
        ? '#f97316'
        : stage === 'warn1'
          ? '#fb923c'
          : '#fbbf24';

  const message = pickMessage(
    stage,
    stage === 'scandal' ? Math.floor(elapsedSec / 4) : session.startedAt
  );

  return (
    <div
      className={`rounded-3xl border p-5 transition-colors duration-300 space-y-5 ${
        stage === 'scandal'
          ? 'border-red-500 animate-scandal-bg shadow-2xl shadow-red-900/50'
          : stage === 'warn2'
            ? 'bg-orange-950/35 border-orange-500/60'
            : stage === 'warn1'
              ? 'bg-amber-950/30 border-amber-500/50'
              : 'bg-stone-900/85 border-stone-800'
      }`}
    >
      {/* Top status bar */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="px-3 py-1 rounded-full bg-stone-900/80 border border-stone-700/70 text-stone-300 font-medium truncate">
          {isImmediateBlock ? 'Sem abrir apps' : 'Contando uso'} • {session.reasonLabel}
          {nativeViolations > 0 ? ` • ${nativeViolations}x bloqueado` : ''}
        </span>

        {stage === 'scandal' ? (
          <button
            type="button"
            onClick={handleToggleMute}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-950/90 border border-red-400/60 text-red-200 font-semibold cursor-pointer"
          >
            {isMutedTemporarily ? (
              <>
                <VolumeX className="w-3.5 h-3.5" /> Som pausado
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 animate-pulse" /> Escândalo ativo
              </>
            )}
          </button>
        ) : isBuzzing ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 font-semibold animate-pulse">
            <Smartphone className="w-3.5 h-3.5" /> Vibrando...
          </span>
        ) : (
          <span className="text-stone-400">
            Limite: {formatClock(session.requestedSeconds)}
          </span>
        )}
      </div>

      {/* Mascot + timer ring */}
      <div className="flex flex-col items-center">
        <div className="relative flex items-center justify-center w-56 h-56">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 210 210">
            <circle
              cx="105"
              cy="105"
              r={ringRadius}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="10"
            />
            <circle
              cx="105"
              cy="105"
              r={ringRadius}
              fill="none"
              stroke={ringColor}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={overtimeSec > 0 ? 0 : strokeDashoffset}
              className="transition-all duration-300"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <RabugentoMascot stage={stage} isBuzzing={isBuzzing} size={108} />
            <div
              className={`mt-1 text-2xl font-black tabular-nums tracking-tight ${
                overtimeSec > 0 ? 'text-red-400' : 'text-stone-100'
              }`}
            >
              {overtimeSec > 0 ? `+${formatClock(overtimeSec)}` : formatClock(remainingSec)}
            </div>
            <div className="text-[11px] uppercase tracking-wider text-stone-400 font-semibold">
              {overtimeSec > 0 ? 'Passou do limite' : 'Restante'}
            </div>
          </div>
        </div>

        {/* Speech bubble */}
        <div
          className={`mt-3 w-full rounded-2xl px-4 py-3 text-center text-sm font-medium leading-snug border ${
            stage === 'scandal'
              ? 'bg-red-950/90 border-red-400 text-red-100 font-bold tracking-wide'
              : stage === 'warn2'
                ? 'bg-orange-950/80 border-orange-500/60 text-orange-100'
                : stage === 'warn1'
                  ? 'bg-amber-950/70 border-amber-500/50 text-amber-100'
                  : 'bg-stone-800/80 border-stone-700/70 text-stone-200'
          }`}
        >
          “{message}”
        </div>

        {isImmediateBlock && nativeGuardActive === false && (
          <div className="mt-2.5 w-full rounded-2xl bg-amber-950/60 border border-amber-500/50 px-3.5 py-2.5 text-center text-xs text-amber-200 leading-snug">
            {isAndroidNative()
              ? 'Bloqueio nativo inativo: conceda as permissões (Acesso de Uso, Sobreposição, VPN Local ou Notificações) em Ajustes.'
              : 'No navegador funciona apenas como cronômetro. O bloqueio real de apps, sites e notificações funciona no app Android.'}
          </div>
        )}
      </div>

      {/* 3-stage escalation tracker */}
      <div className="grid grid-cols-3 gap-2">
        <div
          className={`rounded-xl p-2.5 text-center border transition ${
            warningsTriggered >= 1
              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
              : 'bg-stone-900/60 border-stone-800 text-stone-500'
          }`}
        >
          <Smartphone className="w-4 h-4 mx-auto mb-1" />
          <div className="text-xs font-bold">1º Aviso</div>
          <div className="text-[10px]">Vibra leve</div>
        </div>

        <div
          className={`rounded-xl p-2.5 text-center border transition ${
            warningsTriggered >= 2
              ? 'bg-orange-500/25 border-orange-400 text-orange-100'
              : 'bg-stone-900/60 border-stone-800 text-stone-500'
          }`}
        >
          <BellRing className="w-4 h-4 mx-auto mb-1" />
          <div className="text-xs font-bold">2º Aviso</div>
          <div className="text-[10px]">Vibra forte</div>
        </div>

        <div
          className={`rounded-xl p-2.5 text-center border transition ${
            warningsTriggered >= 3
              ? 'bg-red-600/40 border-red-300 text-white animate-pulse'
              : 'bg-stone-900/60 border-stone-800 text-stone-500'
          }`}
        >
          <Volume2 className="w-4 h-4 mx-auto mb-1" />
          <div className="text-xs font-bold">3º Aviso</div>
          <div className="text-[10px]">ESCÂNDALO!</div>
        </div>
      </div>

      {/* Stop CTA */}
      <div className="space-y-2.5">
        {stage === 'scandal' && settings.holdToStopScandal ? (
          <button
            type="button"
            onPointerDown={startHold}
            onPointerUp={cancelHold}
            onPointerLeave={cancelHold}
            onPointerCancel={cancelHold}
            className="relative w-full overflow-hidden py-4 rounded-2xl bg-stone-950 border-2 border-red-400 text-white font-bold text-base select-none cursor-pointer touch-none"
          >
            <div
              className="absolute inset-y-0 left-0 bg-red-500/70 transition-[width] duration-75"
              style={{ width: `${holdProgress}%` }}
            />
            <span className="relative z-10 flex items-center justify-center gap-2">
              <CheckCircle2 className="w-5 h-5" />
              {holdProgress > 0
                ? 'Continue segurando…'
                : 'Segure 2s: Prometo sair da tela!'}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={requestEndSession}
            className={`w-full py-4 rounded-2xl font-bold text-base flex items-center justify-center gap-2 transition cursor-pointer ${
              stage === 'scandal'
                ? 'bg-white text-red-700 hover:bg-red-50 shadow-lg'
                : 'bg-emerald-500 hover:bg-emerald-400 text-stone-950 shadow-lg shadow-emerald-500/20'
            }`}
          >
            <CheckCircle2 className="w-5 h-5" />
            {isImmediateBlock
              ? immediateDone
                ? 'Tempo concluído! Desbloquear apps'
                : requiresPinToExit
                  ? 'Encerrar bloqueio (PIN dos pais)'
                  : 'Encerrar bloqueio imediato'
              : stage === 'scandal'
                ? 'Ok, estou saindo da tela agora!'
                : requiresPinToExit
                  ? 'Encerrar sessão (PIN dos pais)'
                  : 'Encerrar e sair da tela'}
          </button>
        )}

        {isImmediateBlock && (
          <div className="rounded-2xl bg-red-950/50 border border-red-500/40 px-4 py-3 text-xs text-red-200 text-center">
            <strong>Bloqueio Imediato ativo:</strong> {settings.guardedApps.length}{' '}
            {settings.guardedApps.length === 1 ? 'app bloqueado' : 'apps bloqueados'}
            {settings.blockBrowsers ? ' • sites no navegador bloqueados' : ''}
            {settings.blockNotifications ? ' • notificações silenciadas' : ''}
          </div>
        )}

        {!isImmediateBlock && stage !== 'scandal' && (
          <button
            type="button"
            onClick={handleSkipToNextStage}
            className="w-full py-2.5 rounded-xl bg-stone-800/70 hover:bg-stone-800 border border-stone-700/70 text-stone-300 text-xs font-medium flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5 text-amber-400" />
            Simular próximo aviso (
            {stage === 'watching'
              ? 'ir para 1º aviso'
              : stage === 'warn1'
                ? 'ir para 2º aviso'
                : 'ativar ESCÂNDALO'}
            )
          </button>
        )}
      </div>

      {showExitPinModal && (
        <ParentalPinModal
          title="Desbloquear sessão"
          description="Digite o PIN dos pais para encerrar antes da hora."
          expectedHash={settings.parentalPinHash}
          parentEmail={parentEmail ?? settings.parentAccountEmail}
          onSuccess={() => {
            setShowExitPinModal(false);
            handleEndNow();
          }}
          onCancel={() => setShowExitPinModal(false)}
        />
      )}
    </div>
  );
}
