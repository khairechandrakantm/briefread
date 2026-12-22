import LZString from "lz-string";
import {
  ClientLinkPayloadSchema,
  ClientReplyPayloadSchema,
  type ClientLinkPayload,
  type ClientReplyPayload,
} from "@shared/schema";

export const MAX_SAFE_LINK_LENGTH = 4000;

export function encodeClientQuestionsLink(
  payload: ClientLinkPayload,
  origin: string = window.location.origin
): { url: string; code: string; tooLong: boolean; length: number } {
  const valid = ClientLinkPayloadSchema.parse(payload);
  const json = JSON.stringify(valid);
  const code = LZString.compressToEncodedURIComponent(json);
  const url = `${origin}/answer#data=${code}`;
  return {
    url,
    code,
    tooLong: url.length > MAX_SAFE_LINK_LENGTH,
    length: url.length,
  };
}

export function decodeClientQuestionsPayload(
  rawInput: string
): { payload?: ClientLinkPayload; error?: string } {
  try {
    const code = extractDataFragment(rawInput);
    if (!code) {
      return { error: "No question data found in this link." };
    }
    const json = LZString.decompressFromEncodedURIComponent(code);
    if (!json) {
      return { error: "Could not decompress link data. The link may be truncated." };
    }
    const parsed = ClientLinkPayloadSchema.safeParse(JSON.parse(json));
    if (!parsed.success) {
      return { error: "Invalid question payload format." };
    }
    return { payload: parsed.data };
  } catch {
    return { error: "Malformed client link data." };
  }
}

export function encodeClientReplyLink(
  payload: ClientReplyPayload,
  origin: string = window.location.origin
): { url: string; code: string; tooLong: boolean; length: number } {
  const valid = ClientReplyPayloadSchema.parse(payload);
  const json = JSON.stringify(valid);
  const code = LZString.compressToEncodedURIComponent(json);
  const url = `${origin}/?reply=${encodeURIComponent(code)}`;
  return {
    url,
    code,
    tooLong: url.length > MAX_SAFE_LINK_LENGTH,
    length: url.length,
  };
}

export function decodeClientReply(
  rawInput: string
): { payload?: ClientReplyPayload; error?: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { error: "Paste a reply code, reply link, or raw JSON." };
  }

  // 1. Try direct JSON first (supports JSON file fallback)
  if (trimmed.startsWith("{")) {
    try {
      const parsed = ClientReplyPayloadSchema.safeParse(JSON.parse(trimmed));
      if (parsed.success) return { payload: parsed.data };
    } catch {
      // Fall through to compressed decoding
    }
  }

  // 2. Extract compressed code from URL or raw string
  let code = trimmed;
  try {
    if (trimmed.includes("#data=")) {
      code = trimmed.split("#data=")[1].split("&")[0];
    } else if (trimmed.includes("reply=")) {
      const qs = trimmed.split("?")[1] ?? trimmed;
      const params = new URLSearchParams(qs);
      code = params.get("reply") ?? trimmed;
    } else if (trimmed.startsWith("REPLY:")) {
      code = trimmed.slice(6).trim();
    }
  } catch {
    code = trimmed;
  }

  try {
    const json = LZString.decompressFromEncodedURIComponent(code);
    if (!json) {
      return {
        error:
          "Could not decode the reply link/code. Ask your client to send the JSON file instead.",
      };
    }
    const parsed = ClientReplyPayloadSchema.safeParse(JSON.parse(json));
    if (!parsed.success) {
      return { error: "Decoded reply data did not match expected format." };
    }
    return { payload: parsed.data };
  } catch {
    return { error: "Invalid reply code or JSON format." };
  }
}

function extractDataFragment(input: string): string {
  const trimmed = input.trim();
  if (trimmed.startsWith("#data=")) return trimmed.slice(6).split("&")[0];
  if (trimmed.includes("#data=")) return trimmed.split("#data=")[1].split("&")[0];
  if (trimmed.startsWith("data=")) return trimmed.slice(5).split("&")[0];
  return trimmed;
}

export function downloadJsonPayload(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
