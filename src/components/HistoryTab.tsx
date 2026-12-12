import { Award, Clock, Flame, Trash2, Volume2 } from 'lucide-react';
import type { SessionRecord } from '../types/rabugento';

interface HistoryTabProps {
  history: SessionRecord[];
  streak: number;
  onClearHistory: () => void;
}

function formatDuration(sec: number): string {
  if (sec < 60) return `${sec}s`;
  const totalMins = Math.floor(sec / 60);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  const remSec = sec % 60;
  if (hrs > 0) {
    return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
  }
  if (remSec === 0) return `${mins} min`;
  return `${mins}m ${remSec}s`;
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function HistoryTab({
  history,
  streak,
  onClearHistory,
}: HistoryTabProps) {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayRecords = history.filter((r) => r.startedAt >= todayStart.getTime());

  const respectedCount = history.filter((r) => r.outcome === 'respected').length;
  const scandalCount = history.filter((r) => r.outcome === 'scandal').length;
  const todaySeconds = todayRecords.reduce((acc, r) => acc + r.actualSeconds, 0);

  return (
    <div className="space-y-4 pb-6">
      {/* Stats cards */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-stone-900/80 border border-stone-800 p-4">
          <div className="flex items-center gap-2 text-xs text-stone-400">
            <Flame className="w-4 h-4 text-amber-400" />
            Sequência limpa
          </div>
          <div className="mt-1 text-2xl font-bold text-amber-400">{streak}</div>
          <div className="text-[11px] text-stone-500">sessões sem escândalo</div>
        </div>

        <div className="rounded-2xl bg-stone-900/80 border border-stone-800 p-4">
          <div className="flex items-center gap-2 text-xs text-stone-400">
            <Clock className="w-4 h-4 text-sky-400" />
            Tela hoje
          </div>
          <div className="mt-1 text-2xl font-bold text-stone-100">
            {formatDuration(todaySeconds)}
          </div>
          <div className="text-[11px] text-stone-500">
            {todayRecords.length} {todayRecords.length === 1 ? 'sessão' : 'sessões'} hoje
          </div>
        </div>

        <div className="rounded-2xl bg-stone-900/80 border border-stone-800 p-4">
          <div className="flex items-center gap-2 text-xs text-stone-400">
            <Award className="w-4 h-4 text-emerald-400" />
            Respeitou o limite
          </div>
          <div className="mt-1 text-2xl font-bold text-emerald-400">
            {respectedCount}
          </div>
        </div>

        <div className="rounded-2xl bg-stone-900/80 border border-stone-800 p-4">
          <div className="flex items-center gap-2 text-xs text-stone-400">
            <Volume2 className="w-4 h-4 text-red-400" />
            Levou escândalo
          </div>
          <div className="mt-1 text-2xl font-bold text-red-400">
            {scandalCount}
          </div>
        </div>
      </div>

      {/* Session list */}
      <section className="rounded-3xl bg-stone-900/80 border border-stone-800 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400">
            Histórico recente
          </h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1 text-xs text-stone-400 hover:text-red-400 transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Limpar
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="text-sm text-stone-400 py-6 text-center">
            Nenhuma sessão registrada ainda. Pede seu primeiro tempo na aba início!
          </p>
        ) : (
          <ul className="space-y-2.5">
            {history.map((item) => {
              const badge =
                item.outcome === 'respected'
                  ? {
                      text: 'Comportado',
                      cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
                    }
                  : item.outcome === 'warned'
                    ? {
                        text: `${item.warningsTriggered} aviso${item.warningsTriggered > 1 ? 's' : ''}`,
                        cls: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
                      }
                    : {
                        text: 'Levou escândalo',
                        cls: 'bg-red-500/20 text-red-300 border-red-500/50',
                      };

              return (
                <li
                  key={item.id}
                  className="rounded-2xl bg-stone-800/60 border border-stone-700/50 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-stone-100 truncate">
                      {item.reasonLabel}
                    </div>
                    <div className="text-xs text-stone-400 mt-0.5">
                      Pediu {formatDuration(item.requestedSeconds)} • Ficou{' '}
                      {formatDuration(item.actualSeconds)} • {formatTime(item.startedAt)}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${badge.cls}`}
                  >
                    {badge.text}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
