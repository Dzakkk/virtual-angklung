import React from "react";

const Header = ({ activeNotes = [], audioStatus }) => {
  const activeCount = activeNotes.length;

  return (
    <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div className="flex items-center gap-3.5 text-left">
        <div
          className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-amber-700 shadow-lg shadow-amber-950/50 border border-amber-200/40 flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 28 28"
            className="w-6 h-6 text-stone-950"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 4v20" />
            <path d="M14 4v20" />
            <path d="M23 4v20" />
            <path d="M3 22h22" strokeWidth="2.5" />
            <path d="M5 9h9" />
            <path d="M14 14h9" />
            <rect x="7.5" y="7" width="4" height="12" rx="1.5" fill="currentColor" fillOpacity="0.22" />
            <rect x="16.5" y="11.5" width="4" height="7.5" rx="1.5" fill="currentColor" fillOpacity="0.22" />
          </svg>
        </div>

        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-amber-50 leading-tight">
            Virtual Angklung
          </h1>
          <p className="text-xs sm:text-sm text-amber-200/70">
            Play polyphonic Sundanese bamboo chimes with keyboard or touch
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 self-start sm:self-center">
        {!audioStatus?.ready ? (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-stone-900/70 border border-amber-500/25 text-xs text-amber-200/80 backdrop-blur-sm">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span>
              Loading bamboo samples ({audioStatus?.loadedCount ?? 0}/
              {audioStatus?.totalCount ?? 10})
            </span>
          </div>
        ) : activeCount > 0 ? (
          <div
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-xs font-medium text-amber-100 shadow-md shadow-amber-950/40 backdrop-blur-sm transition-all"
            aria-live="polite"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-300 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-400" />
            </span>
            <span>
              {activeCount === 1
                ? `Playing ${activeNotes[0].solfege}`
                : `${activeCount} notes together:`}
            </span>
            {activeCount > 1 && (
              <span className="font-mono text-amber-200">
                {activeNotes.map((n) => n.solfege).join(" · ")}
              </span>
            )}
          </div>
        ) : (
          <div
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-stone-900/65 border border-amber-200/15 text-xs text-amber-100/75 backdrop-blur-sm"
            aria-live="polite"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400/90" />
            <span>Ready · Hold multiple keys for chords</span>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;
