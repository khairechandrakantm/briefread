import React, { useState } from "react";
import {
  Radar,
  Loader2,
  Check,
  X,
  AlertCircle,
} from "lucide-react";
import {
  MAX_REQUEST_CHARS,
  type TripwireBatch,
} from "@shared/schema";
import { TripwireBadge } from "./StatusBadge";

interface TripwirePanelProps {
  approvedByHuman: boolean;
  history: TripwireBatch[];
  loading: boolean;
  error: string | null;
  onCheckMessage: (message: string) => Promise<void>;
  onDecide: (batchId: string, findingId: string, decision: "accepted" | "rejected") => void;
}

export const TripwirePanel: React.FC<TripwirePanelProps> = ({
  approvedByHuman,
  history,
  loading,
  error,
  onCheckMessage,
  onDecide,
}) => {
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 3 || loading) return;
    await onCheckMessage(message.trim());
    setMessage("");
  };

  return (
    <div className="no-print blueprint-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <Radar className="w-4 h-4 text-blueprint-indigo" aria-hidden="true" />
            <span className="mono-label text-blueprint-indigo">
              Scope-Creep Tripwire
            </span>
          </div>
          <h3 className="text-base font-bold text-blueprint-navy mt-1">
            Paste a follow-up client message to detect scope drift
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Labels each part as <strong>New Scope</strong>,{" "}
            <strong>Clarification</strong>, or <strong>Contradiction</strong>. Your brief only changes if you click Accept.
          </p>
        </div>
      </div>

      {!approvedByHuman && (
        <div className="p-3 rounded border border-amber-200 bg-amber-50 text-xs text-amber-900 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          Approve the brief first so the Tripwire compares new requests against a locked baseline.
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-2.5">
        <textarea
          rows={3}
          disabled={!approvedByHuman || loading}
          maxLength={MAX_REQUEST_CHARS}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder='Example: "Also add an admin dashboard with razorpay checkout and make it live by Friday instead of next month!"'
          className="w-full rounded border border-slate-300 p-3 text-xs bg-white disabled:bg-slate-100 disabled:cursor-not-allowed"
        />
        {error && (
          <div className="p-2.5 rounded border border-red-300 bg-red-50 text-xs text-red-900">
            {error}
          </div>
        )}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!approvedByHuman || message.trim().length < 3 || loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-blueprint-navy hover:bg-slate-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-semibold transition"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                Scanning Message...
              </>
            ) : (
              <>
                <Radar className="w-3.5 h-3.5" aria-hidden="true" />
                Check for Scope Creep
              </>
            )}
          </button>
        </div>
      </form>

      {history.length > 0 && (
        <div className="space-y-4 pt-3 border-t border-slate-200">
          {history.map((batch) => (
            <div key={batch.id} className="space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                <span>Checked {new Date(batch.createdAt).toLocaleString()}</span>
                <span>{batch.findings.length} finding(s)</span>
              </div>
              <div className="p-2.5 rounded bg-slate-50 border border-slate-200 text-xs text-slate-700 italic">
                &ldquo;{batch.clientMessage}&rdquo;
              </div>
              {batch.findings.map((f) => (
                <div
                  key={f.id}
                  className="p-3 rounded border border-slate-300 bg-white space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <TripwireBadge label={f.label} />
                      {!f.quoteVerified && (
                        <span className="font-mono text-[10px] text-amber-700">
                          (approximate excerpt)
                        </span>
                      )}
                    </div>
                    {f.decision === "pending" ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onDecide(batch.id, f.id, "accepted")}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold"
                        >
                          <Check className="w-3 h-3" aria-hidden="true" />
                          Accept into brief
                        </button>
                        <button
                          type="button"
                          onClick={() => onDecide(batch.id, f.id, "rejected")}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-medium"
                        >
                          <X className="w-3 h-3" aria-hidden="true" />
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span
                        className={`font-mono text-[11px] font-semibold uppercase ${
                          f.decision === "accepted"
                            ? "text-emerald-700"
                            : "text-slate-500"
                        }`}
                      >
                        {f.decision}
                      </span>
                    )}
                  </div>
                  <p className="font-medium text-blueprint-navy">
                    &ldquo;{f.excerpt}&rdquo;
                  </p>
                  <p className="text-slate-600">{f.explanation}</p>
                  {f.relatedBriefLine && (
                    <div className="text-[11px] text-slate-500">
                      Related brief line:{" "}
                      <span className="font-medium text-slate-700">
                        {f.relatedBriefLine}
                      </span>
                    </div>
                  )}
                  {f.suggestedChange && (
                    <div className="p-2 rounded bg-indigo-50/60 border border-indigo-200 text-[11px] text-indigo-950">
                      <strong>If accepted:</strong> {f.suggestedChange}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
