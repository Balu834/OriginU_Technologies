/**
 * The dashboard and the page for one call.
 *
 * Everything shown comes from the calls stored for the signed-in person's
 * own business. When there are none yet, the page shows made-up example
 * calls instead, and says "Example" on the banner and on every panel.
 *
 * All text that came from outside (names, numbers, what was said on a call)
 * is escaped before it reaches the page.
 *
 * The words are written here in English and shown through t() in the
 * reader's language (lib/i18n.mjs). What a call said is shown as it came.
 */
import { escapeHtml } from "./html.mjs";
import { appPage, brandHtml } from "./appShell.mjs";
import {
  OUTCOMES, outcomeOf, summaryOf, asksNotToBeCalled, notesOf, summarise,
  formatPhone, formatDuration, formatTalkTime, formatWhen,
} from "./calls.mjs";
import { t, tn, lang, reader, LANGS } from "./i18n.mjs";

const OUTCOME_ORDER = ["interested", "callback", "talked", "not_interested", "missed"];
const SHORT = { interested: "Interested", callback: "Call back", talked: "Spoke", not_interested: "Not interested", missed: "No answer" };
const NOT_CONNECTED = { busy: "The line was busy.", no_answer: "Nobody picked up.", failed: "The call could not be placed." };

export const DASH_STYLES = `
  .top { background:var(--night); color:var(--night-ink); border-bottom:1px solid var(--night-line); }
  .top-in { display:flex; align-items:center; gap:16px; min-height:64px; }
  .top .ws { margin-left:auto; font-size:14px; color:var(--night-muted); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; text-decoration:none; }
  .top a.ws:hover { color:var(--night-ink); }
  .top form { margin:0; }
  .menu { display:flex; gap:4px; margin-left:12px; min-width:0; }
  .menu a { padding:8px 12px; border-radius:10px; font-size:14.5px; font-weight:600; color:var(--night-muted); text-decoration:none; white-space:nowrap; }
  .menu a:hover { color:var(--night-ink); background:rgba(255,255,255,.07); }
  .menu a[aria-current="page"] { color:var(--night-ink); background:rgba(207,140,255,.22); }

  .stage { padding:36px 0 44px; }
  .eyebrow { font-size:12.5px; font-weight:700; letter-spacing:.14em; text-transform:uppercase; color:#e7b8ff; }
  .stage h1 { margin-top:8px; font-size:clamp(28px,4.4vw,44px); overflow-wrap:anywhere; }
  .stage .lede { margin-top:10px; max-width:56ch; color:var(--night-muted); }
  .example-bar { display:flex; gap:12px; align-items:center; flex-wrap:wrap; margin-top:20px; padding:12px 16px; border-radius:14px;
                 border:1px dashed rgba(231,184,255,.55); background:rgba(231,184,255,.10); font-size:14.5px; }
  .example-bar .tag { background:#e7b8ff; color:#1a0429; }
  .today-bar { border-style:solid; }
  .today-bar a { margin-left:auto; color:#f0d2ff; font-weight:650; }

  .tiles { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:16px; margin-top:28px; perspective:1400px; }
  .tile { position:relative; padding:20px 20px 18px; border-radius:20px; border:1px solid rgba(255,255,255,.14);
          background:linear-gradient(160deg, rgba(60,42,130,.72), rgba(24,18,58,.78));
          box-shadow:0 30px 50px -28px rgba(0,0,0,.85), inset 0 1px 0 rgba(255,255,255,.16);
          transform-style:preserve-3d; transform:rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)); transition:transform .2s ease-out;
          animation:tile-in .7s cubic-bezier(.2,.9,.2,1) backwards, bob 7s ease-in-out infinite;
          animation-delay:calc(var(--i) * 90ms), calc(var(--i) * -1.4s); }
  .tile::after { content:""; position:absolute; inset:0; border-radius:inherit; pointer-events:none;
                 background:radial-gradient(240px circle at var(--mx, 50%) var(--my, -30%), rgba(207,140,255,.38), transparent 65%); }
  .tile > * { position:relative; display:block; transform:translateZ(30px); }
  .tile-k { font-size:13px; font-weight:600; color:var(--night-muted); }
  .tile-n { margin-top:6px; font:800 clamp(30px,3.6vw,44px)/1.05 var(--display); letter-spacing:-.03em; font-variant-numeric:tabular-nums; }
  .tile-s { margin-top:6px; font-size:13px; color:var(--night-muted); }
  .tile svg { position:absolute; top:18px; right:18px; width:22px; height:22px; color:#e7b8ff; opacity:.9; }
  @keyframes tile-in { from { opacity:0; transform:rotateX(-40deg) translateY(34px); } }
  @keyframes bob { 0%,100% { translate:0 0; } 50% { translate:0 -6px; } }

  .body { padding:28px 0 56px; display:grid; gap:20px; }
  .grid2 { display:grid; grid-template-columns:minmax(0,1.35fr) minmax(0,1fr); gap:20px; }
  .grid-main { display:grid; grid-template-columns:minmax(0,1fr) 340px; gap:20px; align-items:start; }
  .panel { padding:22px; }
  .panel-head { display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:4px; }
  .panel h2 { font-size:19px; }
  .panel .sub { color:var(--muted); font-size:14px; }

  /* Seven bars, each a little block with a front, a top and a side. */
  .bars { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:clamp(10px,2.4vw,30px); height:230px; margin-top:14px; padding:0 16px 0 4px; }
  .bar { display:flex; flex-direction:column; min-width:0; text-align:center; }
  .bar-col { flex:1; min-height:0; display:flex; flex-direction:column; justify-content:flex-end; }
  .bar b { font:700 14px/1 var(--display); margin-bottom:16px; font-variant-numeric:tabular-nums; }
  .bar i { position:relative; display:block; height:var(--h); min-height:3px;
           background:linear-gradient(180deg, var(--accent-bright), var(--accent));
           animation:rise 1s cubic-bezier(.2,.9,.2,1) backwards; animation-delay:calc(var(--i) * 80ms + .15s); }
  .bar i::before { content:""; position:absolute; left:0; right:0; bottom:100%; height:10px; background:#e7b8ff;
                   transform-origin:bottom left; transform:skewX(-45deg); }
  .bar i::after { content:""; position:absolute; top:0; bottom:0; left:100%; width:10px; background:#5b1287;
                  transform-origin:top left; transform:skewY(-45deg); }
  .bar.zero i { background:var(--line); }
  .bar.zero i::before, .bar.zero i::after { display:none; }
  .bar span { margin-top:10px; font-size:13px; color:var(--muted); }
  .bar.today span { color:var(--ink); font-weight:700; }
  @keyframes rise { from { height:0; } }

  /* The ring lies tilted back, with a few pixels of depth under it. */
  @property --sweep { syntax:"<number>"; inherits:false; initial-value:100; }
  @property --spin { syntax:"<angle>"; inherits:false; initial-value:0deg; }
  .ring-box { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:18px; align-items:center; margin-top:10px; }
  .ring-area { position:relative; width:min(210px,100%); aspect-ratio:1; margin-inline:auto; }
  .ring-wrap { position:absolute; inset:0; perspective:700px;
               filter:drop-shadow(0 2px 0 #5b1287) drop-shadow(0 2px 0 #5b1287) drop-shadow(0 2px 0 #5b1287)
                      drop-shadow(0 2px 0 #5b1287) drop-shadow(0 2px 0 #5b1287) drop-shadow(0 20px 16px rgba(13,16,32,.3)); }
  .ring { position:absolute; inset:0; border-radius:50%;
          -webkit-mask:radial-gradient(closest-side, transparent 56%, #000 57%), conic-gradient(#000 calc(var(--sweep) * 1%), transparent 0);
          mask:radial-gradient(closest-side, transparent 56%, #000 57%), conic-gradient(#000 calc(var(--sweep) * 1%), transparent 0);
          -webkit-mask-composite:source-in; mask-composite:intersect;
          transform:rotateX(56deg) rotateZ(var(--spin));
          animation:sweep 1.5s cubic-bezier(.3,.8,.2,1) .25s backwards, spin 60s linear infinite; }
  .ring-mid { position:absolute; inset:0; display:grid; place-items:center; font:800 24px/1 var(--display); letter-spacing:-.03em; }
  @keyframes sweep { from { --sweep:0; } }
  @keyframes spin { to { --spin:360deg; } }
  .ring-cap { text-align:center; font-size:13px; color:var(--muted); margin-top:-18px; }
  .legend { list-style:none; margin:0; padding:0; display:grid; gap:9px; font-size:14.5px; }
  .legend li { display:grid; grid-template-columns:12px minmax(0,1fr) auto; gap:10px; align-items:center; }
  .legend b { font-variant-numeric:tabular-nums; }
  .dot { width:12px; height:12px; border-radius:4px; background:var(--c); }

  .chips { display:flex; gap:8px; flex-wrap:wrap; margin:14px 0 6px; }
  .chip { min-height:36px; padding:0 14px; border-radius:999px; border:1px solid var(--line); background:var(--card); color:var(--ink);
          font:600 14px/1 var(--sans); cursor:pointer; }
  .chip[aria-pressed="true"] { background:var(--accent); border-color:var(--accent); color:var(--accent-ink); }
  .rows { margin:8px -22px -22px; }
  .row { display:grid; grid-template-columns:150px minmax(0,1fr) auto 14px; gap:16px; align-items:center; padding:14px 22px;
         border-top:1px solid var(--line); color:inherit; text-decoration:none; transition:background .15s;
         animation:row-in .5s ease backwards; animation-delay:calc(var(--i) * 45ms + .2s); }
  .row:last-child { border-radius:0 0 var(--radius) var(--radius); }
  .row:hover { background:var(--wash); }
  .row[hidden] { display:none; }
  .row .who { min-width:0; }
  .row .who b { display:block; font-weight:650; font-variant-numeric:tabular-nums; }
  .row .who small { display:block; color:var(--muted); font-size:14px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .row .meta { text-align:right; font-size:14px; white-space:nowrap; }
  .row .meta small { display:block; color:var(--muted); font-size:13px; }
  .row .chev { color:var(--muted); font-size:20px; }
  @keyframes row-in { from { opacity:0; transform:translateY(8px); } }
  .pill { display:inline-flex; align-items:center; gap:8px; padding:5px 11px; border-radius:999px; background:var(--wash);
          border:1px solid var(--line); font-size:13px; font-weight:650; white-space:nowrap; width:fit-content; }
  .pill i { width:9px; height:9px; border-radius:50%; background:var(--c); }
  .dnc { display:inline-block; margin-top:4px; padding:2px 8px; border-radius:6px; font-size:12px; font-weight:700;
         background:color-mix(in srgb, var(--o-callback) 14%, var(--card)); border:1px solid color-mix(in srgb, var(--o-callback) 40%, var(--line)); }
  .empty { padding:26px 0 8px; color:var(--muted); }

  .side { display:grid; gap:20px; }
  .steps { list-style:none; margin:14px 0 0; padding:0; display:grid; gap:16px; counter-reset:step; }
  .steps li { display:grid; grid-template-columns:30px minmax(0,1fr); gap:12px; counter-increment:step; }
  .steps li::before { content:counter(step); display:grid; place-items:center; width:30px; height:30px; border-radius:50%;
                      font:700 14px/1 var(--display); background:var(--accent-soft); color:var(--accent); }
  .steps li.done::before { content:"✓"; background:var(--accent); color:var(--accent-ink); }
  .steps b { display:block; }
  .steps p { color:var(--muted); font-size:14.5px; }
  .steps .btn { margin-top:10px; }
  .kv { display:grid; gap:12px; margin:14px 0 0; }
  .kv div { display:grid; gap:2px; }
  .kv dt { font-size:12.5px; font-weight:700; letter-spacing:.06em; text-transform:uppercase; color:var(--muted); }
  .kv dd { margin:0; overflow-wrap:anywhere; }
  .idline { display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
  .idline code { font:500 12.5px/1.4 var(--mono); overflow-wrap:anywhere; padding:4px 8px; border-radius:8px; background:var(--wash); border:1px solid var(--line); }
  .foot { padding:22px 0 40px; border-top:1px solid var(--line); color:var(--muted); font-size:14px; display:flex; gap:8px 18px; flex-wrap:wrap; }
  .foot a { color:inherit; }
  .langs { display:flex; gap:6px; align-items:center; flex-wrap:wrap; margin:0; }
  .langs > span { margin-right:4px; }
  .langs button { min-height:34px; padding:0 12px; border-radius:999px; border:1px solid var(--line); background:var(--card); color:var(--ink);
                  font:600 14px/1 var(--sans); cursor:pointer; }
  .langs button[aria-pressed="true"] { background:var(--accent); border-color:var(--accent); color:var(--accent-ink); }
  .foot .langs { flex-basis:100%; }
  .pick-lang { padding:8px 0; background:var(--accent-soft); border-bottom:1px solid var(--line); font-size:14.5px; }

  /* One call */
  .back { display:inline-flex; gap:6px; font-size:14.5px; text-decoration:none; color:var(--night-muted); }
  .back:hover { color:var(--night-ink); }
  .call-head { display:flex; gap:20px; justify-content:space-between; align-items:flex-end; flex-wrap:wrap; margin-top:14px; }
  .call-head h1 { font-variant-numeric:tabular-nums; }
  .facts { display:flex; gap:8px; flex-wrap:wrap; margin-top:14px; }
  .facts .pill { background:rgba(255,255,255,.08); border-color:var(--night-line); color:var(--night-ink); }
  .acts { display:flex; gap:10px; flex-wrap:wrap; }
  .grid-call { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.25fr); gap:20px; align-items:start; }
  .lift { transform:perspective(1100px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)); transition:transform .2s ease-out; }
  .summary { font-size:17px; line-height:1.6; margin-top:10px; }
  .talk { display:grid; gap:12px; margin-top:14px; }
  .turn { max-width:86%; padding:11px 14px; border-radius:16px; border:1px solid var(--line); background:var(--wash);
          animation:row-in .45s ease backwards; animation-delay:calc(var(--i) * 60ms + .15s); }
  .turn.ai { justify-self:start; border-bottom-left-radius:5px; background:var(--accent-soft); border-color:color-mix(in srgb, var(--accent) 22%, var(--line)); }
  .turn.lead { justify-self:end; border-bottom-right-radius:5px; }
  .turn small { display:block; font-size:12px; font-weight:700; letter-spacing:.05em; text-transform:uppercase; color:var(--muted); margin-bottom:3px; }
  .turn p[lang] { font-size:16px; }
  .turn .en { margin-top:5px; font-size:14px; color:var(--muted); }

  @media (max-width: 980px) {
    .grid2, .grid-main, .grid-call { grid-template-columns:minmax(0,1fr); }
    .tiles { grid-template-columns:repeat(2,minmax(0,1fr)); }
  }
  @media (max-width: 860px) {
    /* The menu drops to its own row and scrolls sideways when it does not fit. */
    .top-in { flex-wrap:wrap; row-gap:0; }
    .top .ws { display:none; }
    .top form { margin-left:auto; }
    .menu { order:3; flex:0 0 100%; margin:0 0 10px; overflow-x:auto; scrollbar-width:none; }
    .menu::-webkit-scrollbar { display:none; }
  }
  @media (max-width: 420px) {
    .menu { gap:2px; }
    .menu a { padding:8px 7px; font-size:13.5px; }
  }
  @media (max-width: 640px) {
    .stage { padding:26px 0 32px; }
    .tile { padding:16px; }
    .bars { height:190px; gap:8px; padding-right:12px; }
    .ring-box { grid-template-columns:minmax(0,1fr); }
    .row { grid-template-columns:minmax(0,1fr) auto; gap:6px 12px; }
    .row .who { grid-column:1 / -1; order:3; }
    .row .chev { display:none; }
    .turn { max-width:94%; }
  }
`;

const FILTER_SCRIPT = `(function(){
var chips=document.querySelectorAll('.chip'),rows=document.querySelectorAll('.row');
chips.forEach(function(chip){chip.addEventListener('click',function(){
  var want=chip.getAttribute('data-filter');
  chips.forEach(function(c){c.setAttribute('aria-pressed',String(c===chip));});
  rows.forEach(function(r){r.hidden=want!=='all'&&r.getAttribute('data-outcome')!==want;});
});});
})();`;

const ICONS = {
  calls: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z"/></svg>`,
  picked: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5 9.5 18 20 6.5"/></svg>`,
  star: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9 6.6 19.8l1.1-6.1L3.2 9.4l6.1-.8z"/></svg>`,
  clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>`,
};

export const pill = (outcome, label = SHORT[outcome]) => `<span class="pill" style="--c:var(--o-${outcome})"><i></i>${escapeHtml(t(label))}</span>`;
const exampleTag = (example) => (example ? `<span class="tag">${t("Example")}</span>` : "");

/** The pages of the signed-in area, in menu order. */
const MENU = [
  ["calls", "/dashboard", "Calls"],
  ["leads", "/leads", "Leads"],
  ["pipeline", "/pipeline", "Pipeline"],
  ["followups", "/followups", "Follow-ups"],
  ["reports", "/reports", "Reports"],
];

/**
 * The language buttons. Pressing one keeps the reader on the page they are
 * on. `first` is the strip shown until a language has been picked once, so
 * its label is written in all three.
 */
function languageButtons(first = false) {
  const { lang: now, back } = reader();
  const label = first ? `Language · <span lang="te">భాష</span> · <span lang="hi">भाषा</span>` : t("Language");
  return `<form class="langs" method="post" action="/lang"><input type="hidden" name="back" value="${escapeHtml(back)}">
    <span>${label}</span>${Object.entries(LANGS).map(([key, name]) =>
    `<button type="submit" name="to" value="${key}" lang="${key}" aria-pressed="${key === now}">${name}</button>`).join("")}</form>`;
}

/** The bar across the top of every signed-in page. `active` is the MENU key of the page being shown. */
export function topBar(workspace, active = "calls") {
  const links = MENU.map(([key, href, label]) =>
    `<a href="${href}"${key === active ? ` aria-current="page"` : ""}>${t(label)}</a>`).join("");
  return `<header class="top"><div class="wrap top-in">
  ${brandHtml("/dashboard")}
  <nav class="menu" aria-label="${t("Main")}">${links}</nav>
  <a class="ws" href="/team" title="${t("Team")}">${escapeHtml(workspace.name)}</a>
  <form method="post" action="/logout"><button class="btn btn-night btn-sm" type="submit">${t("Log out")}</button></form>
</div></header>${reader().chosen ? "" : `<div class="pick-lang"><div class="wrap">${languageButtons(true)}</div></div>`}`;
}

export const footer = (helpUrl) => `<footer class="wrap foot">
  <span>${t("CallNext, a product of OriginU Technologies, Hyderabad")}</span>
  <a href="/alerts">${t("Alerts")}</a><a href="/team">${t("Team")}</a>${helpUrl ? `<a href="${escapeHtml(helpUrl)}">${t("Help")}</a>` : ""}<a href="/privacy">${t("Privacy")}</a><a href="/terms">${t("Terms")}</a>
  ${languageButtons()}
</footer>`;

function tile(i, key, icon, number, sub, count) {
  const counting = count ? ` data-count="${count.value}" data-tail="${escapeHtml(count.tail ?? "")}"` : "";
  return `<article class="tile" data-tilt="9" style="--i:${i}">
      ${icon}<span class="tile-k">${key}</span>
      <strong class="tile-n"${counting}>${escapeHtml(number)}</strong>
      <span class="tile-s">${escapeHtml(sub)}</span>
    </article>`;
}

function tiles(stats) {
  const percent = stats.total ? Math.round((stats.connected / stats.total) * 100) : 0;
  const minutes = Math.round(stats.talkSeconds / 60);
  return `<div class="tiles">
    ${tile(0, t("Calls"), ICONS.calls, String(stats.total), tn(stats.total, "call so far", "calls so far"), { value: stats.total })}
    ${tile(1, t("Picked up"), ICONS.picked, String(stats.connected), stats.total ? t("{percent}% of all calls", { percent }) : t("no calls yet"), { value: stats.connected })}
    ${tile(2, t("Interested"), ICONS.star, String(stats.counts.interested), t("{n} asked for a call back", { n: stats.counts.callback }), { value: stats.counts.interested })}
    ${tile(3, t("Talk time"), ICONS.clock, formatTalkTime(stats.talkSeconds), t("on calls that were picked up"), minutes < 60 ? { value: minutes, tail: ` ${t("min")}` } : null)}
  </div>`;
}

function barsPanel(stats, example) {
  const max = Math.max(1, ...stats.days.map((d) => d.count));
  const total = stats.days.reduce((sum, d) => sum + d.count, 0);
  const bars = stats.days.map((day, i) => {
    const height = day.count ? Math.max(8, Math.round((day.count / max) * 80)) : 0;
    const today = i === stats.days.length - 1;
    const label = t(day.label);
    return `<div class="bar${day.count ? "" : " zero"}${today ? " today" : ""}" role="listitem" aria-label="${escapeHtml(label)}: ${tn(day.count, "{n} call", "{n} calls")}">
        <div class="bar-col"><b aria-hidden="true">${day.count}</b><i style="--h:${height}%;--i:${i}"></i></div>
        <span aria-hidden="true">${today ? t("Today") : escapeHtml(label)}</span>
      </div>`;
  }).join("");
  return `<section class="card panel">
    <div class="panel-head"><h2>${t("Last 7 days")}</h2>${exampleTag(example)}</div>
    <p class="sub">${tn(total, "{n} call in the last 7 days", "{n} calls in the last 7 days")}</p>
    <div class="bars" role="list">${bars}</div>
  </section>`;
}

function ringPanel(stats, example) {
  let from = 0;
  const stops = OUTCOME_ORDER.filter((key) => stats.counts[key]).map((key) => {
    const to = from + (stats.counts[key] / stats.total) * 100;
    const stop = `var(--o-${key}) ${from.toFixed(2)}% ${to.toFixed(2)}%`;
    from = to;
    return stop;
  });
  const percent = stats.total ? Math.round((stats.connected / stats.total) * 100) : 0;
  const legend = OUTCOME_ORDER.map((key) =>
    `<li><span class="dot" style="--c:var(--o-${key})"></span><span>${t(OUTCOMES[key])}</span><b>${stats.counts[key]}</b></li>`).join("");
  return `<section class="card panel">
    <div class="panel-head"><h2>${t("How the calls went")}</h2>${exampleTag(example)}</div>
    <div class="ring-box">
      <div>
        <div class="ring-area" aria-hidden="true">
          <div class="ring-wrap"><div class="ring" style="background:conic-gradient(${stops.length ? stops.join(", ") : "var(--line) 0 100%"})"></div></div>
          <div class="ring-mid">${percent}%</div>
        </div>
        <p class="ring-cap">${t("picked up")}</p>
      </div>
      <ul class="legend">${legend}</ul>
    </div>
  </section>`;
}

/** Why a call has no summary to show. */
const noSummary = (call, connectedWords) => (call.connected ? t(connectedWords) : t(NOT_CONNECTED[call.notConnected] ?? "The call did not connect."));
const whoCalled = (call) => t(call.direction === "incoming" ? "They called" : "AI called");

function callRow(call, i, timezone, now) {
  const outcome = outcomeOf(call);
  const summary = summaryOf(call) || noSummary(call, "No summary for this call.");
  const detail = [formatDuration(call.durationSeconds), whoCalled(call)].filter(Boolean).join(" · ");
  return `<a class="row" href="/call?id=${encodeURIComponent(call.id)}" data-outcome="${outcome}" style="--i:${Math.min(i, 12)}">
      ${pill(outcome)}
      <span class="who"><b>${escapeHtml(formatPhone(call.leadNumber))}</b><small>${escapeHtml(summary)}</small>${asksNotToBeCalled(call) ? `<span class="dnc">${t("Asked not to be called")}</span>` : ""}</span>
      <span class="meta">${escapeHtml(formatWhen(call.startedAt, { timezone, now }))}<small>${escapeHtml(detail)}</small></span>
      <span class="chev" aria-hidden="true">›</span>
    </a>`;
}

function callsPanel(calls, stats, example, timezone, now) {
  const chips = [`<button class="chip" type="button" data-filter="all" aria-pressed="true">${t("All {n}", { n: stats.total })}</button>`]
    .concat(OUTCOME_ORDER.filter((key) => stats.counts[key]).map((key) =>
      `<button class="chip" type="button" data-filter="${key}" aria-pressed="false">${t(SHORT[key])} ${stats.counts[key]}</button>`));
  return `<section class="card panel">
    <div class="panel-head"><h2>${t("Calls")}</h2>${exampleTag(example)}</div>
    <p class="sub">${t("Newest first. Open a call to read what was said.")}</p>
    <div class="chips" role="group" aria-label="${t("Show calls by how they went")}">${chips.join("")}</div>
    <div class="rows">${calls.map((call, i) => callRow(call, i, timezone, now)).join("")}</div>
  </section>`;
}

function setupPanel(setupUrl) {
  return `<section class="card panel">
    <div class="panel-head"><h2>${t("Get your AI caller")}</h2></div>
    <ol class="steps">
      <li class="done"><div><b>${t("Account created")}</b><p>${t("This dashboard is yours.")}</p></div></li>
      <li><div><b>${t("We set it up with you")}</b><p>${t("Tell us about your business and your leads. We set up what the AI says and which language it speaks.")}</p>
        ${setupUrl ? `<a class="btn btn-wa btn-sm" href="${escapeHtml(setupUrl)}">${t("Set up on WhatsApp")}</a>` : ""}</div></li>
      <li><div><b>${t("Calls appear here")}</b><p>${t("After each call ends, its summary, the answers and the full conversation show up on this page by themselves.")}</p></div></li>
    </ol>
  </section>`;
}

function accountPanel(workspace, user) {
  return `<section class="card panel">
    <div class="panel-head"><h2>${t("Your account")}</h2></div>
    <dl class="kv">
      <div><dt>${t("Business")}</dt><dd>${escapeHtml(workspace.name)}</dd></div>
      <div><dt>${t("Login email")}</dt><dd>${escapeHtml(user.email)}</dd></div>
      <div><dt>WhatsApp</dt><dd>${escapeHtml(formatPhone(workspace.whatsapp))}</dd></div>
      <div><dt>${t("Account ID")}</dt><dd class="idline"><code>${escapeHtml(workspace.id)}</code>
        <button class="btn btn-line btn-sm" type="button" data-copy="${escapeHtml(workspace.id)}">${t("Copy")}</button></dd></div>
    </dl>
  </section>`;
}

/** What is waiting in the leads today, said in one line on the calls page. Nothing waiting, no line. */
function todayBar(todo) {
  if (!todo || !(todo.due || todo.fresh)) return "";
  const parts = [];
  if (todo.due) parts.push(`${tn(todo.due, "{n} follow-up to do", "{n} follow-ups to do")}${todo.overdue ? t(", {n} overdue", { n: todo.overdue }) : ""}`);
  if (todo.fresh) parts.push(tn(todo.fresh, "{n} new lead not contacted yet", "{n} new leads not contacted yet"));
  return `<p class="example-bar today-bar"><span class="tag">${t("Today")}</span><span>${parts.join(" · ")}</span><a href="/followups">${t("Open follow-ups")}</a></p>`;
}

/**
 * `calls` are the business's own calls, or the example calls when `example`
 * is true. `setupUrl` and `helpUrl` open a chat with us, and may be "".
 */
export function dashboardPage({ workspace, user, calls, todo = null, example = false, capped = false, setupUrl = "", helpUrl = "", now = Date.now() }) {
  const timezone = workspace.timezone;
  const stats = summarise(calls, { now, timezone });
  return appPage({
    title: t("Dashboard"),
    lang: lang(),
    styles: DASH_STYLES,
    script: FILTER_SCRIPT,
    body: `${topBar(workspace)}
<section class="stage night"><div class="wrap">
  <p class="eyebrow">${t("Your calls")}</p>
  <h1>${escapeHtml(workspace.name)}</h1>
  <p class="lede">${t("Every call your AI caller makes or answers is written down here when it ends.")}</p>
  ${example ? `<p class="example-bar"><span class="tag">${t("Example")}</span>${t("You have no calls yet. Everything below is made up, to show how your dashboard will look.")}</p>` : ""}
  ${capped ? `<p class="example-bar">${t("Showing your latest {n} calls. The numbers below count these calls.", { n: calls.length })}</p>` : ""}
  ${todayBar(todo)}
  ${tiles(stats)}
</div></section>
<main class="wrap body">
  <div class="grid2">${barsPanel(stats, example)}${ringPanel(stats, example)}</div>
  <div class="grid-main">
    ${callsPanel(calls, stats, example, timezone, now)}
    <aside class="side">${example ? setupPanel(setupUrl) : ""}${accountPanel(workspace, user)}</aside>
  </div>
</main>
${footer(helpUrl)}`,
  });
}

const LANG_HINT = /[\u0C00-\u0C7F]/; // Telugu letters
const langOf = (text) => (LANG_HINT.test(text) ? "te" : /[\u0900-\u097F]/.test(text) ? "hi" : "en");

function transcriptHtml(call) {
  if (!call.transcript?.length) {
    return `<p class="empty">${call.connected ? t("There is no written conversation for this call.") : t("Nothing was said, because the call did not connect.")}</p>`;
  }
  return `<div class="talk">${call.transcript.map((turn, i) => `
      <div class="turn ${turn.role === "lead" ? "lead" : "ai"}" style="--i:${Math.min(i, 14)}">
        <small>${turn.role === "lead" ? t("Lead") : t("AI caller")}</small>
        <p lang="${langOf(turn.text)}">${escapeHtml(turn.text)}</p>
        ${turn.english ? `<p class="en" lang="en">${escapeHtml(turn.english)}</p>` : ""}
      </div>`).join("")}</div>`;
}

export function callPage({ workspace, call, example = false, helpUrl = "", now = Date.now() }) {
  const outcome = outcomeOf(call);
  const dnc = asksNotToBeCalled(call);
  const summary = summaryOf(call);
  const notes = notesOf(call);
  const number = /^\+\d{8,15}$/.test(call.leadNumber) ? call.leadNumber : "";
  // No buttons for an example call (its number is not real) or for someone who asked not to be called.
  const actions = number && !example && !dnc
    ? `<div class="acts"><a class="btn btn-primary" href="tel:${number}">${t("Call back")}</a><a class="btn btn-wa" href="https://wa.me/${number.slice(1)}">WhatsApp</a></div>`
    : "";
  const facts = [
    pill(outcome, OUTCOMES[outcome]),
    formatDuration(call.durationSeconds) ? `<span class="pill">${escapeHtml(formatDuration(call.durationSeconds))}</span>` : "",
    call.attempt > 1 ? `<span class="pill">${t("Try {n}", { n: call.attempt })}</span>` : "",
    dnc ? `<span class="pill" style="--c:var(--o-callback)"><i></i>${t("Asked not to be called")}</span>` : "",
  ].join("");

  return appPage({
    title: t("Call|page"),
    lang: lang(),
    styles: DASH_STYLES,
    body: `${topBar(workspace)}
<section class="stage night"><div class="wrap">
  <a class="back" href="/dashboard">← ${t("All calls")}</a>
  ${example ? `<p class="example-bar"><span class="tag">${t("Example")}</span>${t("This call is made up, to show what a call page looks like.")}</p>` : ""}
  <div class="call-head">
    <div>
      <p class="eyebrow">${whoCalled(call)} · ${escapeHtml(formatWhen(call.startedAt, { timezone: workspace.timezone, now }))}</p>
      <h1>${escapeHtml(formatPhone(call.leadNumber))}</h1>
      <div class="facts">${facts}</div>
    </div>
    ${actions}
  </div>
</div></section>
<main class="wrap body">
  <div class="grid-call">
    <div class="side">
      <section class="card panel lift" data-tilt="3">
        <div class="panel-head"><h2>${t("Summary")}</h2>${exampleTag(example)}</div>
        <p class="summary">${escapeHtml(summary || noSummary(call, "No summary was written for this call."))}</p>
      </section>
      ${notes.length ? `<section class="card panel">
        <div class="panel-head"><h2>${t("What the AI noted")}</h2>${exampleTag(example)}</div>
        <dl class="kv">${notes.map(([label, words]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(words)}</dd></div>`).join("")}</dl>
      </section>` : ""}
    </div>
    <section class="card panel">
      <div class="panel-head"><h2>${t("What was said")}</h2>${exampleTag(example)}</div>
      ${transcriptHtml(call)}
    </section>
  </div>
</main>
${footer(helpUrl)}`,
  });
}

/** For a call id that is not this business's, or does not exist. */
export function callNotFoundPage({ workspace, helpUrl = "" }) {
  return appPage({
    title: t("Call not found"),
    lang: lang(),
    styles: DASH_STYLES,
    body: `${topBar(workspace)}
<section class="stage night"><div class="wrap">
  <a class="back" href="/dashboard">← ${t("All calls")}</a>
  <h1>${t("We could not find that call")}</h1>
  <p class="lede">${t("It may have been removed, or the link is not complete.")}</p>
</div></section>
${footer(helpUrl)}`,
  });
}
