import {
  AiAnalysisResponseSchema,
  AiTripwireResponseSchema,
  AiVerificationResponseSchema,
  type AnalysisApiResponse,
  type ClarifyingQuestion,
  type Contradiction,
  type EarsRequirement,
  type ExpectationGap,
  type ProjectItem,
  type ReanalyzeRequest,
  type SourceEntry,
  type TripwireApiResponse,
  type TripwireFinding,
} from "../../../shared/schema.js";
import {
  applySecondPassVerification,
  applyVerbatimQuoteLock,
  findQuoteInText,
} from "../../../shared/evidenceLock.js";
import {
  computeReadiness,
  filterEarsToConfirmedItems,
  prioritizeAndCapQuestions,
} from "../../../shared/readiness.js";
import type { LLMProvider } from "../llm/gemini.js";
import {
  ANALYSIS_JSON_SCHEMA,
  ANALYZE_SYSTEM_PROMPT,
  buildAnalyzePrompt,
  buildReanalyzePrompt,
  buildTripwirePrompt,
  buildVerifyEvidencePrompt,
  TRIPWIRE_JSON_SCHEMA,
  TRIPWIRE_SYSTEM_PROMPT,
  VERIFICATION_JSON_SCHEMA,
  VERIFY_EVIDENCE_SYSTEM_PROMPT,
} from "../prompts.js";

function sanitizeContradictions(
  rawContradictions: Array<{
    id: string;
    summary: string;
    severity: "major" | "minor";
    relatedItemIds: string[];
    quoteA: string;
    sourceIdA: string;
    quoteB: string;
    sourceIdB: string;
  }>,
  sources: SourceEntry[]
): Contradiction[] {
  const sourceById = new Map(sources.map((s) => [s.sourceId, s]));
  return rawContradictions.map((c, idx) => {
    const srcA = sourceById.get(c.sourceIdA) ?? sources[0];
    const srcB = sourceById.get(c.sourceIdB) ?? sources[sources.length - 1];
    const matchA = srcA ? findQuoteInText(srcA.text, c.quoteA) : null;
    const matchB = srcB ? findQuoteInText(srcB.text, c.quoteB) : null;
    return {
      id: c.id || `contra-${idx + 1}`,
      summary: c.summary,
      severity: c.severity,
      relatedItemIds: c.relatedItemIds ?? [],
      quoteA: matchA ? matchA.exactQuote : c.quoteA,
      sourceIdA: srcA?.sourceId ?? c.sourceIdA,
      quoteB: matchB ? matchB.exactQuote : c.quoteB,
      sourceIdB: srcB?.sourceId ?? c.sourceIdB,
      status: "open" as const,
    };
  });
}

function sanitizeExpectationGaps(
  rawGaps: Array<{
    id: string;
    vagueTerm: string;
    sourceId?: string;
    whyItMatters: string;
    readings: Array<{ label: string; interpretation: string; scopeImpact: string }>;
  }>
): ExpectationGap[] {
  return rawGaps.map((g, idx) => ({
    id: g.id || `gap-${idx + 1}`,
    vagueTerm: g.vagueTerm,
    sourceId: g.sourceId || "original",
    whyItMatters: g.whyItMatters,
    readings: g.readings.slice(0, 3),
    isIllustration: true as const,
    queuedAsQuestion: false,
  }));
}

async function runAnalysisPipeline(
  llm: LLMProvider,
  sources: SourceEntry[],
  userPrompt: string,
  round: number,
  preservedUserItems: ProjectItem[] = [],
  existingContradictions: Contradiction[] = []
): Promise<AnalysisApiResponse> {
  // --- Pass 1: Extract / Re-analyze ---
  const aiResult = await llm.generateStructured({
    systemInstruction: ANALYZE_SYSTEM_PROMPT,
    userPrompt,
    jsonSchema: ANALYSIS_JSON_SCHEMA,
    zodSchema: AiAnalysisResponseSchema,
  });

  // --- Deterministic Quote-Lock (never trust AI offsets or fabricated quotes) ---
  const quoteLock = applyVerbatimQuoteLock(aiResult.items, sources);
  let lockedItems = quoteLock.items;

  // Preserve explicit user-edited items if AI dropped them
  const returnedIds = new Set(lockedItems.map((i) => i.id));
  for (const userItem of preservedUserItems) {
    if (userItem.editedByUser && !returnedIds.has(userItem.id)) {
      lockedItems.push(userItem);
    } else if (userItem.editedByUser && returnedIds.has(userItem.id)) {
      lockedItems = lockedItems.map((item) =>
        item.id === userItem.id ? userItem : item
      );
    }
  }

  // --- Pass 2: Second AI Verification (does the quote actually entail the claim?) ---
  let downgradedUnsupported = 0;
  let verificationWarning: string | undefined;

  const candidatesForSecondPass = lockedItems
    .filter((item) => item.clarity === "Confirmed" && !item.editedByUser && item.evidence)
    .map((item) => {
      const src = sources.find((s) => s.sourceId === item.evidence!.sourceId);
      return {
        id: item.id,
        category: item.category,
        label: item.label,
        claim: item.claim,
        quote: item.evidence!.quote,
        sourceText: src?.text ?? item.evidence!.quote,
      };
    });

  if (candidatesForSecondPass.length > 0) {
    try {
      const audit = await llm.generateStructured({
        systemInstruction: VERIFY_EVIDENCE_SYSTEM_PROMPT,
        userPrompt: buildVerifyEvidencePrompt(candidatesForSecondPass),
        jsonSchema: VERIFICATION_JSON_SCHEMA,
        zodSchema: AiVerificationResponseSchema,
        timeoutMs: 25_000,
        maxRetries: 1,
      });

      const pass2 = applySecondPassVerification(lockedItems, audit.results);
      lockedItems = pass2.items;
      downgradedUnsupported = pass2.downgradedUnsupported;
    } catch {
      // Fail CLOSED: unverified items MUST NEVER appear as Confirmed!
      const failedIds = new Set(candidatesForSecondPass.map((c) => c.id));
      lockedItems = lockedItems.map((item) => {
        if (!failedIds.has(item.id)) return item;
        downgradedUnsupported += 1;
        return {
          ...item,
          clarity: "Unclear" as const,
          downgradeReason:
            "Downgraded from Confirmed: second verification pass was temporarily unavailable, so claim could not be fully verified.",
        };
      });
      verificationWarning =
        "The second evidence verification pass could not complete. Affected claims were downgraded to Unclear for safety.";
    }
  }

  // Deduplicate contradictions (keep previously resolved ones)
  const freshContradictions = sanitizeContradictions(
    aiResult.contradictions,
    sources
  );
  const resolvedOld = existingContradictions.filter(
    (c) => c.status === "resolved"
  );
  const contradictions = [...freshContradictions, ...resolvedOld];

  // Filter EARS requirements strictly to Confirmed items
  const rawEars: EarsRequirement[] = aiResult.earsRequirements.map((e, idx) => ({
    id: e.id || `ears-${idx + 1}`,
    pattern: e.pattern,
    statement: e.statement,
    sourceItemIds: e.sourceItemIds,
    editedByUser: false,
  }));
  const earsRequirements = filterEarsToConfirmedItems(rawEars, lockedItems);

  // Prioritize and cap clarifying questions (max 5 per round)
  const rawQuestions: ClarifyingQuestion[] = aiResult.questions.map((q, idx) => ({
    id: q.id || `q-r${round}-${idx + 1}`,
    targetItemId: q.targetItemId ?? null,
    category: q.category,
    impact: q.impact,
    clarity: q.clarity,
    question: q.question,
    whyAsked: q.whyAsked,
    answer: "",
    options: q.options?.slice(0, 4),
    round,
    fromExpectationGap: false,
  }));
  const questions = prioritizeAndCapQuestions(rawQuestions, round);

  // Compute Readiness deterministically in code (NEVER from AI)
  const readiness = computeReadiness(lockedItems, contradictions);

  return {
    projectTitle: aiResult.projectTitle,
    summary: aiResult.summary,
    sources,
    items: lockedItems,
    contradictions,
    expectationGaps: sanitizeExpectationGaps(aiResult.expectationGaps),
    questions,
    earsRequirements,
    readiness,
    round,
    evidenceStats: {
      confirmedProposed: quoteLock.confirmedProposed,
      verifiedVerbatim: quoteLock.verifiedVerbatim,
      downgradedMissingQuote: quoteLock.downgradedMissingQuote,
      downgradedUnsupported,
    },
    verificationWarning,
  };
}

export async function analyzeInitialRequest(
  llm: LLMProvider,
  rawRequest: string
): Promise<AnalysisApiResponse> {
  const initialSource: SourceEntry = {
    sourceId: "original",
    label: "Original Client Request",
    text: rawRequest,
    round: 0,
  };

  return runAnalysisPipeline(
    llm,
    [initialSource],
    buildAnalyzePrompt(initialSource),
    1
  );
}

export async function reanalyzeWithAnswers(
  llm: LLMProvider,
  input: ReanalyzeRequest
): Promise<AnalysisApiResponse> {
  const newSources: SourceEntry[] = input.answers.map((a, idx) => ({
    sourceId: `answer-r${input.round}-${idx + 1}`,
    label: `Round ${input.round} Answer: ${a.question.slice(0, 48)}${a.question.length > 48 ? "..." : ""}`,
    text: a.answer,
    round: input.round,
  }));

  const mergedSources = [...input.sources, ...newSources];

  return runAnalysisPipeline(
    llm,
    mergedSources,
    buildReanalyzePrompt(mergedSources, input.existingItems, input.round + 1),
    input.round + 1,
    input.existingItems.filter((i) => i.editedByUser),
    input.existingContradictions
  );
}

export async function checkScopeTripwire(
  llm: LLMProvider,
  clientMessage: string,
  items: ProjectItem[],
  briefSummary: string
): Promise<TripwireApiResponse> {
  const aiResult = await llm.generateStructured({
    systemInstruction: TRIPWIRE_SYSTEM_PROMPT,
    userPrompt: buildTripwirePrompt(clientMessage, items, briefSummary),
    jsonSchema: TRIPWIRE_JSON_SCHEMA,
    zodSchema: AiTripwireResponseSchema,
  });

  const findings: TripwireFinding[] = aiResult.findings.map((f, idx) => {
    const match = findQuoteInText(clientMessage, f.excerpt);
    return {
      id: f.id || `tw-${idx + 1}`,
      excerpt: match ? match.exactQuote : f.excerpt,
      label: f.label,
      explanation: f.explanation,
      relatedItemId: f.relatedItemId ?? null,
      relatedBriefLine: f.relatedBriefLine ?? "",
      suggestedChange: f.suggestedChange ?? "",
      decision: "pending" as const,
      quoteVerified: Boolean(match),
    };
  });

  return { findings };
}
