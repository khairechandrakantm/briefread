import type {
  AiCandidateItemSchema,
  ProjectItem,
  SourceEntry,
} from "./schema.js";
import type { z } from "zod";

type AiCandidateItem = z.infer<typeof AiCandidateItemSchema>;

export interface QuoteMatch {
  sourceId: string;
  quote: string;
  startOffset: number;
  endOffset: number;
}

/**
 * Normalizes a character for loose whitespace / curly-quote matching while
 * preserving exact 1-to-1 index mapping where possible.
 */
function normalizeQuotesAndDashes(ch: string): string {
  if (ch === "\u2018" || ch === "\u2019") return "'";
  if (ch === "\u201C" || ch === "\u201D") return '"';
  if (ch === "\u2013" || ch === "\u2014") return "-";
  return ch;
}

/**
 * Finds `quote` inside `sourceText` and returns exact character offsets in
 * `sourceText`. NEVER trusts offsets from the AI.
 *
 * Strategy:
 * 1. Exact substring match (preferred).
 * 2. Case-insensitive + smart-quote normalized match mapped back to exact
 *    source indices (collapsing consecutive whitespace runs to a single space
 *    while tracking original character start/end offsets).
 */
export function findQuoteInText(
  sourceText: string,
  rawQuote: string
): { startOffset: number; endOffset: number; exactQuote: string } | null {
  const quote = rawQuote.trim();
  if (!quote || !sourceText) return null;

  // 1. Direct exact match
  const directIdx = sourceText.indexOf(quote);
  if (directIdx !== -1) {
    return {
      startOffset: directIdx,
      endOffset: directIdx + quote.length,
      exactQuote: sourceText.slice(directIdx, directIdx + quote.length),
    };
  }

  // 2. Normalized whitespace + case-insensitive + curly-quote match with exact index map
  const normSourceChars: string[] = [];
  const normToOrigStart: number[] = [];
  const normToOrigEnd: number[] = [];

  let prevWasSpace = false;
  for (let i = 0; i < sourceText.length; i++) {
    const rawCh = sourceText[i];
    if (/\s/.test(rawCh)) {
      if (!prevWasSpace && normSourceChars.length > 0) {
        normSourceChars.push(" ");
        normToOrigStart.push(i);
        normToOrigEnd.push(i + 1);
      } else if (prevWasSpace && normToOrigEnd.length > 0) {
        normToOrigEnd[normToOrigEnd.length - 1] = i + 1;
      }
      prevWasSpace = true;
    } else {
      prevWasSpace = false;
      normSourceChars.push(normalizeQuotesAndDashes(rawCh).toLowerCase());
      normToOrigStart.push(i);
      normToOrigEnd.push(i + 1);
    }
  }
  const normSource = normSourceChars.join("");

  const normQuote = Array.from(quote.replace(/\s+/g, " ").trim())
    .map((ch) => normalizeQuotesAndDashes(ch).toLowerCase())
    .join("");

  if (!normQuote) return null;

  const matchIdx = normSource.indexOf(normQuote);
  if (matchIdx === -1) return null;

  const startOffset = normToOrigStart[matchIdx];
  const endOffset = normToOrigEnd[matchIdx + normQuote.length - 1];
  if (
    startOffset === undefined ||
    endOffset === undefined ||
    endOffset <= startOffset
  ) {
    return null;
  }

  return {
    startOffset,
    endOffset,
    exactQuote: sourceText.slice(startOffset, endOffset),
  };
}

/**
 * Verifies a quote against the preferred sourceId first, then searches all
 * other client sources as a fallback (in case the AI cited the wrong sourceId
 * for a real verbatim phrase).
 */
export function verifyQuoteAcrossSources(
  sources: SourceEntry[],
  quote: string | null | undefined,
  preferredSourceId?: string | null
): QuoteMatch | null {
  if (!quote || !quote.trim()) return null;

  const trimmed = quote.trim();
  // Reject trivial 1-character punctuation/whitespace quotes
  if (trimmed.length < 2) return null;

  if (preferredSourceId) {
    const preferred = sources.find((s) => s.sourceId === preferredSourceId);
    if (preferred) {
      const hit = findQuoteInText(preferred.text, trimmed);
      if (hit) {
        return {
          sourceId: preferred.sourceId,
          quote: hit.exactQuote,
          startOffset: hit.startOffset,
          endOffset: hit.endOffset,
        };
      }
    }
  }

  for (const source of sources) {
    if (source.sourceId === preferredSourceId) continue;
    const hit = findQuoteInText(source.text, trimmed);
    if (hit) {
      return {
        sourceId: source.sourceId,
        quote: hit.exactQuote,
        startOffset: hit.startOffset,
        endOffset: hit.endOffset,
      };
    }
  }

  return null;
}

export interface QuoteLockResult {
  items: ProjectItem[];
  confirmedProposed: number;
  verifiedVerbatim: number;
  downgradedMissingQuote: number;
}

/**
 * Deterministic Evidence-Lock Pass 1:
 * Every item labelled `Confirmed` by the AI MUST carry a quote that genuinely
 * exists in one of the client's source texts. Offsets are ALWAYS recomputed
 * here. Anything failing verification is downgraded to `Unclear`.
 */
export function applyVerbatimQuoteLock(
  candidates: AiCandidateItem[],
  sources: SourceEntry[]
): QuoteLockResult {
  let confirmedProposed = 0;
  let verifiedVerbatim = 0;
  let downgradedMissingQuote = 0;

  const items: ProjectItem[] = candidates.map((candidate) => {
    const baseItem: ProjectItem = {
      id: candidate.id,
      category: candidate.category,
      label: candidate.label.trim(),
      claim: candidate.claim.trim(),
      clarity: candidate.clarity,
      impact: candidate.impact,
      evidence: null,
      editedByUser: false,
      originalAiClaim: candidate.claim.trim(),
      originalAiClarity: candidate.clarity,
    };

    if (candidate.clarity === "Confirmed") {
      confirmedProposed += 1;
      const match = verifyQuoteAcrossSources(
        sources,
        candidate.evidenceQuote,
        candidate.evidenceSourceId
      );

      if (!match) {
        downgradedMissingQuote += 1;
        return {
          ...baseItem,
          clarity: "Unclear",
          evidence: null,
          downgradeReason:
            "Downgraded from Confirmed: cited quote was not found verbatim in client text.",
        };
      }

      verifiedVerbatim += 1;
      return {
        ...baseItem,
        clarity: "Confirmed",
        evidence: {
          sourceId: match.sourceId,
          quote: match.quote,
          startOffset: match.startOffset,
          endOffset: match.endOffset,
          verifiedVerbatim: true,
          verifiedBySecondPass: false,
        },
      };
    }

    // For Unclear items, optionally attach a verified source highlight if present
    if (candidate.clarity === "Unclear" && candidate.evidenceQuote) {
      const match = verifyQuoteAcrossSources(
        sources,
        candidate.evidenceQuote,
        candidate.evidenceSourceId
      );
      if (match) {
        return {
          ...baseItem,
          evidence: {
            sourceId: match.sourceId,
            quote: match.quote,
            startOffset: match.startOffset,
            endOffset: match.endOffset,
            verifiedVerbatim: true,
            verifiedBySecondPass: false,
          },
        };
      }
    }

    return baseItem;
  });

  return {
    items,
    confirmedProposed,
    verifiedVerbatim,
    downgradedMissingQuote,
  };
}

/**
 * Deterministic Evidence-Lock Pass 2 application:
 * Applies the results of the second AI entailment/support verification pass.
 * Any Confirmed item that is NOT explicitly marked `supported: true` is
 * downgraded to `Unclear`.
 */
export function applySecondPassVerification(
  items: ProjectItem[],
  results: Array<{ itemId: string; supported: boolean; reason: string }>
): { items: ProjectItem[]; downgradedUnsupported: number } {
  const byId = new Map(results.map((r) => [r.itemId, r]));
  let downgradedUnsupported = 0;

  const updated = items.map((item) => {
    if (item.clarity !== "Confirmed" || item.editedByUser) return item;

    const verdict = byId.get(item.id);
    if (!verdict) {
      downgradedUnsupported += 1;
      return {
        ...item,
        clarity: "Unclear" as const,
        evidence: item.evidence
          ? {
              ...item.evidence,
              verifiedBySecondPass: false,
              verificationNote: "Not confirmed by second verification pass.",
            }
          : null,
        downgradeReason:
          "Downgraded from Confirmed: second verification pass did not return a verdict for this claim.",
      };
    }

    if (!verdict.supported) {
      downgradedUnsupported += 1;
      return {
        ...item,
        clarity: "Unclear" as const,
        evidence: item.evidence
          ? {
              ...item.evidence,
              verifiedBySecondPass: false,
              verificationNote: verdict.reason,
            }
          : null,
        downgradeReason: `Downgraded from Confirmed: quote does not support claim (${verdict.reason})`,
      };
    }

    return {
      ...item,
      evidence: item.evidence
        ? {
            ...item.evidence,
            verifiedBySecondPass: true,
            verificationNote: verdict.reason,
          }
        : null,
    };
  });

  return { items: updated, downgradedUnsupported };
}

/**
 * Double-checks existing manual/imported items so nothing unverified can
 * masquerade as AI-Confirmed (user edits explicitly marked `editedByUser` are allowed).
 */
export function isDisplayableAsConfirmed(item: ProjectItem): boolean {
  if (item.clarity !== "Confirmed") return false;
  if (item.editedByUser) return true;
  return Boolean(
    item.evidence &&
      item.evidence.verifiedVerbatim &&
      item.evidence.verifiedBySecondPass
  );
}
