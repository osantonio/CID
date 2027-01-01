import type { AuidClientOptions } from "./session/auid-client.ts";
import type { SessionCache } from "./session/session-cache.ts";
import type { UidClientOptions } from "./account/uid-client.ts";

export interface OwnAppDeps {
  appId: string;
  auidOptions: AuidClientOptions;
  uidOptions: UidClientOptions;
  clientIpHeader: string | null;
  sessionCache: SessionCache;
  isProd?: () => boolean;
  now?: () => number;
}

export function logTag(appId: string): string {
  return `[${appId.toUpperCase()}]`;
}
