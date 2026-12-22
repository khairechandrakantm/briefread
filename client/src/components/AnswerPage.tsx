import React, { useMemo, useState } from "react";
import {
  Compass,
  Copy,
  Check,
  Download,
  ShieldAlert,
  Upload,
} from "lucide-react";
import {
  CATEGORY_LABELS,
  MAX_ANSWER_CHARS,
  type ClientLinkPayload,
} from "@shared/schema";
import {
  decodeClientQuestionsPayload,
  downloadJsonPayload,
  encodeClientReplyLink,
} from "../lib/clientLink";
import { ImpactBadge } from "./StatusBadge";

export const AnswerPage: React.FC = () => {
  const [manualJsonError, setManualJsonError] = useState<string | null>(null);
  const [uploadedPayload, setUploadedPayload] = useState<ClientLinkPayload | null>(null);

  const hashResult = useMemo(() => {
    if (!window.location.hash) return null;
    return decodeClientQuestionsPayload(window.location.hash);
  }, []);

  const payload = uploadedPayload ?? hashResult?.payload ?? null;
  const loadError = uploadedPayload ? null : hashResult?.error ?? null;

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [replyBundle, setReplyBundle] = useState<{
    url: string;
    code: string;
    tooLong: boolean;
    payload: unknown;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const handleUploadQuestions = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const json = JSON.parse(await file.text());
      const { ClientLinkPayloadSchema } = await import("@shared/schema");
      const direct = ClientLinkPayloadSchema.safeParse(json);
      if (direct.success) {
        setUploadedPayload(direct.data);
        setManualJsonError(null);
      } else {
        setManualJsonError("That file is not a valid VERONICA questions JSON.");
      }
    } catch {
      setManualJsonError("Could not read JSON file.");
    }
    e.target.value = "";
  };

  const handleGenerateReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payload) return;
    const replyPayload = {
      v: 1 as const,
      kind: "reply" as const,
      projectTitle: payload.projectTitle,
      round: payload.round,
      repliedAt: new Date().toISOString(),
      answers: payload.questions.map((q) => ({
        id: q.id,
        question: q.question,
        answer: (answers[q.id] ?? "").trim(),
      })),
    };
    const encoded = encodeClientReplyLink(replyPayload);
    setReplyBundle({ ...encoded, payload: replyPayload });
  };

  const handleCopyCode = async () => {
    if (!replyBundle) return;
    await navigator.clipboard.writeText(
      replyBundle.tooLong ? JSON.stringify(replyBundle.payload) : `REPLY:${replyBundle.code}`
    );
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-slate-300 bg-white/95">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-blueprint-navy text-white flex items-center justify-center">
            <Compass className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-base font-bold text-blueprint-navy">
              VERONICA<span className="text-blueprint-indigo">:</span> Client Clarification Form
            </h1>
            <p className="font-mono text-[10px] text-slate-500">
              Clarify before create · Zero database · Direct reply link
            </p>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 space-y-5">
        <div className="p-3 rounded-md border border-amber-300 bg-amber-50 text-xs text-amber-950 flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
          <span>
            <strong>Privacy notice:</strong> Questions and replies are stored inside the link URL itself so no database is used. Anyone with the link can read its contents — do not share passwords, tokens, or confidential details.
          </span>
        </div>

        {!payload ? (
          <div className="blueprint-card p-6 text-center space-y-3">
            <h2 className="text-base font-bold text-blueprint-navy">
              {loadError ? "Could not open question link" : "No question link loaded"}
            </h2>
            <p className="text-xs text-slate-600">
              {loadError ??
                "Open the full link shared by your developer, or upload the questions JSON file below."}
            </p>
            <label className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-blueprint-navy">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Upload Questions JSON
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={handleUploadQuestions}
              />
            </label>
            {manualJsonError && (
              <p className="text-xs text-red-700">{manualJsonError}</p>
            )}
          </div>
        ) : (
          <form onSubmit={handleGenerateReply} className="space-y-4">
            <div className="blueprint-card p-5">
              <span className="mono-label">
                Project · Round {payload.round}
              </span>
              <h2 className="text-xl font-bold text-blueprint-navy mt-1">
                {payload.projectTitle}
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Please answer in your own words (English, Hinglish, or Marathi mix is totally fine). When done, copy your reply code back to your developer.
              </p>
            </div>

            {payload.questions.map((q, idx) => (
              <div key={q.id} className="blueprint-card p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-blueprint-indigo">
                      Q{idx + 1}
                    </span>
                    <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                      {CATEGORY_LABELS[q.category]}
                    </span>
                  </div>
                  <ImpactBadge impact={q.impact} />
                </div>
                <label
                  htmlFor={`client-q-${q.id}`}
                  className="block text-sm font-semibold text-blueprint-navy"
                >
                  {q.question}
                </label>
                {q.whyAsked && (
                  <p className="text-[11px] text-slate-500">{q.whyAsked}</p>
                )}
                {q.options && q.options.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {q.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: opt }))
                        }
                        className="text-[11px] px-2.5 py-1 rounded-full border border-slate-300 bg-slate-50 hover:bg-indigo-50 hover:border-blueprint-indigo"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}
                <textarea
                  id={`client-q-${q.id}`}
                  rows={2}
                  maxLength={MAX_ANSWER_CHARS}
                  value={answers[q.id] ?? ""}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                  }
                  placeholder="Write your answer..."
                  className="w-full rounded border border-slate-300 p-2.5 text-xs bg-white"
                />
              </div>
            ))}

            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-2.5 rounded-md bg-blueprint-indigo hover:bg-indigo-800 text-white text-sm font-semibold transition"
            >
              Generate Reply Code to Send Back
            </button>

            {replyBundle && (
              <div className="blueprint-card p-5 border-emerald-300 bg-emerald-50/40 space-y-3">
                <h3 className="text-sm font-bold text-emerald-900">
                  Reply ready — send this back to your developer
                </h3>
                {replyBundle.tooLong && (
                  <p className="text-xs text-amber-900">
                    Your reply is longer than 4,000 characters as a URL, so download the JSON file and send it instead.
                  </p>
                )}
                <textarea
                  readOnly
                  rows={3}
                  value={
                    replyBundle.tooLong
                      ? JSON.stringify(replyBundle.payload)
                      : `REPLY:${replyBundle.code}`
                  }
                  className="w-full font-mono text-[11px] p-2.5 rounded border border-emerald-300 bg-white"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        Copy Reply Code
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadJsonPayload(
                        `veronica-reply-r${payload.round}.json`,
                        replyBundle.payload
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded border border-slate-300 bg-white text-xs font-semibold text-blueprint-navy"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Download Reply JSON
                  </button>
                </div>
              </div>
            )}
          </form>
        )}
      </main>

      <footer className="border-t border-slate-200 py-4 text-center font-mono text-[11px] text-slate-500">
        Team Hexa Agents
      </footer>
    </div>
  );
};
