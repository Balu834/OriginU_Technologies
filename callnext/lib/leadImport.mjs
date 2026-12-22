/**
 * Reading a list of leads that somebody pasted from Excel or picked as a
 * file. Rows copied out of a spreadsheet arrive with tabs between the
 * cells; a .csv file has commas (or semicolons) and may wrap a cell in
 * double quotes.
 *
 * The first row is treated as headings when it holds words we know
 * ("Name", "Mobile", ...). Without headings, the column that is mostly
 * phone numbers is the phone, and the first other column is the name.
 *
 * Nothing is guessed about a row that has no usable phone number: it is
 * left out and counted, with its line number, so the owner can fix the file.
 */
import { toE164 } from "./phone.mjs";
import { cleanTags } from "./leads.mjs";

/** The most rows one import takes. */
export const MAX_IMPORT_ROWS = 2000;

const HEADINGS = {
  name: ["name", "full name", "customer", "customer name", "lead", "lead name", "contact", "contact name", "client", "client name", "patient", "patient name", "student", "student name", "first name", "పేరు", "नाम"],
  phone: ["phone", "mobile", "number", "phone number", "mobile number", "contact number", "phone no", "mobile no", "contact no", "whatsapp", "whatsapp number", "cell", "tel", "telephone", "ph", "mob", "ఫోన్", "फोन", "मोबाइल"],
  email: ["email", "e-mail", "mail", "email id", "email address"],
  need: ["need", "requirement", "requirements", "enquiry", "inquiry", "interest", "interested in", "service", "product", "course", "treatment", "message", "note", "notes", "remarks", "comment", "comments", "details"],
  area: ["area", "location", "city", "locality", "address", "place"],
  source: ["source", "lead source", "channel", "campaign", "from"],
  value: ["value", "amount", "budget", "deal value", "price", "fees", "fee"],
  tags: ["tags", "tag", "label", "labels"],
};
const FIELD_OF = new Map(Object.entries(HEADINGS).flatMap(([field, words]) => words.map((w) => [w, field])));
const headingKey = (cell) => String(cell ?? "").toLowerCase().replace(/[._:*#()]/g, " ").replace(/\s+/g, " ").trim();

/** Splits pasted or uploaded text into rows of cells. */
export function parseTable(text) {
  const source = String(text ?? "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const firstLine = source.split("\n").find((l) => l.trim()) ?? "";
  const delimiter = firstLine.includes("\t") ? "\t" : (firstLine.split(";").length > firstLine.split(",").length ? ";" : ",");

  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delimiter) { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  row.push(cell);
  rows.push(row);
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean));
}

/** A phone number as a spreadsheet may have left it: "9.8765E+09", "98765-43210", "'+91 98765 43210". */
function phoneOf(cell) {
  let text = String(cell ?? "").trim().replace(/^'/, "");
  if (/^\d(\.\d+)?e\+?\d+$/i.test(text)) text = String(Math.round(Number(text)));
  if (/^\d+\.0+$/.test(text)) text = text.replace(/\.0+$/, "");
  const number = toE164(text);
  // A real mobile or landline, not a row number or a year.
  return number && number.replace(/\D/g, "").length >= 10 ? number : "";
}

function columnsOf(rows) {
  const first = rows[0] ?? [];
  const named = first.map((cell) => FIELD_OF.get(headingKey(cell)) ?? null);
  if (named.includes("phone") || (named.includes("name") && named.filter(Boolean).length >= 2)) {
    const columns = {};
    named.forEach((field, i) => { if (field && columns[field] === undefined) columns[field] = i; });
    return { columns, hasHeadings: true };
  }
  // No headings: find the phone column by what is in it.
  const width = Math.max(...rows.map((r) => r.length), 0);
  let phone = -1;
  let best = 0;
  for (let c = 0; c < width; c += 1) {
    const hits = rows.filter((r) => phoneOf(r[c])).length;
    if (hits > best) { best = hits; phone = c; }
  }
  const columns = {};
  if (phone >= 0) columns.phone = phone;
  const name = Array.from({ length: width }, (_, c) => c).find((c) => c !== phone);
  if (name !== undefined) columns.name = name;
  return { columns, hasHeadings: false };
}

/**
 * Turns the text into leads ready to add.
 * Returns { rows, skipped: [{ line, why }], total, columns, tooMany }.
 */
export function readLeadRows(text) {
  const table = parseTable(text);
  if (!table.length) return { rows: [], skipped: [], total: 0, columns: {}, tooMany: false };
  const { columns, hasHeadings } = columnsOf(table);
  const body = hasHeadings ? table.slice(1) : table;
  const tooMany = body.length > MAX_IMPORT_ROWS;
  const cellOf = (row, field) => (columns[field] === undefined ? "" : String(row[columns[field]] ?? "").replace(/\s+/g, " ").trim());

  const rows = [];
  const skipped = [];
  const seen = new Set();
  body.slice(0, MAX_IMPORT_ROWS).forEach((row, i) => {
    const line = i + 1 + (hasHeadings ? 1 : 0);
    const phone = phoneOf(cellOf(row, "phone"));
    if (!phone) return skipped.push({ line, why: columns.phone === undefined ? "no phone column was found" : "no valid phone number" });
    if (seen.has(phone)) return skipped.push({ line, why: "the same number is on an earlier line" });
    seen.add(phone);
    const value = cellOf(row, "value").replace(/[₹,\s]|rs\.?|inr|\/-/gi, "");
    const email = cellOf(row, "email").toLowerCase();
    rows.push({
      name: cellOf(row, "name").slice(0, 120), phone,
      email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email.slice(0, 254) : "",
      need: cellOf(row, "need").slice(0, 300), area: cellOf(row, "area").slice(0, 120), source: cellOf(row, "source").slice(0, 60),
      value: /^\d{1,10}(\.\d+)?$/.test(value) ? Math.round(Number(value)) : 0,
      tags: cleanTags(cellOf(row, "tags")),
    });
  });
  return { rows, skipped, total: body.length, columns, tooMany };
}

/** Leads as a .csv file that opens cleanly in Excel. `rows` are arrays of cells. */
export function toCsv(rows) {
  const cell = (value) => {
    let text = String(value ?? "");
    // A cell that starts like a formula is given a leading quote mark, so a spreadsheet shows it as words.
    if (/^[=+\-@\t\r]/.test(text) && !/^\+\d[\d ]*$/.test(text)) text = `'${text}`;
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return `\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
}
