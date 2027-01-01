import { SQL } from "bun";
import { getDatabaseUrl } from "../env.ts";

export const DEFAULT_DB_CONNECTION_TIMEOUT_SECONDS = 5;

export function createDbClient(url: string = getDatabaseUrl()): SQL {
  return new SQL({
    url,
    connectionTimeout: DEFAULT_DB_CONNECTION_TIMEOUT_SECONDS,
  });
}
