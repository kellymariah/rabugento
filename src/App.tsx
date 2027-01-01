import { useEffect, useMemo, useState } from 'react';
import { Clock, HelpCircle, History, LogIn, LogOut, Settings } from 'lucide-react';
import type {
  ActiveSession,
  AuthSession,
  RabugentoSettings,
  ReasonId,
  SessionOutcome,
  SessionRecord,
} from './types/rabugento';
import {
  cancelNativeSessionAlerts,
  scheduleNativeSessionAlerts,
} from './services/nativeBridge';
import {
  getNativeGuardStatus,
  isAndroidNative,
  startAppGuard,
  stopAppGuard,
} from './services/appBlocker';
import { soundEngine } from './services/soundEngine';
import {
  getFallbackParentEmail,
  loadActiveSession,
  loadAuthSession,
  loadHistory,
  loadSettings,
  logoutLocalAccount,
  saveActiveSession,
  saveHistory,
  saveSettings,
} from './services/storage';
import { ActiveSessionScreen } from './components/ActiveSessionScreen';
import { AuthScreen } from './components/AuthScreen';
import { HelpTab } from './components/HelpTab';
import { HistoryTab } from './components/HistoryTab';
import { OutcomeModal } from './components/OutcomeModal';
import { ParentalPinModal } from './components/ParentalPinModal';
import { RequestScreen } from './components/RequestScreen';
import { SettingsTab } from './components/SettingsTab';

type Tab = 'home' | 'history' | 'help' | 'settings';

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [authSession, setAuthSession] = useState<AuthSession | null>(() =>
    loadAuthSession()
  );
  const [settings, setSettings] = useState<RabugentoSettings>(() => loadSettings());
  const [history, setHistory] = useState<SessionRecord[]>(() =>
    loadHistory(loadAuthSession()?.email)
  );
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(() => {
    const currentSettings = loadSettings();
    if (currentSettings.parentalLockEnabled && currentSettings.parentalPinHash) {
      return loadActiveSession();
    }
    saveActiveSession(null);
    return null;
  });
  const [lastOutcome, setLastOutcome] = useState<SessionRecord | null>(null);
  const [settingsPinPrompt, setSettingsPinPrompt] = useState(false);
  const [logoutPinPrompt, setLogoutPinPrompt] = useState(false);
  const [showAuthScreen, setShowAuthScreen] = useState(false);
  const [nativeGuardActive, setNativeGuardActive] = useState<boolean | null>(null);

  useEffect(() => {
    if (!activeSession) {
      void stopAppGuard();
      return;
    }
    if (settings.guardedApps.length > 0) {
      const sessionMode =
        activeSession.mode ?? (activeSession.immediateBlock ? 'no_open' : 'app_time');
      const ejectOffsetSec =
        sessionMode === 'no_open'
          ? 0
          : settings.ejectStage === 'warn1'
            ? activeSession.requestedSeconds
            : activeSession.requestedSeconds +
              activeSession.warn2DelaySec +
              activeSession.scandalDelaySec;

      void getNativeGuardStatus().then((status) => {
        if (status && status.sessionId === activeSession.id) {
          if (status.unlockedByPin || status.completed) {
            setActiveSession(null);
            saveActiveSession(null);
            setNativeGuardActive(false);
            return;
          }
          if (status.active) {
            // Native service is already running for this session — do not restart/reset it
            setNativeGuardActive(true);
            return;
          }
        }
        void startAppGuard({
          selectedAppIds: settings.guardedApps,
          blockBrowsers: settings.blockBrowsers,
          blockNotifications: settings.blockNotifications,
          blockAtMillis: activeSession.startedAt + ejectOffsetSec * 1000,
          stopAtMillis:
            sessionMode === 'no_open'
              ? activeSession.startedAt + activeSession.requestedSeconds * 1000
              : 0,
          limitMillis: activeSession.requestedSeconds * 1000,
          mode: sessionMode,
          pinHash: settings.parentalLockEnabled ? settings.parentalPinHash : null,
          sessionId: activeSession.id,
          keepAliveOnSwipe: Boolean(
            settings.parentalLockEnabled && settings.parentalPinHash
          ),
          sessionLabel:
            sessionMode === 'no_open'
              ? `Sem abrir apps — ${activeSession.reasonLabel}`
              : `Contando tempo — ${activeSession.reasonLabel}`,
        }).then((started) => {
          setNativeGuardActive(started);
        });
      });
    } else {
      setNativeGuardActive(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpdateSettings = (next: RabugentoSettings) => {
    const stored = loadSettings();
    if (
      stored.parentalLockEnabled &&
      stored.parentalPinHash &&
      !(settings.parentalLockEnabled && settings.parentalPinHash)
    ) {
      setSettings(stored);
      setTab('home');
      return;
    }
    setSettings(next);
    saveSettings(next);
  };

  const handleStartSession = ({
    requestedSeconds,
    reasonId,
    reasonLabel,
    isDemoMode,
    immediateBlock = false,
    mode,
  }: {
    requestedSeconds: number;
    reasonId: ReasonId;
    reasonLabel: string;
    isDemoMode: boolean;
    immediateBlock?: boolean;
    mode?: 'no_open' | 'app_time';
  }) => {
    // Unlock Web Audio API on this user gesture so the 3rd-warning scandal plays reliably
    soundEngine.unlock();

    const warn2DelaySec = isDemoMode ? 5 : settings.warn2DelaySec;
    const scandalDelaySec = isDemoMode ? 5 : settings.scandalDelaySec;
    const sessionMode: 'no_open' | 'app_time' =
      mode ?? (immediateBlock ? 'no_open' : 'app_time');

    const session: ActiveSession = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      reasonId,
      reasonLabel,
      requestedSeconds,
      startedAt: Date.now(),
      isDemoMode,
      immediateBlock: sessionMode === 'no_open',
      mode: sessionMode,
      ownerEmail: authSession?.email ?? null,
      warn2DelaySec,
      scandalDelaySec,
    };

    setActiveSession(session);
    if (settings.parentalLockEnabled && settings.parentalPinHash) {
      saveActiveSession(session);
    }
    setTab('home');

    const usesNativeAppTimeGuard =
      isAndroidNative() &&
      settings.guardedApps.length > 0 &&
      sessionMode === 'app_time';
    if (
      settings.notificationsEnabled &&
      sessionMode !== 'no_open' &&
      !usesNativeAppTimeGuard
    ) {
      void scheduleNativeSessionAlerts(
        requestedSeconds,
        warn2DelaySec,
        scandalDelaySec
      );
    }

    if (settings.guardedApps.length > 0) {
      const ejectOffsetSec =
        sessionMode === 'no_open'
          ? 0
          : settings.ejectStage === 'warn1'
            ? requestedSeconds
            : requestedSeconds + warn2DelaySec + scandalDelaySec;
      setNativeGuardActive(null);
      void startAppGuard({
        selectedAppIds: settings.guardedApps,
        blockBrowsers: settings.blockBrowsers,
        blockNotifications: settings.blockNotifications,
        blockAtMillis: session.startedAt + ejectOffsetSec * 1000,
        stopAtMillis:
          sessionMode === 'no_open'
            ? session.startedAt + requestedSeconds * 1000
            : 0,
        limitMillis: requestedSeconds * 1000,
        mode: sessionMode,
        pinHash: settings.parentalLockEnabled ? settings.parentalPinHash : null,
        sessionId: session.id,
        keepAliveOnSwipe: Boolean(
          settings.parentalLockEnabled && settings.parentalPinHash
        ),
        sessionLabel:
          sessionMode === 'no_open'
            ? `Sem abrir apps — ${reasonLabel}`
            : `Contando tempo — ${reasonLabel}`,
      }).then((started) => {
        setNativeGuardActive(started);
      });
    } else {
      setNativeGuardActive(false);
    }
  };

  const handleFinishSession = ({
    actualSeconds,
    warningsTriggered,
  }: {
    actualSeconds: number;
    warningsTriggered: 0 | 1 | 2 | 3;
  }) => {
    if (!activeSession) return;
    void cancelNativeSessionAlerts();
    void stopAppGuard();

    const outcome: SessionOutcome =
      warningsTriggered === 3
        ? 'scandal'
        : warningsTriggered > 0
          ? 'warned'
          : 'respected';

    const record: SessionRecord = {
      id: activeSession.id,
      reasonId: activeSession.reasonId,
      reasonLabel: activeSession.reasonLabel,
      requestedSeconds: activeSession.requestedSeconds,
      actualSeconds,
      warningsTriggered,
      outcome,
      startedAt: activeSession.startedAt,
      endedAt: Date.now(),
      isDemoMode: activeSession.isDemoMode,
    };

    const targetEmail =
      activeSession.ownerEmail !== undefined
        ? activeSession.ownerEmail
        : (authSession?.email ?? null);
    const latestHistory = loadHistory(targetEmail);
    const nextHistory = [
      record,
      ...latestHistory.filter((item) => item.id !== record.id),
    ];
    saveHistory(nextHistory, targetEmail);
    if ((targetEmail ?? null) === (authSession?.email ?? null)) {
      setHistory(nextHistory);
    }
    saveActiveSession(null);
    setActiveSession(null);
    setNativeGuardActive(null);
    setLastOutcome(record);
  };

  const handleClearHistory = () => {
    setHistory([]);
    saveHistory([], authSession?.email);
  };

  const { streak, todayScandals } = useMemo(() => {
    let currentStreak = 0;
    for (const item of history) {
      if (item.outcome === 'scandal') break;
      currentStreak += 1;
    }
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const scandalsToday = history.filter(
      (item) => item.startedAt >= todayStart.getTime() && item.outcome === 'scandal'
    ).length;
    return { streak: currentStreak, todayScandals: scandalsToday };
  }, [history]);

  useEffect(() => {
    setHistory(loadHistory(authSession?.email));
  }, [authSession?.email]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === 'rabugento:authSession:v1') {
        setAuthSession(loadAuthSession());
      }
      if (event.key === null || event.key === 'rabugento:settings:v1') {
        const latest = loadSettings();
        setSettings(latest);
        if (latest.parentalLockEnabled && latest.parentalPinHash) {
          setTab((prev) => (prev === 'settings' ? 'home' : prev));
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const handleLogout = () => {
    if (activeSession) return;
    if (settings.parentalLockEnabled && settings.parentalPinHash) {
      setLogoutPinPrompt(true);
      return;
    }
    logoutLocalAccount();
    setAuthSession(null);
    setTab('home');
  };

  const effectiveParentEmail =
    settings.parentAccountEmail ??
    (settings.parentalLockEnabled && settings.parentalPinHash
      ? (authSession?.email ?? getFallbackParentEmail())
      : null);

  if (showAuthScreen && !activeSession) {
    return (
      <AuthScreen
        lockedParentEmail={settings.parentAccountEmail}
        requireAdultGateOnSignup={!settings.parentAccountEmail}
        onCancel={() => setShowAuthScreen(false)}
        onAuthenticated={(session) => {
          setAuthSession(session);
          setShowAuthScreen(false);
        }}
      />
    );
  }

  return (
    <div className="min-h-dvh bg-[#110f14] text-stone-100 flex flex-col items-center">
      <div className="w-full max-w-md flex flex-col min-h-dvh px-4 pt-5 pb-24">
        {/* Header */}
        <header className="flex items-center justify-between gap-2 mb-5">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5">
              <h1 className="text-2xl font-black tracking-tight text-amber-400">
                Rabugento
              </h1>
              <span className="text-[10px] font-semibold text-stone-500">v0.3.1</span>
            </div>
            <p className="text-xs text-stone-400 truncate max-w-[185px]">
              {authSession ? authSession.email : 'Seu fiscal impaciente de tempo de tela'}
            </p>
          </div>
          {!activeSession && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setTab((prev) => (prev === 'help' ? 'home' : 'help'))}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                  tab === 'help'
                    ? 'bg-amber-400 text-stone-950'
                    : 'bg-amber-400/15 border border-amber-400/50 text-amber-300 hover:bg-amber-400/25'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" /> Ajuda
              </button>
              {authSession ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sair da conta"
                  aria-label="Sair da conta"
                  className="p-2 rounded-full bg-stone-900 border border-stone-800 text-stone-400 hover:text-amber-300 hover:border-stone-700 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowAuthScreen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-stone-900 border border-stone-700 text-xs font-semibold text-stone-200 hover:border-amber-400/60 transition cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" /> Entrar
                </button>
              )}
            </div>
          )}
        </header>

        {/* Main view */}
        <main className="flex-1">
          {activeSession ? (
            <ActiveSessionScreen
              session={activeSession}
              settings={settings}
              parentEmail={effectiveParentEmail}
              nativeGuardActive={nativeGuardActive}
              onFinishSession={handleFinishSession}
            />
          ) : tab === 'home' ? (
            <RequestScreen
              settings={settings}
              todayScandals={todayScandals}
              streak={streak}
              onUpdateSettings={handleUpdateSettings}
              onStartSession={handleStartSession}
            />
          ) : tab === 'history' ? (
            <HistoryTab
              history={history}
              streak={streak}
              onClearHistory={handleClearHistory}
            />
          ) : tab === 'help' ? (
            <HelpTab
              parentalActive={Boolean(
                settings.parentalLockEnabled && settings.parentalPinHash
              )}
              onGoToSettings={() => {
                if (settings.parentalLockEnabled && settings.parentalPinHash) {
                  setSettingsPinPrompt(true);
                } else {
                  setTab('settings');
                }
              }}
            />
          ) : (
            <SettingsTab
              settings={settings}
              authEmail={authSession?.email ?? null}
              onOpenAuth={() => setShowAuthScreen(true)}
              onChange={handleUpdateSettings}
            />
          )}
        </main>
      </div>

      {/* Bottom navigation (hidden during active session so user stays focused) */}
      {!activeSession && (
        <nav
          aria-label="Navegação principal"
          className="fixed bottom-0 inset-x-0 bg-[#16131b]/95 backdrop-blur-md border-t border-stone-800/90"
        >
          <div className="max-w-md mx-auto grid grid-cols-4 py-2 px-3">
            <button
              type="button"
              onClick={() => setTab('home')}
              className={`flex flex-col items-center gap-1 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                tab === 'home' ? 'text-amber-400' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <Clock className="w-5 h-5" />
              Pedir tempo
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`flex flex-col items-center gap-1 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                tab === 'history' ? 'text-amber-400' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <History className="w-5 h-5" />
              Histórico
            </button>
            <button
              type="button"
              onClick={() => setTab('help')}
              className={`flex flex-col items-center gap-1 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                tab === 'help' ? 'text-amber-400' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <HelpCircle className="w-5 h-5" />
              Ajuda
            </button>
            <button
              type="button"
              onClick={() => {
                if (
                  tab !== 'settings' &&
                  settings.parentalLockEnabled &&
                  settings.parentalPinHash
                ) {
                  setSettingsPinPrompt(true);
                } else {
                  setTab('settings');
                }
              }}
              className={`flex flex-col items-center gap-1 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                tab === 'settings' ? 'text-amber-400' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <Settings className="w-5 h-5" />
              Ajustes
            </button>
          </div>
        </nav>
      )}

      {/* Parental PIN prompt for Settings */}
      {settingsPinPrompt && (
        <ParentalPinModal
          title="Modo Pais"
          description="Digite o PIN para abrir os Ajustes."
          expectedHash={settings.parentalPinHash}
          parentEmail={effectiveParentEmail}
          onSuccess={() => {
            setSettingsPinPrompt(false);
            setTab('settings');
          }}
          onCancel={() => setSettingsPinPrompt(false)}
        />
      )}

      {/* Parental PIN prompt for Logout */}
      {logoutPinPrompt && (
        <ParentalPinModal
          title="Sair da conta"
          description="Digite o PIN dos pais para sair da conta."
          expectedHash={settings.parentalPinHash}
          parentEmail={effectiveParentEmail}
          onSuccess={() => {
            setLogoutPinPrompt(false);
            logoutLocalAccount();
            setAuthSession(null);
            setTab('home');
          }}
          onCancel={() => setLogoutPinPrompt(false)}
        />
      )}

      {/* Session outcome modal */}
      {lastOutcome && (
        <OutcomeModal record={lastOutcome} onClose={() => setLastOutcome(null)} />
      )}
    </div>
  );
}
