/**
 * Persistence behind plain async functions, so nothing else touches a file
 * or a database directly. This version keeps everything in one JSON file
 * (or only in memory with `filePath: null`), for local runs and tests.
 * Production uses lib/store.redis.mjs, which has exactly the same functions.
 *
 * Calls are always read and written with a workspace id. There is no
 * function that lists calls across workspaces, so one business can never be
 * shown another's calls by a forgotten filter.
 */
import fs from "node:fs";
import path from "node:path";

const EMPTY = () => ({ sessions: {}, rateLimits: {}, users: {}, userByEmail: {}, workspaces: {}, calls: {} });

function readExpiring(bucket, key) {
  const entry = bucket[key];
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    delete bucket[key];
    return null;
  }
  return entry;
}

export function createStore(filePath = null) {
  let data = EMPTY();
  if (filePath && fs.existsSync(filePath)) {
    try {
      data = { ...EMPTY(), ...JSON.parse(fs.readFileSync(filePath, "utf8")) };
    } catch {
      data = EMPTY();
    }
  }

  function persist() {
    if (!filePath) return;
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  }

  return {
    async saveSession(id, session, ttlSeconds) {
      data.sessions[id] = { value: session, expiresAt: Date.now() + ttlSeconds * 1000 };
      persist();
    },
    async getSession(id) {
      return readExpiring(data.sessions, id)?.value ?? null;
    },
    async deleteSession(id) {
      delete data.sessions[id];
      persist();
    },

    /** Counts one more attempt in the current window and returns the count. */
    async bumpRateLimit(key, windowSeconds) {
      const existing = readExpiring(data.rateLimits, key);
      const count = (existing?.value ?? 0) + 1;
      data.rateLimits[key] = { value: count, expiresAt: existing?.expiresAt ?? Date.now() + windowSeconds * 1000 };
      persist();
      return count;
    },

    /** Saves a new user. False when the email already has an account. */
    async createUser(user) {
      if (data.userByEmail[user.email]) return false;
      data.userByEmail[user.email] = user.id;
      data.users[user.id] = user;
      persist();
      return true;
    },
    async saveUser(user) {
      data.users[user.id] = user;
      persist();
    },
    async getUser(id) {
      return data.users[id] ?? null;
    },
    async getUserByEmail(email) {
      const id = data.userByEmail[email];
      return id ? (data.users[id] ?? null) : null;
    },

    async saveWorkspace(workspace) {
      data.workspaces[workspace.id] = workspace;
      persist();
    },
    async getWorkspace(id) {
      return data.workspaces[id] ?? null;
    },

    /** Saving the same call id again replaces it, so a repeated delivery changes nothing. */
    async saveCall(workspaceId, call) {
      (data.calls[workspaceId] ??= {})[call.id] = call;
      persist();
    },
    async getCall(workspaceId, id) {
      return data.calls[workspaceId]?.[id] ?? null;
    },
    /** The newest calls first, without their transcripts. */
    async listCalls(workspaceId, limit = CALL_LIST_LIMIT) {
      return Object.values(data.calls[workspaceId] ?? {})
        .sort((a, b) => callTime(b) - callTime(a))
        .slice(0, limit)
        .map(callRow);
    },
  };
}

/** How many calls a dashboard loads at once. */
export const CALL_LIST_LIMIT = 300;

/** A call as the list shows it: everything except what was said, which only the call's own page needs. */
export function callRow(call) {
  const { transcript, ...row } = call;
  return row;
}

/** When a call happened, as a number, for ordering. */
export function callTime(call) {
  return Date.parse(call?.startedAt ?? call?.receivedAt ?? "") || 0;
}
