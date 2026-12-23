/**
 * Alerts on a phone or computer, through the push service the browser
 * itself uses (Web Push, with VAPID to say who is sending).
 *
 * A push from here carries no words. The service worker shows one fixed
 * line, so nothing about a lead leaves our server and nothing needs
 * encrypting. The server's key pair is made once and kept in the store.
 */
import crypto from "node:crypto";

const b64 = (bytes) => Buffer.from(bytes).toString("base64url");

/** The push services browsers use (Chrome and others, Firefox, Safari, Edge). We post nowhere else. */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];

export function isPushEndpoint(endpoint) {
  if (typeof endpoint !== "string" || endpoint.length > 1000) return false;
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && !url.username && !url.port && PUSH_HOSTS.some((host) => host.test(url.hostname));
  } catch {
    return false;
  }
}

/** A new key pair: the public half in the form browsers ask for, the private half as PEM. */
export function newServerKeys() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  const { x, y } = publicKey.export({ format: "jwk" });
  return {
    publicKey: b64(Buffer.concat([Buffer.from([4]), Buffer.from(x, "base64url"), Buffer.from(y, "base64url")])),
    privateKey: privateKey.export({ format: "pem", type: "pkcs8" }),
  };
}

/** The Authorization header that tells a push service this push is ours. Good for 12 hours. */
export function vapidHeader(endpoint, keys, subject, now = Date.now()) {
  const part = (value) => b64(JSON.stringify(value));
  const unsigned = `${part({ typ: "JWT", alg: "ES256" })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })}`;
  const signature = crypto.sign("sha256", Buffer.from(unsigned), { key: keys.privateKey, dsaEncoding: "ieee-p1363" });
  return `vapid t=${unsigned}.${b64(signature)}, k=${keys.publicKey}`;
}

export function createPusher({ fetchFn = fetch } = {}) {
  return {
    /** Posts one empty push. "sent", "gone" (the device no longer takes them) or "failed". */
    async send(endpoint, keys, subject) {
      try {
        const res = await fetchFn(endpoint, {
          method: "POST",
          headers: { Authorization: vapidHeader(endpoint, keys, subject), TTL: "86400", Urgency: "high" },
          signal: AbortSignal.timeout(4000),
        });
        if (res.status === 404 || res.status === 410) return "gone";
        return res.ok ? "sent" : "failed";
      } catch {
        return "failed";
      }
    },
  };
}
