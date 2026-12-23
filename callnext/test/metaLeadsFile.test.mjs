/**
 * A leads file downloaded from Meta (Facebook and Instagram lead ads) is
 * picked on the import page as it comes. The rows here are made up, in the
 * shape of that file.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readLeadRows } from "../lib/leadImport.mjs";
import { dayKey, addDays } from "../lib/leads.mjs";
import { makeApp } from "./helpers.mjs";

const HEAD = ["id", "created_time", "ad_id", "ad_name", "adset_id", "adset_name", "campaign_id", "campaign_name", "form_id", "form_name", "is_organic", "platform", "full_name", "phone_number", "email", "city"];
const line = (o) => HEAD.map((h) => o[h] ?? "").join("\t");
const today = dayKey("Asia/Kolkata");
const lastWeek = addDays(today, -7);
const FILE = [
  HEAD.join("\t"),
  line({ id: "l:1001", created_time: `${lastWeek}T10:15:30+05:30`, ad_name: "Video 1", campaign_name: "Checkup offer", form_name: "Form A", is_organic: "false", platform: "fb", full_name: "Meena Rao", phone_number: "p:+919876500011", email: "meena@example.com", city: "Hyderabad" }),
  line({ id: "l:1002", created_time: `${lastWeek}T23:50:00+05:30`, campaign_name: "Checkup offer", platform: "ig", full_name: "Kiran", phone_number: "p:9876500012" }),
  line({ id: "l:1003", created_time: "not a date", platform: "fb", full_name: "Asha Devi", phone_number: "p:+919876500013" }),
  line({ id: "l:1004", created_time: `${lastWeek}T09:00:00+05:30`, platform: "fb", full_name: "No Number", phone_number: "" }),
].join("\n");

test("a Meta leads file is read as it comes: number, name, the day they asked, and where from", () => {
  const read = readLeadRows(FILE, { timezone: "Asia/Kolkata" });
  assert.equal(read.rows.length, 3);
  assert.deepEqual(read.skipped.map((s) => s.line), [5], "the row without a number is left out and counted");

  const [meena, kiran, asha] = read.rows;
  assert.equal(meena.name, "Meena Rao");
  assert.equal(meena.phone, "+919876500011", "Meta writes p: before the number");
  assert.equal(meena.email, "meena@example.com");
  assert.equal(meena.area, "Hyderabad");
  assert.equal(meena.source, "Facebook ad: Checkup offer");
  assert.equal(meena.enquiredOn, lastWeek);

  assert.equal(kiran.phone, "+919876500012");
  assert.equal(kiran.source, "Instagram ad: Checkup offer");
  assert.equal(kiran.enquiredOn, lastWeek, "late evening in India is still that day in India");

  assert.equal(asha.source, "Facebook ad");
  assert.equal("enquiredOn" in asha, false, "a date we cannot read is left empty, not guessed");
});

test("the day they asked is taken only from a column that plainly says so, and never from the future", () => {
  const tomorrow = addDays(today, 1);
  const read = readLeadRows(`Name\tPhone\tDate\tEnquiry date\nRavi\t9876500021\t${lastWeek}\t05/01/2024\nSana\t9876500022\t${lastWeek}\t${tomorrow}\nJohn\t9876500023\t\t31/02/2024`);
  assert.equal(read.rows[0].enquiredOn, "2024-01-05", "day first, the way dates are written in India");
  assert.equal("enquiredOn" in read.rows[1], false, "a day that has not come yet is not kept");
  assert.equal("enquiredOn" in read.rows[2], false, "31 February is not a day");

  const plain = readLeadRows(`Name\tPhone\tDate\nRavi\t9876500021\t${lastWeek}`);
  assert.equal("enquiredOn" in plain.rows[0], false, "a column called only Date could mean anything");
  assert.equal(plain.rows[0].source, "");
});

test("the import page takes the Meta file and saves the leads with their enquiry day", async () => {
  const app = makeApp();
  const { cookie, workspace } = await app.owner("owner@clinic.test", "City Dental Clinic");

  const start = await app.get("/leads/import", { cookie });
  assert.match(start.html, /Facebook or Instagram lead ads/);
  assert.match(start.html, /utf-16le/, "the page can read the file as Meta saves it");

  const check = await app.post("/leads/import", { text: FILE, source: "Typed by the owner", step: "check" }, { cookie });
  assert.equal(check.status, 200);
  assert.match(check.html, /Enquiry date/);
  assert.match(check.html, /Facebook ad: Checkup offer/);
  assert.doesNotMatch(check.html, new RegExp(`>${lastWeek}<`), "a day is shown in words, not as 2026-12-16");

  const done = await app.post("/leads/import", { text: FILE, source: "Typed by the owner", step: "add", own: "yes" }, { cookie });
  assert.equal(done.status, 200);
  const leads = await app.deps.leads.list(workspace.id);
  assert.equal(leads.length, 3);
  const meena = leads.find((l) => l.phone === "+919876500011");
  assert.equal(meena.enquiredOn, lastWeek);
  assert.equal(meena.source, "Facebook ad: Checkup offer", "the ad wins over what the owner typed");
  assert.equal(meena.createdVia, "import");
});
