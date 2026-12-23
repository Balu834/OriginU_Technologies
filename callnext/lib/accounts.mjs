/**
 * Accounts and the business each one belongs to.
 *
 * A user signs in; a workspace is their business, and holds the calls. A
 * user has exactly one workspace: their own, or one whose owner let them in
 * as staff with an invite link. The session carries only the user id: the
 * workspace is read from the stored account on every request, and the
 * workspace's own record says who its people are, so nothing a browser sends
 * can choose whose calls are shown.
 */
import crypto from "node:crypto";
import { hashPassword, verifyPassword, currentSession, parseCookies } from "./auth.mjs";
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

/** The most staff logins one business has. */
export const MAX_STAFF = 10;
const INVITE_DAYS = 7;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const isOwner = ({ user, workspace } = {}) => Boolean(user && workspace) && workspace.ownerUserId === user.id;
const belongsTo = (workspace, user) => workspace.ownerUserId === user.id || (workspace.members ?? []).some((m) => m.userId === user.id);

/** The invite still open on a business, or null. */
export const openInviteOf = (workspace, now = Date.now()) =>
  (workspace?.invite?.token && Date.parse(workspace.invite.expiresAt) > now ? workspace.invite : null);

/** The address of an invite link, without the site in front. `go` marks the second stop, inside the site. */
export const invitePath = (workspaceId, token, go = false) =>
  `/join?b=${encodeURIComponent(workspaceId)}&k=${encodeURIComponent(token)}${go ? "&go=1" : ""}`;

/** Remembers an invite while its person logs in or creates their login. */
export const JOIN_COOKIE = "cn_join";
export const joinCookie = (value, maxAgeSeconds) => `${JOIN_COOKIE}=${value}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}`;

async function findInvite(store, workspaceId, token, now = Date.now()) {
  if (!UUID.test(String(workspaceId ?? "")) || typeof token !== "string" || !token) return null;
  const workspace = await store.getWorkspace(workspaceId);
  const invite = openInviteOf(workspace, now);
  if (!invite) return null;
  const mine = Buffer.from(invite.token);
  const theirs = Buffer.from(token);
  return mine.length === theirs.length && crypto.timingSafeEqual(mine, theirs) ? workspace : null;
}

/** Where a remembered invite sends somebody who is signed in and has no business yet; null when there is none. */
export async function waitingInvite(ctx, store) {
  const [workspaceId, token] = String(parseCookies(ctx.headers?.cookie)[JOIN_COOKIE] ?? "").split(".");
  return (await findInvite(store, workspaceId, token)) ? invitePath(workspaceId, token, true) : null;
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

    /**
     * Makes the link that lets one person into the business as staff. It
     * works once and for a week, and a new link replaces the one before it.
     */
    async makeInvite(workspace, now = Date.now()) {
      if ((workspace.members ?? []).length >= MAX_STAFF) return { full: true };
      const invite = {
        token: crypto.randomBytes(24).toString("base64url"),
        createdAt: new Date(now).toISOString(), expiresAt: new Date(now + INVITE_DAYS * 86400000).toISOString(),
      };
      await store.saveWorkspace({ ...workspace, invite });
      return { invite };
    },

    cancelInvite: (workspace) => store.saveWorkspace({ ...workspace, invite: null }),

    /**
     * The business an invite link opens, or null. A wrong business, a wrong
     * or used-up token and an old link all give the same null.
     */
    openInvite: (workspaceId, token, now) => findInvite(store, workspaceId, token, now),

    /**
     * Lets the signed-in person into the business their link is for, and
     * uses the link up. Returns { workspace }, { gone: true } when the link
     * no longer works, or { error, workspace } with a sentence to show.
     */
    async join(user, workspaceId, token, name) {
      const workspace = await findInvite(store, workspaceId, token);
      if (!workspace) return { gone: true };
      const called = String(name ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
      if (!called) return { error: "Enter your name.", workspace };
      const now = new Date().toISOString();
      const members = [
        ...(workspace.members ?? []).filter((m) => m.userId !== user.id),
        { userId: user.id, email: user.email, name: called, joinedAt: now },
      ];
      await store.saveWorkspace({ ...workspace, members, invite: null });
      await store.saveUser({ ...user, workspaceId: workspace.id, name: called, updatedAt: now });
      return { workspace: { ...workspace, members, invite: null } };
    },

    /** Takes a staff login out of the business. The person keeps their login, with no business in it. */
    async removeMember(workspace, userId) {
      if (!(workspace.members ?? []).some((m) => m.userId === userId)) return false;
      await store.saveWorkspace({
        ...workspace,
        members: workspace.members.filter((m) => m.userId !== userId),
        // Their phone stops getting the business's alerts too.
        alertDevices: (workspace.alertDevices ?? []).filter((d) => d.userId !== userId),
      });
      const user = await store.getUser(userId);
      if (user?.workspaceId === workspace.id) await store.saveUser({ ...user, workspaceId: null, updatedAt: new Date().toISOString() });
      return true;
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
  // The business's own record decides: somebody its owner removed is out at once.
  return { user, workspace: workspace && belongsTo(workspace, user) ? workspace : null };
}
