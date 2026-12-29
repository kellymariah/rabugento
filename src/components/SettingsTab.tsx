import { useEffect, useState } from 'react';
import { Bell, BellOff, CheckCircle2, Globe, Lock, RefreshCw, ShieldAlert, ShieldBan, Smartphone, Volume2 } from 'lucide-react';
import type { RabugentoSettings, SoundStyle } from '../types/rabugento';
import {
  isNativeApp,
  requestNotificationPermission,
  triggerVibration,
} from '../services/nativeBridge';
import {
  checkBlockerPermissions,
  isAndroidNative,
  requestNotificationListenerPermission,
  requestOverlayPermission,
  requestUsageStatsPermission,
  requestVpnPermission,
  type BlockerPermissions,
} from '../services/appBlocker';
import { hashParentalPin } from '../services/storage';
import { soundEngine } from '../services/soundEngine';

interface SettingsTabProps {
  settings: RabugentoSettings;
  authEmail: string | null;
  onOpenAuth: () => void;
  onChange: (next: RabugentoSettings) => void;
}

const DELAY_OPTIONS = [
  { label: '15 seg', value: 15 },
  { label: '30 seg', value: 30 },
  { label: '1 min', value: 60 },
  { label: '2 min', value: 120 },
];

const SOUND_STYLES: Array<{ id: SoundStyle; label: string; desc: string }> = [
  { id: 'siren', label: 'Sirene Rabugenta', desc: 'Sirene estridente que não dá paz' },
  { id: 'horn', label: 'Buzina Insistente', desc: 'Três buzinadas secas sem educação' },
  { id: 'chaos', label: 'Despertador Caótico', desc: 'Bipes acelerados estilo alarme antigo' },
];

export function SettingsTab({
  settings,
  authEmail,
  onOpenAuth,
  onChange,
}: SettingsTabProps) {
  const [blockerPerms, setBlockerPerms] = useState<BlockerPermissions>({
    usageStats: false,
    overlay: false,
    vpn: false,
    notificationListener: false,
  });
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinFeedback, setPinFeedback] = useState('');

  const refreshBlockerPermissions = async () => {
    const perms = await checkBlockerPermissions();
    setBlockerPerms(perms);
  };

  const isBoundParentLoggedIn = Boolean(
    authEmail &&
      (!settings.parentAccountEmail ||
        authEmail.toLowerCase() === settings.parentAccountEmail.toLowerCase())
  );

  const handleSaveParentalPin = async () => {
    if (!isBoundParentLoggedIn || !authEmail) {
      setPinFeedback('Entre na Conta dos Pais para criar ou alterar o PIN.');
      return;
    }
    if (newPin.length < 4) {
      setPinFeedback('O PIN precisa ter pelo menos 4 dígitos.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinFeedback('Os dois PINs não coincidem.');
      return;
    }
    const hash = await hashParentalPin(newPin);
    onChange({
      ...settings,
      parentalLockEnabled: true,
      parentalPinHash: hash,
      parentAccountEmail: settings.parentAccountEmail ?? authEmail,
    });
    setNewPin('');
    setConfirmPin('');
    setPinFeedback('Modo Pais ativado e vinculado à conta dos pais!');
  };

  useEffect(() => {
    if (!isAndroidNative()) return;
    void refreshBlockerPermissions();
    const onFocus = () => void refreshBlockerPermissions();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  const handleToggleNotifications = async () => {
    if (settings.notificationsEnabled) {
      onChange({ ...settings, notificationsEnabled: false });
      return;
    }
    const granted = await requestNotificationPermission();
    onChange({ ...settings, notificationsEnabled: granted });
  };

  const handleTestSound = (style: SoundStyle) => {
    soundEngine.unlock();
    soundEngine.previewSound(style, settings.volume);
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Escalation intervals */}
      <section className="rounded-3xl bg-stone-900/80 border border-stone-800 p-5 space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400">
          Intervalo entre os avisos
        </h2>

        <div className="space-y-2">
          <p className="text-xs text-stone-300">
            Tempo após o <strong>1º aviso</strong> (limite) até o <strong>2º aviso</strong>:
          </p>
          <div className="grid grid-cols-4 gap-2">
            {DELAY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ ...settings, warn2DelaySec: opt.value })}
                className={`py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  settings.warn2DelaySec === opt.value
                    ? 'bg-amber-400 text-stone-950'
                    : 'bg-stone-800 text-stone-300 border border-stone-700/60'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs text-stone-300">
            Tempo após o <strong>2º aviso</strong> até o <strong>3º aviso (ESCÂNDALO)</strong>:
          </p>
          <div className="grid grid-cols-4 gap-2">
            {DELAY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ ...settings, scandalDelaySec: opt.value })}
                className={`py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  settings.scandalDelaySec === opt.value
                    ? 'bg-red-500 text-white'
                    : 'bg-stone-800 text-stone-300 border border-stone-700/60'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Scandal sound style */}
      <section className="rounded-3xl bg-stone-900/80 border border-stone-800 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-red-400" />
            Som do escândalo (3º aviso)
          </h2>
        </div>

        <div className="space-y-2">
          {SOUND_STYLES.map((style) => {
            const selected = settings.soundStyle === style.id;
            return (
              <div
                key={style.id}
                className={`rounded-2xl p-3 border flex items-center justify-between gap-3 transition ${
                  selected
                    ? 'bg-red-950/40 border-red-500/60'
                    : 'bg-stone-800/50 border-stone-700/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onChange({ ...settings, soundStyle: style.id })}
                  className="text-left flex-1 cursor-pointer"
                >
                  <div className="text-sm font-semibold text-stone-100">
                    {style.label}
                  </div>
                  <div className="text-xs text-stone-400">{style.desc}</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleTestSound(style.id)}
                  className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-600 text-xs font-semibold text-stone-200 cursor-pointer"
                >
                  Testar
                </button>
              </div>
            );
          })}
        </div>

        <div className="pt-2 space-y-1.5">
          <div className="flex justify-between text-xs text-stone-300">
            <span>Volume do escândalo</span>
            <span className="font-semibold text-amber-400">
              {Math.round(settings.volume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.2}
            max={1}
            step={0.05}
            value={settings.volume}
            onChange={(e) => onChange({ ...settings, volume: Number(e.target.value) })}
            className="w-full accent-red-500 cursor-pointer"
          />
        </div>

        <button
          type="button"
          onClick={() => void triggerVibration('warn2')}
          className="w-full py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-xs font-semibold text-stone-200 flex items-center justify-center gap-2 cursor-pointer"
        >
          <Smartphone className="w-4 h-4 text-amber-400" />
          Testar vibração (funciona em celular Android)
        </button>
      </section>

      {/* Strictness & Notifications */}
      <section className="rounded-3xl bg-stone-900/80 border border-stone-800 p-5 space-y-3">
        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-stone-100">
                Segurar 2s para calar o escândalo
              </div>
              <div className="text-xs text-stone-400">
                Evita desligar o alarme no reflexo sem sair da tela
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.holdToStopScandal}
            onChange={(e) =>
              onChange({ ...settings, holdToStopScandal: e.target.checked })
            }
            className="w-5 h-5 accent-amber-400 cursor-pointer"
          />
        </label>

        <div className="h-px bg-stone-800" />

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <div className="flex items-start gap-2.5">
            <Bell className="w-4 h-4 text-sky-400 mt-0.5 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-stone-100">
                Notificações de aviso
              </div>
              <div className="text-xs text-stone-400">
                Envia alerta mesmo quando você troca de aba ou app
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.notificationsEnabled}
            onChange={() => void handleToggleNotifications()}
            className="w-5 h-5 accent-amber-400 cursor-pointer"
          />
        </label>
      </section>

      {/* Android App Blocker */}
      <section className="rounded-3xl bg-stone-900/80 border border-stone-800 p-5 space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
            <ShieldBan className="w-4 h-4 text-red-400" />
            Fechar outros apps (Android)
          </h2>
          {isAndroidNative() && (
            <button
              type="button"
              onClick={() => void refreshBlockerPermissions()}
              className="inline-flex items-center gap-1 text-xs text-stone-400 hover:text-amber-300 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Atualizar
            </button>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-xs text-stone-300">
            Quando o Rabugento deve expulsar você dos apps vigiados?
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChange({ ...settings, ejectStage: 'warn1' })}
              className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition cursor-pointer ${
                settings.ejectStage === 'warn1'
                  ? 'bg-amber-400 text-stone-950'
                  : 'bg-stone-800 text-stone-300 border border-stone-700/60'
              }`}
            >
              Ao acabar o tempo (1º aviso)
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...settings, ejectStage: 'scandal' })}
              className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition cursor-pointer ${
                settings.ejectStage === 'scandal'
                  ? 'bg-red-500 text-white'
                  : 'bg-stone-800 text-stone-300 border border-stone-700/60'
              }`}
            >
              No escândalo (3º aviso)
            </button>
          </div>
        </div>

        <div className="space-y-3 pt-1">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div className="flex items-start gap-2.5">
              <Globe className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-stone-100">
                  Bloquear sites no navegador (VPN local)
                </div>
                <div className="text-[11px] text-stone-400">
                  Impede abrir instagram.com, tiktok.com etc. no Chrome/Firefox sem servidor externo
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.blockBrowsers}
              onChange={(e) =>
                onChange({ ...settings, blockBrowsers: e.target.checked })
              }
              className="w-5 h-5 accent-red-500 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div className="flex items-start gap-2.5">
              <BellOff className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-stone-100">
                  Silenciar notificações dos apps bloqueados
                </div>
                <div className="text-[11px] text-stone-400">
                  Remove alertas dos apps escolhidos enquanto o bloqueio estiver ativo
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.blockNotifications}
              onChange={(e) =>
                onChange({ ...settings, blockNotifications: e.target.checked })
              }
              className="w-5 h-5 accent-amber-400 cursor-pointer"
            />
          </label>
        </div>

        {isAndroidNative() ? (
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-stone-800/70 border border-stone-700/60 p-3">
              <div>
                <div className="text-xs font-semibold text-stone-100">
                  1. Acesso de Uso (ver qual app está aberto)
                </div>
                <div className="text-[11px] text-stone-400">
                  {blockerPerms.usageStats ? 'Permissão ativa' : 'Necessário para detectar Instagram/TikTok'}
                </div>
              </div>
              {blockerPerms.usageStats ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 shrink-0">
                  <CheckCircle2 className="w-4 h-4" /> OK
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void requestUsageStatsPermission()}
                  className="px-3 py-1.5 rounded-xl bg-amber-400 text-stone-950 text-xs font-bold shrink-0 cursor-pointer"
                >
                  Ativar
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 rounded-2xl bg-stone-800/70 border border-stone-700/60 p-3">
              <div>
                <div className="text-xs font-semibold text-stone-100">
                  2. Exibir sobre outros apps
                </div>
                <div className="text-[11px] text-stone-400">
                  {blockerPerms.overlay ? 'Permissão ativa' : 'Permite subir o Rabugento por cima'}
                </div>
              </div>
              {blockerPerms.overlay ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 shrink-0">
                  <CheckCircle2 className="w-4 h-4" /> OK
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void requestOverlayPermission()}
                  className="px-3 py-1.5 rounded-xl bg-amber-400 text-stone-950 text-xs font-bold shrink-0 cursor-pointer"
                >
                  Ativar
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 rounded-2xl bg-stone-800/70 border border-stone-700/60 p-3">
              <div>
                <div className="text-xs font-semibold text-stone-100">
                  3. VPN Local (bloquear sites no navegador)
                </div>
                <div className="text-[11px] text-stone-400">
                  {blockerPerms.vpn ? 'Permissão ativa' : 'Bloqueia domínios localmente no Chrome/Firefox'}
                </div>
              </div>
              {blockerPerms.vpn ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 shrink-0">
                  <CheckCircle2 className="w-4 h-4" /> OK
                </span>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    await requestVpnPermission();
                    await refreshBlockerPermissions();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-amber-400 text-stone-950 text-xs font-bold shrink-0 cursor-pointer"
                >
                  Ativar
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 rounded-2xl bg-stone-800/70 border border-stone-700/60 p-3">
              <div>
                <div className="text-xs font-semibold text-stone-100">
                  4. Acesso a Notificações (silenciar apps)
                </div>
                <div className="text-[11px] text-stone-400">
                  {blockerPerms.notificationListener
                    ? 'Permissão ativa'
                    : 'Remove notificações dos apps bloqueados'}
                </div>
              </div>
              {blockerPerms.notificationListener ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 shrink-0">
                  <CheckCircle2 className="w-4 h-4" /> OK
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void requestNotificationListenerPermission()}
                  className="px-3 py-1.5 rounded-xl bg-amber-400 text-stone-950 text-xs font-bold shrink-0 cursor-pointer"
                >
                  Ativar
                </button>
              )}
            </div>
          </div>
        ) : (
          <p className="text-xs text-stone-400 leading-relaxed">
            No navegador não é possível fechar outros apps. Assim que instalar o app Android, os botões para liberar <strong>Acesso de Uso</strong>, <strong>Exibir sobre outros apps</strong>, <strong>VPN Local</strong> e <strong>Acesso a Notificações</strong> aparecem aqui automaticamente.
          </p>
        )}
      </section>

      {/* Parental Lock (PIN) */}
      <section className="rounded-3xl bg-stone-900/80 border border-stone-800 p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-400" />
            Modo Pais (Senha PIN)
          </h2>
          {settings.parentalLockEnabled && settings.parentalPinHash && (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">
              Ativo
            </span>
          )}
        </div>

        <p className="text-xs text-stone-400 leading-relaxed">
          Quando ativo, exige a senha PIN dos pais para abrir os <strong>Ajustes</strong>, mudar os apps bloqueados ou encerrar um bloqueio antes do tempo terminar.
        </p>

        {!isBoundParentLoggedIn ? (
          <div className="rounded-2xl bg-amber-400/10 border border-amber-400/30 p-3.5 space-y-2.5">
            <p className="text-xs text-amber-200 leading-relaxed">
              {settings.parentAccountEmail
                ? `Para evitar que crianças alterem o PIN, entre na conta dos pais vinculada (${settings.parentAccountEmail}).`
                : 'Para impedir que crianças criem o PIN no lugar dos pais, crie ou entre na Conta dos Pais (com verificação de responsável).'}
            </p>
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 text-xs font-bold cursor-pointer"
            >
              {settings.parentAccountEmail
                ? 'Entrar na Conta dos Pais'
                : 'Criar / Entrar na Conta dos Pais'}
            </button>
          </div>
        ) : (
          <>
            <p className="text-[11px] text-emerald-300/90">
              Responsável conectado: <strong>{authEmail}</strong>
            </p>

            {settings.parentalLockEnabled && settings.parentalPinHash && (
              <button
                type="button"
                onClick={() => {
                  onChange({ ...settings, parentalLockEnabled: false });
                  setPinFeedback('Modo Pais desativado.');
                }}
                className="w-full py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-xs font-semibold text-stone-200 cursor-pointer"
              >
                Desativar Modo Pais
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={newPin}
                onChange={(e) => {
                  setNewPin(e.target.value.replace(/\D/g, ''));
                  setPinFeedback('');
                }}
                placeholder="Novo PIN (4+ dígitos)"
                className="rounded-xl bg-stone-950 border border-stone-700 px-3 py-2 text-xs text-stone-100 focus:outline-none focus:border-amber-400"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={confirmPin}
                onChange={(e) => {
                  setConfirmPin(e.target.value.replace(/\D/g, ''));
                  setPinFeedback('');
                }}
                placeholder="Confirmar PIN"
                className="rounded-xl bg-stone-950 border border-stone-700 px-3 py-2 text-xs text-stone-100 focus:outline-none focus:border-amber-400"
              />
            </div>

            <button
              type="button"
              onClick={() => void handleSaveParentalPin()}
              className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 text-xs font-bold cursor-pointer"
            >
              {settings.parentalPinHash
                ? 'Atualizar e ativar PIN dos pais'
                : 'Criar e ativar PIN dos pais'}
            </button>
          </>
        )}

        {pinFeedback && (
          <p className="text-xs text-amber-300 text-center">{pinFeedback}</p>
        )}
      </section>

      {/* Play Store / Capacitor readiness note */}
      <div className="rounded-2xl bg-stone-900/50 border border-stone-800/80 p-4 text-xs text-stone-400 leading-relaxed">
        <span className="font-semibold text-stone-200">
          Modo atual: {isNativeApp() ? 'Android Nativo (Capacitor)' : 'Web / Preview'}
        </span>
        <p className="mt-1">
          A ponte de vibração e notificações já usa Capacitor (<code className="text-stone-300">@capacitor/haptics</code> e <code className="text-stone-300">@capacitor/local-notifications</code>) pronta para gerar o pacote Android da Play Store.
        </p>
      </div>
    </div>
  );
}
