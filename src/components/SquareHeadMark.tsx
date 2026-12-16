interface Props {
  size?: number;
  hue?: number;
  className?: string;
}

/** The runner, as a mark: a rounded square head on two legs, with speed trails. */
const SquareHeadMark = ({ size = 44, hue = 188, className }: Props) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    aria-hidden="true"
    className={className}
    style={{ filter: `drop-shadow(0 0 10px hsl(${hue} 100% 60% / 0.6))` }}
  >
    {/* speed trails */}
    <g stroke={`hsl(${hue} 100% 70%)`} strokeLinecap="round" opacity="0.8">
      <path d="M3 26 L11 26" strokeWidth="2.6" />
      <path d="M1 33 L9 33" strokeWidth="1.8" opacity="0.6" />
      <path d="M5 40 L11 40" strokeWidth="1.6" opacity="0.4" />
    </g>

    {/* head */}
    <g>
      <rect
        x="17"
        y="9"
        width="34"
        height="34"
        rx="8"
        fill={`hsl(${hue} 96% 56%)`}
        stroke={`hsl(${hue} 100% 92%)`}
        strokeWidth="1.6"
      />
      <path
        d="M17 17 a8 8 0 0 1 8 -8 h18 a8 8 0 0 1 8 8 v6 h-34 z"
        fill={`hsl(${hue} 100% 74%)`}
        opacity="0.55"
      />
      {/* eyes */}
      <rect x="24.5" y="20" width="6" height="8.5" rx="2.6" fill="rgba(250,253,255,0.96)" />
      <rect x="37.5" y="20" width="6" height="8.5" rx="2.6" fill="rgba(250,253,255,0.96)" />
      <rect x="27" y="21.6" width="3" height="5" rx="1.4" fill="rgba(9,6,24,0.92)" />
      <rect x="40" y="21.6" width="3" height="5" rx="1.4" fill="rgba(9,6,24,0.92)" />
      {/* mouth */}
      <rect x="31" y="32" width="6" height="2.2" rx="1.1" fill="rgba(9,6,24,0.6)" />
    </g>

    {/* legs */}
    <rect x="23" y="43" width="6.5" height="13" rx="3" fill={`hsl(${hue} 90% 58%)`} />
    <rect x="38.5" y="43" width="6.5" height="13" rx="3" fill={`hsl(${hue} 90% 48%)`} />
  </svg>
);

export default SquareHeadMark;
