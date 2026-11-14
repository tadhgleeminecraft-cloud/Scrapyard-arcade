interface Props {
  size?: number;
  hue?: number;
  className?: string;
}

/** Isometric neon cube mark with speed trails. */
const CubeLogo = ({ size = 44, hue = 188, className }: Props) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    aria-hidden="true"
    className={className}
    style={{ filter: `drop-shadow(0 0 10px hsl(${hue} 100% 60% / 0.65))` }}
  >
    <path
      d="M32 6 L55 19 L32 32 L9 19 Z"
      fill={`hsl(${hue} 100% 74%)`}
      stroke={`hsl(${hue} 100% 92%)`}
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <path
      d="M9 19 L32 32 L32 57 L9 44 Z"
      fill={`hsl(${hue} 100% 42%)`}
      stroke={`hsl(${hue} 100% 82%)`}
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <path
      d="M55 19 L32 32 L32 57 L55 44 Z"
      fill={`hsl(${hue + 46} 100% 52%)`}
      stroke={`hsl(${hue + 46} 100% 86%)`}
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <g stroke={`hsl(${hue} 100% 70%)`} strokeLinecap="round" opacity="0.85">
      <path d="M2 24 L7.5 24" strokeWidth="2.4" />
      <path d="M0 30 L6 30" strokeWidth="1.8" opacity="0.6" />
    </g>
  </svg>
);

export default CubeLogo;
