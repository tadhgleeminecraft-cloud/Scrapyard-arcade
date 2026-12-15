import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Home } from "lucide-react";
import BrandMark from "@/components/BrandMark";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-paper px-4 py-10 font-body text-ink">
      <div className="halftone pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full opacity-60" aria-hidden="true" />
      <div className="absolute -left-24 bottom-0 h-64 w-64 rotate-12 rounded-[3rem] border-[3px] border-ink/10 bg-cream/80" aria-hidden="true" />

      <div className="absolute left-4 top-4 sm:left-6 sm:top-5">
        <BrandMark />
      </div>

      <div className="relative z-10 w-full max-w-md animate-glide-in rounded-3xl ink-border bg-paper p-6 text-center ink-shadow-lg sm:p-8">
        <p className="font-display text-[10px] font-bold uppercase tracking-[0.28em] text-ink/55">
          Lost in the scrapyard
        </p>
        <h1
          className="mt-2 font-bang text-7xl leading-none text-coral sm:text-8xl"
          style={{
            WebkitTextStroke: "2px #1b1a2e",
            paintOrder: "stroke fill",
            textShadow: "6px 6px 0 #1b1a2e",
          }}
        >
          404
        </h1>
        <p className="mt-5 font-display text-lg font-bold uppercase leading-tight">
          This corner of the yard is all scrap.
        </p>
        <p className="mt-2 text-sm text-ink/70">
          The page you were looking for got towed. Head back to base and pick a hero.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl ink-border bg-amber px-5 font-bang text-base uppercase tracking-wide ink-shadow transition-transform hover:-translate-y-0.5 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
        >
          <Home className="h-4 w-4" strokeWidth={3} /> Back to base
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
