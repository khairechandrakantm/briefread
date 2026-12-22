import React, { useEffect, useRef } from "react";
import { FileText, X } from "lucide-react";
import type { Evidence, SourceEntry } from "@shared/schema";

interface SourceViewerProps {
  sources: SourceEntry[];
  activeEvidence: Evidence | null;
  onClearHighlight?: () => void;
}

export const SourceViewer: React.FC<SourceViewerProps> = ({
  sources,
  activeEvidence,
  onClearHighlight,
}) => {
  const markRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (activeEvidence && markRef.current) {
      markRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeEvidence]);

  if (sources.length === 0) {
    return (
      <div className="blueprint-card p-4 text-xs text-slate-500">
        Client source texts will appear here after analysis.
      </div>
    );
  }

  return (
    <aside className="blueprint-card p-4 lg:sticky lg:top-28 max-h-[75vh] overflow-y-auto">
      <div className="flex items-center justify-between gap-2 pb-2 mb-3 border-b border-slate-200">
        <div className="flex items-center gap-1.5">
          <FileText className="w-4 h-4 text-blueprint-indigo" aria-hidden="true" />
          <h3 className="mono-label text-blueprint-navy">Source Evidence</h3>
        </div>
        {activeEvidence && onClearHighlight && (
          <button
            type="button"
            onClick={onClearHighlight}
            className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800"
          >
            <X className="w-3 h-3" aria-hidden="true" />
            Clear
          </button>
        )}
      </div>

      {activeEvidence ? (
        <div className="mb-3 p-2 rounded bg-amber-50 border border-amber-200 text-[11px] text-amber-950 font-mono">
          Verified quote at chars {activeEvidence.startOffset}–{activeEvidence.endOffset}
          {activeEvidence.verifiedBySecondPass ? " · Audit passed" : ""}
        </div>
      ) : (
        <p className="text-[11px] text-slate-500 mb-3">
          Click any quote or brief line to highlight its exact source phrase below.
        </p>
      )}

      <div className="space-y-4">
        {sources.map((src) => {
          const isMatch =
            activeEvidence && activeEvidence.sourceId === src.sourceId;
          const start = isMatch ? activeEvidence!.startOffset : -1;
          const end = isMatch ? activeEvidence!.endOffset : -1;
          const validSlice =
            isMatch && start >= 0 && end > start && end <= src.text.length;

          return (
            <div key={src.sourceId}>
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                  {src.label}
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  {src.sourceId}
                </span>
              </div>
              <div className="p-3 rounded border border-slate-200 bg-slate-50/70 text-xs leading-relaxed text-slate-800 whitespace-pre-wrap break-words font-sans">
                {validSlice ? (
                  <>
                    {src.text.slice(0, start)}
                    <mark ref={markRef} className="evidence-highlight">
                      {src.text.slice(start, end)}
                    </mark>
                    {src.text.slice(end)}
                  </>
                ) : (
                  src.text
                )}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
