/**
 * Persistence behind plain async functions, so nothing else touches a file
 * or a database directly. This version keeps everything in one JSON file
 * (or only in memory with `filePath: null`), for local runs and tests.
 * Production uses lib/store.redis.mjs, which has exactly the same functions.
 *
 * Calls and leads are always read and written with a workspace id. There is
 * no function that lists either across workspaces, so one business can never
 * be shown another's by a forgotten filter.
 */
import fs from "node:fs";
import path from "node:path";

const EMPTY = () => ({
  sessions: {}, rateLimits: {}, users: {}, userByEmail: {}, workspaces: {}, calls: {},
  leads: {}, leadPhones: {}, leadLogs: {}, settings: {}, metaPages: {},
});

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

    /** One value for the whole app, made the first time it is asked for and the same ever after. */
    async settingOnce(name, make) {
      if (data.settings[name] === undefined) {
        data.settings[name] = make();
        persist();
      }
      return data.settings[name];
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

    /** One lead. Saving the same id again replaces it. */
    async saveLead(workspaceId, lead) {
      (data.leads[workspaceId] ??= {})[lead.id] = lead;
      persist();
    },
    /** Many leads at once, each with its number pointing at it. For an import that has already left out repeats. */
    async saveLeads(workspaceId, leads) {
      const rows = (data.leads[workspaceId] ??= {});
      const phones = (data.leadPhones[workspaceId] ??= {});
      for (const lead of leads) {
        rows[lead.id] = lead;
        if (lead.phone) phones[lead.phone] = lead.id;
      }
      persist();
    },
    async getLead(workspaceId, id) {
      return data.leads[workspaceId]?.[id] ?? null;
    },
    /** Every lead of one business, in no particular order. */
    async listLeads(workspaceId) {
      return Object.values(data.leads[workspaceId] ?? {});
    },
    /** Removes a lead and its history. Its number is released separately. */
    async deleteLead(workspaceId, id) {
      delete data.leads[workspaceId]?.[id];
      delete data.leadLogs[workspaceId]?.[id];
      persist();
    },

    /**
     * One number belongs to one lead. True when `id` now holds the number (or
     * already did); false when another lead has it.
     */
    async claimLeadPhone(workspaceId, phone, id) {
      const phones = (data.leadPhones[workspaceId] ??= {});
      if (phones[phone] && phones[phone] !== id) return false;
      phones[phone] = id;
      persist();
      return true;
    },
    async releaseLeadPhone(workspaceId, phone) {
      delete data.leadPhones[workspaceId]?.[phone];
      persist();
    },
    async getLeadIdByPhone(workspaceId, phone) {
      return data.leadPhones[workspaceId]?.[phone] ?? null;
    },

    /** What has happened with one lead, newest first. */
    async getLeadLog(workspaceId, id) {
      return data.leadLogs[workspaceId]?.[id] ?? [];
    },
    async saveLeadLog(workspaceId, id, entries) {
      (data.leadLogs[workspaceId] ??= {})[id] = entries;
      persist();
    },
    /** Many histories at once: { leadId: entries }. */
    async saveLeadLogs(workspaceId, logsById) {
      Object.assign((data.leadLogs[workspaceId] ??= {}), logsById);
      persist();
    },

    /**
     * A Facebook Page whose new leads come to one business (lib/meta.mjs).
     * False when another business already has that Page.
     */
    async saveMetaPage(page) {
      const held = data.metaPages[page.id];
      if (held && held.workspaceId !== page.workspaceId) return false;
      data.metaPages[page.id] = page;
      persist();
      return true;
    },
    async getMetaPage(id) {
      return data.metaPages[id] ?? null;
    },
    async deleteMetaPage(id) {
      delete data.metaPages[id];
      persist();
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
