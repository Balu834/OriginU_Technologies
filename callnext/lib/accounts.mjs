/**
 * Accounts and the business each one belongs to.
 *
 * A user signs in; a workspace is their business, and holds the calls. For
 * now a user has exactly one workspace and is its owner. The session carries
 * only the user id: the workspace is read from the stored account on every
 * request, so nothing a browser sends can choose whose calls are shown.
 */
import crypto from "node:crypto";
import { hashPassword, verifyPassword, currentSession } from "./auth.mjs";
import { toE164 } from "./phone.mjs";

export function normaliseEmail(email) {
  return String(email ?? "").trim().toLowerCase();
}

export function isValidEmail(email) {
  const e = normaliseEmail(email);
  return e.length >= 3 && e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
}

/** Long enough to be worth hashing; the real protection is scrypt plus the attempt limit. */
export function isAcceptablePassword(password) {
  return typeof password === "string" && password.length >= 10 && password.length <= 200;
}

function newUser({ email, password, googleSub }) {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    email: normaliseEmail(email),
    passwordHash: hashPassword(password),
    ...(googleSub ? { googleSub } : {}),
    workspaceId: null,
    createdAt: now,
    updatedAt: now,
  };
}

export function createAccountService(store) {
  return {
    findByEmail: (email) => store.getUserByEmail(normaliseEmail(email)),

    /**
     * Registers a user. Null when the email is taken or the input is not
     * acceptable; the caller shows one message for both, so sign-up cannot
     * be used to find out which addresses have accounts.
     */
    async signUp({ email, password }) {
      if (!isValidEmail(email) || !isAcceptablePassword(password)) return null;
      const user = newUser({ email, password });
      return (await store.createUser(user)) ? user : null;
    },

    async authenticate({ email, password }) {
      const user = await store.getUserByEmail(normaliseEmail(email));
      // Hash even when there is no such user, so a missing account and a
      // wrong password take about the same time.
      const hash = user?.passwordHash ?? hashPassword("no-such-user-placeholder");
      const ok = verifyPassword(String(password ?? ""), hash);
      return ok && user ? user : null;
    },

    /**
     * Signs in with a Google identity whose email Google has verified.
     * An existing account with that email is linked on first use, and from
     * then on only that same Google account can sign in to it this way. A
     * new email gets a new account with a random password nobody knows; the
     * owner can set a real one through "Forgot password?".
     */
    async signInWithGoogle({ email, sub }) {
      if (!isValidEmail(email) || typeof sub !== "string" || !sub) return null;
      const existing = await store.getUserByEmail(normaliseEmail(email));
      if (existing) {
        if (existing.googleSub && existing.googleSub !== sub) return null;
        if (existing.googleSub) return { user: existing, created: false };
        // Nobody has proved they own this email until now: sign-up does not
        // check it. So whoever set the password may not be this person. The
        // password is replaced with one nobody knows and every earlier login
        // is ended; the owner can set a new password with "Forgot password?".
        const now = new Date().toISOString();
        const linked = {
          ...existing, googleSub: sub, passwordHash: hashPassword(crypto.randomBytes(32).toString("hex")),
          sessionsValidFrom: now, updatedAt: now,
        };
        await store.saveUser(linked);
        return { user: linked, created: false };
      }
      const user = newUser({ email, password: crypto.randomBytes(32).toString("hex"), googleSub: sub });
      return (await store.createUser(user)) ? { user, created: true } : null;
    },

    async setPassword(userId, password) {
      if (!isAcceptablePassword(password)) return false;
      const user = await store.getUser(userId);
      if (!user) return false;
      // A new password also ends every login made with the old one.
      const now = new Date().toISOString();
      await store.saveUser({ ...user, passwordHash: hashPassword(password), sessionsValidFrom: now, updatedAt: now });
      return true;
    },

    /**
     * Creates the user's business. The id is made here, on the server, so a
     * browser cannot pick one and land in somebody else's workspace.
     * Returns { workspace } or { error } with a sentence to show.
     */
    async createWorkspaceFor(user, { name, ownerName, whatsapp }) {
      const clean = (v) => String(v ?? "").trim().slice(0, 120);
      if (!clean(name)) return { error: "Enter your business name." };
      if (!clean(ownerName)) return { error: "Enter your name." };
      const number = toE164(String(whatsapp ?? ""));
      if (!number) return { error: "That WhatsApp number doesn't look right. Use the full number, for example 98765 43210." };

      const now = new Date().toISOString();
      const workspace = {
        id: crypto.randomUUID(), name: clean(name), ownerName: clean(ownerName), whatsapp: number,
        ownerUserId: user.id, timezone: "Asia/Kolkata", createdAt: now,
      };
      await store.saveWorkspace(workspace);
      await store.saveUser({ ...user, workspaceId: workspace.id, updatedAt: now });
      return { workspace };
    },
  };
}

/**
 * Who a request is acting as: { user, workspace } (workspace is null until
 * the user has set up their business), or null when nobody is signed in.
 */
export async function actorFor(ctx, store) {
  const session = await currentSession(ctx, store);
  if (!session?.userId) return null;
  const user = await store.getUser(session.userId);
  if (!user) return null;
  if (user.sessionsValidFrom && String(session.createdAt ?? "") < user.sessionsValidFrom) return null;
  const workspace = user.workspaceId ? await store.getWorkspace(user.workspaceId) : null;
  return { user, workspace };
}
