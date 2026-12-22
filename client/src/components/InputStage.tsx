import React from "react";
import { Sparkles, Loader2, ArrowRight, FileCode2 } from "lucide-react";
import { MAX_REQUEST_CHARS } from "@shared/schema";
import { SAMPLE_REQUESTS } from "../data/samples";

interface InputStageProps {
  rawRequest: string;
  onChange: (value: string) => void;
  onAnalyze: () => void;
  loading: boolean;
  error: string | null;
  hasExistingAnalysis: boolean;
  onJumpToAnalysis: () => void;
}

export const InputStage: React.FC<InputStageProps> = ({
  rawRequest,
  onChange,
  onAnalyze,
  loading,
  error,
  hasExistingAnalysis,
  onJumpToAnalysis,
}) => {
  const count = rawRequest.length;
  const overLimit = count > MAX_REQUEST_CHARS;
  const canSubmit = rawRequest.trim().length >= 3 && !overLimit && !loading;

  return (
    <section className="max-w-4xl mx-auto space-y-5">
      <div className="blueprint-card p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <span className="mono-label">Stage 01 · Raw Client Request</span>
            <h2 className="text-xl sm:text-2xl font-bold text-blueprint-navy mt-1">
              Paste what the client actually sent you
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Typos, slang, WhatsApp forwards, Hinglish, or Marathi mixed with English are welcome. VERONICA treats pasted text strictly as data.
            </p>
          </div>
          {hasExistingAnalysis && (
            <button
              type="button"
              onClick={onJumpToAnalysis}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blueprint-indigo hover:underline"
            >
              Return to current analysis
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Sample requests */}
        <div className="mb-4">
          <div className="mono-label mb-2">Try a sample request</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {SAMPLE_REQUESTS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                disabled={loading}
                onClick={() => onChange(sample.text)}
                className="text-left p-2.5 rounded-md border border-slate-300 bg-slate-50/70 hover:bg-indigo-50/70 hover:border-blueprint-indigo transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-blueprint-navy">
                    {sample.label}
                  </span>
                  <FileCode2 className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                </div>
                <span className="font-mono text-[10px] text-slate-500">
                  {sample.tag}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Textarea */}
        <div className="space-y-2">
          <label htmlFor="raw-request" className="sr-only">
            Raw client request
          </label>
          <textarea
            id="raw-request"
            rows={8}
            value={rawRequest}
            onChange={(e) => onChange(e.target.value)}
            maxLength={MAX_REQUEST_CHARS + 50}
            placeholder='Example: "Build a modern website quickly. Needs to look good on phones and maybe have booking later..."'
            className={`w-full rounded-md border p-3.5 text-sm leading-relaxed bg-white text-blueprint-navy placeholder:text-slate-400 resize-y ${
              overLimit ? "border-red-400 bg-red-50/30" : "border-slate-300"
            }`}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-500">
              Evidence-Lock runs automatically: every confirmed item must quote exact words from this text.
            </span>
            <span
              className={`font-mono ${
                overLimit
                  ? "text-red-700 font-semibold"
                  : count > MAX_REQUEST_CHARS * 0.9
                  ? "text-amber-700"
                  : "text-slate-500"
              }`}
            >
              {count.toLocaleString()} / {MAX_REQUEST_CHARS.toLocaleString()}
            </span>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-md border border-red-300 bg-red-50 text-xs text-red-900"
          >
            {error}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
          <span className="font-mono text-[11px] text-slate-500">
            Two-pass verification: Quote-Lock + AI entailment audit
          </span>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={onAnalyze}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-blueprint-indigo hover:bg-indigo-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold transition shadow-sm"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Analyzing &amp; Verifying Quotes...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                Analyze Request
              </>
            )}
          </button>
        </div>
      </div>

      {/* How Evidence-Lock works */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          {
            step: "01",
            title: "Extract & Classify",
            desc: "Splits deliverables, features, constraints, deadline, budget, users & platform on Clarity × Impact.",
          },
          {
            step: "02",
            title: "Evidence-Lock Audit",
            desc: "Checks every quote verbatim, computes offsets in code, then runs a second AI pass to confirm entailment.",
          },
          {
            step: "03",
            title: "Clarify & Handover",
            desc: "Asks max 5 prioritized questions per round, flags contradictions, and requires human approval.",
          },
        ].map((card) => (
          <div key={card.step} className="blueprint-card p-4">
            <span className="font-mono text-[10px] text-blueprint-indigo font-semibold">
              PROTOCOL {card.step}
            </span>
            <h3 className="text-sm font-semibold text-blueprint-navy mt-1">
              {card.title}
            </h3>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              {card.desc}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
};
