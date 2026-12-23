/**
 * The board, the follow-up list, import and reports. They are built from the
 * pieces in lib/leadViews.mjs, and count only the signed-in business's own
 * leads: no number on these pages is an estimate or an example.
 */
import { formatPhone, formatTalkTime } from "./calls.mjs";
import { STAGES, leadName, formatRupees, formatDay, dayKey, MAX_LEADS } from "./leads.mjs";
import { MAX_IMPORT_ROWS } from "./leadImport.mjs";
import { crmPage, flash, stagePill, quickButtons, nextStepHtml, isNoNextStep, shownTitle, shownSource, field, e } from "./leadViews.mjs";
import { t, tn, lang, scriptWords } from "./i18n.mjs";

const CRM_STYLES = `
  .board { display:grid; grid-auto-flow:column; grid-auto-columns:minmax(250px,1fr); gap:14px; overflow-x:auto; padding-bottom:10px;
           scroll-snap-type:x proximity; align-items:start; }
  .col { scroll-snap-align:start; border-radius:var(--radius); border:1px solid var(--line); background:var(--wash); padding:12px; min-width:0; }
  .col.over { border-color:var(--accent); box-shadow:0 0 0 4px color-mix(in srgb, var(--accent) 18%, transparent); }
  .col-head { display:flex; align-items:center; gap:8px; padding:2px 4px 10px; }
  .col-head i { width:10px; height:10px; border-radius:50%; background:var(--c); flex:none; }
  .col-head b { font-family:var(--display); font-size:15.5px; }
  .col-head span { margin-left:auto; font-size:13px; color:var(--muted); font-variant-numeric:tabular-nums; white-space:nowrap; }
  .cards { display:grid; grid-template-columns:minmax(0,1fr); gap:10px; min-height:44px; }
  .kcard { display:grid; grid-template-columns:minmax(0,1fr); gap:6px; padding:12px; border-radius:14px; border:1px solid var(--line); background:var(--card); box-shadow:var(--shadow); }
  .kcard[draggable="true"] { cursor:grab; }
  .kcard.dragging { opacity:.45; }
  .kcard a.kname { font-weight:650; color:inherit; text-decoration:none; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .kcard a.kname:hover { color:var(--accent); }
  .kcard small { color:var(--muted); font-size:13.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .kcard .knext { font-size:13.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .kcard .knext.none { color:var(--muted); }
  .kfoot { display:flex; gap:8px; align-items:center; justify-content:space-between; }
  .kfoot b { font-size:14px; font-variant-numeric:tabular-nums; white-space:nowrap; }
  .kcard form { margin:0 0 0 auto; display:flex; gap:6px; min-width:0; }
  .kcard select { min-height:34px; min-width:0; width:100%; max-width:170px; padding:0 8px; border-radius:10px; border:1px solid var(--line); background:var(--card); color:var(--ink); font:600 13px/1 var(--sans); }
  .col-more { display:block; padding:10px 4px 2px; font-size:14px; font-weight:650; }
  .col-empty { padding:10px 4px; font-size:13.5px; color:var(--muted); }

  .group-head { display:flex; align-items:baseline; gap:10px; }
  .group-head span { color:var(--muted); font-size:14px; }
  .frows { margin:12px -22px -22px; }
  .frow { display:grid; grid-template-columns:minmax(0,1fr) auto auto; gap:14px; align-items:center; padding:13px 22px; border-top:1px solid var(--line); }
  .frow:last-child { border-radius:0 0 var(--radius) var(--radius); }
  .frow form { margin:0; }
  .frow a.fname { font-weight:650; color:inherit; text-decoration:none; }
  .frow a.fname:hover { color:var(--accent); }
  .frow p { overflow-wrap:anywhere; }
  .frow small { color:var(--muted); font-size:14px; }
  .frow .lacts { min-width:0; }
  .hintbar { display:flex; gap:12px; align-items:center; flex-wrap:wrap; padding:14px 18px; border-radius:14px; border:1px dashed var(--line); background:var(--wash); font-size:15px; }

  .ptable { width:100%; border-collapse:collapse; margin-top:12px; font-size:14.5px; }
  .ptable th { text-align:left; font-size:12.5px; letter-spacing:.06em; text-transform:uppercase; color:var(--muted); padding:8px 10px; border-bottom:1px solid var(--line); }
  .ptable td { padding:9px 10px; border-bottom:1px solid var(--line); overflow-wrap:anywhere; vertical-align:top; }
  .ptable td.num, .ptable th.num { text-align:right; font-variant-numeric:tabular-nums; white-space:nowrap; }
  .scroll-x { overflow-x:auto; }
  .sums { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; margin-top:14px; }
  .sums div { padding:14px; border-radius:14px; border:1px solid var(--line); background:var(--wash); }
  .sums b { display:block; font:800 28px/1.1 var(--display); letter-spacing:-.02em; font-variant-numeric:tabular-nums; }
  .sums span { font-size:14px; color:var(--muted); }
  .skipped { margin:12px 0 0; padding-left:20px; color:var(--muted); font-size:14.5px; }
  .filebox { display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin:-4px 0 16px; font-size:14.5px; color:var(--muted); }
  .filebox input { max-width:100%; font:500 14.5px/1.3 var(--sans); color:var(--ink); }

  .funnel { display:grid; gap:10px; margin-top:14px; }
  .frung { display:grid; grid-template-columns:120px minmax(0,1fr) auto; gap:12px; align-items:center; font-size:14.5px; }
  .frung .track { height:26px; border-radius:8px; background:var(--wash); border:1px solid var(--line); overflow:hidden; }
  .frung .fill { display:block; height:100%; width:var(--w); min-width:3px; background:var(--c); border-radius:7px 0 0 7px; animation:grow .9s cubic-bezier(.2,.9,.2,1) backwards; }
  .frung .fill.zero { min-width:0; }
  .frung b { font-variant-numeric:tabular-nums; min-width:92px; text-align:right; }
  .frung b small { font-weight:500; color:var(--muted); }
  @keyframes grow { from { width:0; } }
  .bars.b14 { grid-template-columns:repeat(14,minmax(0,1fr)); gap:clamp(4px,1vw,12px); }
  .bars.b14 .bar span { font-size:12px; }
  .grid3 { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:20px; }

  @media (max-width: 980px) { .grid3 { grid-template-columns:minmax(0,1fr); } }
  @media (max-width: 760px) {
    .board { grid-auto-columns:82%; }
    .frow { grid-template-columns:minmax(0,1fr) auto; }
    .frow .lacts { grid-column:1; justify-content:flex-start; }
    .sums { grid-template-columns:minmax(0,1fr); }
    .frung { grid-template-columns:96px minmax(0,1fr) auto; }
    .frung b { min-width:0; }
  }
`;

// ------------------------------------------------------------------ the board

/** How many cards a column shows before it links to the full list. */
const CARDS_PER_COLUMN = 25;

function card(lead, workspace, today) {
  const sub = lead.need || lead.lastCall?.summary || (lead.name && lead.phone ? formatPhone(lead.phone) : "") || shownSource(lead.source);
  const next = nextStepHtml(lead, today);
  return `<article class="kcard" data-lead="${lead.id}">
      <a class="kname" href="/lead?id=${lead.id}">${e(leadName(lead))}</a>
      ${sub ? `<small>${e(sub)}</small>` : ""}
      ${next ? `<span class="knext${isNoNextStep(next) ? " none" : ""}">${next}</span>` : ""}
      <div class="kfoot">
        <b>${e(formatRupees(lead.value))}</b>
        <form method="post" action="/lead/stage">
          <input type="hidden" name="id" value="${lead.id}"><input type="hidden" name="back" value="/pipeline">
          <select name="stage" data-auto aria-label="${t("Move {name} to", { name: e(leadName(lead)) })}">
            ${STAGES.map((s) => `<option value="${s.key}"${s.key === lead.stage ? " selected" : ""}>${s.key === lead.stage ? e(t(s.label)) : t("Move to {stage}", { stage: e(t(s.label)) })}</option>`).join("")}
          </select>
          <button class="btn btn-line btn-sm" type="submit" data-auto-hide>${t("Move")}</button>
        </form>
      </div>
    </article>`;
}

/** Dragging a card to another column, for a mouse only. Phones use the "Move to" list on each card. It is handed its words as M. */
const BOARD_SCRIPT = String.raw`(function(M){
if(!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
var dragged=null;
document.querySelectorAll('.kcard').forEach(function(c){
  c.setAttribute('draggable','true');
  c.addEventListener('dragstart',function(ev){ dragged=c; c.classList.add('dragging'); ev.dataTransfer.effectAllowed='move'; ev.dataTransfer.setData('text/plain',c.getAttribute('data-lead')); });
  c.addEventListener('dragend',function(){ c.classList.remove('dragging'); dragged=null; });
});
document.querySelectorAll('.col').forEach(function(col){
  col.addEventListener('dragover',function(ev){ if(dragged){ ev.preventDefault(); col.classList.add('over'); } });
  col.addEventListener('dragleave',function(ev){ if(!col.contains(ev.relatedTarget)) col.classList.remove('over'); });
  col.addEventListener('drop',function(ev){
    ev.preventDefault(); col.classList.remove('over');
    var c=dragged, stage=col.getAttribute('data-stage'); if(!c||c.closest('.col')===col) return;
    var body=new URLSearchParams({id:c.getAttribute('data-lead'),stage:stage});
    fetch('/lead/stage',{method:'POST',headers:{'Accept':'application/json','Content-Type':'application/x-www-form-urlencoded'},body:body.toString()})
      .then(function(r){ if(!r.ok) throw 0; location.reload(); })
      .catch(function(){ alert(M.failed); });
  });
});
})`;
const BOARD_WORDS = { failed: "That did not save. Check your connection and try again." };

export function pipelinePage({ workspace, board, total, today, message = "", helpUrl = "" }) {
  const open = board.filter((s) => s.open);
  const openCount = open.reduce((sum, s) => sum + s.count, 0);
  const openValue = open.reduce((sum, s) => sum + s.value, 0);
  const counted = openValue
    ? tn(openCount, "{n} open lead, worth {value}.", "{n} open leads, worth {value}.", { value: e(formatRupees(openValue)) })
    : tn(openCount, "{n} open lead.", "{n} open leads.");
  const columns = board.map((stage) => `<section class="col" data-stage="${stage.key}" aria-label="${e(t(stage.label))}">
      <div class="col-head" style="--c:var(--s-${stage.key})"><i></i><b>${e(t(stage.label))}</b>
        <span>${stage.count}${stage.value ? ` · ${e(formatRupees(stage.value))}` : ""}</span></div>
      <div class="cards">
        ${stage.leads.slice(0, CARDS_PER_COLUMN).map((lead) => card(lead, workspace, today)).join("") || `<p class="col-empty">${e(t(stage.hint))}</p>`}
      </div>
      ${stage.count > CARDS_PER_COLUMN ? `<a class="col-more" href="/leads?stage=${stage.key}">${t("See all {n}", { n: stage.count })}</a>` : ""}
    </section>`).join("");

  return crmPage({
    workspace, active: "pipeline", title: t("Pipeline"), helpUrl, styles: CRM_STYLES, script: `${BOARD_SCRIPT}(${scriptWords(BOARD_WORDS)});`,
    head: `<div class="head-row">
      <div><p class="eyebrow">${t("Your pipeline")}</p><h1>${t("Pipeline")}</h1>
        <p class="lede">${total
    ? `${counted} ${t("Move a lead as it gets closer to buying.")}`
    : t("Each lead sits in the stage it has reached. Move it as it gets closer to buying.")}</p></div>
      <div class="head-acts"><a class="btn btn-primary" href="/leads/new">${t("Add a lead")}</a></div>
    </div>
    ${flash(message)}`,
    body: total ? `<div class="board">${columns}</div>` : `<section class="card panel">
      <div class="panel-head"><h2>${t("No leads yet")}</h2></div>
      <p class="sub">${t("Add a lead or import your list, and the stages fill up here.")}</p>
      <div class="head-acts" style="margin-top:14px"><a class="btn btn-primary btn-sm" href="/leads/new">${t("Add a lead")}</a><a class="btn btn-line btn-sm" href="/leads/import">${t("Import from Excel")}</a></div>
    </section>`,
  });
}

// ------------------------------------------------------------- follow-ups

function followRow({ lead, task }, workspace, today) {
  return `<div class="frow">
      <div><a class="fname" href="/lead?id=${lead.id}">${e(leadName(lead))}</a> ${stagePill(lead.stage)}
        <p>${e(shownTitle(task.title))}</p>
        <small><span class="${task.due < today ? "late" : ""}">${e(formatDay(task.due, today))}</span>${lead.need ? ` · ${e(lead.need)}` : ""}</small>
        ${lead.doNotCall ? `<span class="dnc">${t("Do not call")}</span>` : ""}</div>
      <span class="lacts">${quickButtons(lead, workspace)}</span>
      <form method="post" action="/lead/task/done">
        <input type="hidden" name="id" value="${lead.id}"><input type="hidden" name="task" value="${task.id}"><input type="hidden" name="back" value="/followups">
        <button class="btn btn-line btn-sm" type="submit">${t("Done")}</button>
      </form>
    </div>`;
}

const followGroup = (title, note, items, workspace, today) => (items.length ? `<section class="card panel">
    <div class="group-head"><h2>${title}</h2><span>${items.length} · ${note}</span></div>
    <div class="frows">${items.map((item) => followRow(item, workspace, today)).join("")}</div>
  </section>` : "");

/** A new lead nobody has contacted yet: who, when they came in, and the ways to reach them. */
function freshRow(lead, workspace, today, timezone) {
  const day = formatDay(dayKey(timezone, Date.parse(lead.createdAt)), today);
  // English reads "Added today"; the other languages keep the day as it is written.
  const added = t("Added {day}", { day: e(lang() === "en" ? day.replace(/^[TY]/, (c) => c.toLowerCase()) : day) });
  return `<div class="frow">
      <div><a class="fname" href="/lead?id=${lead.id}">${e(leadName(lead))}</a>
        <p>${e(lead.need || (lead.name && lead.phone ? formatPhone(lead.phone) : t("No details yet")))}</p>
        <small>${added}${lead.source ? ` · ${e(shownSource(lead.source))}` : ""}</small></div>
      <span class="lacts">${quickButtons(lead, workspace)}</span>
      <a class="btn btn-line btn-sm" href="/lead?id=${lead.id}">${t("Open")}</a>
    </div>`;
}

const FRESH_SHOWN = 25;

export function followUpsPage({ workspace, groups, fresh = [], today, total, noNextStep = 0, message = "", helpUrl = "" }) {
  const due = groups.overdue.length + groups.today.length;
  const any = due + groups.upcoming.length + fresh.length;
  const toDo = !due ? t("Nothing is due today.")
    : groups.overdue.length ? t("{n} to do today, {late} of them overdue.", { n: due, late: groups.overdue.length })
      : t("{n} to do today.", { n: due });
  return crmPage({
    workspace, active: "followups", title: t("Follow-ups"), helpUrl, styles: CRM_STYLES,
    head: `<p class="eyebrow">${t("Your day")}</p><h1>${t("Follow-ups")}</h1>
      <p class="lede">${toDo} ${t("Finish these and no lead is forgotten.")}</p>
      ${flash(message)}`,
    body: `${followGroup(t("Overdue"), t("should have been done earlier"), groups.overdue, workspace, today)}
    ${followGroup(t("Today"), t("due today"), groups.today, workspace, today)}
    ${fresh.length ? `<section class="card panel">
      <div class="group-head"><h2>${t("New leads")}</h2><span>${fresh.length} · ${t("not contacted yet")}</span></div>
      <div class="frows">${fresh.slice(0, FRESH_SHOWN).map((lead) => freshRow(lead, workspace, today, workspace.timezone)).join("")}</div>
      ${fresh.length > FRESH_SHOWN ? `<p class="sub" style="margin-top:34px"><a href="/leads?stage=new">${t("See all {n} new leads", { n: fresh.length })}</a></p>` : ""}
    </section>` : ""}
    ${followGroup(t("Coming up"), t("in the next days"), groups.upcoming, workspace, today)}
    ${any ? "" : `<section class="card panel">
      <div class="panel-head"><h2>${t("No follow-ups yet")}</h2></div>
      <p class="sub">${total ? t("Open a lead and set a day to follow up. It will show here on that day.") : t("Add your leads first. Then set a day to follow up with each one.")}</p>
      <div class="head-acts" style="margin-top:14px"><a class="btn btn-primary btn-sm" href="${total ? "/leads" : "/leads/new"}">${total ? t("Open your leads") : t("Add a lead")}</a></div>
    </section>`}
    ${noNextStep ? `<p class="hintbar"><span>${tn(noNextStep, "{n} open lead has no next step.", "{n} open leads have no next step.")}</span><a class="btn btn-line btn-sm" href="/leads?view=nonext">${t("See them")}</a></p>` : ""}`,
  });
}

// ------------------------------------------------------------------ import

/**
 * Picking a file fills the box with its rows, in the browser. A .csv or .txt
 * file is read as it is. An Excel .xlsx file is unzipped and its first sheet
 * turned into rows; where the browser cannot do that, the page says to copy
 * and paste the rows instead. It is handed its words as M.
 */
const IMPORT_SCRIPT = String.raw`(function(M){
var input=document.getElementById('f-file'), box=document.getElementById('f-text'), note=document.getElementById('file-note');
if(!input||!box) return;
function say(t){ if(note) note.textContent=t; }
async function xlsx(buf){
  var dv=new DataView(buf), u8=new Uint8Array(buf), files={}, td=new TextDecoder();
  var i=u8.length-22; while(i>=0&&dv.getUint32(i,true)!==0x06054b50) i--;
  if(i<0) throw new Error('zip');
  var n=dv.getUint16(i+10,true), off=dv.getUint32(i+16,true);
  for(var k=0;k<n&&dv.getUint32(off,true)===0x02014b50;k++){
    var nl=dv.getUint16(off+28,true), xl=dv.getUint16(off+30,true), cl=dv.getUint16(off+32,true);
    files[td.decode(u8.subarray(off+46,off+46+nl))]={m:dv.getUint16(off+10,true),size:dv.getUint32(off+20,true),at:dv.getUint32(off+42,true)};
    off+=46+nl+xl+cl;
  }
  async function read(name){
    var f=files[name]; if(!f) return '';
    var start=f.at+30+dv.getUint16(f.at+26,true)+dv.getUint16(f.at+28,true), data=u8.subarray(start,start+f.size);
    if(f.m===0) return td.decode(data);
    return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  }
  function xml(t){ return new DOMParser().parseFromString(t,'application/xml'); }
  function each(list,fn){ Array.prototype.forEach.call(list,fn); }
  var shared=[], ss=await read('xl/sharedStrings.xml');
  if(ss) each(xml(ss).getElementsByTagName('si'),function(si){ var t=''; each(si.getElementsByTagName('t'),function(x){ t+=x.textContent; }); shared.push(t); });
  var sheet=Object.keys(files).filter(function(x){ return /^xl\/worksheets\/sheet\d+\.xml$/.test(x); }).sort(function(a,b){ return a.length-b.length||a.localeCompare(b); })[0];
  if(!sheet) throw new Error('sheet');
  var lines=[];
  each(xml(await read(sheet)).getElementsByTagName('row'),function(row){
    var cells=[];
    each(row.getElementsByTagName('c'),function(c){
      var m=(c.getAttribute('r')||'').match(/^[A-Z]+/), col=cells.length;
      if(m){ col=0; for(var j=0;j<m[0].length;j++) col=col*26+m[0].charCodeAt(j)-64; col-=1; }
      var type=c.getAttribute('t'), v=c.getElementsByTagName('v')[0], val=v?v.textContent:'';
      if(type==='s') val=shared[Number(val)]||'';
      else if(type==='inlineStr'){ val=''; each(c.getElementsByTagName('t'),function(x){ val+=x.textContent; }); }
      cells[col]=String(val).replace(/[\t\r\n]+/g,' ');
    });
    for(var q=0;q<cells.length;q++) if(cells[q]===undefined) cells[q]='';
    if(cells.join('').trim()) lines.push(cells.join('\t'));
  });
  return lines.join('\n');
}
input.addEventListener('change',function(){
  var file=input.files&&input.files[0]; if(!file) return;
  if(file.size>4*1024*1024){ say(M.tooLarge); return; }
  var excel=/\.xlsx$/i.test(file.name);
  if(/\.xls$/i.test(file.name)){ say(M.oldExcel); return; }
  var reader=new FileReader();
  reader.onload=function(){
    if(!excel){
      // Files downloaded from Meta's lead ads are UTF-16; most others are UTF-8.
      var b=new Uint8Array(reader.result), enc=(b[0]===0xFF&&b[1]===0xFE)?'utf-16le':(b[0]===0xFE&&b[1]===0xFF)?'utf-16be':'utf-8';
      box.value=new TextDecoder(enc).decode(b); say(M.read.split('{file}').join(file.name)); return;
    }
    if(typeof DecompressionStream==='undefined'){ say(M.noExcel); return; }
    xlsx(reader.result).then(function(text){ box.value=text; say(M.readSheet.split('{file}').join(file.name)); })
      .catch(function(){ say(M.unreadable); });
  };
  reader.readAsArrayBuffer(file);
});
})`;
const IMPORT_WORDS = {
  tooLarge: "That file is too large. Copy the rows from Excel and paste them instead.",
  oldExcel: "This is an old Excel file. Open it, copy the rows and paste them into the box.",
  read: "Read {file}. Now check the list.",
  noExcel: "This browser cannot open Excel files. Copy the rows from Excel and paste them into the box.",
  readSheet: "Read the first sheet of {file}. Now check the list.",
  unreadable: "We could not read that file. Copy the rows from Excel and paste them into the box.",
};

const COLUMN_NAMES = { name: "Name", phone: "Phone", email: "Email", need: "What they need", area: "Area", source: "Source", enquiredOn: "Enquiry date", value: "Value", tags: "Tags" };

function checkStep({ text, source, read, already, error }) {
  const willAdd = read.rows.length - already;
  const columns = Object.keys(COLUMN_NAMES).filter((key) => read.columns[key] !== undefined);
  const preview = read.rows.slice(0, 8);
  return `<section class="card panel">
    <div class="panel-head"><h2>${t("Check the list")}</h2></div>
    <p class="sub">${t("Nothing has been added yet. We found these columns: {columns}.", { columns: columns.map((c) => t(COLUMN_NAMES[c])).join(", ") })}</p>
    ${error ? `<p class="note note-error" role="alert" style="margin-top:12px">${e(error)}</p>` : ""}
    <div class="sums">
      <div><b>${willAdd}</b><span>${tn(willAdd, "lead will be added", "leads will be added")}</span></div>
      <div><b>${already}</b><span>${t("already in your leads, left as they are")}</span></div>
      <div><b>${read.skipped.length}</b><span>${tn(read.skipped.length, "row left out", "rows left out")}</span></div>
    </div>
    ${read.tooMany ? `<p class="note" style="margin-top:14px">${t("Only the first {n} rows are read at one time. Import the rest in a second go.", { n: MAX_IMPORT_ROWS })}</p>` : ""}
    <div class="scroll-x"><table class="ptable">
      <thead><tr>${columns.map((c) => `<th>${t(COLUMN_NAMES[c])}</th>`).join("")}</tr></thead>
      <tbody>${preview.map((row) => `<tr>${columns.map((c) => `<td>${e(c === "phone" ? formatPhone(row.phone) : c === "value" ? formatRupees(row.value) : c === "tags" ? row.tags.join(", ") : c === "enquiredOn" ? (row.enquiredOn ? formatDay(row.enquiredOn, dayKey()) : "") : row[c])}</td>`).join("")}</tr>`).join("")}</tbody>
    </table></div>
    ${read.rows.length > preview.length ? `<p class="sub" style="margin-top:8px">${t("Showing the first {shown} of {total}.", { shown: preview.length, total: read.rows.length })}</p>` : ""}
    ${read.skipped.length ? `<ul class="skipped">${read.skipped.slice(0, 10).map((s) => `<li>${t("Line {n}: {why}", { n: s.line, why: e(t(s.why)) })}</li>`).join("")}${read.skipped.length > 10 ? `<li>${t("and {n} more", { n: read.skipped.length - 10 })}</li>` : ""}</ul>` : ""}
    <form method="post" action="/leads/import" style="margin-top:18px">
      <input type="hidden" name="step" value="add"><input type="hidden" name="source" value="${e(source)}">
      <textarea name="text" hidden>${e(text)}</textarea>
      <label class="check"><input type="checkbox" name="own" value="yes" required>
        <span>${t("These are my own leads: people who contacted my business, or my own customers. I did not buy or copy this list.")}</span></label>
      <div class="head-acts">
        <button class="btn btn-primary" type="submit"${willAdd ? "" : " disabled"}>${tn(willAdd, "Add {n} lead", "Add {n} leads")}</button>
        <a class="btn btn-line" href="/leads/import">${t("Start again")}</a>
      </div>
    </form>
  </section>`;
}

function doneStep({ result }) {
  return `<section class="card panel">
    <div class="panel-head"><h2>${tn(result.added, "{n} lead added", "{n} leads added")}</h2></div>
    <p class="sub">${[
    result.already ? t("{n} were already in your leads and were left as they are.", { n: result.already }) : "",
    result.noRoom ? t("{n} did not fit: one account holds {max} leads.", { n: result.noRoom, max: MAX_LEADS }) : "",
    t("Each new lead starts in the New stage."),
  ].filter(Boolean).join(" ")}</p>
    <div class="head-acts" style="margin-top:14px"><a class="btn btn-primary btn-sm" href="/leads">${t("See your leads")}</a><a class="btn btn-line btn-sm" href="/leads/import">${t("Import another list")}</a></div>
  </section>`;
}

export function importPage({ workspace, step = "start", text = "", source = "", read = null, already = 0, result = null, error = "", helpUrl = "" }) {
  // The sample rows keep English headings: those are the headings the reader of a list looks for.
  const start = `<section class="card form-card" style="max-width:760px">
    ${error ? `<p class="note note-error" role="alert">${e(error)}</p>` : ""}
    <form method="post" action="/leads/import">
      <input type="hidden" name="step" value="check">
      <div class="field"><label for="f-text">${t("Paste your rows here")}</label>
        <textarea id="f-text" name="text" style="min-height:190px;font-family:var(--mono);font-size:14px" placeholder="Name	Phone	Need
Ravi Kumar	98765 43210	Braces" required>${e(text)}</textarea>
        <span class="hint">${t("In Excel or Google Sheets, select the rows with their headings, copy, and paste. The phone number column is the one that matters.")}</span></div>
      <p class="hint">${t("Leads from Facebook or Instagram lead ads: download the leads file from Meta and pick it below, as it is.")}</p>
      <div class="filebox"><label for="f-file">${t("Or pick a file (.xlsx or .csv):")}</label><input id="f-file" type="file" accept=".xlsx,.csv,.txt,.tsv"><span id="file-note" role="status"></span></div>
      ${field(t("Where is this list from?"), "source", source, { attrs: `maxlength="60" placeholder="${t("Old customers, Facebook ad in November, exhibition")}"`, hint: t("Saved on each lead that has no source of its own.") })}
      <button class="btn btn-primary" type="submit">${t("Check the list")}</button>
    </form>
  </section>`;
  return crmPage({
    workspace, active: "leads", title: t("Import leads"), helpUrl, styles: CRM_STYLES, script: step === "start" ? `${IMPORT_SCRIPT}(${scriptWords(IMPORT_WORDS)});` : "",
    head: `<a class="back" href="/leads">← ${t("All leads")}</a><h1 style="margin-top:14px">${t("Import leads")}</h1>
      <p class="lede">${t("Bring your own list from Excel. You see what will be added before anything is saved.")}</p>`,
    body: step === "check" ? checkStep({ text, source, read, already, error }) : step === "done" ? doneStep({ result }) : start,
  });
}

// ------------------------------------------------------------------ reports

function funnelPanel(report) {
  const max = Math.max(1, ...report.stages.map((s) => s.count));
  return `<section class="card panel">
    <div class="panel-head"><h2>${t("Leads by stage")}</h2></div>
    <p class="sub">${tn(report.total, "Where your {n} lead is now.", "Where your {n} leads are now.")}</p>
    <div class="funnel">${report.stages.map((s) => `<div class="frung">
        <span>${e(t(s.label))}</span>
        <span class="track"><span class="fill${s.count ? "" : " zero"}" style="--w:${Math.round((s.count / max) * 100)}%;--c:var(--s-${s.key})"></span></span>
        <b>${s.count}${s.value ? ` <small>${e(formatRupees(s.value))}</small>` : ""}</b>
      </div>`).join("")}</div>
  </section>`;
}

function addedPanel(report) {
  const max = Math.max(1, ...report.days.map((d) => d.count));
  return `<section class="card panel">
    <div class="panel-head"><h2>${t("New leads, last 14 days")}</h2></div>
    <p class="sub">${tn(report.addedInDays, "{n} lead added in the last 14 days.", "{n} leads added in the last 14 days.")}</p>
    <div class="bars b14" role="list">${report.days.map((day, i) => {
    const today = i === report.days.length - 1;
    return `<div class="bar${day.count ? "" : " zero"}${today ? " today" : ""}" role="listitem" aria-label="${e(day.label)}: ${day.count}">
        <div class="bar-col"><b aria-hidden="true">${day.count || ""}</b><i style="--h:${day.count ? Math.max(8, Math.round((day.count / max) * 80)) : 0}%;--i:${i}"></i></div>
        <span aria-hidden="true">${Number(day.key.slice(8))}</span>
      </div>`;
  }).join("")}</div>
    <p class="sub" style="margin-top:10px">${t("From {day} to today, by day of the month.", { day: e(formatDay(report.days[0].key, report.days.at(-1).key)) })}</p>
  </section>`;
}

function sourcesPanel(report) {
  return `<section class="card panel">
    <div class="panel-head"><h2>${t("Where leads come from")}</h2></div>
    ${report.sources.length ? `<table class="ptable">
      <thead><tr><th>${t("Source")}</th><th class="num">${t("Leads")}</th><th class="num">${t("Won")}</th></tr></thead>
      <tbody>${report.sources.map((s) => `<tr><td>${e(shownSource(s.source))}</td><td class="num">${s.count}</td><td class="num">${s.won}</td></tr>`).join("")}</tbody>
    </table>` : `<p class="empty">${t("No leads yet.")}</p>`}
  </section>`;
}

const fact = (number, words) => `<div><b>${number}</b><span>${words}</span></div>`;

export function reportsPage({ workspace, report, calls, helpUrl = "" }) {
  const picked = calls.total ? Math.round((calls.connected / calls.total) * 100) : 0;
  const inStage = (key) => report.stages.find((stage) => stage.key === key)?.count ?? 0;
  const tiles = [
    [t("Leads"), String(report.total), `${t("{n} still open", { n: report.open })}${report.openValue ? ` · ${formatRupees(report.openValue)}` : ""}`],
    [t("Interested"), String(inStage("interested")), t("said they want it")],
    [t("Booked"), String(inStage("booked")), t("a visit, demo or appointment is fixed")],
    [t("Won"), String(report.won), report.wonValue ? t("{amount} won", { amount: formatRupees(report.wonValue) })
      : report.winRate === null ? t("no lead has an answer yet") : t("{n}% of leads with an answer", { n: report.winRate })],
  ];
  return crmPage({
    workspace, active: "reports", title: t("Reports"), helpUrl, styles: CRM_STYLES,
    head: `<p class="eyebrow">${t("Your numbers")}</p><h1>${t("Reports")}</h1>
      <p class="lede">${t("Counted from your own leads and calls. Nothing here is an estimate.")}</p>
      <div class="tiles">${tiles.map(([key, number, sub], i) => `<article class="tile" data-tilt="9" style="--i:${i}">
        <span class="tile-k">${key}</span><strong class="tile-n">${e(number)}</strong><span class="tile-s">${e(sub)}</span>
      </article>`).join("")}</div>`,
    body: report.total || calls.total ? `<div class="grid2">${funnelPanel(report)}${addedPanel(report)}</div>
    <div class="grid3">
      ${sourcesPanel(report)}
      <section class="card panel">
        <div class="panel-head"><h2>${t("Follow-ups")}</h2></div>
        <div class="sums" style="grid-template-columns:minmax(0,1fr)">
          ${fact(report.overdue, t("overdue"))}${fact(report.dueToday, t("due today"))}${fact(report.noNextStep, t("open leads with no next step"))}
        </div>
        <div class="head-acts" style="margin-top:14px"><a class="btn btn-line btn-sm" href="/followups">${t("Open follow-ups")}</a></div>
      </section>
      <section class="card panel">
        <div class="panel-head"><h2>${t("AI calls")}</h2></div>
        <div class="sums" style="grid-template-columns:minmax(0,1fr)">
          ${fact(calls.total, tn(calls.total, "call so far", "calls so far"))}
          ${fact(calls.total ? `${picked}%` : "0", t("picked up"))}
          ${fact(calls.counts.interested, t("interested, in {time} of talking", { time: e(formatTalkTime(calls.talkSeconds)) }))}
        </div>
        <div class="head-acts" style="margin-top:14px"><a class="btn btn-line btn-sm" href="/dashboard">${t("Open calls")}</a></div>
      </section>
    </div>
    ${report.doNotCall ? `<p class="hintbar"><span>${tn(report.doNotCall, "{n} person has asked not to be called. They have no Call or WhatsApp button.", "{n} people have asked not to be called. They have no Call or WhatsApp button.")}</span><a class="btn btn-line btn-sm" href="/leads?view=dnc">${t("See them")}</a></p>` : ""}`
      : `<section class="card panel">
      <div class="panel-head"><h2>${t("No numbers yet")}</h2></div>
      <p class="sub">${t("Add your leads, and this page counts them by stage, by source and by day.")}</p>
      <div class="head-acts" style="margin-top:14px"><a class="btn btn-primary btn-sm" href="/leads/new">${t("Add a lead")}</a><a class="btn btn-line btn-sm" href="/leads/import">${t("Import from Excel")}</a></div>
    </section>`,
  });
}
