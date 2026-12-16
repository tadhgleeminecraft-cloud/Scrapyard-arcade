/** Purely decorative synthwave horizon built from CSS gradients. */
const SynthBackdrop = ({ hue = 188 }: { hue?: number }) => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
    {/* deep sky */}
    <div
      className="absolute inset-0"
      style={{
        background: `radial-gradient(120% 80% at 50% 42%, hsl(${(hue + 122) % 360} 70% 16% / 0.5) 0%, transparent 62%), linear-gradient(to bottom, #05030f 0%, #0a0620 42%, #160a34 62%, #05030f 100%)`,
      }}
    />

    {/* stars */}
    <div
      className="absolute inset-x-0 top-0 h-1/2 opacity-70"
      style={{
        backgroundImage:
          "radial-gradient(1.4px 1.4px at 12% 18%, rgba(220,240,255,0.9), transparent), radial-gradient(1.2px 1.2px at 32% 44%, rgba(200,230,255,0.7), transparent), radial-gradient(1.6px 1.6px at 58% 12%, rgba(255,255,255,0.85), transparent), radial-gradient(1.2px 1.2px at 74% 38%, rgba(210,235,255,0.65), transparent), radial-gradient(1.4px 1.4px at 88% 22%, rgba(255,240,255,0.8), transparent), radial-gradient(1.1px 1.1px at 46% 30%, rgba(230,245,255,0.6), transparent), radial-gradient(1.3px 1.3px at 8% 52%, rgba(220,240,255,0.55), transparent), radial-gradient(1.2px 1.2px at 66% 56%, rgba(200,230,255,0.5), transparent)",
      }}
    />

    {/* sun */}
    <div
      className="absolute left-1/2 top-[34%] h-[42vw] w-[42vw] max-h-[420px] max-w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full"
      style={{
        background: `linear-gradient(to bottom, hsl(${(hue + 58) % 360} 100% 76% / 0.9), hsl(${(hue + 152) % 360} 100% 62% / 0.85) 55%, hsl(300 100% 52% / 0.8))`,
        filter: `blur(0.5px) drop-shadow(0 0 80px hsl(${(hue + 152) % 360} 100% 60% / 0.45))`,
        maskImage: "linear-gradient(to bottom, #000 58%, transparent 74%)",
        WebkitMaskImage: "linear-gradient(to bottom, #000 58%, transparent 74%)",
      }}
    />

    {/* horizon glow */}
    <div
      className="absolute inset-x-0 top-[52%] h-40"
      style={{
        background: `linear-gradient(to bottom, hsl(${(hue + 152) % 360} 100% 62% / 0.32), transparent)`,
      }}
    />

    {/* perspective floor */}
    <div className="absolute inset-x-0 bottom-0 h-[46%] [perspective:380px] [perspective-origin:50%_0%]">
      <div
        className="absolute inset-0 opacity-70"
        style={{
          transform: "rotateX(66deg)",
          transformOrigin: "50% 0%",
          backgroundImage: `repeating-linear-gradient(to right, hsl(${hue} 100% 62% / 0.45) 0 1px, transparent 1px 64px), repeating-linear-gradient(to bottom, hsl(${(hue + 152) % 360} 100% 62% / 0.4) 0 1px, transparent 1px 64px)`,
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#05030f] via-[#05030f]/55 to-transparent" />
    </div>

    {/* floating square heads */}
    <FloatingHead size={40} hue={hue} delay={0} className="left-[8%] top-[22%]" />
    <FloatingHead size={28} hue={(hue + 120) % 360} delay={1.5} className="right-[11%] top-[16%]" />
    <FloatingHead size={20} hue={(hue + 60) % 360} delay={3} className="right-[22%] top-[38%]" />
  </div>
);

/** A little drifting square head, purely decorative. */
const FloatingHead = ({
  size,
  hue,
  delay,
  className,
}: {
  size: number;
  hue: number;
  delay: number;
  className: string;
}) => (
  <div
    className={`absolute animate-float-slow rounded-[22%] border ${className}`}
    style={{
      width: size,
      height: size,
      animationDelay: `${delay}s`,
      borderColor: `hsl(${hue} 100% 72% / 0.5)`,
      background: `hsl(${hue} 100% 62% / 0.1)`,
      boxShadow: `0 0 24px hsl(${hue} 100% 60% / 0.16)`,
    }}
  >
    <span
      className="absolute left-[24%] top-[32%] h-[24%] w-[13%] rounded-full"
      style={{ background: "rgba(250,253,255,0.85)" }}
    />
    <span
      className="absolute left-[60%] top-[32%] h-[24%] w-[13%] rounded-full"
      style={{ background: "rgba(250,253,255,0.85)" }}
    />
    <span
      className="absolute left-[38%] top-[66%] h-[8%] w-[24%] rounded-full"
      style={{ background: `hsl(${hue} 100% 92% / 0.45)` }}
    />
  </div>
);

export default SynthBackdrop;
