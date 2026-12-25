/**
 * Its own serverless function: it is called by the platform's timer, not by
 * a browser, and it must keep answering even if the page bundle breaks.
 */
import { handleHeartbeat } from "../routes/heartbeat.mjs";
import { getDeps, sendResult } from "./_deps.mjs";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "method not allowed" });
  }
  return sendResult(res, await handleHeartbeat({ method: req.method }, getDeps()));
}
