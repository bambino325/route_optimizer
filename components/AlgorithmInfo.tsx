
"use client";

import { useState } from "react";

type AlgorithmInfoProps = {
  title: string;
  description: string;
  details?: string;
};

export default function AlgorithmInfo({
  title,
  description,
  details,
}: AlgorithmInfoProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative inline-flex shrink-0">
      <button
        type="button"
        aria-label={`More information about ${title}`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex h-5 w-5 items-center justify-center rounded-full
                   border border-slate-600 text-xs font-semibold
                   text-slate-400 transition hover:border-blue-400
                   hover:text-blue-400"
      >
        i
      </button>

      {isOpen && (
        <>
          <button
            type="button"
            aria-label="Close information"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setIsOpen(false)}
          />

          <div
            className="absolute left-0 top-7 z-50 w-[min(18rem,calc(100vw-2rem))]
                       rounded-lg border border-slate-700 bg-slate-900
                       p-4 text-left shadow-xl"
          >
            <div className="mb-2 flex items-center justify-between gap-3">
              <h4 className="text-sm font-semibold text-white">
                {title}
              </h4>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close"
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <p className="text-sm leading-relaxed text-slate-300">
              {description}
            </p>

            {details && (
              <p className="mt-3 border-t border-slate-700 pt-3
                            text-xs leading-relaxed text-slate-400">
                {details}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
