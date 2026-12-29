import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ANGKLUNG_NOTES,
  CHORD_PRESETS,
  KEY_TO_NOTE_ID,
} from "../data/angklungNotes";
import { angklungAudio } from "../audio/angklungAudio";
import AngklungInstrument from "./AngklungInstrument";

function isEditableElement(target) {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

const AngklungStage = ({ onActiveNotesChange }) => {
  const [activeIds, setActiveIds] = useState(() => new Set());
  const [playMode, setPlayMode] = useState("hold"); // "hold" | "toggle"
  const [keyMapMode, setKeyMapMode] = useState("primary"); // "primary" (1-0) | "alt" (A-;)
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [isStrumming, setIsStrumming] = useState(false);
  const [activeChordId, setActiveChordId] = useState(null);

  const playModeRef = useRef(playMode);
  const activeIdsRef = useRef(activeIds);
  const heldKeysRef = useRef(new Map()); // normalized key -> noteId
  const pointerNotesRef = useRef(new Map()); // pointerId -> noteId
  const chordHeldRef = useRef(new Set()); // noteIds held by chord button
  const strumTimersRef = useRef([]);

  useEffect(() => {
    playModeRef.current = playMode;
  }, [playMode]);

  useEffect(() => {
    activeIdsRef.current = activeIds;
    if (onActiveNotesChange) {
      const notes = ANGKLUNG_NOTES.filter((n) => activeIds.has(n.id));
      onActiveNotesChange(notes);
    }
  }, [activeIds, onActiveNotesChange]);

  const setNoteActive = useCallback((noteId, active) => {
    if (active) {
      angklungAudio.startNote(noteId);
    } else {
      angklungAudio.stopNote(noteId);
    }
    setActiveIds((prev) => {
      const has = prev.has(noteId);
      if (active === has) return prev;
      const next = new Set(prev);
      if (active) next.add(noteId);
      else next.delete(noteId);
      return next;
    });
  }, []);

  const clearStrumTimers = useCallback(() => {
    strumTimersRef.current.forEach((t) => window.clearTimeout(t));
    strumTimersRef.current = [];
    setIsStrumming(false);
  }, []);

  const stopAll = useCallback(() => {
    clearStrumTimers();
    heldKeysRef.current.clear();
    pointerNotesRef.current.clear();
    chordHeldRef.current.clear();
    setActiveChordId(null);
    angklungAudio.stopAll();
    setActiveIds(new Set());
  }, [clearStrumTimers]);

  // Compute if a note should stay playing in hold mode (from any keyboard key, pointer, or chord button)
  const isNoteStillHeld = useCallback((noteId) => {
    for (const heldNote of heldKeysRef.current.values()) {
      if (heldNote === noteId) return true;
    }
    for (const pNote of pointerNotesRef.current.values()) {
      if (pNote === noteId) return true;
    }
    if (chordHeldRef.current.has(noteId)) return true;
    return false;
  }, []);

  const triggerNoteDown = useCallback(
    (noteId) => {
      angklungAudio.unlock();
      if (playModeRef.current === "toggle") {
        const currentlyActive = activeIdsRef.current.has(noteId);
        setNoteActive(noteId, !currentlyActive);
      } else {
        setNoteActive(noteId, true);
      }
    },
    [setNoteActive]
  );

  const triggerNoteUp = useCallback(
    (noteId) => {
      if (playModeRef.current === "hold") {
        if (!isNoteStillHeld(noteId)) {
          setNoteActive(noteId, false);
        }
      }
    },
    [isNoteStillHeld, setNoteActive]
  );

  // Keyboard handlers (true polyphony, ignores repeat & modifiers)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditableElement(e.target)) return;

      if (e.key === " " || e.key === "Escape") {
        if (e.key === " ") e.preventDefault();
        stopAll();
        return;
      }

      if (e.repeat) return;

      const normalized = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const noteId = KEY_TO_NOTE_ID[normalized];
      if (!noteId) return;

      if (!heldKeysRef.current.has(normalized)) {
        heldKeysRef.current.set(normalized, noteId);
        triggerNoteDown(noteId);
      }
    };

    const handleKeyUp = (e) => {
      const normalized = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const noteId = heldKeysRef.current.get(normalized);
      if (!noteId) return;

      heldKeysRef.current.delete(normalized);
      triggerNoteUp(noteId);
    };

    const handleBlur = () => {
      if (playModeRef.current === "hold") {
        stopAll();
      } else {
        heldKeysRef.current.clear();
        pointerNotesRef.current.clear();
        chordHeldRef.current.clear();
        setActiveChordId(null);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden && playModeRef.current === "hold") {
        stopAll();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [stopAll, triggerNoteDown, triggerNoteUp]);

  // Pointer drag / multi-touch tracking so sweeping across angklungs plays a smooth glissando
  useEffect(() => {
    const handlePointerMove = (e) => {
      if (playModeRef.current !== "hold") return;
      if (!pointerNotesRef.current.has(e.pointerId)) return;

      const el = document.elementFromPoint(e.clientX, e.clientY);
      const noteContainer = el ? el.closest("[data-note-id]") : null;
      const hoveredId = noteContainer
        ? noteContainer.getAttribute("data-note-id")
        : null;
      const prevId = pointerNotesRef.current.get(e.pointerId);

      if (hoveredId === prevId) return;

      if (hoveredId) {
        pointerNotesRef.current.set(e.pointerId, hoveredId);
        setNoteActive(hoveredId, true);
      } else {
        pointerNotesRef.current.delete(e.pointerId);
      }

      if (prevId && !isNoteStillHeld(prevId)) {
        setNoteActive(prevId, false);
      }
    };

    const handlePointerEnd = (e) => {
      const prevId = pointerNotesRef.current.get(e.pointerId);
      if (!prevId) return;
      pointerNotesRef.current.delete(e.pointerId);
      triggerNoteUp(prevId);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerEnd);
    window.addEventListener("pointercancel", handlePointerEnd);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerEnd);
      window.removeEventListener("pointercancel", handlePointerEnd);
    };
  }, [isNoteStillHeld, setNoteActive, triggerNoteUp]);

  // Stop sound on unmount (clean StrictMode safety without destroying buffers)
  useEffect(() => {
    return () => {
      clearStrumTimers();
      angklungAudio.stopAll();
    };
  }, [clearStrumTimers]);

  const handleInstrumentPointerDown = useCallback(
    (e, noteId) => {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") {
        return;
      }
      e.preventDefault();
      angklungAudio.unlock();

      if (playModeRef.current === "toggle") {
        triggerNoteDown(noteId);
        return;
      }

      pointerNotesRef.current.set(e.pointerId, noteId);
      setNoteActive(noteId, true);
    },
    [setNoteActive, triggerNoteDown]
  );

  const handleModeSwitch = (nextMode) => {
    if (nextMode === playMode) return;
    stopAll();
    setPlayMode(nextMode);
  };

  const handleVolumeChange = (e) => {
    const next = parseFloat(e.target.value);
    setVolume(next);
    angklungAudio.setVolume(next);
    if (next > 0 && muted) {
      setMuted(false);
      angklungAudio.setMuted(false);
    }
  };

  const handleMuteToggle = () => {
    const next = !muted;
    setMuted(next);
    angklungAudio.setMuted(next);
  };

  const handleChordDown = (chord) => {
    angklungAudio.unlock();
    clearStrumTimers();

    if (playMode === "toggle") {
      const allActive = chord.noteIds.every((id) => activeIds.has(id));
      chord.noteIds.forEach((id) => setNoteActive(id, !allActive));
      setActiveChordId(allActive ? null : chord.id);
      return;
    }

    setActiveChordId(chord.id);
    chord.noteIds.forEach((id) => {
      chordHeldRef.current.add(id);
      setNoteActive(id, true);
    });
  };

  const handleChordUp = (chord) => {
    if (playMode !== "hold") return;
    setActiveChordId((curr) => (curr === chord.id ? null : curr));
    chord.noteIds.forEach((id) => {
      chordHeldRef.current.delete(id);
      if (!isNoteStillHeld(id)) {
        setNoteActive(id, false);
      }
    });
  };

  const handleStrumScale = () => {
    if (isStrumming) {
      stopAll();
      return;
    }
    angklungAudio.unlock();
    stopAll();
    setIsStrumming(true);

    const stepMs = 240;
    const holdMs = 320;

    ANGKLUNG_NOTES.forEach((note, idx) => {
      const startTimer = window.setTimeout(() => {
        setNoteActive(note.id, true);
      }, idx * stepMs);

      const stopTimer = window.setTimeout(() => {
        if (!isNoteStillHeld(note.id)) {
          setNoteActive(note.id, false);
        }
        if (idx === ANGKLUNG_NOTES.length - 1) {
          setIsStrumming(false);
        }
      }, idx * stepMs + holdMs);

      strumTimersRef.current.push(startTimer, stopTimer);
    });
  };

  const activeCount = activeIds.size;

  return (
    <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pb-8 flex flex-col justify-center gap-5">
      {/* Control Toolbar */}
      <section
        aria-label="Instrument controls"
        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-stone-900/75 border border-amber-200/15 shadow-xl shadow-black/30 backdrop-blur-md"
      >
        <div className="flex flex-wrap items-center gap-3">
          {/* Play Mode */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] uppercase tracking-wider text-amber-200/55 font-semibold">
              Mode
            </span>
            <div
              className="inline-flex p-0.5 rounded-xl bg-stone-950/80 border border-amber-200/10"
              role="group"
              aria-label="Play mode"
            >
              <button
                type="button"
                onClick={() => handleModeSwitch("hold")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  playMode === "hold"
                    ? "bg-amber-500 text-stone-950 shadow-sm"
                    : "text-amber-100/70 hover:text-amber-50"
                }`}
              >
                Hold
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch("toggle")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  playMode === "toggle"
                    ? "bg-amber-500 text-stone-950 shadow-sm"
                    : "text-amber-100/70 hover:text-amber-50"
                }`}
                title="Click or press keys to toggle notes on/off so you can layer chords easily"
              >
                Latch
              </button>
            </div>
          </div>

          {/* Keycap Label Selector */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] uppercase tracking-wider text-amber-200/55 font-semibold">
              Keys
            </span>
            <div
              className="inline-flex p-0.5 rounded-xl bg-stone-950/80 border border-amber-200/10"
              role="group"
              aria-label="Keyboard label layout"
            >
              <button
                type="button"
                onClick={() => setKeyMapMode("primary")}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition-all ${
                  keyMapMode === "primary"
                    ? "bg-amber-400/20 text-amber-200 border border-amber-400/40"
                    : "text-amber-100/60 hover:text-amber-50 border border-transparent"
                }`}
              >
                1–0
              </button>
              <button
                type="button"
                onClick={() => setKeyMapMode("alt")}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition-all ${
                  keyMapMode === "alt"
                    ? "bg-amber-400/20 text-amber-200 border border-amber-400/40"
                    : "text-amber-100/60 hover:text-amber-50 border border-transparent"
                }`}
              >
                A–;
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Volume Control */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleMuteToggle}
              aria-label={muted ? "Unmute audio" : "Mute audio"}
              className="p-1.5 rounded-lg text-amber-200/80 hover:text-amber-100 hover:bg-stone-800/80 transition-colors"
            >
              {muted || volume === 0 ? (
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M23 9l-6 6M17 9l6 6" strokeLinecap="round" />
                </svg>
              ) : (
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" strokeLinecap="round" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" strokeLinecap="round" />
                </svg>
              )}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={muted ? 0 : volume}
              onChange={handleVolumeChange}
              aria-label="Master volume"
              className="volume-slider w-20 sm:w-24"
            />
          </div>

          {/* Strum Demo */}
          <button
            type="button"
            onClick={handleStrumScale}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
              isStrumming
                ? "bg-amber-500/25 border-amber-400/60 text-amber-100"
                : "bg-stone-800/80 border-amber-200/20 text-amber-100 hover:bg-stone-700/80 hover:border-amber-300/40"
            }`}
          >
            {isStrumming ? "Stop Demo" : "Test Scale"}
          </button>

          {/* Stop All */}
          <button
            type="button"
            onClick={stopAll}
            disabled={activeCount === 0 && !isStrumming}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
              activeCount > 0 || isStrumming
                ? "bg-rose-500/20 border-rose-400/50 text-rose-100 hover:bg-rose-500/30 cursor-pointer"
                : "bg-stone-900/40 border-stone-700/50 text-stone-500 cursor-not-allowed"
            }`}
          >
            <span>Stop</span>
            <kbd className="hidden sm:inline-block px-1 py-0.5 text-[10px] rounded bg-black/30 font-mono">
              Space
            </kbd>
          </button>
        </div>
      </section>

      {/* Bamboo Rack Stage */}
      <section
        aria-label="Angklung rack"
        className="relative rounded-3xl border border-amber-200/15 bg-gradient-to-b from-stone-900/85 via-[#211811]/90 to-[#16100b]/95 shadow-[0_28px_70px_rgba(0,0,0,0.6)] overflow-hidden"
      >
        {/* Warm overhead stage glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[80%] h-64 rounded-full bg-amber-500/10 blur-3xl"
        />

        {/* Rack scrollable area for small viewports */}
        <div className="relative overflow-x-auto px-4 sm:px-7 pt-10 pb-8 bamboo-scroll">
          <div className="relative min-w-[680px] mx-auto">
            {/* Upper wooden crossbar behind the instruments */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1 right-1 bottom-[6.2rem] h-2.5 rounded-full bg-gradient-to-b from-[#6e4728] via-[#4a2e18] to-[#2e1b0d] border-y border-amber-200/15 shadow-[0_4px_10px_rgba(0,0,0,0.55)]"
            />
            {/* Lower wooden rack stand */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-0 right-0 bottom-[2.65rem] h-4 rounded-full bg-gradient-to-b from-[#7c502b] via-[#533319] to-[#2d1a0c] border-t border-amber-200/20 shadow-[0_8px_18px_rgba(0,0,0,0.65)]"
            />

            {/* 10 graduated Angklungs */}
            <div className="relative z-10 flex items-end justify-between gap-1 sm:gap-2">
              {ANGKLUNG_NOTES.map((note) => (
                <AngklungInstrument
                  key={note.id}
                  note={note}
                  isActive={activeIds.has(note.id)}
                  keyMapMode={keyMapMode}
                  onPointerDown={handleInstrumentPointerDown}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Play Chords Together Bar */}
        <div className="relative border-t border-amber-200/10 bg-stone-950/60 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-amber-200/65">
            <span className="font-semibold text-amber-200/90">Chords</span>
            <span className="hidden md:inline">
              {playMode === "hold"
                ? "— hold a pad to ring notes together"
                : "— tap a pad to latch notes together"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {CHORD_PRESETS.map((chord) => {
              const isChordActive =
                activeChordId === chord.id ||
                chord.noteIds.every((id) => activeIds.has(id));

              return (
                <button
                  key={chord.id}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handleChordDown(chord);
                  }}
                  onPointerUp={() => handleChordUp(chord)}
                  onPointerLeave={() => handleChordUp(chord)}
                  onPointerCancel={() => handleChordUp(chord)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.repeat) {
                      e.preventDefault();
                      e.stopPropagation();
                      handleChordDown(chord);
                    }
                  }}
                  onKeyUp={(e) => {
                    if (e.key === "Enter") {
                      e.stopPropagation();
                      handleChordUp(chord);
                    }
                  }}
                  aria-pressed={isChordActive}
                  className={`select-none touch-none px-3 py-1.5 rounded-xl text-xs font-mono font-semibold border transition-all ${
                    isChordActive
                      ? "bg-gradient-to-b from-amber-300 to-amber-500 border-amber-100 text-stone-950 shadow-[0_0_16px_rgba(251,191,36,0.45)] translate-y-[1px]"
                      : "bg-stone-900/90 border-amber-200/20 text-amber-100/85 hover:bg-stone-800 hover:border-amber-300/45"
                  }`}
                >
                  {chord.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </main>
  );
};

export default AngklungStage;
