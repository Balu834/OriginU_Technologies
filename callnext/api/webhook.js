/**
 * POST /webhook in its own function: it is called by Sarvam, it must read
 * the RAW body to check a signature, and it should not share a cold start
 * or a failure with the pages.
 */
import { answer } from "./_app.mjs";

export const config = { api: { bodyParser: false } };

export default function handler(req, res) {
  if (req.method !== "POST") {
    res.statusCode = 405;
    res.setHeader("Allow", "POST");
    return res.end();
  }
  return answer(req, res);
}
