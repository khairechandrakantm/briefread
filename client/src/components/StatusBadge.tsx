import React from "react";
import { CheckCircle2, AlertTriangle, XCircle, Layers, Pencil } from "lucide-react";
import type { Clarity, Impact, ReadinessLevel, TripwireLabel } from "@shared/schema";

export const ClarityBadge: React.FC<{ clarity: Clarity }> = ({ clarity }) => {
  if (clarity === "Confirmed") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-emerald-50 text-emerald-800 border border-emerald-300">
        <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
        Confirmed
      </span>
    );
  }
  if (clarity === "Unclear") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-amber-50 text-amber-900 border border-amber-300">
        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
        Unclear
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-red-50 text-red-800 border border-red-300">
      <XCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
      Missing
    </span>
  );
};

export const ImpactBadge: React.FC<{ impact: Impact }> = ({ impact }) => {
  const styles: Record<Impact, string> = {
    Foundational: "bg-indigo-50 text-indigo-900 border-indigo-300",
    Flexible: "bg-slate-100 text-slate-700 border-slate-300",
    Optional: "bg-white text-slate-500 border-slate-200",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono border ${styles[impact]}`}
    >
      <Layers className="w-3 h-3 shrink-0 opacity-70" aria-hidden="true" />
      {impact}
    </span>
  );
};

export const EditedBadge: React.FC = () => (
  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-sky-50 text-sky-800 border border-sky-200">
    <Pencil className="w-2.5 h-2.5" aria-hidden="true" />
    Edited by user
  </span>
);

export const ReadinessBadge: React.FC<{ level: ReadinessLevel }> = ({ level }) => {
  if (level === "Ready") {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-mono font-semibold bg-emerald-100 text-emerald-900 border border-emerald-400">
        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
        READY
      </span>
    );
  }
  if (level === "Needs Clarification") {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-mono font-semibold bg-amber-100 text-amber-900 border border-amber-400">
        <AlertTriangle className="w-4 h-4" aria-hidden="true" />
        NEEDS CLARIFICATION
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-mono font-semibold bg-red-100 text-red-900 border border-red-400">
      <XCircle className="w-4 h-4" aria-hidden="true" />
      NOT READY
    </span>
  );
};

export const TripwireBadge: React.FC<{ label: TripwireLabel }> = ({ label }) => {
  const styles: Record<TripwireLabel, string> = {
    "New Scope": "bg-amber-50 text-amber-900 border-amber-300",
    Clarification: "bg-emerald-50 text-emerald-800 border-emerald-300",
    Contradiction: "bg-red-50 text-red-800 border-red-300",
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-semibold border ${styles[label]}`}
    >
      {label}
    </span>
  );
};
