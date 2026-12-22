import React from "react";
import { Check } from "lucide-react";

const STAGES = [
  { id: 1, title: "Input", short: "01" },
  { id: 2, title: "Analyze", short: "02" },
  { id: 3, title: "Classify", short: "03" },
  { id: 4, title: "Clarify", short: "04" },
  { id: 5, title: "Re-analyze", short: "05" },
  { id: 6, title: "Readiness", short: "06" },
  { id: 7, title: "Handover", short: "07" },
];

interface StepIndicatorProps {
  currentStage: number;
  hasAnalysis: boolean;
  onSelectStage: (stage: number) => void;
}

export const StepIndicator: React.FC<StepIndicatorProps> = ({
  currentStage,
  hasAnalysis,
  onSelectStage,
}) => {
  return (
    <nav aria-label="Project workflow stages" className="no-print mb-6">
      <ol className="grid grid-cols-4 sm:grid-cols-7 gap-2">
        {STAGES.map((stage) => {
          const isCurrent = currentStage === stage.id;
          const isDone = stage.id < currentStage && (hasAnalysis || stage.id === 1);
          const isDisabled = stage.id > 1 && !hasAnalysis;

          return (
            <li key={stage.id}>
              <button
                type="button"
                disabled={isDisabled}
                onClick={() => onSelectStage(stage.id)}
                aria-current={isCurrent ? "step" : undefined}
                className={`w-full text-left px-2.5 py-2 rounded-md border transition flex flex-col gap-0.5 ${
                  isCurrent
                    ? "bg-blueprint-navy text-white border-blueprint-navy shadow-sm"
                    : isDone
                    ? "bg-white text-blueprint-navy border-emerald-300 hover:border-emerald-500"
                    : isDisabled
                    ? "bg-slate-100/80 text-slate-400 border-slate-200 cursor-not-allowed"
                    : "bg-white text-slate-700 border-slate-300 hover:border-blueprint-indigo"
                }`}
              >
                <span className="flex items-center justify-between">
                  <span
                    className={`font-mono text-[10px] ${
                      isCurrent ? "text-indigo-200" : "text-slate-400"
                    }`}
                  >
                    {stage.short}
                  </span>
                  {isDone && (
                    <Check
                      className="w-3 h-3 text-emerald-600"
                      aria-hidden="true"
                    />
                  )}
                </span>
                <span className="text-xs font-semibold truncate">
                  {stage.title}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
