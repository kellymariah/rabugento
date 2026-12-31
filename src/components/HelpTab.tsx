import {
  BellOff,
  Clock,
  Globe,
  HelpCircle,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  Smartphone,
  Sparkles,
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
          O Rabugento tem <strong>2 modos principais</strong> para controlar apps como{' '}
          <strong>Instagram, TikTok, YouTube, Discord e Roblox</strong>. Ele{' '}
          <strong>só apita e abre a tela de bloqueio por cima</strong> quando alguém tenta
          abrir um app bloqueado — e envia <strong>parabéns</strong> quando o limite é
          cumprido!
        </p>
      </section>

      {/* Os 2 modos */}
      <section className="rounded-3xl bg-stone-900/80 border border-stone-800 p-5 space-y-3">
        <h3 className="text-sm font-bold text-stone-100">Os 2 modos do Rabugento</h3>

        <div className="rounded-2xl bg-red-950/35 border border-red-500/35 p-3.5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-red-300">
            <ShieldBan className="w-4 h-4 shrink-0" />
            1. Tempo sem abrir apps (Bloqueio)
          </div>
          <p className="text-xs text-stone-300 leading-relaxed">
            Deixa os apps escolhidos bloqueados pelo tempo definido. O celular fica em
            silêncio e <strong>só apita e sobrepõe a tela</strong> se a pessoa tentar abrir
            um dos apps bloqueados. Ao cumprir o tempo, recebe <strong>parabéns</strong>!
          </p>
        </div>

        <div className="rounded-2xl bg-amber-400/10 border border-amber-400/35 p-3.5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
            <Clock className="w-4 h-4 shrink-0" />
            2. Contar tempo de uso dos apps
          </div>
          <p className="text-xs text-stone-300 leading-relaxed">
            Conta o tempo real que a pessoa passa dentro dos apps escolhidos. Se parar
            dentro do limite, recebe <strong>parabéns</strong>. Se estourar o limite e
            continuar/tentar abrir o app, o Rabugento <strong>apita e bloqueia por cima</strong>!
          </p>
        </div>

        <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-3 flex items-start gap-2">
          <Sparkles className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
          <p className="text-xs text-emerald-200 leading-relaxed">
            <strong>Mensagem de parabéns:</strong> ao concluir o tempo sem estourar o
            limite, o Rabugento envia notificação e tela de parabéns!
          </p>
        </div>
      </section>

      {/* PIN / Modo Pais */}
      <section className="rounded-3xl bg-stone-900/80 border border-amber-400/30 p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-amber-300 flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0" />
            Senha (PIN) para desbloquear e Modo Pais
          </h3>
          {parentalActive && (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">
              Ativo
            </span>
          )}
        </div>

        <p className="text-xs text-stone-300 leading-relaxed">
          <strong>O PIN bloqueia e impede a criança de desbloquear o app.</strong> Quando
          ativo, a senha PIN é obrigatória para:
        </p>

        <ul className="space-y-2 text-xs text-stone-300">
          <li className="flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
            <span>
              <strong>Desbloquear pela tela por cima do app:</strong> na própria tela de
              bloqueio aparece o campo para os pais digitarem o PIN e liberar na hora.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
            <span>
              <strong>Abrir os Ajustes ou encerrar antes da hora:</strong> ninguém muda os
              apps bloqueados nem cancela o tempo sem o PIN.
            </span>
          </li>
        </ul>

        <div className="rounded-2xl bg-stone-950/70 border border-stone-800 p-3.5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-stone-100">
            <KeyRound className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            Como evita a criança criar o PIN no lugar dos pais?
          </div>
          <p className="text-[11px] text-stone-400 leading-relaxed">
            Criar a <strong>Conta dos Pais</strong> exige verificação de responsável. Uma
            vez vinculada, ninguém cria outra conta por cima, e os pais podem recuperar o
            PIN usando a senha da conta se esquecerem.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToSettings}
          className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 text-xs font-bold transition cursor-pointer"
        >
          {parentalActive
            ? 'Abrir Ajustes do Modo Pais (pede PIN)'
            : 'Configurar senha PIN em Ajustes'}
        </button>
      </section>

      {/* Permissões Android */}
      <section className="rounded-3xl bg-stone-900/80 border border-stone-800 p-5 space-y-3">
        <h3 className="text-sm font-bold text-stone-100 flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-amber-400 shrink-0" />
          Permissões importantes no Android
        </h3>
        <p className="text-xs text-stone-400 leading-relaxed">
          Para o Rabugento <strong>sobrepor os apps e tocar o apito</strong> no celular,
          ative uma única vez em <strong>Ajustes → Fechar outros apps</strong>:
        </p>
        <ul className="space-y-2 text-xs text-stone-300">
          <li className="flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
            <span>
              <strong>1. Acesso de Uso + 2. Exibir sobre outros apps:</strong> obrigatórias
              para detectar quando um app bloqueado abre e jogar a tela do Rabugento por
              cima com apito.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Globe className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
            <span>
              <strong>3. VPN Local:</strong> bloqueia os sites das redes escolhidas no
              navegador (Chrome, Firefox, Samsung Internet).
            </span>
          </li>
          <li className="flex items-start gap-2">
            <BellOff className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
            <span>
              <strong>4. Acesso a Notificações:</strong> silencia alertas dos apps
              bloqueados enquanto durar o bloqueio.
            </span>
          </li>
        </ul>
      </section>
    </div>
  );
}
