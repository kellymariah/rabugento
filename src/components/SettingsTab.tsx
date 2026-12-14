import { useEffect, useState } from 'react';
import { Bell, CheckCircle2, RefreshCw, ShieldAlert, ShieldBan, Smartphone, Volume2 } from 'lucide-react';
import type { RabugentoSettings, SoundStyle } from '../types/rabugento';
import {
  isNativeApp,
  requestNotificationPermission,
  triggerVibration,
} from '../services/nativeBridge';
import {
  checkBlockerPermissions,
  isAndroidNative,
  requestOverlayPermission,
  requestUsageStatsPermission,
  type BlockerPermissions,
} from '../services/appBlocker';
import { soundEngine } from '../services/soundEngine';

interface SettingsTabProps {
  settings: RabugentoSettings;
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

export function SettingsTab({ settings, onChange }: SettingsTabProps) {
  const [blockerPerms, setBlockerPerms] = useState<BlockerPermissions>({
    usageStats: false,
    overlay: false,
  });

  const refreshBlockerPermissions = async () => {
    const perms = await checkBlockerPermissions();
    setBlockerPerms(perms);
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
          </div>
        ) : (
          <p className="text-xs text-stone-400 leading-relaxed">
            No navegador não é possível fechar outros apps. Assim que instalar o app Android, os botões para liberar <strong>Acesso de Uso</strong> e <strong>Exibir sobre outros apps</strong> aparecem aqui automaticamente.
          </p>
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
