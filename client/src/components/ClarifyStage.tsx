import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Copy,
  Check,
  Link2,
  Loader2,
  RefreshCw,
  AlertTriangle,
  Download,
  Upload,
  ShieldAlert,
} from "lucide-react";
import {
  CATEGORY_LABELS,
  MAX_ANSWER_CHARS,
  type ClarifyingQuestion,
  type Contradiction,
  type AnswerRoundHistory,
} from "@shared/schema";
import { ClarityBadge, ImpactBadge } from "./StatusBadge";
import {
  decodeClientReply,
  downloadJsonPayload,
  encodeClientQuestionsLink,
} from "../lib/clientLink";

interface ClarifyStageProps {
  stage: 4 | 5;
  projectTitle: string;
  round: number;
  questions: ClarifyingQuestion[];
  queuedCount: number;
  contradictions: Contradiction[];
  answerHistory: AnswerRoundHistory[];
  loading: boolean;
  error: string | null;
  onUpdateAnswer: (questionId: string, answer: string) => void;
  onReanalyze: () => void;
  onResolveContradiction: (id: string, note: string) => void;
  onSkipToReadiness: () => void;
}

export const ClarifyStage: React.FC<ClarifyStageProps> = ({
  stage,
  projectTitle,
  round,
  questions,
  queuedCount,
  contradictions,
  answerHistory,
  loading,
  error,
  onUpdateAnswer,
  onReanalyze,
  onResolveContradiction,
  onSkipToReadiness,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [showSharePanel, setShowSharePanel] = useState(false);
  const [replyInput, setReplyInput] = useState("");
  const [replyMsg, setReplyMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const answeredCount = questions.filter((q) => q.answer.trim().length > 0).length;
  const openContradictions = contradictions.filter((c) => c.status === "open");

  const shareBundle = useMemo(() => {
    if (questions.length === 0) return null;
    try {
      return encodeClientQuestionsLink({
        v: 1,
        kind: "questions",
        projectTitle,
        round: Math.max(1, round),
        createdAt: new Date().toISOString(),
        questions: questions.map((q) => ({
          id: q.id,
          category: q.category,
          impact: q.impact,
          question: q.question,
          whyAsked: q.whyAsked,
          options: q.options,
        })),
      });
    } catch {
      return null;
    }
  }, [questions, projectTitle, round]);

  const handleCopyLink = async () => {
    if (!shareBundle) return;
    await navigator.clipboard.writeText(shareBundle.url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleDownloadQuestionsJson = () => {
    downloadJsonPayload(`veronica-questions-r${round || 1}.json`, {
      v: 1,
      kind: "questions",
      projectTitle,
      round: Math.max(1, round),
      createdAt: new Date().toISOString(),
      questions: questions.map((q) => ({
        id: q.id,
        category: q.category,
        impact: q.impact,
        question: q.question,
        whyAsked: q.whyAsked,
        options: q.options,
      })),
    });
  };

  const applyReplyPayload = (raw: string) => {
    const res = decodeClientReply(raw);
    if (res.error || !res.payload) {
      setReplyMsg({ type: "err", text: res.error ?? "Invalid reply payload." });
      return;
    }
    let applied = 0;
    for (const ans of res.payload.answers) {
      const target =
        questions.find((q) => q.id === ans.id) ??
        questions.find(
          (q) => q.question.trim().toLowerCase() === ans.question.trim().toLowerCase()
        );
      if (target && ans.answer.trim()) {
        onUpdateAnswer(target.id, ans.answer.trim());
        applied += 1;
      }
    }
    if (applied === 0) {
      setReplyMsg({
        type: "err",
        text: "Decoded reply, but none of its question IDs matched the current round.",
      });
      return;
    }
    setReplyMsg({
      type: "ok",
      text: `Imported ${applied} client answer(s). Review them below, then click Re-analyze.`,
    });
    setReplyInput("");
  };

  const handleReplyFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    e.target.value = "";
    applyReplyPayload(text);
  };

  return (
    <section className="max-w-4xl mx-auto space-y-5">
      <div className="blueprint-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="mono-label">
              {stage === 4
                ? `Stage 04 · Clarify (Round ${Math.max(1, round)})`
                : `Stage 05 · Merge & Re-analyze (Round ${Math.max(1, round)})`}
            </span>
            <h2 className="text-xl font-bold text-blueprint-navy mt-1">
              Answer up to 5 highest-priority questions
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Ordered strictly: Foundational Missing → Foundational Unclear → Flexible → Optional.
              {queuedCount > 0 && (
                <span className="ml-1 font-medium text-indigo-800">
                  ({queuedCount} additional question{queuedCount > 1 ? "s" : ""} queued for next round.)
                </span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {questions.length > 0 && (
              <button
                type="button"
                onClick={() => setShowSharePanel((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-indigo-300 bg-indigo-50 text-blueprint-indigo hover:bg-indigo-100 text-xs font-semibold transition"
              >
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                Client Answer Link
              </button>
            )}
            <button
              type="button"
              onClick={onSkipToReadiness}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium"
            >
              Readiness Check
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* No-DB Client Answer Link Panel */}
      {showSharePanel && shareBundle && (
        <div className="blueprint-card p-5 space-y-4 border-indigo-300">
          <div className="flex items-start gap-2 p-3 rounded bg-amber-50 border border-amber-300 text-xs text-amber-950">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
            <div>
              <strong>Privacy warning:</strong> There is no database — questions are compressed directly inside the URL fragment (<code>/answer#data=...</code>). Anyone with this link can read its contents. Do not include passwords, API keys, or sensitive client data.
            </div>
          </div>

          <div className="space-y-2">
            <div className="mono-label">
              1. Send this link to your client ({shareBundle.length.toLocaleString()} chars)
            </div>
            {shareBundle.tooLong ? (
              <div className="p-3 rounded border border-red-300 bg-red-50 text-xs text-red-900 space-y-2">
                <p>
                  This link is longer than 4,000 characters and may be truncated by chat apps. Share the JSON file instead.
                </p>
                <button
                  type="button"
                  onClick={handleDownloadQuestionsJson}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white border border-red-300 text-red-900 font-semibold text-xs hover:bg-red-100"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Download Questions JSON
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <input
                  readOnly
                  value={shareBundle.url}
                  aria-label="Client answer link"
                  className="flex-1 min-w-[220px] font-mono text-[11px] px-3 py-2 rounded border border-slate-300 bg-slate-50 text-slate-700"
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-blueprint-indigo text-white text-xs font-semibold hover:bg-indigo-800"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copy Link
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadQuestionsJson}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  JSON
                </button>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-2">
            <div className="mono-label">
              2. Import your client&apos;s reply link, code, or JSON file
            </div>
            <div className="flex flex-wrap gap-2">
              <textarea
                rows={2}
                value={replyInput}
                onChange={(e) => setReplyInput(e.target.value)}
                placeholder="Paste reply link, code, or JSON sent back by your client..."
                className="flex-1 min-w-[220px] font-mono text-xs p-2.5 rounded border border-slate-300 bg-white"
              />
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => applyReplyPayload(replyInput)}
                  className="px-3 py-1.5 rounded bg-blueprint-navy text-white text-xs font-semibold hover:bg-slate-800"
                >
                  Import Reply
                </button>
                <label className="cursor-pointer inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50">
                  <Upload className="w-3 h-3" aria-hidden="true" />
                  JSON File
                  <input
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={handleReplyFile}
                  />
                </label>
              </div>
            </div>
            {replyMsg && (
              <p
                className={`text-xs ${
                  replyMsg.type === "ok" ? "text-emerald-800" : "text-red-700"
                }`}
              >
                {replyMsg.text}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Open contradictions */}
      {openContradictions.length > 0 && (
        <div className="blueprint-card p-5 border-red-300 bg-red-50/40 space-y-3">
          <div className="flex items-center gap-2 text-red-900">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <h3 className="text-sm font-bold">
              Open Contradictions ({openContradictions.length})
            </h3>
          </div>
          {openContradictions.map((c) => (
            <div
              key={c.id}
              className="p-3 rounded border border-red-200 bg-white space-y-2 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-blueprint-navy">
                  {c.summary}
                </span>
                <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-red-100 text-red-800 border border-red-300">
                  {c.severity}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-700">
                <div className="p-2 rounded bg-slate-50 border border-slate-200">
                  <span className="mono-label block">{c.sourceIdA}</span>
                  &ldquo;{c.quoteA}&rdquo;
                </div>
                <div className="p-2 rounded bg-slate-50 border border-slate-200">
                  <span className="mono-label block">{c.sourceIdB}</span>
                  &ldquo;{c.quoteB}&rdquo;
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    onResolveContradiction(
                      c.id,
                      "Resolved manually by user after clarification."
                    )
                  }
                  className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700"
                >
                  Mark Resolved
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Questions list */}
      {questions.length === 0 ? (
        <div className="blueprint-card p-8 text-center space-y-3">
          <p className="text-sm font-medium text-blueprint-navy">
            No open clarifying questions for this round.
          </p>
          <p className="text-xs text-slate-500">
            Proceed to Readiness Check to review the deterministic verdict and approve the brief.
          </p>
          <button
            type="button"
            onClick={onSkipToReadiness}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-blueprint-indigo text-white text-xs font-semibold"
          >
            Go to Readiness Check
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {questions.map((q, idx) => (
            <div key={q.id} className="blueprint-card p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-blueprint-indigo">
                    Q{idx + 1}
                  </span>
                  <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                    {CATEGORY_LABELS[q.category]}
                  </span>
                  {q.fromExpectationGap && (
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200">
                      From Expectation Gap
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <ImpactBadge impact={q.impact} />
                  <ClarityBadge clarity={q.clarity} />
                </div>
              </div>

              <label
                htmlFor={`q-${q.id}`}
                className="block text-sm font-semibold text-blueprint-navy"
              >
                {q.question}
              </label>
              <p className="text-[11px] text-slate-500">{q.whyAsked}</p>

              {q.options && q.options.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {q.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => onUpdateAnswer(q.id, opt)}
                      className="text-[11px] px-2.5 py-1 rounded-full border border-slate-300 bg-slate-50 hover:bg-indigo-50 hover:border-blueprint-indigo text-slate-700 transition"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}

              <textarea
                id={`q-${q.id}`}
                rows={2}
                maxLength={MAX_ANSWER_CHARS}
                value={q.answer}
                onChange={(e) => onUpdateAnswer(q.id, e.target.value)}
                placeholder="Type client's exact answer here (kept verbatim for Evidence-Lock)..."
                className="w-full rounded border border-slate-300 p-2.5 text-xs bg-white text-blueprint-navy"
              />
            </div>
          ))}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-3 rounded-md border border-red-300 bg-red-50 text-xs text-red-900"
        >
          {error}
        </div>
      )}

      {questions.length > 0 && (
        <div className="blueprint-card p-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-600">
            {answeredCount} of {questions.length} question(s) answered
          </span>
          <button
            type="button"
            disabled={answeredCount === 0 || loading}
            onClick={onReanalyze}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-blueprint-indigo hover:bg-indigo-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold transition"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Merging &amp; Re-verifying...
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                Re-analyze with Answers
              </>
            )}
          </button>
        </div>
      )}

      {answerHistory.length > 0 && (
        <details className="blueprint-card p-4">
          <summary className="cursor-pointer mono-label text-blueprint-navy">
            Previous Answer Rounds ({answerHistory.length})
          </summary>
          <div className="mt-3 space-y-3">
            {answerHistory.map((h) => (
              <div
                key={`${h.round}-${h.submittedAt}`}
                className="p-3 rounded bg-slate-50 border border-slate-200 space-y-1.5 text-xs"
              >
                <div className="font-mono text-[10px] text-slate-500">
                  Round {h.round} · {new Date(h.submittedAt).toLocaleString()}
                </div>
                {h.answers.map((a) => (
                  <div key={a.sourceId}>
                    <span className="font-medium text-slate-700">
                      {a.question}
                    </span>
                    <div className="text-blueprint-navy pl-2 border-l-2 border-indigo-300 mt-0.5">
                      {a.answer}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
};
