import { describe, it, expect } from "vitest";
import {
  computeReadiness,
  filterEarsToConfirmedItems,
  prioritizeAndCapQuestions,
} from "../shared/readiness.js";
import type {
  ClarifyingQuestion,
  Contradiction,
  ProjectItem,
} from "../shared/schema.js";

function makeItem(overrides: Partial<ProjectItem>): ProjectItem {
  const clarity = overrides.clarity ?? "Confirmed";
  return {
    id: overrides.id ?? `item-${Math.random().toString(36).slice(2, 6)}`,
    category: overrides.category ?? "deliverables",
    label: overrides.label ?? "Test Item",
    claim: overrides.claim ?? "Test claim",
    clarity,
    impact: overrides.impact ?? "Foundational",
    evidence:
      clarity === "Confirmed" && !overrides.editedByUser
        ? {
            sourceId: "original",
            quote: "test quote",
            startOffset: 0,
            endOffset: 10,
            verifiedVerbatim: true,
            verifiedBySecondPass: true,
          }
        : null,
    editedByUser: overrides.editedByUser ?? false,
  };
}

describe("Readiness computation & prioritization", () => {
  it("returns Ready when all Foundational items are confirmed and no open contradictions", () => {
    const items = [
      makeItem({ id: "d1", category: "deliverables", clarity: "Confirmed", impact: "Foundational" }),
      makeItem({ id: "u1", category: "users", clarity: "Confirmed", impact: "Foundational" }),
      makeItem({ id: "p1", category: "platform", clarity: "Confirmed", impact: "Foundational" }),
      makeItem({ id: "opt1", category: "features", clarity: "Missing", impact: "Optional" }),
    ];

    const report = computeReadiness(items, []);
    expect(report.level).toBe("Ready");
    expect(report.foundationalConfirmed).toBe(3);
    expect(report.optionalOpen).toBe(1);
  });

  it("returns Needs Clarification when Foundational items are Unclear or a few are Missing", () => {
    const items = [
      makeItem({ id: "d1", clarity: "Confirmed", impact: "Foundational" }),
      makeItem({ id: "u1", clarity: "Confirmed", impact: "Foundational" }),
      makeItem({ id: "p1", clarity: "Confirmed", impact: "Foundational" }),
      makeItem({ id: "dead1", clarity: "Unclear", impact: "Foundational" }),
      makeItem({ id: "bud1", clarity: "Missing", impact: "Foundational" }),
    ];

    const report = computeReadiness(items, []);
    expect(report.level).toBe("Needs Clarification");
    expect(report.foundationalUnclear).toBe(1);
    expect(report.foundationalMissing).toBe(1);
  });

  it("returns Not Ready when most Foundational items are Missing (e.g. 'Build a modern website quickly')", () => {
    const items = [
      makeItem({ id: "d1", clarity: "Confirmed", impact: "Foundational" }),
      makeItem({ id: "dead1", clarity: "Unclear", impact: "Foundational" }),
      makeItem({ id: "bud1", clarity: "Missing", impact: "Foundational" }),
      makeItem({ id: "u1", clarity: "Missing", impact: "Foundational" }),
      makeItem({ id: "p1", clarity: "Missing", impact: "Foundational" }),
    ];

    const report = computeReadiness(items, []);
    expect(report.level).toBe("Not Ready");
    expect(report.foundationalMissing).toBe(3);
  });

  it("flags contradicting answers ('1 page' then '5 pages with cart') as Not Ready", () => {
    const items = [
      makeItem({ id: "d1", clarity: "Confirmed", impact: "Foundational" }),
      makeItem({ id: "u1", clarity: "Confirmed", impact: "Foundational" }),
      makeItem({ id: "p1", clarity: "Confirmed", impact: "Foundational" }),
    ];
    const contradictions: Contradiction[] = [
      {
        id: "c1",
        summary: "Scope changed from 1 page to 5 pages with shopping cart.",
        severity: "major",
        relatedItemIds: ["d1"],
        quoteA: "1 page",
        sourceIdA: "original",
        quoteB: "5 pages with cart",
        sourceIdB: "answer-r1-1",
        status: "open",
      },
    ];

    const report = computeReadiness(items, contradictions);
    expect(report.level).toBe("Not Ready");
    expect(report.openMajorContradictions).toBe(1);

    // Resolving the contradiction transitions back to Ready
    contradictions[0].status = "resolved";
    const resolvedReport = computeReadiness(items, contradictions);
    expect(resolvedReport.level).toBe("Ready");
  });

  it("does NOT count unverified Confirmed items toward Ready", () => {
    const items: ProjectItem[] = [
      {
        id: "d1",
        category: "deliverables",
        label: "Site",
        claim: "Website",
        clarity: "Confirmed",
        impact: "Foundational",
        evidence: {
          sourceId: "original",
          quote: "website",
          startOffset: 0,
          endOffset: 7,
          verifiedVerbatim: true,
          verifiedBySecondPass: false, // Failed pass 2!
        },
        editedByUser: false,
      },
    ];

    const report = computeReadiness(items, []);
    expect(report.level).toBe("Needs Clarification");
    expect(report.foundationalConfirmed).toBe(0);
    expect(report.foundationalUnclear).toBe(1);
  });

  it("sorts questions Foundational Missing -> Foundational Unclear -> Flexible -> Optional and caps at 5", () => {
    const questions: ClarifyingQuestion[] = [
      {
        id: "q-opt",
        targetItemId: null,
        category: "features",
        impact: "Optional",
        clarity: "Missing",
        question: "Optional question?",
        whyAsked: "Nice to have",
        answer: "",
        round: 1,
        fromExpectationGap: false,
      },
      {
        id: "q-flex-u",
        targetItemId: null,
        category: "constraints",
        impact: "Flexible",
        clarity: "Unclear",
        question: "Flexible unclear?",
        whyAsked: "Style",
        answer: "",
        round: 1,
        fromExpectationGap: false,
      },
      {
        id: "q-found-u",
        targetItemId: null,
        category: "deadline",
        impact: "Foundational",
        clarity: "Unclear",
        question: "What does ASAP mean?",
        whyAsked: "Deadline",
        answer: "",
        round: 1,
        fromExpectationGap: false,
      },
      {
        id: "q-found-m1",
        targetItemId: null,
        category: "budget",
        impact: "Foundational",
        clarity: "Missing",
        question: "What is your budget range?",
        whyAsked: "Budget",
        answer: "",
        round: 1,
        fromExpectationGap: false,
      },
      {
        id: "q-found-m2",
        targetItemId: null,
        category: "users",
        impact: "Foundational",
        clarity: "Missing",
        question: "Who are the target users?",
        whyAsked: "Users",
        answer: "",
        round: 1,
        fromExpectationGap: false,
      },
      {
        id: "q-flex-m",
        targetItemId: null,
        category: "features",
        impact: "Flexible",
        clarity: "Missing",
        question: "Do you need analytics?",
        whyAsked: "Tracking",
        answer: "",
        round: 1,
        fromExpectationGap: false,
      },
    ];

    const sorted = prioritizeAndCapQuestions(questions, 1);
    expect(sorted).toHaveLength(5);
    expect(sorted.map((q) => q.id)).toEqual([
      "q-found-m1",
      "q-found-m2",
      "q-found-u",
      "q-flex-m",
      "q-flex-u",
    ]);
  });

  it("filters EARS requirements strictly to Confirmed verified items", () => {
    const items = [
      makeItem({ id: "c1", clarity: "Confirmed" }),
      makeItem({ id: "u1", clarity: "Unclear" }),
      makeItem({ id: "m1", clarity: "Missing" }),
    ];

    const ears = filterEarsToConfirmedItems(
      [
        {
          id: "e1",
          pattern: "WHEN",
          statement: "WHEN a user submits the form, the system SHALL save the inquiry.",
          sourceItemIds: ["c1"],
          editedByUser: false,
        },
        {
          id: "e2",
          pattern: "UBIQUITOUS",
          statement: "The system SHALL load in under 1 second.",
          sourceItemIds: ["u1"],
          editedByUser: false,
        },
        {
          id: "e3",
          pattern: "IF-THEN",
          statement: "IF payment fails, THEN the system SHALL notify the user.",
          sourceItemIds: ["c1", "m1"],
          editedByUser: false,
        },
      ],
      items
    );

    expect(ears).toHaveLength(1);
    expect(ears[0].id).toBe("e1");
  });
});
