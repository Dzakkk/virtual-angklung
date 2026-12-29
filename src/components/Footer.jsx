import React from "react";

const Footer = () => {
  return (
    <footer className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-amber-200/55 border-t border-amber-200/10">
      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1">
        <span>
          <kbd className="px-1.5 py-0.5 rounded bg-stone-900 border border-amber-200/20 font-mono text-amber-200/85">
            1
          </kbd>
          –
          <kbd className="px-1.5 py-0.5 rounded bg-stone-900 border border-amber-200/20 font-mono text-amber-200/85">
            0
          </kbd>{" "}
          or{" "}
          <kbd className="px-1.5 py-0.5 rounded bg-stone-900 border border-amber-200/20 font-mono text-amber-200/85">
            A
          </kbd>
          –
          <kbd className="px-1.5 py-0.5 rounded bg-stone-900 border border-amber-200/20 font-mono text-amber-200/85">
            ;
          </kbd>{" "}
          to play
        </span>
        <span>Hold &amp; drag across bamboos to strum</span>
        <span>
          <kbd className="px-1.5 py-0.5 rounded bg-stone-900 border border-amber-200/20 font-mono text-amber-200/85">
            Space
          </kbd>{" "}
          to stop all
        </span>
      </div>
      <p className="text-amber-200/45">
        Traditional bamboo angklung · Web Audio polyphonic studio
      </p>
    </footer>
  );
};

export default Footer;
