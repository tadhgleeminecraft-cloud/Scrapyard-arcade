import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

interface BrandMarkProps {
  className?: string;
  compact?: boolean;
}

const BrandMark = ({ className, compact = false }: BrandMarkProps) => (
  <Link to="/" aria-label="RUSTLINE home" className={cn("group inline-flex items-center gap-2.5", className)}>
    <span className="relative grid h-11 w-11 shrink-0 -rotate-3 place-items-center overflow-hidden rounded-xl ink-border bg-amber ink-shadow-sm transition-transform duration-200 group-hover:rotate-3">
      <span className="halftone absolute inset-0 opacity-50" />
      <span className="relative font-bang text-2xl leading-none text-ink">R</span>
    </span>
    {!compact && (
      <span className="flex flex-col leading-none">
        <span className="font-bang text-xl tracking-wide text-ink">RUSTLINE</span>
        <span className="mt-0.5 font-display text-[9px] font-bold uppercase tracking-[0.24em] text-ink/55">
          Scrapyard arena
        </span>
      </span>
    )}
  </Link>
);

export default BrandMark;
