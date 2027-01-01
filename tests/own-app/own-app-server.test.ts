import { afterAll, beforeAll, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { Elysia } from "elysia";
import {
  INTERNAL_LOGOUT_PATH,
  LOGOUT_SERVICE_KEY_HEADER,
} from "../../src/server/session/cross-app-sign-out.ts";
import { createAuthRoutes } from "../../src/own-app/server/session/session-routes.ts";
import { createDeletionRoutes } from "../../src/own-app/server/account/account-deletion-routes.ts";
import { createInternalLogoutRoutes } from "../../src/own-app/server/session/cross-app-sign-out-routes.ts";
import type { OwnAppDeps } from "../../src/own-app/server/own-app-dependencies.ts";
import { createSessionCache } from "../../src/own-app/server/session/session-cache.ts";
import { createThemeRoutes } from "../../src/own-app/server/account/theme-routes.ts";
import type { ThemePreference } from "../../src/own-app/server/account/uid-client.ts";
import { createUidSignInRoutes } from "../../src/own-app/server/sign-in/uid-sign-in-routes.ts";

const LOGOUT_KEY = "L".repeat(32);
const DELETION_KEY = "D".repeat(32);
const PUBLIC_BASE_URL = "https://demo.example.test";
const AUID_PUBLIC_URL = "http://auid.example.test";
const UID_PUBLIC_URL = "http://uid.example.test";

let fakeAuid: Bun.Server<undefined>;
let fakeUid: Bun.Server<undefined>;

let auidGetSessionCalls = 0;
let auidSignOutBodies: Array<Record<string, unknown>> = [];
let auidSignOutShouldFail = false;
let uidProfileGetCalls = 0;
let storedTheme: ThemePreference = "dark";

function cookiePair(setCookie: string): string {
  return setCookie.split(";")[0]?.trim() ?? "";
}

function startDemoApp(options: {
  isProd?: boolean;
  onDelete?: (accountId: string) => Promise<void>;
} = {}) {
  const sessionCache = createSessionCache();
  const deps: OwnAppDeps = {
    appId: "demo",
    auidOptions: {
      auidUrl: options.isProd ? "https://auid.example.test" : AUID_PUBLIC_URL,
      auidInternalUrl: `http://127.0.0.1:${fakeAuid.port}`,
      clientId: "demo-client",
      clientSecret: "demo-secret",
    },
    uidOptions: {
      uidUrl: UID_PUBLIC_URL,
      uidInternalUrl: `http://127.0.0.1:${fakeUid.port}`,
      clientIpHeader: null,
    },
    clientIpHeader: null,
    sessionCache,
    isProd: () => options.isProd ?? false,
  };

  const app = new Elysia()
    .use(createAuthRoutes(deps))
    .use(createUidSignInRoutes({ ...deps, publicBaseUrl: PUBLIC_BASE_URL }))
    .use(createThemeRoutes(deps))
    .use(
      createInternalLogoutRoutes({
        sessionCache,
        logoutServiceKey: LOGOUT_KEY,
      }),
    )
    .use(
      createDeletionRoutes({
        appId: "demo",
        sessionCache,
        serviceKey: DELETION_KEY,
        deleteAccountData: options.onDelete ?? (async () => {}),
      }),
    );

  app.listen(0);
  const port = app.server?.port;
  if (!port) {
    throw new Error("No se pudo iniciar la app ficticia demo.");
  }

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    stop: () => void app.stop(true),
  };
}

beforeAll(() => {
  fakeAuid = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      if (url.pathname === "/api/auth/oauth2/token" && req.method === "POST") {
        const cookieName = req.headers.get("authorization")
          ? "auid.session_token"
          : "auid.session_token";
        return Response.json(
          { access_token: "unused" },
          {
            status: 200,
            headers: {
              "set-cookie": `${cookieName}=tok_demo_valid; Path=/; Max-Age=3600; HttpOnly`,
            },
          },
        );
      }

      if (url.pathname === "/api/auth/get-session") {
        auidGetSessionCalls += 1;
        const cookie = req.headers.get("cookie") ?? "";
        if (cookie.includes("tok_demo_valid")) {
          return Response.json({
            session: {
              id: "sess_demo_1",
              expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
            },
            user: { id: "usr_demo_1", name: "Demo User" },
          });
        }
        return Response.json(null);
      }

      if (url.pathname === "/api/auth/sign-out" && req.method === "POST") {
        const body = (await req.json().catch(() => ({}))) as Record<
          string,
          unknown
        >;
        auidSignOutBodies.push(body);
        if (auidSignOutShouldFail) {
          return Response.json({ error: "boom" }, { status: 500 });
        }
        return Response.json({ success: true }, { status: 200 });
      }

      return new Response("Not Found", { status: 404 });
    },
  });

  fakeUid = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      if (url.pathname === "/api/profile/me" && req.method === "GET") {
        uidProfileGetCalls += 1;
        return Response.json({
          profile: {
            theme: storedTheme,
            avatarUrl: "/avatars/demo.png",
          },
        });
      }
      if (url.pathname === "/api/profile/me" && req.method === "PATCH") {
        const body = (await req.json()) as { theme: ThemePreference };
        storedTheme = body.theme;
        return Response.json({ profile: { theme: storedTheme } });
      }
      return new Response("Not Found", { status: 404 });
    },
  });
});

afterAll(() => {
  fakeAuid?.stop(true);
  fakeUid?.stop(true);
});

beforeEach(() => {
  auidGetSessionCalls = 0;
  auidSignOutBodies = [];
  auidSignOutShouldFail = false;
  uidProfileGetCalls = 0;
  storedTheme = "dark";
});

describe("cid/own-app/server con app ficticia demo (Plan CID 3.1.1)", () => {
  test("entrada: cookies con el nombre de la app, redirect_uri, rechazo de state distinto y vuelta a /", async () => {
    const app = startDemoApp();
    try {
      const startRes = await fetch(`${app.baseUrl}/api/auth/usuario-id`, {
        redirect: "manual",
      });
      expect(startRes.status).toBe(302);
      const location = new URL(startRes.headers.get("location")!);
      expect(location.searchParams.get("redirect_uri")).toBe(
        `${PUBLIC_BASE_URL}/api/auth/usuario-id/callback`,
      );
      const state = location.searchParams.get("state")!;
      const flowSetCookie = startRes.headers.getSetCookie()[0]!;
      expect(flowSetCookie).toContain("demo_flow=");
      expect(flowSetCookie).not.toContain("oid_flow=");
      const flowCookie = cookiePair(flowSetCookie);

      const badStateRes = await fetch(
        `${app.baseUrl}/api/auth/usuario-id/callback?code=abc&state=state_ajeno`,
        { headers: { cookie: flowCookie }, redirect: "manual" },
      );
      expect(badStateRes.status).toBe(302);
      expect(badStateRes.headers.get("location")).toBe("/sign-in?error=expired");
      expect(badStateRes.headers.getSetCookie()).toEqual([]);

      const okRes = await fetch(
        `${app.baseUrl}/api/auth/usuario-id/callback?code=abc&state=${state}`,
        { headers: { cookie: flowCookie }, redirect: "manual" },
      );
      expect(okRes.status).toBe(302);
      expect(okRes.headers.get("location")).toBe("/");
      const cookies = okRes.headers.getSetCookie();
      expect(cookies.some((c) => c.startsWith("demo_flow=;") && c.includes("Max-Age=0"))).toBe(true);
      expect(cookies.some((c) => c.startsWith("demo_session=tok_demo_valid"))).toBe(true);
    } finally {
      app.stop();
    }
  });

  test("producción: la cookie de entrada lleva __Host- y Secure", async () => {
    const app = startDemoApp({ isProd: true });
    try {
      const startRes = await fetch(`${app.baseUrl}/api/auth/usuario-id`, {
        redirect: "manual",
      });
      expect(startRes.status).toBe(302);
      const flowSetCookie = startRes.headers.getSetCookie()[0]!;
      expect(flowSetCookie).toContain("__Host-demo_flow=");
      expect(flowSetCookie).toContain("Secure");
    } finally {
      app.stop();
    }
  });

  test("sesión: dos lecturas hacen una sola consulta; aviso con clave mala da 401; uno válido obliga a consultar otra vez", async () => {
    const app = startDemoApp();
    try {
      const headers = { cookie: "demo_session=tok_demo_valid" };
      const first = await fetch(`${app.baseUrl}/api/auth/session`, { headers });
      expect(first.status).toBe(200);
      expect(await first.json()).toEqual({
        user: { id: "usr_demo_1", name: "Demo User" },
      });

      const second = await fetch(`${app.baseUrl}/api/auth/session`, { headers });
      expect(second.status).toBe(200);
      expect(auidGetSessionCalls).toBe(1);

      const badLogout = await fetch(`${app.baseUrl}${INTERNAL_LOGOUT_PATH}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          [LOGOUT_SERVICE_KEY_HEADER]: "X".repeat(32),
        },
        body: JSON.stringify({ userId: "usr_demo_1" }),
      });
      expect(badLogout.status).toBe(401);

      const stillCached = await fetch(`${app.baseUrl}/api/auth/session`, {
        headers,
      });
      expect(stillCached.status).toBe(200);
      expect(auidGetSessionCalls).toBe(1);

      const goodLogout = await fetch(`${app.baseUrl}${INTERNAL_LOGOUT_PATH}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          [LOGOUT_SERVICE_KEY_HEADER]: LOGOUT_KEY,
        },
        body: JSON.stringify({ userId: "usr_demo_1" }),
      });
      expect(goodLogout.status).toBe(200);

      const afterLogout = await fetch(`${app.baseUrl}/api/auth/session`, {
        headers,
      });
      expect(afterLogout.status).toBe(200);
      expect(auidGetSessionCalls).toBe(2);
    } finally {
      app.stop();
    }
  });

  test("salida: sin origen da 403; envía onlyThisApp; si AUID falla da 503 sin borrar cookie y registra [DEMO]", async () => {
    const app = startDemoApp();
    const errorSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      const noOrigin = await fetch(`${app.baseUrl}/api/auth/sign-out`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: "demo_session=tok_demo_valid",
        },
        body: JSON.stringify({}),
      });
      expect(noOrigin.status).toBe(403);

      const okLocal = await fetch(`${app.baseUrl}/api/auth/sign-out`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: PUBLIC_BASE_URL,
          cookie: "demo_session=tok_demo_valid",
        },
        body: JSON.stringify({ onlyThisApp: true }),
      });
      expect(okLocal.status).toBe(200);
      expect(auidSignOutBodies.at(-1)).toEqual({ onlyThisApp: true });
      expect(okLocal.headers.get("set-cookie")).toContain("demo_session=;");

      auidSignOutShouldFail = true;
      const failRes = await fetch(`${app.baseUrl}/api/auth/sign-out`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: PUBLIC_BASE_URL,
          cookie: "demo_session=tok_demo_valid",
        },
        body: JSON.stringify({}),
      });
      expect(failRes.status).toBe(503);
      expect(failRes.headers.getSetCookie()).toEqual([]);
      expect(
        errorSpy.mock.calls.some((args) => String(args[0]).includes("[DEMO]")),
      ).toBe(true);
    } finally {
      errorSpy.mockRestore();
      app.stop();
    }
  });

  test("tema: se lee, un valor inválido da 400, se cambia y se recuerda", async () => {
    const app = startDemoApp();
    try {
      const cookie = "demo_session=tok_demo_valid";
      const read1 = await fetch(`${app.baseUrl}/api/theme`, {
        headers: { cookie },
      });
      expect(read1.status).toBe(200);
      expect(await read1.json()).toEqual({
        theme: "dark",
        avatarUrl: `${UID_PUBLIC_URL}/avatars/demo.png`,
      });
      expect(uidProfileGetCalls).toBe(1);

      const badPatch = await fetch(`${app.baseUrl}/api/theme`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          origin: PUBLIC_BASE_URL,
          cookie,
        },
        body: JSON.stringify({ theme: "neon" }),
      });
      expect(badPatch.status).toBe(400);

      const goodPatch = await fetch(`${app.baseUrl}/api/theme`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          origin: PUBLIC_BASE_URL,
          cookie,
        },
        body: JSON.stringify({ theme: "light" }),
      });
      expect(goodPatch.status).toBe(200);
      expect(await goodPatch.json()).toEqual({ theme: "light" });

      const read2 = await fetch(`${app.baseUrl}/api/theme`, {
        headers: { cookie },
      });
      expect(read2.status).toBe(200);
      expect(await read2.json()).toEqual({
        theme: "light",
        avatarUrl: null,
      });
      expect(uidProfileGetCalls).toBe(1);
    } finally {
      app.stop();
    }
  });

  test("borrado: x-oid-service-key da 404; x-demo-service-key ejecuta el borrado recibido", async () => {
    const deleted: string[] = [];
    const app = startDemoApp({
      onDelete: async (accountId) => {
        deleted.push(accountId);
      },
    });
    const infoSpy = spyOn(console, "info").mockImplementation(() => {});
    try {
      const wrongHeader = await fetch(
        `${app.baseUrl}/internal/account-deletion`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-oid-service-key": DELETION_KEY,
          },
          body: JSON.stringify({ accountId: "usr_demo_del" }),
        },
      );
      expect(wrongHeader.status).toBe(404);
      expect(deleted).toEqual([]);

      const rightHeader = await fetch(
        `${app.baseUrl}/internal/account-deletion`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-demo-service-key": DELETION_KEY,
          },
          body: JSON.stringify({ accountId: "usr_demo_del" }),
        },
      );
      expect(rightHeader.status).toBe(200);
      expect(await rightHeader.json()).toEqual({ deleted: true });
      expect(deleted).toEqual(["usr_demo_del"]);
      expect(
        infoSpy.mock.calls.some((args) => String(args[0]).includes("[DEMO]")),
      ).toBe(true);
    } finally {
      infoSpy.mockRestore();
      app.stop();
    }
  });

  test("personalización: declarar la misma dirección después del grupo sustituye las 8 rutas del kit", async () => {
    const sessionCache = createSessionCache();
    const deps: OwnAppDeps = {
      appId: "demo",
      auidOptions: {
        auidUrl: AUID_PUBLIC_URL,
        auidInternalUrl: `http://127.0.0.1:${fakeAuid.port}`,
        clientId: "demo-client",
        clientSecret: "demo-secret",
      },
      uidOptions: {
        uidUrl: UID_PUBLIC_URL,
        uidInternalUrl: `http://127.0.0.1:${fakeUid.port}`,
        clientIpHeader: null,
      },
      clientIpHeader: null,
      sessionCache,
      isProd: () => false,
    };

    const app = new Elysia()
      .use(createAuthRoutes(deps))
      .use(createUidSignInRoutes({ ...deps, publicBaseUrl: PUBLIC_BASE_URL }))
      .use(createThemeRoutes(deps))
      .use(
        createInternalLogoutRoutes({
          sessionCache,
          logoutServiceKey: LOGOUT_KEY,
        }),
      )
      .use(
        createDeletionRoutes({
          appId: "demo",
          sessionCache,
          serviceKey: DELETION_KEY,
          deleteAccountData: async () => {},
        }),
      )
      .get("/api/auth/session", () => ({ custom: "session" }))
      .post("/api/auth/sign-out", () => ({ custom: "sign-out" }))
      .get("/api/auth/usuario-id", () => ({ custom: "sign-in" }))
      .get("/api/auth/usuario-id/callback", () => ({ custom: "callback" }))
      .get("/api/theme", () => ({ custom: "theme-get" }))
      .patch("/api/theme", () => ({ custom: "theme-patch" }))
      .post(INTERNAL_LOGOUT_PATH, () => ({ custom: "internal-logout" }))
      .post("/internal/account-deletion", () => ({ custom: "deletion" }));

    app.listen(0);
    const port = app.server?.port;
    if (!port) {
      throw new Error("No se pudo iniciar la app de personalización.");
    }
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      const cases: Array<{
        method: "GET" | "POST" | "PATCH";
        path: string;
        expected: string;
      }> = [
        { method: "GET", path: "/api/auth/session", expected: "session" },
        { method: "POST", path: "/api/auth/sign-out", expected: "sign-out" },
        { method: "GET", path: "/api/auth/usuario-id", expected: "sign-in" },
        {
          method: "GET",
          path: "/api/auth/usuario-id/callback",
          expected: "callback",
        },
        { method: "GET", path: "/api/theme", expected: "theme-get" },
        { method: "PATCH", path: "/api/theme", expected: "theme-patch" },
        {
          method: "POST",
          path: INTERNAL_LOGOUT_PATH,
          expected: "internal-logout",
        },
        {
          method: "POST",
          path: "/internal/account-deletion",
          expected: "deletion",
        },
      ];

      for (const { method, path, expected } of cases) {
        const res = await fetch(`${baseUrl}${path}`, {
          method,
          headers:
            method === "GET"
              ? undefined
              : {
                  "content-type": "application/json",
                  origin: PUBLIC_BASE_URL,
                },
          body: method === "GET" ? undefined : JSON.stringify({}),
          redirect: "manual",
        });
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ custom: expected });
      }
    } finally {
      void app.stop(true);
    }
  });
});
