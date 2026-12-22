import { z } from "zod";

export const MAX_REQUEST_CHARS = 8000;
export const MAX_ANSWER_CHARS = 2000;
export const MAX_QUESTIONS_PER_ROUND = 5;

export const ItemCategorySchema = z.enum([
  "deliverables",
  "features",
  "constraints",
  "deadline",
  "budget",
  "users",
  "platform",
]);
export type ItemCategory = z.infer<typeof ItemCategorySchema>;

export const ClaritySchema = z.enum(["Confirmed", "Unclear", "Missing"]);
export type Clarity = z.infer<typeof ClaritySchema>;

export const ImpactSchema = z.enum(["Foundational", "Flexible", "Optional"]);
export type Impact = z.infer<typeof ImpactSchema>;

export const SourceEntrySchema = z.object({
  sourceId: z.string().min(1).max(64),
  label: z.string().min(1).max(120),
  text: z.string().min(1).max(MAX_REQUEST_CHARS),
  round: z.number().int().min(0),
});
export type SourceEntry = z.infer<typeof SourceEntrySchema>;

export const EvidenceSchema = z.object({
  sourceId: z.string().min(1),
  quote: z.string().min(1),
  startOffset: z.number().int().min(0),
  endOffset: z.number().int().min(0),
  verifiedVerbatim: z.boolean(),
  verifiedBySecondPass: z.boolean(),
  verificationNote: z.string().optional(),
});
export type Evidence = z.infer<typeof EvidenceSchema>;

export const ProjectItemSchema = z.object({
  id: z.string().min(1).max(64),
  category: ItemCategorySchema,
  label: z.string().min(1).max(160),
  claim: z.string().min(1).max(500),
  clarity: ClaritySchema,
  impact: ImpactSchema,
  evidence: EvidenceSchema.nullable().default(null),
  downgradeReason: z.string().optional(),
  editedByUser: z.boolean().default(false),
  originalAiClaim: z.string().optional(),
  originalAiClarity: ClaritySchema.optional(),
});
export type ProjectItem = z.infer<typeof ProjectItemSchema>;

export const ContradictionSeveritySchema = z.enum(["major", "minor"]);
export type ContradictionSeverity = z.infer<typeof ContradictionSeveritySchema>;

export const ContradictionSchema = z.object({
  id: z.string().min(1).max(64),
  summary: z.string().min(1).max(400),
  severity: ContradictionSeveritySchema,
  relatedItemIds: z.array(z.string()).default([]),
  quoteA: z.string().min(1).max(300),
  sourceIdA: z.string().min(1).max(64),
  quoteB: z.string().min(1).max(300),
  sourceIdB: z.string().min(1).max(64),
  status: z.enum(["open", "resolved"]).default("open"),
  resolutionNote: z.string().optional(),
});
export type Contradiction = z.infer<typeof ContradictionSchema>;

export const GapReadingSchema = z.object({
  label: z.string().min(1).max(120),
  interpretation: z.string().min(1).max(260),
  scopeImpact: z.string().min(1).max(300),
});
export type GapReading = z.infer<typeof GapReadingSchema>;

export const ExpectationGapSchema = z.object({
  id: z.string().min(1).max(64),
  vagueTerm: z.string().min(1).max(120),
  sourceId: z.string().min(1).max(64).default("original"),
  whyItMatters: z.string().min(1).max(300),
  readings: z.array(GapReadingSchema).min(2).max(3),
  isIllustration: z.literal(true).default(true),
  queuedAsQuestion: z.boolean().default(false),
});
export type ExpectationGap = z.infer<typeof ExpectationGapSchema>;

export const ClarifyingQuestionSchema = z.object({
  id: z.string().min(1).max(64),
  targetItemId: z.string().min(1).max(64).nullable().default(null),
  category: ItemCategorySchema,
  impact: ImpactSchema,
  clarity: z.enum(["Missing", "Unclear"]),
  question: z.string().min(1).max(400),
  whyAsked: z.string().min(1).max(240),
  answer: z.string().max(MAX_ANSWER_CHARS).default(""),
  options: z.array(z.string().max(120)).max(4).optional(),
  round: z.number().int().min(1).default(1),
  fromExpectationGap: z.boolean().default(false),
});
export type ClarifyingQuestion = z.infer<typeof ClarifyingQuestionSchema>;

export const EarsRequirementSchema = z.object({
  id: z.string().min(1).max(64),
  pattern: z.enum(["WHEN", "WHILE", "IF-THEN", "WHERE", "UBIQUITOUS"]),
  statement: z.string().min(1).max(500),
  sourceItemIds: z.array(z.string()).min(1),
  editedByUser: z.boolean().default(false),
});
export type EarsRequirement = z.infer<typeof EarsRequirementSchema>;

export const ReadinessLevelSchema = z.enum([
  "Ready",
  "Needs Clarification",
  "Not Ready",
]);
export type ReadinessLevel = z.infer<typeof ReadinessLevelSchema>;

export const ReadinessReportSchema = z.object({
  level: ReadinessLevelSchema,
  reasons: z.array(z.string()),
  foundationalTotal: z.number().int().min(0),
  foundationalConfirmed: z.number().int().min(0),
  foundationalUnclear: z.number().int().min(0),
  foundationalMissing: z.number().int().min(0),
  flexibleOpen: z.number().int().min(0),
  optionalOpen: z.number().int().min(0),
  openMajorContradictions: z.number().int().min(0),
  openMinorContradictions: z.number().int().min(0),
});
export type ReadinessReport = z.infer<typeof ReadinessReportSchema>;

export const TripwireLabelSchema = z.enum([
  "New Scope",
  "Clarification",
  "Contradiction",
]);
export type TripwireLabel = z.infer<typeof TripwireLabelSchema>;

export const TripwireFindingSchema = z.object({
  id: z.string().min(1).max(64),
  excerpt: z.string().min(1).max(400),
  label: TripwireLabelSchema,
  explanation: z.string().min(1).max(400),
  relatedItemId: z.string().nullable().default(null),
  relatedBriefLine: z.string().max(300).default(""),
  suggestedChange: z.string().max(400).default(""),
  decision: z.enum(["pending", "accepted", "rejected"]).default("pending"),
  quoteVerified: z.boolean().default(false),
});
export type TripwireFinding = z.infer<typeof TripwireFindingSchema>;

export const ProjectBriefSchema = z.object({
  projectTitle: z.string().min(1).max(120),
  summary: z.string().max(600),
  summaryEditedByUser: z.boolean().default(false),
  approvedAt: z.string().nullable().default(null),
  approvedByHuman: z.boolean().default(false),
});
export type ProjectBrief = z.infer<typeof ProjectBriefSchema>;

export const AnswerRoundHistorySchema = z.object({
  round: z.number().int().min(1),
  submittedAt: z.string(),
  answers: z.array(
    z.object({
      questionId: z.string(),
      question: z.string(),
      answer: z.string(),
      sourceId: z.string(),
    })
  ),
});
export type AnswerRoundHistory = z.infer<typeof AnswerRoundHistorySchema>;

export const TripwireBatchSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  clientMessage: z.string(),
  findings: z.array(TripwireFindingSchema),
});
export type TripwireBatch = z.infer<typeof TripwireBatchSchema>;

export const ProjectStateSchema = z.object({
  version: z.literal(1).default(1),
  id: z.string().min(1),
  updatedAt: z.string(),
  stage: z.number().int().min(1).max(7).default(1),
  round: z.number().int().min(0).default(0),
  rawRequest: z.string().max(MAX_REQUEST_CHARS).default(""),
  sources: z.array(SourceEntrySchema).default([]),
  items: z.array(ProjectItemSchema).default([]),
  contradictions: z.array(ContradictionSchema).default([]),
  expectationGaps: z.array(ExpectationGapSchema).default([]),
  questions: z.array(ClarifyingQuestionSchema).default([]),
  queuedQuestions: z.array(ClarifyingQuestionSchema).default([]),
  answerHistory: z.array(AnswerRoundHistorySchema).default([]),
  earsRequirements: z.array(EarsRequirementSchema).default([]),
  brief: ProjectBriefSchema.default({
    projectTitle: "Untitled Project",
    summary: "To be confirmed",
    summaryEditedByUser: false,
    approvedAt: null,
    approvedByHuman: false,
  }),
  tripwireHistory: z.array(TripwireBatchSchema).default([]),
});
export type ProjectState = z.infer<typeof ProjectStateSchema>;

// --- Client Answer Link Payload (no DB, URL fragment) ---

export const ClientLinkPayloadSchema = z.object({
  v: z.literal(1),
  kind: z.literal("questions"),
  projectTitle: z.string().max(120),
  round: z.number().int().min(1),
  createdAt: z.string(),
  questions: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        category: ItemCategorySchema,
        impact: ImpactSchema,
        question: z.string().min(1).max(400),
        whyAsked: z.string().max(240).default(""),
        options: z.array(z.string().max(120)).max(4).optional(),
      })
    )
    .min(1)
    .max(MAX_QUESTIONS_PER_ROUND),
});
export type ClientLinkPayload = z.infer<typeof ClientLinkPayloadSchema>;

export const ClientReplyPayloadSchema = z.object({
  v: z.literal(1),
  kind: z.literal("reply"),
  projectTitle: z.string().max(120),
  round: z.number().int().min(1),
  repliedAt: z.string(),
  answers: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        question: z.string().max(400),
        answer: z.string().max(MAX_ANSWER_CHARS),
      })
    )
    .min(1)
    .max(MAX_QUESTIONS_PER_ROUND),
});
export type ClientReplyPayload = z.infer<typeof ClientReplyPayloadSchema>;

// --- Raw AI Response Schemas (validated strictly before Evidence-Lock) ---

export const AiCandidateItemSchema = z.object({
  id: z.string().min(1).max(64),
  category: ItemCategorySchema,
  label: z.string().min(1).max(160),
  claim: z.string().min(1).max(500),
  clarity: ClaritySchema,
  impact: ImpactSchema,
  evidenceSourceId: z.string().max(64).nullable().optional(),
  evidenceQuote: z.string().max(600).nullable().optional(),
});

export const AiContradictionSchema = z.object({
  id: z.string().min(1).max(64),
  summary: z.string().min(1).max(400),
  severity: ContradictionSeveritySchema,
  relatedItemIds: z.array(z.string()).default([]),
  quoteA: z.string().min(1).max(300),
  sourceIdA: z.string().min(1).max(64),
  quoteB: z.string().min(1).max(300),
  sourceIdB: z.string().min(1).max(64),
});

export const AiExpectationGapSchema = z.object({
  id: z.string().min(1).max(64),
  vagueTerm: z.string().min(1).max(120),
  sourceId: z.string().max(64).optional(),
  whyItMatters: z.string().min(1).max(300),
  readings: z.array(GapReadingSchema).min(2).max(3),
});

export const AiQuestionSchema = z.object({
  id: z.string().min(1).max(64),
  targetItemId: z.string().max(64).nullable().optional(),
  category: ItemCategorySchema,
  impact: ImpactSchema,
  clarity: z.enum(["Missing", "Unclear"]),
  question: z.string().min(1).max(400),
  whyAsked: z.string().min(1).max(240),
  options: z.array(z.string().max(120)).max(4).optional(),
});

export const AiEarsSchema = z.object({
  id: z.string().min(1).max(64),
  pattern: z.enum(["WHEN", "WHILE", "IF-THEN", "WHERE", "UBIQUITOUS"]),
  statement: z.string().min(1).max(500),
  sourceItemIds: z.array(z.string()).min(1),
});

export const AiAnalysisResponseSchema = z.object({
  projectTitle: z.string().min(1).max(120),
  summary: z.string().min(1).max(600),
  items: z.array(AiCandidateItemSchema).min(1).max(60),
  contradictions: z.array(AiContradictionSchema).max(20).default([]),
  expectationGaps: z.array(AiExpectationGapSchema).max(12).default([]),
  questions: z.array(AiQuestionSchema).max(15).default([]),
  earsRequirements: z.array(AiEarsSchema).max(30).default([]),
});
export type AiAnalysisResponse = z.infer<typeof AiAnalysisResponseSchema>;

export const AiVerificationResponseSchema = z.object({
  results: z.array(
    z.object({
      itemId: z.string().min(1),
      supported: z.boolean(),
      reason: z.string().min(1).max(260),
    })
  ),
});
export type AiVerificationResponse = z.infer<
  typeof AiVerificationResponseSchema
>;

export const AiTripwireResponseSchema = z.object({
  findings: z.array(
    z.object({
      id: z.string().min(1).max(64),
      excerpt: z.string().min(1).max(400),
      label: TripwireLabelSchema,
      explanation: z.string().min(1).max(400),
      relatedItemId: z.string().max(64).nullable().optional(),
      relatedBriefLine: z.string().max(300).optional(),
      suggestedChange: z.string().max(400).optional(),
    })
  ),
});
export type AiTripwireResponse = z.infer<typeof AiTripwireResponseSchema>;

// --- API Request / Response Schemas ---

export const AnalyzeRequestSchema = z.object({
  rawRequest: z
    .string()
    .trim()
    .min(3, "Please paste a client request (at least 3 characters).")
    .max(
      MAX_REQUEST_CHARS,
      `Client request must be at most ${MAX_REQUEST_CHARS} characters.`
    ),
});
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

export const ReanalyzeRequestSchema = z.object({
  rawRequest: z
    .string()
    .trim()
    .min(3)
    .max(MAX_REQUEST_CHARS),
  sources: z.array(SourceEntrySchema).min(1).max(40),
  existingItems: z.array(ProjectItemSchema).max(80),
  existingContradictions: z.array(ContradictionSchema).max(30).default([]),
  round: z.number().int().min(1).max(20),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1).max(64),
        question: z.string().min(1).max(400),
        answer: z.string().trim().min(1).max(MAX_ANSWER_CHARS),
      })
    )
    .min(1)
    .max(10),
});
export type ReanalyzeRequest = z.infer<typeof ReanalyzeRequestSchema>;

export const TripwireRequestSchema = z.object({
  clientMessage: z
    .string()
    .trim()
    .min(3, "Please paste a client message to check.")
    .max(MAX_REQUEST_CHARS),
  items: z.array(ProjectItemSchema).min(1).max(80),
  briefSummary: z.string().max(1000).default(""),
});
export type TripwireRequest = z.infer<typeof TripwireRequestSchema>;

export const AnalysisApiResponseSchema = z.object({
  projectTitle: z.string(),
  summary: z.string(),
  sources: z.array(SourceEntrySchema),
  items: z.array(ProjectItemSchema),
  contradictions: z.array(ContradictionSchema),
  expectationGaps: z.array(ExpectationGapSchema),
  questions: z.array(ClarifyingQuestionSchema),
  earsRequirements: z.array(EarsRequirementSchema),
  readiness: ReadinessReportSchema,
  round: z.number().int().min(1),
  evidenceStats: z.object({
    confirmedProposed: z.number().int().min(0),
    verifiedVerbatim: z.number().int().min(0),
    downgradedMissingQuote: z.number().int().min(0),
    downgradedUnsupported: z.number().int().min(0),
  }),
  verificationWarning: z.string().optional(),
});
export type AnalysisApiResponse = z.infer<typeof AnalysisApiResponseSchema>;

export const TripwireApiResponseSchema = z.object({
  findings: z.array(TripwireFindingSchema),
});
export type TripwireApiResponse = z.infer<typeof TripwireApiResponseSchema>;

export const CATEGORY_LABELS: Record<ItemCategory, string> = {
  deliverables: "Deliverables",
  features: "Features",
  constraints: "Constraints",
  deadline: "Deadline",
  budget: "Budget",
  users: "Users",
  platform: "Platform",
};

export const ITEM_CATEGORIES: ItemCategory[] = [
  "deliverables",
  "features",
  "constraints",
  "deadline",
  "budget",
  "users",
  "platform",
];
