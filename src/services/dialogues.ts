import type { EscalationStage, ReasonOption } from '../types/rabugento';

export const REASON_OPTIONS: ReasonOption[] = [
  {
    id: 'redes',
    label: 'Redes sociais',
    grumpyReply: 'Redes sociais… aposto que vai tentar esticar o tempo.',
  },
  {
    id: 'videos',
    label: 'Vídeos / Reels',
    grumpyReply: '"Só mais um vídeo" é a maior mentira da humanidade.',
  },
  {
    id: 'olhadinha',
    label: 'Só uma olhadinha',
    grumpyReply: '"Só uma olhadinha"… sei muito bem como isso termina.',
  },
  {
    id: 'jogos',
    label: 'Jogos',
    grumpyReply: 'Se perder a partida quando o tempo acabar, problema seu.',
  },
  {
    id: 'trabalho',
    label: 'Trabalho / Estudo',
    grumpyReply: 'Hum, tá bom… mas sem desviar pra aba de fofoca!',
  },
  {
    id: 'outro',
    label: 'Outro',
    grumpyReply: 'Mistério, né? Tudo bem, eu fico de olho no relógio mesmo assim.',
  },
];

export const STAGE_MESSAGES: Record<EscalationStage, string[]> = {
  idle: [
    'Quanto tempo você acha que merece ficar nessa tela hoje?',
    'Pede logo o seu tempo. E já aviso: eu não tenho paciência com atraso.',
    'Estou de olho. Escolhe o limite e vê se cumpre!',
  ],
  watching: [
    'Tô contando cada segundo. Aproveita, porque eu não esqueço.',
    'Relógio rodando… nada de fingir que não viu o tempo passar.',
    'Tudo certo por enquanto. Mas não abusa da minha boa vontade.',
  ],
  warn1: [
    'Ei! Seu tempo acabou. Só vibrei de leve pra te lembrar — larga a tela!',
    '1º aviso: o combinado terminou. Vai sair por bem ou quer testar minha paciência?',
    'Deu a hora! Vibrei na educação, hein. Fecha isso aí.',
  ],
  warn2: [
    '2º AVISO! Sério que você ainda tá olhando pra tela?!',
    'Última chance antes do escândalo. Se eu tiver que gritar, não reclama!',
    'Tô perdendo a paciência! Mais um pouquinho e eu vou acordar a vizinhança.',
  ],
  scandal: [
    'CHEGA DE TELA!! EU AVISEI DUAS VEZES!! LARGA ESSE CELULAR AGORA!!',
    'ESCÂNDALO ATIVADO!! VOCÊ PEDIU LIMITE E PASSOU DO LIMITE!! SAI DA TELA!!',
    'EU NÃO VOU CALAR A BOCA ATÉ VOCÊ ENCERRAR ESSA SESSÃO!!',
  ],
};

export function pickMessage(stage: EscalationStage, seed = 0): string {
  const list = STAGE_MESSAGES[stage];
  return list[Math.abs(seed) % list.length];
}
