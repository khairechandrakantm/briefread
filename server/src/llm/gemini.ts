import type { ZodType, ZodTypeDef } from "zod";
import { env } from "../env.js";

/**
 * Provider-agnostic LLM interface.
 * Keep all Gemini-specific code confined to this single adapter file so the
 * provider can be swapped by replacing this module only.
 */
export interface StructuredGenerationOptions<T> {
  systemInstruction: string;
  userPrompt: string;
  jsonSchema: Record<string, unknown>;
  zodSchema: ZodType<T, ZodTypeDef, unknown>;
  timeoutMs?: number;
  maxRetries?: number;
}

export interface LLMProvider {
  readonly name: string;
  readonly model: string;
  isConfigured(): boolean;
  generateStructured<T>(options: StructuredGenerationOptions<T>): Promise<T>;
}

export type LLMErrorCode =
  | "MISSING_API_KEY"
  | "TIMEOUT"
  | "RATE_LIMITED"
  | "UPSTREAM_ERROR"
  | "INVALID_JSON"
  | "SCHEMA_MISMATCH";

export class LLMError extends Error {
  public readonly code: LLMErrorCode;
  public readonly statusCode: number;
  public readonly retryable: boolean;

  constructor(
    code: LLMErrorCode,
    message: string,
    statusCode: number,
    retryable: boolean
  ) {
    super(message);
    this.name = "LLMError";
    this.code = code;
    this.statusCode = statusCode;
    this.retryable = retryable;
  }
}

interface GeminiResponsePayload {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
    finishReason?: string;
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

const DEFAULT_TIMEOUT_MS = 35_000;
const DEFAULT_MAX_RETRIES = 1; // One retry per requirement

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class GeminiProvider implements LLMProvider {
  public readonly name = "gemini";
  public readonly model: string;
  private readonly apiKey: string;
  private readonly baseUrl = "https://generativelanguage.googleapis.com/v1beta";

  constructor(apiKey: string = env.GEMINI_API_KEY, model: string = env.GEMINI_MODEL) {
    this.apiKey = apiKey.trim();
    this.model = model.trim() || "gemini-2.5-flash";
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  async generateStructured<T>(
    options: StructuredGenerationOptions<T>
  ): Promise<T> {
    if (!this.isConfigured()) {
      throw new LLMError(
        "MISSING_API_KEY",
        "Server is missing GEMINI_API_KEY. Set it in your environment variables and restart the server.",
        503,
        false
      );
    }

    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;

    let lastError: LLMError | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await this.callOnce(options, timeoutMs, attempt > 0);
      } catch (err) {
        const llmErr =
          err instanceof LLMError
            ? err
            : new LLMError(
                "UPSTREAM_ERROR",
                "Failed to contact Gemini API. Please try again.",
                502,
                true
              );

        lastError = llmErr;
        if (!llmErr.retryable || attempt >= maxRetries) {
          throw llmErr;
        }
        // Brief backoff before the single retry
        await delay(llmErr.code === "RATE_LIMITED" ? 1500 : 700);
      }
    }

    throw (
      lastError ??
      new LLMError(
        "UPSTREAM_ERROR",
        "Unexpected AI failure. Please try again.",
        502,
        false
      )
    );
  }

  private async callOnce<T>(
    options: StructuredGenerationOptions<T>,
    timeoutMs: number,
    isRetry: boolean
  ): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const url = `${this.baseUrl}/models/${encodeURIComponent(this.model)}:generateContent`;

    const promptSuffix = isRetry
      ? "\n\nIMPORTANT: Your previous response could not be parsed or failed schema validation. Return ONLY valid JSON matching the exact requested schema."
      : "";

    const body = {
      systemInstruction: {
        parts: [{ text: options.systemInstruction }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: options.userPrompt + promptSuffix }],
        },
      ],
      generationConfig: {
        temperature: 0,
        responseMimeType: "application/json",
        responseJsonSchema: options.jsonSchema,
      },
    };

    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        throw new LLMError(
          "TIMEOUT",
          "The AI request timed out. Your input is preserved — please try again.",
          504,
          true
        );
      }
      throw new LLMError(
        "UPSTREAM_ERROR",
        "Network error while contacting Gemini API. Please try again.",
        502,
        true
      );
    } finally {
      clearTimeout(timer);
    }

    if (response.status === 429) {
      throw new LLMError(
        "RATE_LIMITED",
        "Gemini API rate limit reached. Please wait a moment and try again.",
        429,
        true
      );
    }

    if (!response.ok) {
      // Do NOT include client text or API keys in error messages/logs
      let detail = `HTTP ${response.status}`;
      try {
        const errJson = (await response.json()) as GeminiResponsePayload;
        if (errJson.error?.status) {
          detail = `${response.status} ${errJson.error.status}`;
        }
      } catch {
        // Ignore parse failure on error body
      }
      const retryable = response.status >= 500 || response.status === 408;
      throw new LLMError(
        "UPSTREAM_ERROR",
        `Gemini API returned an error (${detail}). Your input is preserved — please try again.`,
        response.status >= 500 ? 502 : 502,
        retryable
      );
    }

    let payload: GeminiResponsePayload;
    try {
      payload = (await response.json()) as GeminiResponsePayload;
    } catch {
      throw new LLMError(
        "INVALID_JSON",
        "Received malformed JSON envelope from Gemini API.",
        502,
        true
      );
    }

    const rawText = payload.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();

    if (!rawText) {
      throw new LLMError(
        "INVALID_JSON",
        "Gemini returned an empty response. Your input is preserved — please try again.",
        502,
        true
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(stripCodeFences(rawText));
    } catch {
      throw new LLMError(
        "INVALID_JSON",
        "AI returned invalid JSON that could not be parsed. Please try again.",
        502,
        true
      );
    }

    const validated = options.zodSchema.safeParse(parsedJson);
    if (!validated.success) {
      throw new LLMError(
        "SCHEMA_MISMATCH",
        "AI response did not match the required data structure. Please try again.",
        502,
        true
      );
    }

    return validated.data;
  }
}

export function createLLMProvider(): LLMProvider {
  return new GeminiProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL);
}
