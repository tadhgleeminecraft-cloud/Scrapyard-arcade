import { getClass, type ClassId } from "@/lib/classes";
import { INK, PAPER } from "@/lib/palette";

interface HeroPortraitProps {
  classId: ClassId;
  className?: string;
}

/** Flat cel-shaded SVG bust for each RUSTLINE hero. */
const HeroPortrait = ({ classId, className }: HeroPortraitProps) => {
  const cls = getClass(classId);
  const dots = `portrait-dots-${classId}`;
  const clip = `portrait-clip-${classId}`;
  const metal = "#9aa5b1";
  const visorDark = "#20233a";

  return (
    <svg viewBox="0 0 200 220" className={className} role="img" aria-label={`${cls.name} portrait`}>
      <defs>
        <pattern id={dots} width="9" height="9" patternUnits="userSpaceOnUse">
          <circle cx="2.2" cy="2.2" r="1.7" fill={INK} opacity="0.2" />
        </pattern>
        <clipPath id={clip}>
          <rect x="0" y="0" width="200" height="220" rx="24" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clip})`}>
        {/* backdrop */}
        <rect x="0" y="0" width="200" height="220" fill="#f3e6cc" />
        <g stroke={INK} strokeWidth="4" strokeLinecap="round" opacity="0.22">
          <line x1="8" y1="30" x2="36" y2="44" />
          <line x1="192" y1="26" x2="164" y2="42" />
          <line x1="6" y1="150" x2="28" y2="140" />
          <line x1="194" y1="148" x2="172" y2="138" />
        </g>
        <circle cx="100" cy="100" r="80" fill={cls.color} />
        <circle cx="100" cy="100" r="80" fill={`url(#${dots})`} />
        <circle cx="100" cy="100" r="80" fill="none" stroke={INK} strokeWidth="5" />

        {/* torso */}
        <path
          d="M20 224 C24 184 56 162 100 162 C144 162 176 184 180 224 Z"
          fill={cls.trim}
          stroke={INK}
          strokeWidth="5"
        />

        {classId === "bram" && (
          <>
            <path
              d="M18 196 L32 136 L72 168 L46 218 Z"
              fill={metal}
              stroke={INK}
              strokeWidth="5"
              strokeLinejoin="round"
            />
            <path
              d="M182 196 L168 136 L128 168 L154 218 Z"
              fill={metal}
              stroke={INK}
              strokeWidth="5"
              strokeLinejoin="round"
            />
          </>
        )}

        {/* shoulder pads */}
        <path
          d="M18 224 C22 198 40 180 64 172 L74 198 L42 224 Z"
          fill={cls.color}
          stroke={INK}
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path
          d="M182 224 C178 198 160 180 136 172 L126 198 L158 224 Z"
          fill={cls.color}
          stroke={INK}
          strokeWidth="5"
          strokeLinejoin="round"
        />
        {classId === "bram" && (
          <>
            <circle cx="52" cy="190" r="5" fill={INK} />
            <circle cx="148" cy="190" r="5" fill={INK} />
          </>
        )}

        {/* collar + chest plate */}
        <path
          d="M72 166 L100 186 L128 166 L118 158 L100 172 L82 158 Z"
          fill={cls.color}
          stroke={INK}
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <rect x="78" y="188" width="44" height="34" rx="8" fill={PAPER} stroke={INK} strokeWidth="5" />
        <rect x="91" y="196" width="18" height="15" rx="4" fill={cls.accent} stroke={INK} strokeWidth="4" />

        {/* neck */}
        <rect x="88" y="140" width="24" height="30" rx="4" fill="#2b2d42" stroke={INK} strokeWidth="5" />

        {/* ---- heads */}
        {classId === "bolt" && (
          <g>
            <line x1="128" y1="54" x2="143" y2="26" stroke={INK} strokeWidth="6" strokeLinecap="round" />
            <circle cx="146" cy="21" r="10" fill={cls.accent} stroke={INK} strokeWidth="5" />
            <circle cx="40" cy="108" r="13" fill={cls.accent} stroke={INK} strokeWidth="5" />
            <circle cx="160" cy="108" r="13" fill={cls.accent} stroke={INK} strokeWidth="5" />
            <circle cx="40" cy="108" r="4" fill={INK} />
            <circle cx="160" cy="108" r="4" fill={INK} />
            <path
              d="M42 108 C42 60 66 36 100 36 C134 36 158 60 158 108 C158 140 134 156 100 156 C66 156 42 140 42 108 Z"
              fill={cls.color}
              stroke={INK}
              strokeWidth="5"
            />
            <path d="M84 37 C84 30 90 26 100 26 C110 26 116 30 116 37" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
            <path d="M60 84 C64 64 78 52 94 50" fill="none" stroke={PAPER} strokeWidth="7" strokeLinecap="round" opacity="0.75" />
            <rect x="54" y="92" width="92" height="34" rx="14" fill={visorDark} stroke={INK} strokeWidth="5" />
            <rect x="66" y="105" width="46" height="8" rx="4" fill={cls.accent} />
            <rect x="118" y="105" width="16" height="8" rx="4" fill={cls.accent} opacity="0.55" />
            <rect x="80" y="134" width="40" height="8" rx="4" fill={INK} />
          </g>
        )}

        {classId === "vex" && (
          <g>
            <path d="M58 62 L36 20 L80 44 Z" fill={cls.trim} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
            <path d="M142 62 L164 20 L120 44 Z" fill={cls.trim} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
            <path
              d="M50 88 L68 50 L132 50 L150 88 L144 132 L116 156 L84 156 L56 132 Z"
              fill={cls.color}
              stroke={INK}
              strokeWidth="5"
              strokeLinejoin="round"
            />
            <path d="M72 62 L88 57" stroke={PAPER} strokeWidth="6" strokeLinecap="round" opacity="0.7" />
            <path d="M62 92 L138 92 L128 122 L72 122 Z" fill={visorDark} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
            <path d="M74 102 L98 102 L92 112 L78 112 Z" fill={cls.accent} />
            <path d="M104 102 L126 102 L120 112 L108 112 Z" fill={cls.accent} />
            <path d="M82 130 L118 130 L112 148 L88 148 Z" fill={cls.trim} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
            <line x1="93" y1="136" x2="93" y2="146" stroke={INK} strokeWidth="4" strokeLinecap="round" />
            <line x1="107" y1="136" x2="107" y2="146" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          </g>
        )}

        {classId === "bram" && (
          <g>
            <rect x="50" y="42" width="100" height="112" rx="22" fill={cls.color} stroke={INK} strokeWidth="5" />
            <rect x="40" y="40" width="120" height="28" rx="12" fill={cls.trim} stroke={INK} strokeWidth="5" />
            <circle cx="62" cy="54" r="4.5" fill={PAPER} />
            <circle cx="138" cy="54" r="4.5" fill={PAPER} />
            <rect x="64" y="84" width="72" height="28" rx="9" fill={visorDark} stroke={INK} strokeWidth="5" />
            <rect x="72" y="94" width="16" height="8" rx="3" fill={cls.accent} />
            <rect x="112" y="94" width="16" height="8" rx="3" fill={cls.accent} />
            <path d="M68 86 L92 92" stroke={INK} strokeWidth="5" strokeLinecap="round" />
            <path d="M132 86 L108 92" stroke={INK} strokeWidth="5" strokeLinecap="round" />
            <rect x="64" y="118" width="72" height="28" rx="8" fill="#e7d7b8" stroke={INK} strokeWidth="5" />
            <line x1="82" y1="124" x2="82" y2="140" stroke={INK} strokeWidth="4" strokeLinecap="round" />
            <line x1="100" y1="124" x2="100" y2="140" stroke={INK} strokeWidth="4" strokeLinecap="round" />
            <line x1="118" y1="124" x2="118" y2="140" stroke={INK} strokeWidth="4" strokeLinecap="round" />
            <circle cx="54" cy="128" r="5" fill={cls.trim} stroke={INK} strokeWidth="3" />
            <circle cx="146" cy="128" r="5" fill={cls.trim} stroke={INK} strokeWidth="3" />
          </g>
        )}

        {classId === "sable" && (
          <g>
            <path
              d="M84 48 C82 22 100 8 100 8 C100 8 118 22 116 48 Z"
              fill={cls.accent}
              stroke={INK}
              strokeWidth="5"
              strokeLinejoin="round"
            />
            <path
              d="M56 80 L72 48 L128 48 L144 80 L144 128 L122 154 L78 154 L56 128 Z"
              fill={cls.color}
              stroke={INK}
              strokeWidth="5"
              strokeLinejoin="round"
            />
            <path d="M74 64 L126 64" stroke={cls.trim} strokeWidth="8" strokeLinecap="round" />
            <rect x="40" y="92" width="24" height="48" rx="9" fill={cls.trim} stroke={INK} strokeWidth="5" />
            <rect x="136" y="92" width="24" height="48" rx="9" fill={cls.trim} stroke={INK} strokeWidth="5" />
            <rect x="66" y="86" width="68" height="30" rx="11" fill={visorDark} stroke={INK} strokeWidth="5" />
            <rect x="76" y="97" width="48" height="8" rx="4" fill={cls.accent} />
            <rect x="86" y="126" width="28" height="18" rx="6" fill={cls.trim} stroke={INK} strokeWidth="5" />
            <circle cx="100" cy="138" r="3.5" fill={cls.accent} />
          </g>
        )}
      </g>

      <rect x="2.5" y="2.5" width="195" height="215" rx="24" fill="none" stroke={INK} strokeWidth="5" />
    </svg>
  );
};

export default HeroPortrait;
