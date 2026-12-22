import { MAX_QUESTIONS_PER_ROUND } from "./schema.js";
import type {
  ClarifyingQuestion,
  Contradiction,
  EarsRequirement,
  ProjectItem,
  ReadinessReport,
} from "./schema.js";
import { isDisplayableAsConfirmed } from "./evidenceLock.js";

/**
 * Deterministically computes project readiness purely from classified items
 * and open contradictions — NEVER delegated to the AI.
 *
 * Rules:
 * - Ready: all Foundational items Confirmed (verified or user-edited) and NO open contradictions
 * - Not Ready: no Foundational items at all, OR any open MAJOR contradiction,
 *   OR most Foundational items are Missing (missing >= ceil(total / 2))
 * - Needs Clarification: Foundational items are Unclear, or a few are Missing,
 *   or minor contradictions remain open
 */
export function computeReadiness(
  items: ProjectItem[],
  contradictions: Contradiction[]
): ReadinessReport {
  const foundational = items.filter((i) => i.impact === "Foundational");
  const foundationalConfirmed = foundational.filter((i) =>
    isDisplayableAsConfirmed(i)
  ).length;
  const foundationalMissing = foundational.filter(
    (i) => i.clarity === "Missing"
  ).length;
  const foundationalUnclear =
    foundational.length - foundationalConfirmed - foundationalMissing;

  const flexibleOpen = items.filter(
    (i) => i.impact === "Flexible" && !isDisplayableAsConfirmed(i)
  ).length;
  const optionalOpen = items.filter(
    (i) => i.impact === "Optional" && !isDisplayableAsConfirmed(i)
  ).length;

  const openContradictions = contradictions.filter((c) => c.status === "open");
  const openMajorContradictions = openContradictions.filter(
    (c) => c.severity === "major"
  ).length;
  const openMinorContradictions = openContradictions.filter(
    (c) => c.severity === "minor"
  ).length;

  const reasons: string[] = [];

  if (foundational.length === 0) {
    return {
      level: "Not Ready",
      reasons: ["No foundational project items have been identified yet."],
      foundationalTotal: 0,
      foundationalConfirmed: 0,
      foundationalUnclear: 0,
      foundationalMissing: 0,
      flexibleOpen,
      optionalOpen,
      openMajorContradictions,
      openMinorContradictions,
    };
  }

  if (openMajorContradictions > 0) {
    reasons.push(
      `${openMajorContradictions} major contradiction${openMajorContradictions > 1 ? "s" : ""} must be resolved.`
    );
  }

  const mostMissingThreshold = Math.ceil(foundational.length / 2);
  const mostMissing =
    foundationalMissing > 0 && foundationalMissing >= mostMissingThreshold;

  if (mostMissing) {
    reasons.push(
      `Most foundational items are missing (${foundationalMissing} of ${foundational.length}).`
    );
  } else if (foundationalMissing > 0) {
    reasons.push(
      `${foundationalMissing} foundational item${foundationalMissing > 1 ? "s are" : " is"} missing.`
    );
  }

  if (foundationalUnclear > 0) {
    reasons.push(
      `${foundationalUnclear} foundational item${foundationalUnclear > 1 ? "s need" : " needs"} clarification.`
    );
  }

  if (openMinorContradictions > 0) {
    reasons.push(
      `${openMinorContradictions} minor contradiction${openMinorContradictions > 1 ? "s are" : " is"} still open.`
    );
  }

  let level: ReadinessReport["level"];
  if (openMajorContradictions > 0 || mostMissing) {
    level = "Not Ready";
  } else if (
    foundationalMissing > 0 ||
    foundationalUnclear > 0 ||
    openMinorContradictions > 0
  ) {
    level = "Needs Clarification";
  } else {
    level = "Ready";
    reasons.push(
      `All ${foundational.length} foundational items are confirmed with zero open contradictions.`
    );
    if (flexibleOpen > 0 || optionalOpen > 0) {
      reasons.push(
        `Non-blocking items remain open (${flexibleOpen} flexible, ${optionalOpen} optional).`
      );
    }
  }

  return {
    level,
    reasons,
    foundationalTotal: foundational.length,
    foundationalConfirmed,
    foundationalUnclear,
    foundationalMissing,
    flexibleOpen,
    optionalOpen,
    openMajorContradictions,
    openMinorContradictions,
  };
}

/**
 * Priority rank matching the required clarification order:
 * 1. Foundational Missing
 * 2. Foundational Unclear
 * 3. Flexible (Missing before Unclear)
 * 4. Optional (Missing before Unclear)
 */
export function questionPriorityRank(q: Pick<ClarifyingQuestion, "impact" | "clarity">): number {
  if (q.impact === "Foundational" && q.clarity === "Missing") return 1;
  if (q.impact === "Foundational" && q.clarity === "Unclear") return 2;
  if (q.impact === "Flexible" && q.clarity === "Missing") return 3;
  if (q.impact === "Flexible" && q.clarity === "Unclear") return 4;
  if (q.impact === "Optional" && q.clarity === "Missing") return 5;
  return 6;
}

/**
 * Sorts questions by required priority order and caps at MAX_QUESTIONS_PER_ROUND (5).
 */
export function prioritizeAndCapQuestions(
  questions: ClarifyingQuestion[],
  round: number,
  maxCount: number = MAX_QUESTIONS_PER_ROUND
): ClarifyingQuestion[] {
  const seen = new Set<string>();
  const deduped = questions.filter((q) => {
    const key = q.question.trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return deduped
    .sort((a, b) => questionPriorityRank(a) - questionPriorityRank(b))
    .slice(0, maxCount)
    .map((q) => ({ ...q, round }));
}

/**
 * Ensures EARS requirements are built ONLY from Confirmed items (never Unclear or Missing).
 */
export function filterEarsToConfirmedItems(
  ears: EarsRequirement[],
  items: ProjectItem[]
): EarsRequirement[] {
  const confirmedIds = new Set(
    items.filter((i) => isDisplayableAsConfirmed(i)).map((i) => i.id)
  );

  return ears.filter(
    (req) =>
      req.sourceItemIds.length > 0 &&
      req.sourceItemIds.every((id) => confirmedIds.has(id))
  );
}
