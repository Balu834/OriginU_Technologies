/**
 * The same functions as lib/store.mjs, backed by Upstash Redis over its REST
 * API. This is the database in production, where there is no shared disk
 * between requests. Connecting an Upstash store to the Vercel project sets
 * KV_REST_API_URL and KV_REST_API_TOKEN by itself.
 *
 * Keys:
 *   session:<id>              a login, expires by itself
 *   rate:<key>                a windowed attempt counter
 *   user:<id>                 one account
 *   user-email:<email>        -> user id; written with NX so one email can
 *                                never get two accounts, even in a race
 *   workspace:<id>            one business
 *   call:<workspace>:<id>     one call, with what was said
 *   callrow:<workspace>:<id>  the same call without the transcript, so a
 *                             whole dashboard list is one small read
 *   calls:<workspace>         sorted set of call ids by time, per business
 */
import { callTime, callRow, CALL_LIST_LIMIT } from "./store.mjs";

export function createRedisStore(env = process.env, fetchImpl = globalThis.fetch) {
  const url = env.KV_REST_API_URL;
  const token = env.KV_REST_API_TOKEN;
  if (!url || !token) {
    throw new Error("the database is not connected: KV_REST_API_URL and KV_REST_API_TOKEN are missing");
  }

  async function command(...parts) {
    const res = await fetchImpl(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(parts),
    });
    const body = await res.json();
    if (body.error) throw new Error(`Redis command failed: ${body.error}`);
    return body.result;
  }

  const read = async (key) => {
    const raw = await command("GET", key);
    return raw ? JSON.parse(raw) : null;
  };

  return {
    async saveSession(id, session, ttlSeconds) {
      await command("SET", `session:${id}`, JSON.stringify(session), "EX", String(ttlSeconds));
    },
    getSession: (id) => read(`session:${id}`),
    async deleteSession(id) {
      await command("DEL", `session:${id}`);
    },

    async bumpRateLimit(key, windowSeconds) {
      const count = await command("INCR", `rate:${key}`);
      if (count === 1) await command("EXPIRE", `rate:${key}`, String(windowSeconds));
      return count;
    },

    async createUser(user) {
      const claimed = await command("SET", `user-email:${user.email}`, user.id, "NX");
      if (claimed !== "OK") return false;
      await command("SET", `user:${user.id}`, JSON.stringify(user));
      return true;
    },
    async saveUser(user) {
      await command("SET", `user:${user.id}`, JSON.stringify(user));
    },
    getUser: (id) => read(`user:${id}`),
    async getUserByEmail(email) {
      const id = await command("GET", `user-email:${email}`);
      return id ? read(`user:${id}`) : null;
    },

    async saveWorkspace(workspace) {
      await command("SET", `workspace:${workspace.id}`, JSON.stringify(workspace));
    },
    getWorkspace: (id) => read(`workspace:${id}`),

    async saveCall(workspaceId, call) {
      await command("SET", `call:${workspaceId}:${call.id}`, JSON.stringify(call));
      await command("SET", `callrow:${workspaceId}:${call.id}`, JSON.stringify(callRow(call)));
      await command("ZADD", `calls:${workspaceId}`, String(callTime(call)), call.id);
    },
    getCall: (workspaceId, id) => read(`call:${workspaceId}:${id}`),
    async listCalls(workspaceId, limit = CALL_LIST_LIMIT) {
      const ids = (await command("ZRANGE", `calls:${workspaceId}`, "0", String(limit - 1), "REV")) ?? [];
      if (!ids.length) return [];
      const raws = await command("MGET", ...ids.map((id) => `callrow:${workspaceId}:${id}`));
      return raws.filter(Boolean).map((r) => JSON.parse(r));
    },
  };
}
