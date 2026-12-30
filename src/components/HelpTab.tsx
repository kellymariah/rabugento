import {
  BellOff,
  Flame,
  Globe,
  HelpCircle,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';

interface HelpTabProps {
  parentalActive: boolean;
  onGoToSettings: () => void;
}

export function HelpTab({ parentalActive, onGoToSettings }: HelpTabProps) {
  return (
    <div className="space-y-4 pb-6">
      {/* Intro */}
      <section className="rounded-3xl bg-stone-900/80 border border-stone-800 p-5 space-y-2.5">
        <div className="flex items-center gap-2">
          <HelpCircle className="w-5 h-5 text-amber-400 shrink-0" />
          <h2 className="text-base font-bold text-stone-100">
            Como o Rabugento funciona
          </h2>
        </div>
        <p className="text-xs text-stone-300 leading-relaxed">
          O Rabugento vigia o tempo combinado na tela e bloqueia redes sociais, jogos e
          apps como <strong>Instagram, TikTok, YouTube, Discord e Roblox</strong> quando o
          limite acaba (ou na hora, no <strong>Bloqueio Imediato</strong>).
        </p>
      </section>

      {/* PIN / Modo Pais */}
      <section className="rounded-3xl bg-stone-900/80 border border-amber-400/30 p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-amber-300 flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0" />
            Para que serve o PIN (Modo Pais)?
          </h3>
          {parentalActive && (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">
              Ativo
            </span>
          )}
        </div>

        <p className="text-xs text-stone-300 leading-relaxed">
          <strong>Sim, o PIN bloqueia e impede a criança de desbloquear o app.</strong>{' '}
          Quando o Modo Pais está ativo, o PIN é obrigatório para:
        </p>

        <ul className="space-y-2 text-xs text-stone-300">
          <li className="flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
            <span>
              <strong>Abrir os Ajustes:</strong> ninguém muda os apps vigiados, sons ou
              permissões sem o PIN.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
            <span>
              <strong>Encerrar antes da hora:</strong> a criança não consegue cancelar um
              bloqueio ativo nem fechar o vigia pelos apps Recentes.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
            <span>
              <strong>Proteção contra chute:</strong> se alguém errar o PIN várias vezes,
              o app bloqueia novas tentativas temporariamente.
            </span>
          </li>
        </ul>

        <div className="rounded-2xl bg-stone-950/70 border border-stone-800 p-3.5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-stone-100">
            <KeyRound className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            Como evita a criança criar o PIN no lugar dos pais?
          </div>
          <p className="text-[11px] text-stone-400 leading-relaxed">
            Para criar a <strong>Conta dos Pais</strong> (e-mail + senha) é preciso passar
            pela verificação de responsável. Depois que a conta dos pais é vinculada ao
            PIN, ninguém consegue criar outra conta por cima — e se os pais esquecerem o
            PIN de 4 dígitos, podem destravar usando{' '}
            <strong>&ldquo;Esqueci o PIN (usar senha dos pais)&rdquo;</strong>.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToSettings}
          className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 text-xs font-bold transition cursor-pointer"
        >
          {parentalActive
            ? 'Abrir Ajustes do Modo Pais (pede PIN)'
            : 'Configurar PIN em Ajustes'}
        </button>
      </section>

      {/* 3 avisos + Bloqueio Imediato */}
      <section className="rounded-3xl bg-stone-900/80 border border-stone-800 p-5 space-y-3">
        <h3 className="text-sm font-bold text-stone-100 flex items-center gap-2">
          <Flame className="w-4 h-4 text-orange-400 shrink-0" />
          Os 3 avisos e o Bloqueio Imediato
        </h3>

        <div className="space-y-2 text-xs text-stone-300 leading-relaxed">
          <div className="rounded-2xl bg-stone-950/60 border border-stone-800/80 p-3">
            <span className="font-bold text-amber-300">1º aviso (tempo acabou):</span>{' '}
            vibração leve avisando que o combinado terminou.
          </div>
          <div className="rounded-2xl bg-stone-950/60 border border-stone-800/80 p-3">
            <span className="font-bold text-orange-400">2º aviso (insistência):</span>{' '}
            vibração mais forte e bronca do Rabugento.
          </div>
          <div className="rounded-2xl bg-stone-950/60 border border-stone-800/80 p-3">
            <span className="font-bold text-red-400">3º aviso (ESCÂNDALO):</span>{' '}
            som alto contínuo, vibração forte e expulsão dos apps marcados no Android.
          </div>
          <div className="rounded-2xl bg-stone-950/60 border border-red-500/30 p-3">
            <span className="font-bold text-red-300">Bloqueio Imediato (Modo Foco):</span>{' '}
            bloqueia na hora os apps, sites e notificações escolhidos pelo tempo pedido,
            sem esperar o tempo acabar.
          </div>
        </div>
      </section>

      {/* Permissões Android */}
      <section className="rounded-3xl bg-stone-900/80 border border-stone-800 p-5 space-y-3">
        <h3 className="text-sm font-bold text-stone-100 flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-amber-400 shrink-0" />
          O que ativar no celular Android
        </h3>
        <p className="text-xs text-stone-400 leading-relaxed">
          Em <strong>Ajustes → Fechar outros apps (Android)</strong>, ative uma única vez:
        </p>
        <ul className="space-y-2 text-xs text-stone-300">
          <li className="flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
            <span>
              <strong>Acesso de Uso + Sobrepor apps:</strong> detecta quando Instagram,
              TikTok, Discord etc. abrem e fecha na hora.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Globe className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
            <span>
              <strong>VPN Local:</strong> bloqueia os sites das redes escolhidas nos
              navegadores (Chrome, Firefox, Samsung Internet) sem servidor externo.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <BellOff className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
            <span>
              <strong>Acesso a Notificações:</strong> silencia alertas dos apps bloqueados
              enquanto o bloqueio estiver ativo.
            </span>
          </li>
        </ul>
      </section>
    </div>
  );
}
