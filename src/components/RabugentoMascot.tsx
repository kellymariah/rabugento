import type { EscalationStage } from '../types/rabugento';

interface RabugentoMascotProps {
  stage: EscalationStage;
  isBuzzing?: boolean;
  size?: number;
}

const STAGE_COLORS: Record<
  EscalationStage,
  { body: string; ring: string; bell: string; cheek: string }
> = {
  idle: {
    body: '#f59e0b',
    ring: '#fbbf24',
    bell: '#78716c',
    cheek: '#ea580c',
  },
  watching: {
    body: '#f59e0b',
    ring: '#fcd34d',
    bell: '#d97706',
    cheek: '#ea580c',
  },
  warn1: {
    body: '#f97316',
    ring: '#fb923c',
    bell: '#ea580c',
    cheek: '#dc2626',
  },
  warn2: {
    body: '#ea580c',
    ring: '#f97316',
    bell: '#ef4444',
    cheek: '#991b1b',
  },
  scandal: {
    body: '#ef4444',
    ring: '#fca5a5',
    bell: '#fef08a',
    cheek: '#7f1d1d',
  },
};

export function RabugentoMascot({
  stage,
  isBuzzing = false,
  size = 136,
}: RabugentoMascotProps) {
  const palette = STAGE_COLORS[stage];

  const animClass =
    stage === 'scandal'
      ? 'animate-rabugento-scandal'
      : isBuzzing
        ? 'animate-rabugento-buzz'
        : 'animate-rabugento-float';

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${animClass}`}
      style={{ width: size, height: size }}
      aria-label={`Mascote Rabugento no estado ${stage}`}
    >
      <svg viewBox="0 0 160 160" className="w-full h-full drop-shadow-xl">
        {/* Scandal sound waves */}
        {stage === 'scandal' && (
          <g stroke="#fde047" strokeWidth="4" strokeLinecap="round" fill="none">
            <path d="M16 56 Q6 80 16 104" />
            <path d="M26 64 Q18 80 26 96" />
            <path d="M144 56 Q154 80 144 104" />
            <path d="M134 64 Q142 80 134 96" />
          </g>
        )}

        {/* Alarm bells on top */}
        <path
          d="M44 42 C32 28, 48 16, 62 28 Z"
          fill={palette.bell}
          stroke="#1c1917"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M116 42 C128 28, 112 16, 98 28 Z"
          fill={palette.bell}
          stroke="#1c1917"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <line x1="80" y1="22" x2="80" y2="34" stroke="#1c1917" strokeWidth="6" strokeLinecap="round" />
        <line x1="70" y1="22" x2="90" y2="22" stroke={palette.ring} strokeWidth="6" strokeLinecap="round" />

        {/* Little feet */}
        <line x1="56" y1="132" x2="48" y2="146" stroke="#1c1917" strokeWidth="8" strokeLinecap="round" />
        <line x1="104" y1="132" x2="112" y2="146" stroke="#1c1917" strokeWidth="8" strokeLinecap="round" />

        {/* Main body */}
        <circle
          cx="80"
          cy="86"
          r="52"
          fill={palette.body}
          stroke="#1c1917"
          strokeWidth="5"
        />
        <circle
          cx="80"
          cy="86"
          r="45"
          fill="none"
          stroke={palette.ring}
          strokeWidth="2.5"
          strokeDasharray={stage === 'watching' ? '6 6' : undefined}
          opacity="0.7"
        />

        {/* Rosy / angry cheeks */}
        {(stage === 'warn2' || stage === 'scandal') && (
          <>
            <ellipse cx="47" cy="96" rx="8" ry="5" fill={palette.cheek} opacity="0.5" />
            <ellipse cx="113" cy="96" rx="8" ry="5" fill={palette.cheek} opacity="0.5" />
          </>
        )}

        {/* Eyebrows */}
        {stage === 'idle' && (
          <>
            <path d="M48 66 L70 72" stroke="#1c1917" strokeWidth="6" strokeLinecap="round" />
            <path d="M112 66 L90 72" stroke="#1c1917" strokeWidth="6" strokeLinecap="round" />
          </>
        )}
        {stage === 'watching' && (
          <>
            <path d="M48 68 L70 70" stroke="#1c1917" strokeWidth="6" strokeLinecap="round" />
            <path d="M112 64 L90 70" stroke="#1c1917" strokeWidth="6" strokeLinecap="round" />
          </>
        )}
        {stage === 'warn1' && (
          <>
            <path d="M46 62 L72 74" stroke="#1c1917" strokeWidth="6.5" strokeLinecap="round" />
            <path d="M114 62 L88 74" stroke="#1c1917" strokeWidth="6.5" strokeLinecap="round" />
          </>
        )}
        {(stage === 'warn2' || stage === 'scandal') && (
          <>
            <path d="M44 58 L74 75" stroke="#1c1917" strokeWidth="7.5" strokeLinecap="round" />
            <path d="M116 58 L86 75" stroke="#1c1917" strokeWidth="7.5" strokeLinecap="round" />
          </>
        )}

        {/* Eyes */}
        {stage === 'scandal' ? (
          <>
            <circle cx="60" cy="82" r="9" fill="#fffbeb" stroke="#1c1917" strokeWidth="3" />
            <circle cx="60" cy="82" r="3.5" fill="#1c1917" />
            <circle cx="100" cy="82" r="9" fill="#fffbeb" stroke="#1c1917" strokeWidth="3" />
            <circle cx="100" cy="82" r="3.5" fill="#1c1917" />
          </>
        ) : (
          <>
            <circle cx="60" cy="82" r="6.5" fill="#1c1917" />
            <circle cx="58" cy="80" r="2" fill="#fffbeb" />
            <circle cx="100" cy="82" r="6.5" fill="#1c1917" />
            <circle cx="98" cy="80" r="2" fill="#fffbeb" />
          </>
        )}

        {/* Mouth */}
        {stage === 'idle' && (
          <path d="M62 108 Q80 102 98 108" fill="none" stroke="#1c1917" strokeWidth="6" strokeLinecap="round" />
        )}
        {stage === 'watching' && (
          <path d="M64 107 L96 105" fill="none" stroke="#1c1917" strokeWidth="6" strokeLinecap="round" />
        )}
        {stage === 'warn1' && (
          <path d="M60 112 Q80 99 100 112" fill="none" stroke="#1c1917" strokeWidth="6.5" strokeLinecap="round" />
        )}
        {stage === 'warn2' && (
          <path
            d="M58 114 Q80 95 102 114"
            fill="#1c1917"
            stroke="#1c1917"
            strokeWidth="4"
            strokeLinejoin="round"
          />
        )}
        {stage === 'scandal' && (
          <g>
            <ellipse cx="80" cy="111" rx="22" ry="15" fill="#1c1917" />
            <path d="M64 104 L96 104" stroke="#fffbeb" strokeWidth="4" strokeLinecap="round" />
            <ellipse cx="80" cy="118" rx="11" ry="5" fill="#fb7185" />
          </g>
        )}

        {/* Anger vein on warn2 / scandal */}
        {(stage === 'warn2' || stage === 'scandal') && (
          <path
            d="M110 46 L116 52 M116 46 L110 52"
            stroke="#fef08a"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        )}
      </svg>
    </div>
  );
}
