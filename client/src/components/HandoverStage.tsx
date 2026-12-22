import React, { useState } from "react";
import {
  Copy,
  Check,
  Printer,
  CheckSquare,
  Square,
  AlertTriangle,
  Pencil,
  ShieldCheck,
  Code2,
} from "lucide-react";
import {
  CATEGORY_LABELS,
  ITEM_CATEGORIES,
  type EarsRequirement,
  type Evidence,
  type ProjectItem,
  type ProjectState,
  type ReadinessReport,
} from "@shared/schema";
import {
  ClarityBadge,
  EditedBadge,
  ImpactBadge,
  ReadinessBadge,
} from "./StatusBadge";
import { SourceViewer } from "./SourceViewer";
import { TripwirePanel } from "./TripwirePanel";
import { generateMarkdownBrief } from "../lib/export";

interface HandoverStageProps {
  project: ProjectState;
  readiness: ReadinessReport;
  confirmedEars: EarsRequirement[];
  tripwireLoading: boolean;
  tripwireError: string | null;
  onUpdateItem: (
    itemId: string,
    updates: Partial<Pick<ProjectItem, "label" | "claim" | "clarity" | "impact">>
  ) => void;
  onUpdateBriefMeta: (patch: { projectTitle?: string; summary?: string }) => void;
  onApprove: () => void;
  onCheckTripwire: (message: string) => Promise<void>;
  onDecideTripwire: (
    batchId: string,
    findingId: string,
    decision: "accepted" | "rejected"
  ) => void;
}

export const HandoverStage: React.FC<HandoverStageProps> = ({
  project,
  readiness,
  confirmedEars,
  tripwireLoading,
  tripwireError,
  onUpdateItem,
  onUpdateBriefMeta,
  onApprove,
  onCheckTripwire,
  onDecideTripwire,
}) => {
  const [activeEvidence, setActiveEvidence] = useState<Evidence | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [copiedMd, setCopiedMd] = useState(false);

  const deliverables = project.items.filter(
    (i) => i.category === "deliverables"
  );
  const uncertainties = project.items.filter((i) => i.clarity !== "Confirmed");
  const openContradictions = project.contradictions.filter(
    (c) => c.status === "open"
  );

  const handleCopyMarkdown = async () => {
    const md = generateMarkdownBrief(project, readiness);
    await navigator.clipboard.writeText(md);
    setCopiedMd(true);
    setTimeout(() => setCopiedMd(false), 2000);
  };

  const handleStartEdit = (item: ProjectItem) => {
    setEditingItemId(item.id);
    setEditDraft(item.clarity === "Missing" ? "" : item.claim);
  };

  const handleSaveEdit = (item: ProjectItem) => {
    if (!editDraft.trim()) return;
    onUpdateItem(item.id, {
      claim: editDraft.trim(),
      clarity: item.clarity === "Missing" ? "Confirmed" : item.clarity,
    });
    setEditingItemId(null);
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-8 space-y-5">
        {/* Top Action / Title Card */}
        <div className="blueprint-card p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex-1 min-w-[220px]">
              <span className="mono-label">
                Stage 07 · Editable Handover Brief
              </span>
              <input
                aria-label="Project title"
                value={project.brief.projectTitle}
                onChange={(e) =>
                  onUpdateBriefMeta({ projectTitle: e.target.value })
                }
                className="block w-full text-2xl font-bold text-blueprint-navy bg-transparent border-b border-transparent hover:border-slate-300 focus:border-blueprint-indigo py-1 mt-1"
              />
            </div>
            <div className="flex flex-col items-end gap-2">
              <ReadinessBadge level={readiness.level} />
              {project.brief.approvedByHuman ? (
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                  <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                  Approved by human
                </span>
              ) : (
                <button
                  type="button"
                  onClick={onApprove}
                  className="no-print text-[11px] font-semibold text-white bg-emerald-700 hover:bg-emerald-800 px-2.5 py-1 rounded"
                >
                  Approve Brief
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="mono-label">Executive Summary</span>
              {project.brief.summaryEditedByUser && <EditedBadge />}
            </div>
            <textarea
              rows={2}
              aria-label="Project summary"
              value={project.brief.summary}
              onChange={(e) => onUpdateBriefMeta({ summary: e.target.value })}
              className="w-full rounded border border-slate-200 bg-slate-50/60 p-2.5 text-sm text-slate-800 focus:bg-white"
            />
          </div>

          <div className="no-print flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-blueprint-indigo hover:bg-indigo-800 text-white text-xs font-semibold transition"
            >
              {copiedMd ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  Markdown Copied!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Copy as Markdown
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-blueprint-navy text-xs font-semibold transition"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print / Save PDF
            </button>
          </div>
        </div>

        {/* Categorized Brief Items */}
        <div className="blueprint-card p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h3 className="text-sm font-bold text-blueprint-navy">
              Project Specification (click any line to highlight evidence)
            </h3>
          </div>

          {ITEM_CATEGORIES.map((cat) => {
            const catItems = project.items.filter((i) => i.category === cat);
            if (catItems.length === 0) return null;

            return (
              <div key={cat} className="space-y-2">
                <h4 className="mono-label text-blueprint-indigo">
                  {CATEGORY_LABELS[cat]}
                </h4>
                <div className="space-y-2">
                  {catItems.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => {
                        if (item.evidence) setActiveEvidence(item.evidence);
                      }}
                      className={`p-3 rounded-md border transition text-xs space-y-1.5 ${
                        item.evidence
                          ? "cursor-pointer hover:border-blueprint-indigo bg-white border-slate-200"
                          : "bg-slate-50/70 border-slate-200"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-blueprint-navy">
                            {item.label}
                          </span>
                          {item.editedByUser && <EditedBadge />}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <ClarityBadge clarity={item.clarity} />
                          <ImpactBadge impact={item.impact} />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleStartEdit(item);
                            }}
                            title="Edit brief line"
                            className="no-print p-1 rounded hover:bg-slate-100 text-slate-500"
                          >
                            <Pencil className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {editingItemId === item.id ? (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex flex-wrap gap-2 pt-1"
                        >
                          <input
                            autoFocus
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            placeholder="Enter confirmed specification..."
                            className="flex-1 min-w-[180px] border border-indigo-400 rounded px-2 py-1 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(item)}
                            className="px-2.5 py-1 rounded bg-blueprint-indigo text-white font-semibold"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingItemId(null)}
                            className="px-2.5 py-1 rounded border border-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <p className="text-sm text-slate-800">
                          {item.clarity === "Missing" ? (
                            <span className="italic text-slate-500">
                              To be confirmed
                            </span>
                          ) : (
                            item.claim
                          )}
                        </p>
                      )}

                      {item.evidence && (
                        <div className="text-[11px] font-mono text-indigo-800/90">
                          Source [{item.evidence.sourceId}]: &ldquo;
                          {item.evidence.quote}&rdquo;
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Deliverables Checklist */}
        <div className="blueprint-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-blueprint-navy">
            Deliverables Checklist
          </h3>
          {deliverables.length === 0 ? (
            <p className="text-xs text-slate-500">To be confirmed</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {deliverables.map((d) => (
                <li
                  key={d.id}
                  className="flex items-start gap-2 text-slate-800"
                >
                  {d.clarity === "Confirmed" ? (
                    <CheckSquare
                      className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <Square
                      className="w-4 h-4 text-slate-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    <strong>{d.label}:</strong>{" "}
                    {d.clarity === "Missing" ? "To be confirmed" : d.claim}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* EARS Requirements (Confirmed items ONLY) */}
        <div className="blueprint-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-blueprint-indigo" aria-hidden="true" />
            <h3 className="text-sm font-bold text-blueprint-navy">
              Requirements in EARS Syntax (Confirmed Items Only)
            </h3>
          </div>
          {confirmedEars.length === 0 ? (
            <p className="text-xs text-slate-500">
              No EARS requirements generated yet because no qualifying items are Confirmed with verified evidence.
            </p>
          ) : (
            <div className="space-y-2">
              {confirmedEars.map((req) => (
                <div
                  key={req.id}
                  className="p-3 rounded bg-slate-50 border border-slate-200 text-xs flex items-start gap-2.5"
                >
                  <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded bg-indigo-100 text-indigo-900 border border-indigo-200 shrink-0">
                    {req.pattern}
                  </span>
                  <span className="font-mono text-[12px] text-blueprint-navy leading-relaxed">
                    {req.statement}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Open Uncertainties */}
        <div className="blueprint-card p-5 space-y-3">
          <div className="flex items-center gap-2 text-amber-900">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <h3 className="text-sm font-bold">
              Open Uncertainties ({uncertainties.length + openContradictions.length})
            </h3>
          </div>
          {uncertainties.length === 0 && openContradictions.length === 0 ? (
            <p className="text-xs text-emerald-800">
              Zero open uncertainties or contradictions remain.
            </p>
          ) : (
            <ul className="space-y-2 text-xs">
              {uncertainties.map((u) => (
                <li
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded border border-slate-200 bg-slate-50/70"
                >
                  <span>
                    <strong className="text-blueprint-navy">{u.label}:</strong>{" "}
                    {u.clarity === "Missing" ? "To be confirmed" : u.claim}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <ClarityBadge clarity={u.clarity} />
                    <ImpactBadge impact={u.impact} />
                  </div>
                </li>
              ))}
              {openContradictions.map((c) => (
                <li
                  key={c.id}
                  className="p-2.5 rounded border border-red-200 bg-red-50 text-red-900"
                >
                  <strong>Contradiction ({c.severity}):</strong> {c.summary}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Scope-Creep Tripwire */}
        <TripwirePanel
          approvedByHuman={project.brief.approvedByHuman}
          history={project.tripwireHistory}
          loading={tripwireLoading}
          error={tripwireError}
          onCheckMessage={onCheckTripwire}
          onDecide={onDecideTripwire}
        />
      </div>

      {/* Right sticky Source Viewer */}
      <div className="no-print lg:col-span-4">
        <SourceViewer
          sources={project.sources}
          activeEvidence={activeEvidence}
          onClearHighlight={() => setActiveEvidence(null)}
        />
      </div>
    </section>
  );
};
