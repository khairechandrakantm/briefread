import { Router, type Request, type Response } from "express";
import {
  AnalyzeRequestSchema,
  ReanalyzeRequestSchema,
  TripwireRequestSchema,
} from "../../../shared/schema.js";
import { createLLMProvider, LLMError } from "../llm/gemini.js";
import {
  analyzeInitialRequest,
  checkScopeTripwire,
  reanalyzeWithAnswers,
} from "../services/pipeline.js";

const router = Router();
const llm = createLLMProvider();

function handleError(res: Response, err: unknown): void {
  if (err instanceof LLMError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
    });
    return;
  }

  console.error("[VERONICA API error]", err instanceof Error ? err.name : "UnknownError");
  res.status(500).json({
    error: "An unexpected server error occurred. Your input is safe — please try again.",
    code: "INTERNAL_ERROR",
  });
}

router.get("/health", (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    service: "veronica-plan-my-project",
    provider: llm.name,
    model: llm.model,
    modelConfigured: llm.isConfigured(),
    uptimeSeconds: Math.round(process.uptime()),
  });
});

router.post("/analyze", async (req: Request, res: Response) => {
  const parsed = AnalyzeRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "Invalid request payload.",
      code: "VALIDATION_ERROR",
    });
    return;
  }

  try {
    const result = await analyzeInitialRequest(llm, parsed.data.rawRequest);
    res.json(result);
  } catch (err) {
    handleError(res, err);
  }
});

router.post("/reanalyze", async (req: Request, res: Response) => {
  const parsed = ReanalyzeRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "Invalid re-analysis payload.",
      code: "VALIDATION_ERROR",
    });
    return;
  }

  try {
    const result = await reanalyzeWithAnswers(llm, parsed.data);
    res.json(result);
  } catch (err) {
    handleError(res, err);
  }
});

router.post("/tripwire", async (req: Request, res: Response) => {
  const parsed = TripwireRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "Invalid tripwire payload.",
      code: "VALIDATION_ERROR",
    });
    return;
  }

  try {
    const result = await checkScopeTripwire(
      llm,
      parsed.data.clientMessage,
      parsed.data.items,
      parsed.data.briefSummary
    );
    res.json(result);
  } catch (err) {
    handleError(res, err);
  }
});

export default router;
