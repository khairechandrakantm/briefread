import React from "react";
import {
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  ShieldCheck,
  RotateCcw,
} from "lucide-react";
import type {
  Contradiction,
  ProjectItem,
  ReadinessReport,
} from "@shared/schema";
import { ClarityBadge, ImpactBadge, ReadinessBadge } from "./StatusBadge";

interface ReadinessStageProps {
  readiness: ReadinessReport;
  items: ProjectItem[];
  contradictions: Contradiction[];
  approvedByHuman: boolean;
  onApprove: () => void;
  onBackToClarify: () => void;
  onResolveContradiction: (id: string, note: string) => void;
  onReopenContradiction: (id: string) => void;
}

export const ReadinessStage: React.FC<ReadinessStageProps> = ({
  readiness,
  items,
  contradictions,
  approvedByHuman,
  onApprove,
  onBackToClarify,
  onResolveContradiction,
  onReopenContradiction,
}) => {
  const foundationalItems = items.filter((i) => i.impact === "Foundational");
  const openContradictions = contradictions.filter((c) => c.status === "open");

  return (
    <section className="max-w-4xl mx-auto space-y-5">
      <div className="blueprint-card p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="mono-label">
              Stage 06 · Deterministic Readiness Check
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-blueprint-navy mt-1">
              Computed in code — never guessed by AI
            </h2>
          </div>
          <ReadinessBadge level={readiness.level} />
        </div>

        <ul className="space-y-1.5 text-sm text-slate-700 list-disc list-inside bg-slate-50 border border-slate-200 rounded-md p-4">
          {readiness.reasons.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 rounded border border-slate-200 bg-white">
            <div className="mono-label">Foundational OK</div>
            <div className="text-xl font-bold font-mono text-emerald-800">
              {readiness.foundationalConfirmed}/{readiness.foundationalTotal}
            </div>
          </div>
          <div className="p-3 rounded border border-slate-200 bg-white">
            <div className="mono-label">Foundational Unclear</div>
            <div className="text-xl font-bold font-mono text-amber-800">
              {readiness.foundationalUnclear}
            </div>
          </div>
          <div className="p-3 rounded border border-slate-200 bg-white">
            <div className="mono-label">Foundational Missing</div>
            <div className="text-xl font-bold font-mono text-red-800">
              {readiness.foundationalMissing}
            </div>
          </div>
          <div className="p-3 rounded border border-slate-200 bg-white">
            <div className="mono-label">Open Contradictions</div>
            <div className="text-xl font-bold font-mono text-blueprint-navy">
              {readiness.openMajorContradictions + readiness.openMinorContradictions}
            </div>
          </div>
        </div>
      </div>

      {/* Foundational breakdown */}
      <div className="blueprint-card p-5 space-y-3">
        <div className="mono-label text-blueprint-navy">
          Foundational Checklist ({foundationalItems.length})
        </div>
        <div className="divide-y divide-slate-200">
          {foundationalItems.map((item) => (
            <div
              key={item.id}
              className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div>
                <span className="font-semibold text-blueprint-navy">
                  {item.label}:
                </span>{" "}
                <span className="text-slate-700">
                  {item.clarity === "Missing" ? (
                    <em className="text-slate-500">To be confirmed</em>
                  ) : (
                    item.claim
                  )}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <ClarityBadge clarity={item.clarity} />
                <ImpactBadge impact={item.impact} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Contradictions */}
      {contradictions.length > 0 && (
        <div className="blueprint-card p-5 space-y-3">
          <div className="mono-label text-blueprint-navy">
            Contradictions Log ({openContradictions.length} open)
          </div>
          <div className="space-y-2.5">
            {contradictions.map((c) => (
              <div
                key={c.id}
                className={`p-3 rounded border text-xs space-y-2 ${
                  c.status === "open"
                    ? "border-red-300 bg-red-50/40"
                    : "border-emerald-200 bg-emerald-50/30"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-blueprint-navy">
                    {c.summary}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded border border-slate-300 bg-white">
                      {c.severity} · {c.status}
                    </span>
                    {c.status === "open" ? (
                      <button
                        type="button"
                        onClick={() =>
                          onResolveContradiction(c.id, "Resolved by human review")
                        }
                        className="px-2 py-0.5 rounded bg-white border border-slate-300 hover:bg-slate-50 text-[11px] font-medium"
                      >
                        Resolve
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onReopenContradiction(c.id)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-300 text-[11px]"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        Reopen
                      </button>
                    )}
                  </div>
                </div>
                <div className="text-[11px] text-slate-600">
                  &ldquo;{c.quoteA}&rdquo; <span className="font-mono">({c.sourceIdA})</span> vs &ldquo;{c.quoteB}&rdquo; <span className="font-mono">({c.sourceIdB})</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Explicit Human Approval Gate */}
      <div className="blueprint-card p-5 border-indigo-300 bg-indigo-50/40 space-y-3">
        <div className="flex items-start gap-2.5">
          {readiness.level === "Ready" ? (
            <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <div className="text-xs text-slate-700 leading-relaxed">
            <strong className="text-blueprint-navy block text-sm">
              Human Approval Gate
            </strong>
            AI recommends, humans decide.{" "}
            {readiness.level === "Ready"
              ? "All foundational requirements are confirmed. Click Approve to proceed to handover and unlock the Scope-Creep Tripwire."
              : "This project is NOT yet Ready. You can go back to clarify open gaps, or explicitly approve the brief as-is with open uncertainties listed."}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-indigo-200/60">
          <button
            type="button"
            onClick={onBackToClarify}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to Clarify
          </button>

          <button
            type="button"
            onClick={onApprove}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition shadow-sm"
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            {approvedByHuman
              ? "View Approved Brief"
              : readiness.level === "Ready"
              ? "Approve Brief & Handover"
              : "Approve Anyway (With Open Gaps)"}
          </button>
        </div>
      </div>
    </section>
  );
};
