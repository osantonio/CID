import { detectFileFormat, type FileFormat } from "./file-format.ts";

export const DEFAULT_OPENROUTER_TIMEOUT_MS = 10_000;

const OPENROUTER_COMPLETIONS_URL =
  "https://openrouter.ai/api/v1/chat/completions";
const FIXED_PDF_FILENAME = "document.pdf";

export type OpenRouterReasoningEffort =
  | "none"
  | "minimal"
  | "low"
  | "medium"
  | "high"
  | "xhigh"
  | "max";

export interface OpenRouterResponseSchema {
  name: string;
  schema: Record<string, unknown>;
}

export interface OpenRouterRequest {
  apiKey: string;
  model: string;
  provider: string;
  instructions: string;
  prompt: string;
  files?: readonly Uint8Array[];
  responseSchema: OpenRouterResponseSchema;
  maxOutputTokens: number;
  reasoningEffort?: OpenRouterReasoningEffort;
  timeoutMs?: number;
  /** Solo para comparar modelos con documentos inventados; nunca con datos reales. */
  allowDataRetention?: boolean;
}

export type OpenRouterFailureReason =
  | "unsupported_file"
  | "timeout"
  | "connection"
  | "rejected"
  | "model_error"
  | "invalid_response";

export type OpenRouterResult =
  | {
      ok: true;
      data: unknown;
      durationMs: number;
      costUsd: number | null;
    }
  | {
      ok: false;
      reason: OpenRouterFailureReason;
      status?: number;
      durationMs: number;
    };

type UserContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } }
  | { type: "file"; file: { filename: string; file_data: string } };

interface DetectedFile {
  format: FileFormat;
  bytes: Uint8Array;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function elapsedMs(startedAt: number): number {
  return Math.max(0, Math.round(performance.now() - startedAt));
}

function detectAllFiles(files: readonly Uint8Array[] | undefined): DetectedFile[] | null {
  if (!files || files.length === 0) {
    return [];
  }
  const detected: DetectedFile[] = [];
  for (const bytes of files) {
    const format = detectFileFormat(bytes);
    if (!format) {
      return null;
    }
    detected.push({ format, bytes });
  }
  return detected;
}

function buildPayload(
  request: OpenRouterRequest,
  files: readonly DetectedFile[],
): string {
  const userContent: UserContentPart[] = [{ type: "text", text: request.prompt }];
  let hasPdf = false;

  for (const { format, bytes } of files) {
    const base64 = Buffer.from(bytes).toString("base64");
    const dataUrl = `data:${format};base64,${base64}`;
    if (format === "application/pdf") {
      hasPdf = true;
      userContent.push({
        type: "file",
        file: {
          filename: FIXED_PDF_FILENAME,
          file_data: dataUrl,
        },
      });
    } else {
      userContent.push({
        type: "image_url",
        image_url: { url: dataUrl },
      });
    }
  }

  const provider: Record<string, unknown> = {
    only: [request.provider],
    allow_fallbacks: false,
    require_parameters: true,
  };
  if (!request.allowDataRetention) {
    provider.zdr = true;
    provider.data_collection = "deny";
  }

  const body: Record<string, unknown> = {
    model: request.model,
    stream: false,
    max_completion_tokens: request.maxOutputTokens,
    messages: [
      { role: "system", content: request.instructions },
      { role: "user", content: userContent },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: request.responseSchema.name,
        strict: true,
        schema: request.responseSchema.schema,
      },
    },
    provider,
  };

  if (hasPdf) {
    body.plugins = [
      {
        id: "file-parser",
        pdf: { engine: "native" },
      },
    ];
  }

  if (request.reasoningEffort !== undefined) {
    body.reasoning = { effort: request.reasoningEffort };
  }

  return JSON.stringify(body);
}

async function readTextWithSignal(
  response: Response,
  signal: AbortSignal,
): Promise<string> {
  if (signal.aborted) {
    throw signal.reason;
  }

  return new Promise<string>((resolve, reject) => {
    const onAbort = () => {
      void response.body?.cancel().catch(() => {});
      reject(signal.reason);
    };

    signal.addEventListener("abort", onAbort, { once: true });
    response.text().then(
      (text) => {
        signal.removeEventListener("abort", onAbort);
        resolve(text);
      },
      (error) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      },
    );
  });
}

function parseCompletionBody(
  rawText: string,
  durationMs: number,
): OpenRouterResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, reason: "invalid_response", durationMs };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, reason: "invalid_response", durationMs };
  }

  if (parsed.error !== undefined && parsed.error !== null) {
    return { ok: false, reason: "model_error", durationMs };
  }

  if (!Array.isArray(parsed.choices) || parsed.choices.length === 0) {
    return { ok: false, reason: "invalid_response", durationMs };
  }

  const firstChoice = parsed.choices[0];
  if (!isPlainObject(firstChoice)) {
    return { ok: false, reason: "invalid_response", durationMs };
  }

  if (firstChoice.error !== undefined && firstChoice.error !== null) {
    return { ok: false, reason: "model_error", durationMs };
  }

  const finishReason = firstChoice.finish_reason;
  if (finishReason === "error" || finishReason === "content_filter") {
    return { ok: false, reason: "model_error", durationMs };
  }
  if (finishReason === "length") {
    return { ok: false, reason: "invalid_response", durationMs };
  }

  const message = firstChoice.message;
  if (!isPlainObject(message) || typeof message.content !== "string") {
    return { ok: false, reason: "invalid_response", durationMs };
  }

  let data: unknown;
  try {
    data = JSON.parse(message.content);
  } catch {
    return { ok: false, reason: "invalid_response", durationMs };
  }

  if (!isPlainObject(data)) {
    return { ok: false, reason: "invalid_response", durationMs };
  }

  const rawCost = isPlainObject(parsed.usage) ? parsed.usage.cost : undefined;
  const costUsd =
    typeof rawCost === "number" && Number.isFinite(rawCost) ? rawCost : null;

  return { ok: true, data, durationMs, costUsd };
}

/**
 * Envía una petición estructurada a OpenRouter con tope de tiempo, sin reintentos
 * y con política estricta de privacidad y proveedor único por defecto.
 * No escribe en consola ni lanza errores por fallos de red o del servicio.
 */
export async function requestOpenRouter(
  request: OpenRouterRequest,
): Promise<OpenRouterResult> {
  const startedAt = performance.now();
  const detectedFiles = detectAllFiles(request.files);
  if (!detectedFiles) {
    return {
      ok: false,
      reason: "unsupported_file",
      durationMs: elapsedMs(startedAt),
    };
  }

  const timeoutMs = request.timeoutMs ?? DEFAULT_OPENROUTER_TIMEOUT_MS;
  const signal = AbortSignal.timeout(timeoutMs);
  const payload = buildPayload(request, detectedFiles);

  let response: Response;
  try {
    response = await fetch(OPENROUTER_COMPLETIONS_URL, {
      method: "POST",
      headers: {
        authorization: `Bearer ${request.apiKey}`,
        "content-type": "application/json",
      },
      body: payload,
      redirect: "manual",
      signal,
    });
  } catch {
    return {
      ok: false,
      reason: signal.aborted ? "timeout" : "connection",
      durationMs: elapsedMs(startedAt),
    };
  }

  if (
    response.type === "opaqueredirect" ||
    (response.status >= 300 && response.status < 400)
  ) {
    void response.body?.cancel().catch(() => {});
    return {
      ok: false,
      reason: "connection",
      durationMs: elapsedMs(startedAt),
    };
  }

  if (!response.ok) {
    void response.body?.cancel().catch(() => {});
    return {
      ok: false,
      reason: "rejected",
      status: response.status,
      durationMs: elapsedMs(startedAt),
    };
  }

  let rawText: string;
  try {
    rawText = await readTextWithSignal(response, signal);
  } catch {
    return {
      ok: false,
      reason: signal.aborted ? "timeout" : "connection",
      durationMs: elapsedMs(startedAt),
    };
  }

  return parseCompletionBody(rawText, elapsedMs(startedAt));
}
