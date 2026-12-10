import { ThemeToggle } from '../lib/theme.tsx';
import type { UserRole } from '../types.ts';
import { BrandMark } from './BrandMark.tsx';

interface Props {
  onChooseRole: (role: UserRole) => void;
}

export function RoleAuthScreen({ onChooseRole }: Props) {
  return (
    <div className="relative min-h-screen bg-[var(--bg)] text-[var(--fg)] flex flex-col justify-between overflow-hidden">
      {/* Minimalistic Studio Light Horizon & Concentric Orbital Framing (strictly lime/red/black/white) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        {/* Dramatic luminous horizon light wave splitting the canvas behind the hero */}
        <div
          className="absolute top-[45%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[132vw] max-w-[1620px] h-56 sm:h-80 rounded-full blur-[92px]"
          style={{
            opacity: 'var(--horizon-beam-opacity)',
            background:
              'linear-gradient(90deg, rgba(177,200,95,0.12) 0%, #B1C85F 28%, rgba(255,255,255,0.58) 50%, #BA0001 72%, rgba(186,0,1,0.12) 100%)',
          }}
        />
        {/* Crisp luminous horizon core streak */}
        <div
          className="absolute top-[45%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[92vw] max-w-[1120px] h-10 sm:h-14 rounded-full blur-[28px]"
          style={{
            opacity: 'var(--horizon-core-opacity)',
            background:
              'linear-gradient(90deg, transparent 4%, rgba(177,200,95,0.78) 30%, rgba(255,255,255,0.82) 50%, rgba(186,0,1,0.8) 70%, transparent 96%)',
          }}
        />

        {/* Delicate concentric orbital guide rings + vertical center axis */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="absolute w-[620px] h-[620px] sm:w-[960px] sm:h-[960px] rounded-full border"
            style={{ borderColor: 'var(--guide)' }}
          />
          <div
            className="absolute w-[390px] h-[390px] sm:w-[600px] sm:h-[600px] rounded-full border"
            style={{ borderColor: 'var(--guide)' }}
          />
          <div
            className="absolute h-full w-px"
            style={{
              background:
                'linear-gradient(180deg, transparent 0%, var(--guide) 24%, transparent 48%, var(--guide) 76%, transparent 100%)',
            }}
          />
        </div>
      </div>

      {/* Minimal Top Bar — Brand Mark & Theme Toggle Only (No Login Gate) */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-6 sm:px-10 pt-6 sm:pt-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <BrandMark tone="lime" />
          <span className="text-lg font-extrabold tracking-tight">Growthly</span>
        </div>

        <ThemeToggle compact />
      </header>

      {/* Center: Sculptural Title + Two Pure Monolith Buttons */}
      <main className="relative z-10 w-full max-w-4xl mx-auto px-6 sm:px-10 py-8 flex flex-col items-center text-center my-auto">
        <div
          aria-hidden="true"
          className="w-full max-w-2xl flex items-center justify-between text-[var(--fg-muted)] font-mono text-xs mb-7 select-none opacity-80"
        >
          <span>+</span>
          <span className="h-px flex-1 mx-5 bg-[var(--guide)]" />
          <span className="tracking-[0.22em] text-[10px]">01 / 02</span>
          <span className="h-px flex-1 mx-5 bg-[var(--guide)]" />
          <span>+</span>
        </div>

        <h1 className="text-5xl sm:text-6xl md:text-[5rem] font-extrabold leading-[0.98] text-balance drop-shadow-[0_6px_30px_rgba(0,0,0,0.42)]">
          Grow further.
          <br />
          With <span className="text-[var(--lime)]">Growthly.</span>
        </h1>

        {/* Two Pure Studio-Lit Monoliths — Strictly Builder & Investor Only */}
        <div className="mt-12 sm:mt-16 w-full max-w-2xl grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">
          <button
            type="button"
            onClick={() => onChooseRole('builder')}
            className="monolith-lime min-h-[144px] sm:min-h-[200px] px-8 rounded-[38px] backdrop-blur-xl hover:-translate-y-1 active:translate-y-0 text-3xl sm:text-4xl font-extrabold tracking-tight flex items-center justify-center transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--lime)]"
          >
            Builder
          </button>

          <button
            type="button"
            onClick={() => onChooseRole('investor')}
            className="monolith-red min-h-[144px] sm:min-h-[200px] px-8 rounded-[38px] backdrop-blur-xl hover:-translate-y-1 active:translate-y-0 text-3xl sm:text-4xl font-extrabold tracking-tight flex items-center justify-center transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--red)]"
          >
            Investor
          </button>
        </div>
      </main>

      {/* Quiet Bottom Description Framed by Crosshairs */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-6 sm:px-10 pb-6 sm:pb-8 flex items-center justify-between gap-4">
        <span
          aria-hidden="true"
          className="hidden sm:inline font-mono text-xs text-[var(--fg-muted)] opacity-70"
        >
          +
        </span>
        <p className="text-xs sm:text-sm text-[var(--fg-muted)] leading-relaxed text-center max-w-xl mx-auto">
          Growthly helps new founders win their first 100 customers with €0 and connects verified traction with early investors.
        </p>
        <span
          aria-hidden="true"
          className="hidden sm:inline font-mono text-xs text-[var(--fg-muted)] opacity-70"
        >
          +
        </span>
      </footer>
    </div>
  );
}
