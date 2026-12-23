/**
 * The frame every signed-in page and sign-in page is drawn in: the colours,
 * fonts, buttons and form fields, and the small script that makes cards
 * tilt, numbers count up and "Copy" buttons work.
 *
 * The colours are the same purples as the home page (lib/landingPage.mjs).
 * No page built from this is meant for search engines: each says noindex.
 */
import { escapeHtml } from "./html.mjs";
import { FONT_LINKS } from "./design.mjs";
import { ICON, ICON_SVG, VOICE_NAME } from "./landingPage.mjs";
import { wordsIn } from "./i18n.mjs";

export const APP_STYLES = `
  :root {
    color-scheme: light dark;
    --bg:#f7f7fb; --card:#ffffff; --ink:#0d1020; --muted:#5a6078; --line:#e4e6f0; --wash:#eff0f8;
    --accent:#8a1fc4; --accent-ink:#ffffff; --accent-soft:#f6eaff; --accent-deep:#5b1287; --accent-bright:#bf70ff;
    --night:#0c0a1e; --night-2:#171236; --night-3:#1e1745; --night-line:rgba(255,255,255,.10);
    --night-ink:#f1f2fa; --night-muted:#a9b0cc;
    /* How a call went. Purples, pink and greys only, and never colour alone: each also has its words. */
    --o-interested:#8a1fc4; --o-callback:#cf3f9d; --o-talked:#a892dc; --o-not_interested:#5a6078; --o-missed:#c5c9dd;
    --shadow:0 1px 3px rgba(13,16,32,.06), 0 18px 44px -20px rgba(13,16,32,.25);
    --shadow-lg:0 2px 6px rgba(13,16,32,.06), 0 30px 60px -24px rgba(13,16,32,.35);
    --radius:18px; --radius-sm:12px;
    --display:"Sora",ui-sans-serif,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;
    --sans:"Inter",ui-sans-serif,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",sans-serif;
    --mono:ui-monospace,"SF Mono","Cascadia Mono",Menlo,Consolas,monospace;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg:#080b16; --card:#111528; --ink:#eef0f8; --muted:#9aa3c0; --line:#1f2542; --wash:#0c1020;
      --accent:#cf8cff; --accent-ink:#1a0429; --accent-soft:#24123a; --accent-deep:#bf70ff;
      --o-interested:#cf8cff; --o-callback:#f08bd0; --o-talked:#7f6fb8; --o-not_interested:#9aa3c0; --o-missed:#39406a;
      --shadow:0 1px 3px rgba(0,0,0,.4), 0 18px 44px -20px rgba(0,0,0,.7);
      --shadow-lg:0 2px 6px rgba(0,0,0,.45), 0 30px 60px -24px rgba(0,0,0,.8);
    }
  }
  *,*::before,*::after { box-sizing:border-box; }
  html { -webkit-text-size-adjust:100%; }
  body { margin:0; background:var(--bg); color:var(--ink); font-family:var(--sans); font-size:16px; line-height:1.55;
         -webkit-font-smoothing:antialiased; }
  h1,h2,h3 { font-family:var(--display); letter-spacing:-.02em; line-height:1.15; margin:0; }
  p { margin:0; }
  a { color:var(--accent); }
  .wrap { width:min(100% - 40px, 1180px); margin-inline:auto; }
  .sr { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
  :focus-visible { outline:2px solid var(--accent-bright); outline-offset:2px; border-radius:6px; }

  .brand { display:inline-flex; align-items:center; gap:10px; font-family:var(--display); font-weight:700; font-size:18px;
           letter-spacing:-.02em; color:inherit; text-decoration:none; }
  .brand svg { width:30px; height:30px; border-radius:9px; box-shadow:0 6px 18px -6px rgba(155,48,217,.8); }

  .btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:46px; padding:0 20px;
         border-radius:12px; font:650 15px/1 var(--sans); text-decoration:none; border:1px solid transparent; cursor:pointer;
         white-space:nowrap; transition:transform .15s ease, background .15s ease, border-color .15s ease, box-shadow .15s ease; }
  .btn:hover { transform:translateY(-1px); }
  .btn:active { transform:translateY(0); }
  .btn-primary { background:linear-gradient(180deg, color-mix(in srgb, var(--accent) 88%, #fff) 0%, var(--accent) 100%);
                 color:var(--accent-ink);
                 box-shadow:inset 0 1px 0 rgba(255,255,255,.25), 0 10px 24px -10px color-mix(in srgb, var(--accent) 60%, transparent); }
  .btn-primary:hover { background:var(--accent-deep); }
  .btn-line { background:var(--card); color:var(--ink); border-color:var(--line); }
  .btn-line:hover { border-color:var(--accent); color:var(--accent); }
  .btn-night { background:rgba(255,255,255,.08); color:var(--night-ink); border-color:var(--night-line); }
  .btn-night:hover { background:rgba(255,255,255,.14); }
  .btn-wa { background:#25d366; color:#03170c; }
  .btn-wa:hover { background:#1fbf62; }
  .btn-sm { min-height:38px; padding:0 14px; font-size:14px; border-radius:10px; }
  .btn-block { width:100%; }

  .field { display:grid; gap:6px; margin-bottom:16px; }
  .field label { font-size:14px; font-weight:600; }
  .field .hint { font-size:13px; color:var(--muted); }
  .field input { width:100%; min-height:48px; padding:0 14px; border-radius:12px; border:1px solid var(--line);
                 background:var(--card); color:var(--ink); font:500 16px/1.2 var(--sans); transition:border-color .15s, box-shadow .15s; }
  .field input:focus { outline:none; border-color:var(--accent); box-shadow:0 0 0 4px color-mix(in srgb, var(--accent) 18%, transparent); }

  .note { padding:12px 14px; border-radius:12px; font-size:14.5px; margin-bottom:18px; border:1px solid var(--line); background:var(--wash); }
  .note-error { border-color:color-mix(in srgb, var(--o-callback) 45%, var(--line)); background:color-mix(in srgb, var(--o-callback) 9%, var(--card)); }
  .note-ok { border-color:color-mix(in srgb, var(--accent) 40%, var(--line)); background:var(--accent-soft); }

  /* The dark purple band behind the 3D scenes, with a grid floor that drifts toward the viewer. */
  .night { position:relative; overflow:hidden; color:var(--night-ink);
           background:
             radial-gradient(70% 55% at 12% 0%, rgba(155,48,217,.55) 0%, transparent 70%),
             radial-gradient(60% 50% at 100% 100%, rgba(91,18,135,.75) 0%, transparent 70%),
             linear-gradient(160deg, var(--night) 0%, var(--night-2) 55%, var(--night-3) 100%); }
  .night::before { content:""; position:absolute; left:-30%; right:-30%; bottom:-8%; height:62%; pointer-events:none;
                   background:
                     repeating-linear-gradient(90deg, rgba(207,140,255,.16) 0 1px, transparent 1px 56px),
                     repeating-linear-gradient(0deg, rgba(207,140,255,.16) 0 1px, transparent 1px 56px);
                   transform:perspective(520px) rotateX(64deg); transform-origin:50% 100%;
                   -webkit-mask-image:linear-gradient(180deg, transparent, #000 55%); mask-image:linear-gradient(180deg, transparent, #000 55%);
                   animation:floor 7s linear infinite; }
  @keyframes floor { to { background-position:0 56px, 0 56px; } }
  .night > * { position:relative; }
  .night a { color:inherit; }

  .card { background:var(--card); border:1px solid var(--line); border-radius:var(--radius); box-shadow:var(--shadow); }
  .tag { display:inline-flex; align-items:center; gap:6px; padding:3px 10px; border-radius:999px; font-size:12px; font-weight:700;
         letter-spacing:.04em; text-transform:uppercase; background:var(--accent-soft); color:var(--accent); }

  /* Telugu and Hindi letters join up, so no spacing between them, and taller lines for the marks above and below. */
  :lang(te), :lang(hi) { letter-spacing:0 !important; }
  :lang(te) :is(h1,h2,h3), :lang(hi) :is(h1,h2,h3) { line-height:1.35; }

  @media (prefers-reduced-motion: reduce) {
    *,*::before,*::after { animation-duration:.01ms !important; animation-iteration-count:1 !important; transition-duration:.01ms !important; }
  }
`;

/** Tilt on [data-tilt], count-up on [data-count], copy on [data-copy]. No library, and nothing runs for reduced motion. */
export const APP_SCRIPT = `(function(){
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
if(!reduce&&matchMedia('(hover: hover) and (pointer: fine)').matches){
  document.querySelectorAll('[data-tilt]').forEach(function(el){
    var max=Number(el.getAttribute('data-tilt'))||8;
    el.addEventListener('pointermove',function(e){
      var r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
      el.style.setProperty('--ry',((x-.5)*2*max).toFixed(2)+'deg');
      el.style.setProperty('--rx',((.5-y)*2*max).toFixed(2)+'deg');
      el.style.setProperty('--mx',(x*100).toFixed(1)+'%');
      el.style.setProperty('--my',(y*100).toFixed(1)+'%');
    });
    el.addEventListener('pointerleave',function(){el.style.setProperty('--rx','0deg');el.style.setProperty('--ry','0deg');});
  });
}
if(!reduce){
  document.querySelectorAll('[data-count]').forEach(function(el){
    var target=Number(el.getAttribute('data-count'));if(!(target>0))return;
    var tail=el.getAttribute('data-tail')||'',t0=performance.now();
    function step(t){var p=Math.min(1,(t-t0)/900),v=Math.round(target*(1-Math.pow(1-p,3)));el.textContent=v+tail;if(p<1)requestAnimationFrame(step);}
    el.textContent='0'+tail;requestAnimationFrame(step);
  });
}
document.querySelectorAll('[data-copy]').forEach(function(b){
  b.addEventListener('click',function(){
    if(!navigator.clipboard)return;
    navigator.clipboard.writeText(b.getAttribute('data-copy')).then(function(){var was=b.textContent;b.textContent=document.documentElement.getAttribute('data-copied')||'Copied';setTimeout(function(){b.textContent=was;},1600);});
  });
});
})();`;

export const brandHtml = (href = "/") =>
  `<a class="brand" href="${href}">${ICON_SVG}<span>${VOICE_NAME}</span></a>`;

/** A whole page. `styles` and `script` are the page's own additions. `lang` is the language its words are written in. */
export function appPage({ title, body, styles = "", script = "", bodyClass = "", lang = "en" }) {
  return `<!doctype html>
<html lang="${lang}"${lang === "en" ? "" : ` data-copied="${escapeHtml(wordsIn(lang, "Copied"))}"`}><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(title)} · ${VOICE_NAME}</title>
${ICON}
<link rel="manifest" href="/manifest.webmanifest">
${FONT_LINKS}
<style>${APP_STYLES}${styles}</style>
</head>
<body${bodyClass ? ` class="${bodyClass}"` : ""}>
${body}
<script>${APP_SCRIPT}${script}</script>
</body></html>`;
}
