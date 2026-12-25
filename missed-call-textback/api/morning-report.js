/** Its own serverless function: called by the platform's timer, not by a browser. */
import { handleMorningReport } from "../routes/morningReport.mjs";
import { getDeps, sendResult } from "./_deps.mjs";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "method not allowed" });
  }
  return sendResult(res, await handleMorningReport({ method: req.method }, getDeps()));
}
