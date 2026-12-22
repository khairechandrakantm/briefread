import React, { useState } from "react";
import {
  ArrowRight,
  HelpCircle,
  Lightbulb,
  Quote,
  ShieldCheck,
  AlertOctagon,
  Plus,
  Check,
} from "lucide-react";
import {
  CATEGORY_LABELS,
  ITEM_CATEGORIES,
  type Clarity,
  type Contradiction,
  type Evidence,
  type ExpectationGap,
  type Impact,
  type ItemCategory,
  type ProjectItem,
  type SourceEntry,
} from "@shared/schema";
import { ClarityBadge, EditedBadge, ImpactBadge } from "./StatusBadge";
import { SourceViewer } from "./SourceViewer";

interface AnalysisStageProps {
  stage: 2 | 3;
  items: ProjectItem[];
  sources: SourceEntry[];
  contradictions: Contradiction[];
  expectationGaps: ExpectationGap[];
  evidenceNotice: {
    confirmedProposed: number;
    verifiedVerbatim: number;
    downgradedMissingQuote: number;
    downgradedUnsupported: number;
    warning?: string;
  } | null;
  onUpdateItem: (
    itemId: string,
    updates: Partial<Pick<ProjectItem, "label" | "claim" | "clarity" | "impact">>
  ) => void;
  onAddItem: (item: {
    category: ItemCategory;
    label: string;
    claim: string;
    clarity: Clarity;
    impact: Impact;
  }) => void;
  onTurnGapIntoQuestion: (gap: ExpectationGap) => void;
  onNext: () => void;
}

export const AnalysisStage: React.FC<AnalysisStageProps> = ({
  stage,
  items,
  sources,
  contradictions,
  expectationGaps,
  evidenceNotice,
  onUpdateItem,
  onAddItem,
  onTurnGapIntoQuestion,
  onNext,
}) => {
  const [clarityFilter, setClarityFilter] = useState<Clarity | "ALL">("ALL");
  const [categoryFilter, setCategoryFilter] = useState<ItemCategory | "ALL">("ALL");
  const [activeEvidence, setActiveEvidence] = useState<Evidence | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newClaim, setNewClaim] = useState("");
  const [newCat, setNewCat] = useState<ItemCategory>("features");
  const [newClarity, setNewClarity] = useState<Clarity>("Confirmed");
  const [newImpact, setNewImpact] = useState<Impact>("Flexible");

  const filtered = items.filter((item) => {
    if (clarityFilter !== "ALL" && item.clarity !== clarityFilter) return false;
    if (categoryFilter !== "ALL" && item.category !== categoryFilter) return false;
    return true;
  });

  const confirmedCount = items.filter((i) => i.clarity === "Confirmed").length;
  const unclearCount = items.filter((i) => i.clarity === "Unclear").length;
  const missingCount = items.filter((i) => i.clarity === "Missing").length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim() || !newClaim.trim()) return;
    onAddItem({
      category: newCat,
      label: newLabel,
      claim: newClaim,
      clarity: newClarity,
      impact: newImpact,
    });
    setNewLabel("");
    setNewClaim("");
    setShowAdd(false);
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-8 space-y-5">
        {/* Header & Evidence stats */}
        <div className="blueprint-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="mono-label">
                {stage === 2
                  ? "Stage 02 · Extraction & Evidence-Lock"
                  : "Stage 03 · Clarity × Impact Classification"}
              </span>
              <h2 className="text-xl font-bold text-blueprint-navy mt-1">
                {stage === 2
                  ? "Extracted facts verified against client words"
                  : "Review & adjust Clarity and Impact axes"}
              </h2>
            </div>
            <button
              type="button"
              onClick={onNext}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-blueprint-indigo hover:bg-indigo-800 text-white text-xs font-semibold transition"
            >
              {stage === 2 ? "Continue to Classify" : "Clarifying Questions"}
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Metrics strip */}
          <div className="grid grid-cols-3 gap-2.5 mt-4">
            <div className="p-3 rounded border border-emerald-200 bg-emerald-50/70">
              <div className="mono-label text-emerald-800">Confirmed</div>
              <div className="text-2xl font-bold text-emerald-900 font-mono">
                {confirmedCount}
              </div>
            </div>
            <div className="p-3 rounded border border-amber-200 bg-amber-50/70">
              <div className="mono-label text-amber-900">Unclear</div>
              <div className="text-2xl font-bold text-amber-900 font-mono">
                {unclearCount}
              </div>
            </div>
            <div className="p-3 rounded border border-red-200 bg-red-50/70">
              <div className="mono-label text-red-800">Missing</div>
              <div className="text-2xl font-bold text-red-900 font-mono">
                {missingCount}
              </div>
            </div>
          </div>

          {evidenceNotice && (
            <div className="mt-3 p-3 rounded border border-indigo-200 bg-indigo-50/60 text-xs text-indigo-950 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-blueprint-indigo shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <span className="font-semibold">Evidence-Lock Report:</span>{" "}
                {evidenceNotice.verifiedVerbatim} quote(s) verified verbatim out of{" "}
                {evidenceNotice.confirmedProposed} AI-confirmed proposal(s).
                {(evidenceNotice.downgradedMissingQuote > 0 ||
                  evidenceNotice.downgradedUnsupported > 0) && (
                  <span className="ml-1 font-medium text-amber-900">
                    Downgraded to Unclear: {evidenceNotice.downgradedMissingQuote} missing quote(s),{" "}
                    {evidenceNotice.downgradedUnsupported} unsupported claim(s).
                  </span>
                )}
                {evidenceNotice.warning && (
                  <p className="mt-1 text-amber-900">{evidenceNotice.warning}</p>
                )}
              </div>
            </div>
          )}

          {contradictions.filter((c) => c.status === "open").length > 0 && (
            <div className="mt-3 p-3 rounded border border-red-300 bg-red-50 text-xs text-red-900 flex items-start gap-2">
              <AlertOctagon className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <strong>
                  {contradictions.filter((c) => c.status === "open").length} open
                  contradiction(s) detected.
                </strong>{" "}
                Review and resolve them in Clarify / Readiness before handover.
              </div>
            </div>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(["ALL", "Confirmed", "Unclear", "Missing"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setClarityFilter(c)}
                className={`px-2.5 py-1 rounded text-xs font-mono border transition ${
                  clarityFilter === c
                    ? "bg-blueprint-navy text-white border-blueprint-navy"
                    : "bg-white text-slate-700 border-slate-300 hover:border-blueprint-indigo"
                }`}
              >
                {c}
              </button>
            ))}
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as ItemCategory | "ALL")
              }
              className="px-2.5 py-1 rounded text-xs font-mono border border-slate-300 bg-white text-slate-700"
            >
              <option value="ALL">All categories</option>
              {ITEM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 text-blueprint-navy"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add item
          </button>
        </div>

        {showAdd && (
          <form onSubmit={handleAdd} className="blueprint-card p-4 space-y-3">
            <div className="mono-label">Add Manual Item (labelled Edited by user)</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value as ItemCategory)}
                className="border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-white"
              >
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
              <select
                value={newClarity}
                onChange={(e) => setNewClarity(e.target.value as Clarity)}
                className="border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="Confirmed">Confirmed</option>
                <option value="Unclear">Unclear</option>
                <option value="Missing">Missing</option>
              </select>
              <select
                value={newImpact}
                onChange={(e) => setNewImpact(e.target.value as Impact)}
                className="border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="Foundational">Foundational</option>
                <option value="Flexible">Flexible</option>
                <option value="Optional">Optional</option>
              </select>
            </div>
            <input
              type="text"
              placeholder="Item label (e.g., Hosting provider)"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              placeholder="Claim or requirement..."
              value={newClaim}
              onChange={(e) => setNewClaim(e.target.value)}
              className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="px-3 py-1.5 text-xs rounded border border-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 text-xs rounded bg-blueprint-indigo text-white font-semibold"
              >
                Save item
              </button>
            </div>
          </form>
        )}

        {/* Items list */}
        <div className="space-y-3">
          {filtered.length === 0 ? (
            <div className="blueprint-card p-6 text-center text-xs text-slate-500">
              No items match the current filter.
            </div>
          ) : (
            filtered.map((item) => (
              <div key={item.id} className="blueprint-card p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                      {CATEGORY_LABELS[item.category]}
                    </span>
                    <span className="text-sm font-semibold text-blueprint-navy">
                      {item.label}
                    </span>
                    {item.editedByUser && <EditedBadge />}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ClarityBadge clarity={item.clarity} />
                    <ImpactBadge impact={item.impact} />
                  </div>
                </div>

                <p className="text-sm text-slate-800">
                  {item.clarity === "Missing" ? (
                    <span className="italic text-slate-500">To be confirmed</span>
                  ) : (
                    item.claim
                  )}
                </p>

                {item.evidence && (
                  <button
                    type="button"
                    onClick={() => setActiveEvidence(item.evidence)}
                    className="w-full text-left flex items-start gap-2 p-2.5 rounded border border-indigo-200/80 bg-indigo-50/40 hover:bg-indigo-50 transition text-xs"
                  >
                    <Quote className="w-3.5 h-3.5 text-blueprint-indigo shrink-0 mt-0.5" aria-hidden="true" />
                    <span className="text-slate-700">
                      &ldquo;{item.evidence.quote}&rdquo;
                      <span className="ml-2 font-mono text-[10px] text-indigo-700">
                        [{item.evidence.sourceId} · chars {item.evidence.startOffset}–
                        {item.evidence.endOffset}]
                      </span>
                    </span>
                  </button>
                )}

                {item.downgradeReason && (
                  <div className="p-2 rounded bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                    {item.downgradeReason}
                  </div>
                )}

                {/* Inline controls for Stage 3 (or quick human override) */}
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono text-[10px] text-slate-400">
                    Human override:
                  </span>
                  <select
                    aria-label={`Clarity for ${item.label}`}
                    value={item.clarity}
                    onChange={(e) =>
                      onUpdateItem(item.id, {
                        clarity: e.target.value as Clarity,
                      })
                    }
                    className="border border-slate-300 rounded px-2 py-0.5 text-[11px] bg-white"
                  >
                    <option value="Confirmed">Confirmed</option>
                    <option value="Unclear">Unclear</option>
                    <option value="Missing">Missing</option>
                  </select>
                  <select
                    aria-label={`Impact for ${item.label}`}
                    value={item.impact}
                    onChange={(e) =>
                      onUpdateItem(item.id, {
                        impact: e.target.value as Impact,
                      })
                    }
                    className="border border-slate-300 rounded px-2 py-0.5 text-[11px] bg-white"
                  >
                    <option value="Foundational">Foundational</option>
                    <option value="Flexible">Flexible</option>
                    <option value="Optional">Optional</option>
                  </select>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Expectation Gap View */}
        <div className="blueprint-card p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <Lightbulb className="w-4 h-4 text-amber-600" aria-hidden="true" />
                <span className="mono-label text-amber-800">
                  Expectation Gap View · Illustrations Only (No Invented Prices)
                </span>
              </div>
              <h3 className="text-base font-bold text-blueprint-navy mt-1">
                Vague phrases can mean very different projects
              </h3>
            </div>
          </div>

          {expectationGaps.length === 0 ? (
            <p className="text-xs text-slate-500">
              No major vague terms flagged in this round.
            </p>
          ) : (
            <div className="space-y-4">
              {expectationGaps.map((gap) => (
                <div
                  key={gap.id}
                  className="p-3.5 rounded-md border border-slate-200 bg-slate-50/60 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-950 border border-amber-300">
                        &ldquo;{gap.vagueTerm}&rdquo;
                      </span>
                      <p className="text-xs text-slate-600 mt-1.5">
                        {gap.whyItMatters}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={gap.queuedAsQuestion}
                      onClick={() => onTurnGapIntoQuestion(gap)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium border transition ${
                        gap.queuedAsQuestion
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200 cursor-default"
                          : "bg-white text-blueprint-indigo border-indigo-300 hover:bg-indigo-50"
                      }`}
                    >
                      {gap.queuedAsQuestion ? (
                        <>
                          <Check className="w-3 h-3" aria-hidden="true" />
                          Added as Question
                        </>
                      ) : (
                        <>
                          <HelpCircle className="w-3 h-3" aria-hidden="true" />
                          Turn into client question
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {gap.readings.map((reading, i) => (
                      <div
                        key={i}
                        className="p-2.5 rounded border border-slate-200 bg-white space-y-1"
                      >
                        <div className="font-mono text-[10px] uppercase text-slate-400">
                          Illustration {i + 1}
                        </div>
                        <div className="text-xs font-semibold text-blueprint-navy">
                          {reading.label}
                        </div>
                        <p className="text-[11px] text-slate-600">
                          {reading.interpretation}
                        </p>
                        <p className="text-[11px] text-indigo-800 font-medium pt-1 border-t border-slate-100">
                          Scope: {reading.scopeImpact}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right sticky Source Viewer */}
      <div className="lg:col-span-4">
        <SourceViewer
          sources={sources}
          activeEvidence={activeEvidence}
          onClearHighlight={() => setActiveEvidence(null)}
        />
      </div>
    </section>
  );
};
