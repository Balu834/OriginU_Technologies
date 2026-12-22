/** Every page of the site, in one function. vercel.json sends all page addresses here. */
import { answer } from "./_app.mjs";

// The body is read raw, so forms and JSON are parsed by our own code.
export const config = { api: { bodyParser: false } };

export default answer;
