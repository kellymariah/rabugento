import { CheckCircle2, Sparkles, Volume2 } from 'lucide-react';
import type { SessionRecord } from '../types/rabugento';

interface OutcomeModalProps {
  record: SessionRecord;
  onClose: () => void;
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
  return remSec === 0 ? `${mins} min` : `${mins}m ${remSec}s`;
}

export function OutcomeModal({ record, onClose }: OutcomeModalProps) {
  const isRespected = record.outcome === 'respected';
  const isScandal = record.outcome === 'scandal';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-3xl bg-stone-900 border border-stone-700 p-6 text-center space-y-4 shadow-2xl">
        <div
          className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center ${
            isRespected
              ? 'bg-emerald-500/20 text-emerald-400'
              : isScandal
                ? 'bg-red-500/20 text-red-400'
                : 'bg-amber-500/20 text-amber-400'
          }`}
        >
          {isRespected ? (
            <Sparkles className="w-7 h-7" />
          ) : isScandal ? (
            <Volume2 className="w-7 h-7" />
          ) : (
            <CheckCircle2 className="w-7 h-7" />
          )}
        </div>

        <div className="space-y-1.5">
          <h3 className="text-xl font-bold text-stone-100">
            {isRespected
              ? 'Parabéns! Limite cumprido!'
              : isScandal
                ? 'O apito tocou! Passou do limite'
                : 'Quase lá — atenção ao limite!'}
          </h3>
          <p className="text-sm text-stone-300 leading-snug">
            {isRespected
              ? 'Mandou muito bem! Você atingiu o limite certo sem precisar do apito do Rabugento.'
              : isScandal
                ? 'Você passou do limite e o Rabugento precisou apitar e bloquear o app. Da próxima você consegue!'
                : `Houve ${record.warningsTriggered} aviso${record.warningsTriggered > 1 ? 's' : ''}, mas você encerrou antes do escândalo.`}
          </p>
        </div>

        <div className="rounded-2xl bg-stone-800/70 p-3 text-xs text-stone-300 flex justify-around">
          <div>
            <div className="text-stone-500">Pedido</div>
            <div className="font-bold text-stone-100">
              {formatDuration(record.requestedSeconds)}
            </div>
          </div>
          <div className="w-px bg-stone-700" />
          <div>
            <div className="text-stone-500">Tempo real</div>
            <div className="font-bold text-stone-100">
              {formatDuration(record.actualSeconds)}
            </div>
          </div>
          <div className="w-px bg-stone-700" />
          <div>
            <div className="text-stone-500">Avisos</div>
            <div className="font-bold text-stone-100">{record.warningsTriggered}/3</div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-sm transition cursor-pointer"
        >
          Beleza, Rabugento
        </button>
      </div>
    </div>
  );
}
