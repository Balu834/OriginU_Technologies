/**
 * /meta/webhook in its own function, like /webhook: it is called by Meta, it
 * must read the RAW body to check a signature, and it should not share a
 * cold start or a failure with the pages. GET is Meta's one-time check of
 * the address; POST is a new lead.
 */
import { answer } from "./_app.mjs";

export const config = { api: { bodyParser: false } };

export default function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST") {
    res.statusCode = 405;
    res.setHeader("Allow", "GET, POST");
    return res.end();
  }
  return answer(req, res);
}
