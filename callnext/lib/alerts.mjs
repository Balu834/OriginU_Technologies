/**
 * Who gets an alert, and when. Each person switches alerts on for their own
 * phone or computer; the device's push address is kept on the business's
 * record with that person's id. An alert goes out when an enquiry comes in
 * through the form, and when a call ends with somebody interested or asking
 * to be called back.
 */
import { newServerKeys, isPushEndpoint, createPusher } from "./push.mjs";
import { logError } from "./logger.mjs";

/** The most devices one business has alerts on. */
export const MAX_DEVICES = 20;

export function createAlertService(deps) {
  let own;
  // Tests put their own sender on deps; otherwise the real one is made on first use.
  const pusher = () => deps.pusher ?? (own ??= createPusher());
  const keys = () => deps.store.settingOnce("push-keys", newServerKeys);
  const devicesOf = (workspace) => workspace?.alertDevices ?? [];

  return {
    publicKey: async () => (await keys()).publicKey,

    /** Remembers this person's device. False when the address is not a browser push service's. */
    async addDevice(workspace, user, endpoint) {
      if (!isPushEndpoint(endpoint)) return false;
      const others = devicesOf(workspace).filter((d) => d.endpoint !== endpoint);
      const alertDevices = [...others, { endpoint, userId: user.id, at: new Date().toISOString() }].slice(-MAX_DEVICES);
      await deps.store.saveWorkspace({ ...workspace, alertDevices });
      return true;
    },

    async removeDevice(workspace, user, endpoint) {
      const kept = devicesOf(workspace).filter((d) => !(d.endpoint === endpoint && d.userId === user.id));
      if (kept.length !== devicesOf(workspace).length) await deps.store.saveWorkspace({ ...workspace, alertDevices: kept });
    },

    /**
     * Sends an empty push to every device of the business, or only to one
     * person's. A device that no longer takes them is forgotten.
     * Returns { sent }.
     */
    async notify(workspaceId, { userId } = {}) {
      const devices = devicesOf(await deps.store.getWorkspace(workspaceId)).filter((d) => !userId || d.userId === userId);
      if (!devices.length) return { sent: 0 };
      const serverKeys = await keys();
      const subject = String(deps.config.PUBLIC_BASE_URL ?? "").trim();
      const results = await Promise.all(devices.map((d) =>
        Promise.resolve().then(() => pusher().send(d.endpoint, serverKeys, subject)).catch(() => "failed")));
      const gone = new Set(devices.filter((_, i) => results[i] === "gone").map((d) => d.endpoint));
      if (gone.size) {
        const fresh = await deps.store.getWorkspace(workspaceId);
        await deps.store.saveWorkspace({ ...fresh, alertDevices: devicesOf(fresh).filter((d) => !gone.has(d.endpoint)) });
      }
      return { sent: results.filter((r) => r === "sent").length };
    },
  };
}

/** Sends the business its alert. A failure here never breaks the enquiry or the call that caused it. */
export async function alertQuietly(deps, workspaceId) {
  try {
    await deps.alerts.notify(workspaceId);
  } catch (err) {
    logError("alert_not_sent", err, {});
  }
}
