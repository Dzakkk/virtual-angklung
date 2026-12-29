import React from "react";
import angklungImg from "../assets/images/angklung.png";

const AngklungInstrument = ({
  note,
  isActive,
  keyMapMode,
  onPointerDown,
}) => {
  const displayKey =
    keyMapMode === "alt" ? note.altLabel : note.primaryKey;
  const secondaryKey =
    keyMapMode === "alt" ? note.primaryKey : note.altLabel;

  // Tallest instrument on left (100%) stepping gracefully down to shortest on right (52%)
  const imgHeightRem = (note.heightRatio * 15.5).toFixed(2);

  return (
    <div
      data-note-id={note.id}
      onPointerDown={(e) => onPointerDown(e, note.id)}
      onContextMenu={(e) => e.preventDefault()}
      className="group relative flex flex-col items-center justify-end select-none touch-none cursor-pointer focus:outline-none px-1 sm:px-1.5"
      style={{ minWidth: "3.75rem" }}
    >
      {/* Warm spotlight halo when ringing */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-16 left-1/2 -translate-x-1/2 w-20 h-36 rounded-full blur-2xl transition-opacity duration-150 ${
          isActive ? "opacity-80 bg-amber-400/45" : "opacity-0 group-hover:opacity-25 bg-amber-300/30"
        }`}
      />

      {/* Rising subtle resonance arcs */}
      {isActive && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 flex gap-1.5 opacity-90"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-note-float" />
          <span
            className="w-1 h-1 rounded-full bg-amber-100 animate-note-float"
            style={{ animationDelay: "120ms" }}
          />
        </div>
      )}

      {/* Angklung bamboo frame */}
      <button
        type="button"
        aria-pressed={isActive}
        aria-label={`Angklung ${note.id} (${note.solfege}), key ${displayKey} or ${secondaryKey}`}
        tabIndex={0}
        onKeyDown={(e) => {
          // Space/Enter handled gracefully at window level or click-to-toggle; avoid double triggers
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
          }
        }}
        className="relative flex flex-col items-center justify-end focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-stone-900 rounded-xl"
      >
        <div
          className={`relative flex items-end justify-center origin-bottom transition-transform duration-100 ${
            isActive
              ? "animate-angklung-shake drop-shadow-[0_10px_22px_rgba(251,191,36,0.45)]"
              : "group-hover:-translate-y-1 drop-shadow-[0_12px_16px_rgba(0,0,0,0.55)]"
          }`}
          style={{ height: `${imgHeightRem}rem` }}
        >
          <img
            src={angklungImg}
            alt=""
            draggable={false}
            className="h-full w-auto object-contain pointer-events-none select-none"
          />
        </div>

        {/* Carved wooden keycap plaque seated on the lower rack beam */}
        <div
          className={`mt-3 w-12 sm:w-14 rounded-xl border transition-all duration-100 flex flex-col items-center justify-center py-1.5 px-1 ${
            isActive
              ? "bg-gradient-to-b from-amber-300 to-amber-500 border-amber-100 text-stone-950 translate-y-1 shadow-[0_1px_0_rgba(120,53,15,0.9),0_0_20px_rgba(251,191,36,0.55)]"
              : "bg-gradient-to-b from-stone-800 to-stone-900 border-amber-200/25 text-amber-50 shadow-[0_4px_0_rgba(15,10,6,0.95),0_8px_16px_rgba(0,0,0,0.45)] group-hover:from-stone-700 group-hover:to-stone-800 group-hover:border-amber-300/50"
          }`}
        >
          <span
            className={`text-sm sm:text-base font-bold leading-none font-mono ${
              isActive ? "text-stone-950" : "text-amber-300"
            }`}
          >
            {displayKey}
          </span>
          <span
            className={`mt-1 text-[11px] font-semibold tracking-wide leading-none ${
              isActive ? "text-stone-900" : "text-amber-100/85"
            }`}
          >
            {note.solfege}
          </span>
          <span
            className={`mt-0.5 text-[9px] leading-none font-mono ${
              isActive ? "text-stone-800/80" : "text-amber-200/40"
            }`}
            title={`Also plays with key ${secondaryKey}`}
          >
            {note.id} · {secondaryKey}
          </span>
        </div>
      </button>
    </div>
  );
};

export default AngklungInstrument;
