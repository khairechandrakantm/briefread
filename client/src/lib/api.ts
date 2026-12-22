import type {
  AnalysisApiResponse,
  AnalyzeRequest,
  ReanalyzeRequest,
  TripwireApiResponse,
  TripwireRequest,
} from "@shared/schema";
import {
  AnalysisApiResponseSchema,
  TripwireApiResponseSchema,
} from "@shared/schema";

export interface ApiErrorResult {
  message: string;
  code?: string;
}

export class ApiRequestError extends Error {
  public readonly code?: string;
  public readonly status: number;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
  }
}

const SLOW_SERVER_THRESHOLD_MS = 4500;

async function postJson<TReq, TRes>(
  url: string,
  body: TReq,
  validate: (raw: unknown) => TRes,
  onSlowServer?: (slow: boolean) => void
): Promise<TRes> {
  const slowTimer = setTimeout(() => {
    onSlowServer?.(true);
  }, SLOW_SERVER_THRESHOLD_MS);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const rawText = await response.text();
    let parsed: unknown = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      throw new ApiRequestError(
        "The server returned an unexpected response while starting up. Please try again in a few seconds.",
        response.status,
        "BAD_RESPONSE"
      );
    }

    if (!response.ok) {
      const errObj =
        parsed && typeof parsed === "object"
          ? (parsed as { error?: string; code?: string })
          : {};
      throw new ApiRequestError(
        errObj.error ?? `Request failed (HTTP ${response.status}).`,
        response.status,
        errObj.code
      );
    }

    return validate(parsed);
  } catch (err) {
    if (err instanceof ApiRequestError) throw err;
    throw new ApiRequestError(
      "Could not reach the server. If it is waking up on Render free tier, wait a moment and try again.",
      0,
      "NETWORK_ERROR"
    );
  } finally {
    clearTimeout(slowTimer);
    onSlowServer?.(false);
  }
}

export async function pingHealth(
  onSlowServer?: (slow: boolean) => void
): Promise<{ status: string; modelConfigured: boolean; model: string }> {
  const slowTimer = setTimeout(() => onSlowServer?.(true), 2500);
  try {
    const res = await fetch("/api/health");
    if (!res.ok) throw new Error("Health check failed");
    return (await res.json()) as {
      status: string;
      modelConfigured: boolean;
      model: string;
    };
  } finally {
    clearTimeout(slowTimer);
    onSlowServer?.(false);
  }
}

export function apiAnalyze(
  payload: AnalyzeRequest,
  onSlowServer?: (slow: boolean) => void
): Promise<AnalysisApiResponse> {
  return postJson(
    "/api/analyze",
    payload,
    (raw) => AnalysisApiResponseSchema.parse(raw),
    onSlowServer
  );
}

export function apiReanalyze(
  payload: ReanalyzeRequest,
  onSlowServer?: (slow: boolean) => void
): Promise<AnalysisApiResponse> {
  return postJson(
    "/api/reanalyze",
    payload,
    (raw) => AnalysisApiResponseSchema.parse(raw),
    onSlowServer
  );
}

export function apiCheckTripwire(
  payload: TripwireRequest,
  onSlowServer?: (slow: boolean) => void
): Promise<TripwireApiResponse> {
  return postJson(
    "/api/tripwire",
    payload,
    (raw) => TripwireApiResponseSchema.parse(raw),
    onSlowServer
  );
}
