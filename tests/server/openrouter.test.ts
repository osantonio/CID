import { afterEach, describe, expect, test } from "bun:test";
import {
  DEFAULT_OPENROUTER_TIMEOUT_MS,
  requestOpenRouter,
  type OpenRouterRequest,
} from "../../src/server/openrouter.ts";

const originalFetch = globalThis.fetch;
const encoder = new TextEncoder();

const SAMPLE_PDF = encoder.encode("%PDF-1.4\n1 0 obj<<>>endobj\n%%EOF");
const SAMPLE_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const SAMPLE_JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

function makeBaseRequest(
  overrides: Partial<OpenRouterRequest> = {},
): OpenRouterRequest {
  return {
    apiKey: "sk-or-secret-sentinel-key-999",
    model: "anthropic/claude-haiku-5.5",
    provider: "google-vertex/global",
    instructions: "INSTRUCCION_SECRETA_SISTEMA",
    prompt: "TEXTO_CONFIDENCIAL_USUARIO",
    responseSchema: {
      name: "demo_result",
      schema: {
        type: "object",
        properties: { ok: { type: "boolean" } },
        required: ["ok"],
        additionalProperties: false,
      },
    },
    maxOutputTokens: 256,
    ...overrides,
  };
}

function makeOkCompletionResponse(
  content: unknown,
  extra: Record<string, unknown> = {},
): Response {
  return new Response(
    JSON.stringify({
      choices: [
        {
          finish_reason: "stop",
          message: {
            role: "assistant",
            content: typeof content === "string" ? content : JSON.stringify(content),
          },
        },
      ],
      usage: { cost: 0.00042 },
      ...extra,
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
}

function mockFetch(
  fn: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
): void {
  globalThis.fetch = fn as unknown as typeof fetch;
}

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("requestOpenRouter (Plan CID 2.3.2)", () => {
  test("por defecto exige zdr, data_collection deny y un solo proveedor sin sustituto; allowDataRetention solo quita privacidad", async () => {
    expect(DEFAULT_OPENROUTER_TIMEOUT_MS).toBe(10_000);

    const calls: { url: string; init: RequestInit; body: Record<string, unknown> }[] = [];
    mockFetch(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      calls.push({ url, init: init ?? {}, body });
      return makeOkCompletionResponse({ ok: true });
    });

    const strictResult = await requestOpenRouter(
      makeBaseRequest({ reasoningEffort: "minimal" }),
    );
    expect(strictResult.ok).toBe(true);
    if (strictResult.ok) {
      expect(strictResult.data).toEqual({ ok: true });
      expect(strictResult.costUsd).toBe(0.00042);
      expect(strictResult.durationMs).toBeGreaterThanOrEqual(0);
    }

    const retainedResult = await requestOpenRouter(
      makeBaseRequest({ allowDataRetention: true }),
    );
    expect(retainedResult.ok).toBe(true);

    expect(calls).toHaveLength(2);
    const first = calls[0]!;
    expect(first.url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(first.init.method).toBe("POST");
    expect(first.init.redirect).toBe("manual");
    const headers = first.init.headers as Record<string, string>;
    expect(headers.authorization).toBe("Bearer sk-or-secret-sentinel-key-999");
    expect(headers["content-type"]).toBe("application/json");
    expect(headers["HTTP-Referer"]).toBeUndefined();
    expect(headers["X-Title"]).toBeUndefined();

    expect(first.body.model).toBe("anthropic/claude-haiku-5.5");
    expect(first.body.stream).toBe(false);
    expect(first.body.max_completion_tokens).toBe(256);
    expect(first.body.reasoning).toEqual({ effort: "minimal" });
    expect(first.body.plugins).toBeUndefined();
    expect(first.body.response_format).toEqual({
      type: "json_schema",
      json_schema: {
        name: "demo_result",
        strict: true,
        schema: makeBaseRequest().responseSchema.schema,
      },
    });
    expect(first.body.provider).toEqual({
      only: ["google-vertex/global"],
      allow_fallbacks: false,
      require_parameters: true,
      zdr: true,
      data_collection: "deny",
    });

    const second = calls[1]!;
    expect(second.body.reasoning).toBeUndefined();
    expect(second.body.provider).toEqual({
      only: ["google-vertex/global"],
      allow_fallbacks: false,
      require_parameters: true,
    });
  });

  test("un PDF lleva motor native y filename fijo document.pdf; una imagen no lleva plugins", async () => {
    const bodies: Record<string, unknown>[] = [];
    mockFetch(async (_input, init) => {
      bodies.push(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
      return makeOkCompletionResponse({ ok: true }, { usage: {} });
    });

    const pdfRes = await requestOpenRouter(makeBaseRequest({ files: [SAMPLE_PDF] }));
    expect(pdfRes.ok).toBe(true);
    if (pdfRes.ok) {
      expect(pdfRes.costUsd).toBeNull();
    }

    const imgRes = await requestOpenRouter(makeBaseRequest({ files: [SAMPLE_JPEG] }));
    expect(imgRes.ok).toBe(true);

    expect(bodies).toHaveLength(2);
    const pdfBody = bodies[0]!;
    expect(pdfBody.plugins).toEqual([
      { id: "file-parser", pdf: { engine: "native" } },
    ]);
    const pdfMessages = pdfBody.messages as Array<{ role: string; content: unknown }>;
    expect(pdfMessages[0]).toEqual({
      role: "system",
      content: "INSTRUCCION_SECRETA_SISTEMA",
    });
    expect(pdfMessages[1]).toEqual({
      role: "user",
      content: [
        { type: "text", text: "TEXTO_CONFIDENCIAL_USUARIO" },
        {
          type: "file",
          file: {
            filename: "document.pdf",
            file_data: `data:application/pdf;base64,${Buffer.from(SAMPLE_PDF).toString("base64")}`,
          },
        },
      ],
    });

    const imgBody = bodies[1]!;
    expect(imgBody.plugins).toBeUndefined();
    const imgMessages = imgBody.messages as Array<{ role: string; content: unknown }>;
    expect(imgMessages[1]).toEqual({
      role: "user",
      content: [
        { type: "text", text: "TEXTO_CONFIDENCIAL_USUARIO" },
        {
          type: "image_url",
          image_url: {
            url: `data:image/jpeg;base64,${Buffer.from(SAMPLE_JPEG).toString("base64")}`,
          },
        },
      ],
    });
  });

  test("corta al pasar el tope tanto esperando cabeceras como si el cuerpo se queda a medias, sin reintentar", async () => {
    let headerCalls = 0;
    mockFetch(async (_input, init) => {
      headerCalls++;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener(
          "abort",
          () => reject(init.signal?.reason ?? new Error("aborted")),
          { once: true },
        );
      });
    });

    const headerTimeout = await requestOpenRouter(makeBaseRequest({ timeoutMs: 40 }));
    expect(headerTimeout.ok).toBe(false);
    if (!headerTimeout.ok) {
      expect(headerTimeout.reason).toBe("timeout");
      expect(headerTimeout.status).toBeUndefined();
    }
    expect(headerCalls).toBe(1);

    let bodyCalls = 0;
    mockFetch(async () => {
      bodyCalls++;
      const stalledStream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoder.encode('{"choices":[{"message":{"content":"parcial'));
          // Nunca cierra el stream para simular un corte a medias
        },
      });
      return new Response(stalledStream, {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });

    const bodyTimeout = await requestOpenRouter(makeBaseRequest({ timeoutMs: 50 }));
    expect(bodyTimeout.ok).toBe(false);
    if (!bodyTimeout.ok) {
      expect(bodyTimeout.reason).toBe("timeout");
    }
    expect(bodyCalls).toBe(1);
  });

  test("distingue 402, error en raíz de un 200, error en choices[0], finish_reason error/content_filter y redirección", async () => {
    mockFetch(async () =>
      new Response(JSON.stringify({ error: { message: "MENSAJE_INTERNO_402" } }), {
        status: 402,
      }));
    const res402 = await requestOpenRouter(makeBaseRequest());
    expect(res402).toMatchObject({ ok: false, reason: "rejected", status: 402 });

    mockFetch(async () =>
      new Response(
        JSON.stringify({ error: { code: 502, message: "MENSAJE_ERROR_200" } }),
        { status: 200 },
      ));
    const resTopError = await requestOpenRouter(makeBaseRequest());
    expect(resTopError).toMatchObject({ ok: false, reason: "model_error" });
    if (!resTopError.ok) expect(resTopError.status).toBeUndefined();

    mockFetch(async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              finish_reason: "error",
              error: { code: 502, message: "MENSAJE_ERROR_CHOICE" },
              message: { role: "assistant", content: "" },
            },
          ],
        }),
        { status: 200 },
      ));
    const resChoiceError = await requestOpenRouter(makeBaseRequest());
    expect(resChoiceError).toMatchObject({ ok: false, reason: "model_error" });

    mockFetch(async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              finish_reason: "content_filter",
              message: { role: "assistant", content: '{"ok":true}' },
            },
          ],
        }),
        { status: 200 },
      ));
    const resFilter = await requestOpenRouter(makeBaseRequest());
    expect(resFilter).toMatchObject({ ok: false, reason: "model_error" });

    mockFetch(async () =>
      new Response(null, {
        status: 302,
        headers: { location: "https://otro-sitio.test" },
      }));
    const resRedirect = await requestOpenRouter(makeBaseRequest());
    expect(resRedirect).toMatchObject({ ok: false, reason: "connection" });
    if (!resRedirect.ok) expect(resRedirect.status).toBeUndefined();
  });

  test("una respuesta cortada (length), sin choices o que no es JSON de objeto da invalid_response", async () => {
    const cases: Response[] = [
      new Response(
        JSON.stringify({
          choices: [
            {
              finish_reason: "length",
              message: { role: "assistant", content: '{"ok":true}' },
            },
          ],
        }),
        { status: 200 },
      ),
      new Response("<html>502 Bad Gateway</html>", { status: 200 }),
      new Response(JSON.stringify({ choices: [] }), { status: 200 }),
      makeOkCompletionResponse("no es json"),
      makeOkCompletionResponse("[1, 2, 3]"),
      makeOkCompletionResponse("null"),
    ];

    for (const fakeResponse of cases) {
      mockFetch(async () => fakeResponse);
      const result = await requestOpenRouter(makeBaseRequest());
      expect(result).toMatchObject({ ok: false, reason: "invalid_response" });
    }
  });

  test("un archivo no admitido (incluso mezclado con uno válido) no hace ninguna petición", async () => {
    let calls = 0;
    mockFetch(async () => {
      calls++;
      return makeOkCompletionResponse({ ok: true });
    });

    const fakePdf = encoder.encode("no es un pdf aunque se llame documento.pdf");
    const single = await requestOpenRouter(makeBaseRequest({ files: [fakePdf] }));
    expect(single).toMatchObject({ ok: false, reason: "unsupported_file" });

    const mixed = await requestOpenRouter(
      makeBaseRequest({ files: [SAMPLE_PNG, fakePdf] }),
    );
    expect(mixed).toMatchObject({ ok: false, reason: "unsupported_file" });
    expect(calls).toBe(0);
  });

  test("ningún fallo contiene la clave, lo enviado ni el mensaje de OpenRouter, y no usa console", async () => {
    const consoleCalls: string[] = [];
    const originalLog = console.log;
    const originalWarn = console.warn;
    const originalError = console.error;
    const originalInfo = console.info;
    const originalDebug = console.debug;

    console.log = () => consoleCalls.push("log");
    console.warn = () => consoleCalls.push("warn");
    console.error = () => consoleCalls.push("error");
    console.info = () => consoleCalls.push("info");
    console.debug = () => consoleCalls.push("debug");

    const secrets = [
      "sk-or-secret-sentinel-key-999",
      "INSTRUCCION_SECRETA_SISTEMA",
      "TEXTO_CONFIDENCIAL_USUARIO",
      "MENSAJE_CRUDO_OPENROUTER_XYZ",
    ];

    try {
      const scenarios: Array<() => Promise<unknown>> = [
        async () => {
          mockFetch(async () =>
            new Response(
              JSON.stringify({ error: { message: "MENSAJE_CRUDO_OPENROUTER_XYZ" } }),
              { status: 500 },
            ));
          return requestOpenRouter(makeBaseRequest());
        },
        async () => {
          mockFetch(async () =>
            new Response(
              JSON.stringify({ error: { message: "MENSAJE_CRUDO_OPENROUTER_XYZ" } }),
              { status: 200 },
            ));
          return requestOpenRouter(makeBaseRequest());
        },
        async () => {
          mockFetch(async () =>
            new Response("MENSAJE_CRUDO_OPENROUTER_XYZ", { status: 200 }));
          return requestOpenRouter(makeBaseRequest());
        },
        async () => {
          mockFetch(async () => {
            throw new Error("MENSAJE_CRUDO_OPENROUTER_XYZ");
          });
          return requestOpenRouter(makeBaseRequest());
        },
        async () =>
          requestOpenRouter(
            makeBaseRequest({ files: [encoder.encode("MENSAJE_CRUDO_OPENROUTER_XYZ")] }),
          ),
      ];

      for (const run of scenarios) {
        const result = await run();
        const serialized = JSON.stringify(result);
        for (const secret of secrets) {
          expect(serialized).not.toContain(secret);
        }
      }

      expect(consoleCalls).toEqual([]);
    } finally {
      console.log = originalLog;
      console.warn = originalWarn;
      console.error = originalError;
      console.info = originalInfo;
      console.debug = originalDebug;
    }
  });
});
