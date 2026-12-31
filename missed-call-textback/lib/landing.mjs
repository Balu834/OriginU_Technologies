/**
 * The public page at "/" — what a prospect sees before they have an
 * account.
 *
 * Two things about this file are deliberate and worth not undoing.
 *
 * FIRST, THE LINKS. There is no `GET /login` in this application:
 * `/login` is POST-only (see routes/router.mjs), and the sign-in FORM is
 * what `GET /leads` renders when there is no session. So every "Login"
 * on this page points at /leads. Pointing it at /login would 404 for
 * every visitor. The free-month buttons point at /signup, which does have a GET.
 *
 * SECOND, THE CLAIMS. Every number and capability here is checked against
 * what the code actually does:
 *   - plan prices and limits come from lib/billing.mjs PLAN_PRICING and
 *     PLAN_ENTITLEMENTS, passed in rather than retyped here
 *   - FREE is a first-month trial (lib/billing.mjs FREE_TRIAL), not a
 *     standing tier, so the page says "free for your first month" and
 *     never "free forever"; after it, Pro is the way to keep going
 *   - PRO is 500 leads a month, so the page does not say "unlimited"
 *   - lead extraction is rule-based (lib/extract.mjs), not a model, so
 *     nothing here calls it AI
 *   - no testimonials, no invented statistics, no logos of customers who
 *     do not exist; the proof slot under the demo stays empty until a real
 *     customer quote or screenshot is passed in
 * A page that oversells is worse than no page, because the product has
 * to live up to it on the first call.
 *
 * The palette is defined locally rather than taken from views.mjs TOKENS,
 * so restyling the pitch cannot restyle the signed-in product.
 */
import { escapeHtml } from "./views.mjs";
import { SEO_PAGES, SITE_URL } from "./seoContent.mjs";

/** Where the existing auth routes actually live. */
const LOGIN_URL = "/leads"; // GET /login does not exist; this renders the sign-in form
const SIGNUP_URL = "/signup";

/** The company behind the product, and where people can write to it. */
const COMPANY_URL = "https://originutech.in/";
const SUPPORT_EMAIL = "support@originutech.in";

/** When a person answers on WhatsApp. Balu keeps these hours, so change them only on his word. */
export const SUPPORT_HOURS = "Monday to Saturday, 10 AM to 6 PM";

/** The short public demo (about 49 seconds) and the full walkthrough, both on the OriginU YouTube channel. */
const DEMO_EMBED_URL = "https://www.youtube-nocookie.com/embed/VM2UVuFrCTw?rel=0";
const FULL_DEMO_URL = "https://youtu.be/NzNNUUhT8ls";

export const STYLES = `
  :root {
    color-scheme: light dark;
    --bg:#f6f9f7; --card:#ffffff; --ink:#0b1511; --muted:#56675f;
    --line:#e2ebe6; --wash:#eef5f1;
    --accent:#0c7f57; --accent-ink:#ffffff; --accent-soft:#e1f4ea;
    --accent-deep:#086444; --accent-bright:#25d366;
    --night:#04130d; --night-2:#071d15; --night-line:rgba(255,255,255,.09);
    --night-ink:#f2f8f5; --night-muted:#9fb6ab;
    --shadow-sm:0 1px 2px rgba(11,21,17,.05);
    --shadow:0 1px 3px rgba(11,21,17,.06), 0 18px 44px -20px rgba(11,21,17,.25);
    --shadow-lg:0 2px 6px rgba(11,21,17,.06), 0 30px 60px -24px rgba(11,21,17,.35);
    --radius:18px; --radius-sm:12px;
    --display:"Sora",ui-sans-serif,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;
    --sans:"Inter",ui-sans-serif,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",sans-serif;
    --mono:ui-monospace,"SF Mono","Cascadia Mono",Menlo,Consolas,monospace;
    --wrap:1180px;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg:#0a100d; --card:#111a16; --ink:#eef4f0; --muted:#93a79d;
      --line:#1e2a24; --wash:#0e1713;
      --accent:#2fc98a; --accent-ink:#04150e; --accent-soft:#12281e;
      --accent-deep:#1fa86f;
      --shadow-sm:0 1px 2px rgba(0,0,0,.4);
      --shadow:0 1px 3px rgba(0,0,0,.4), 0 18px 44px -20px rgba(0,0,0,.7);
      --shadow-lg:0 2px 6px rgba(0,0,0,.45), 0 30px 60px -24px rgba(0,0,0,.8);
    }
  }

  * { box-sizing:border-box; }
  html { -webkit-text-size-adjust:100%; scroll-behavior:smooth; }
  @media (prefers-reduced-motion: reduce) {
    html { scroll-behavior:auto; }
    * { animation:none !important; transition:none !important; }
  }
  body {
    margin:0; background:var(--bg); color:var(--ink); font-family:var(--sans);
    font-size:16px; line-height:1.6; -webkit-font-smoothing:antialiased;
    overflow-x:hidden;
  }
  a { color:inherit; }
  img, svg { max-width:100%; }
  .wrap { max-width:var(--wrap); margin:0 auto; padding:0 24px; }
  .guides { display:flex; flex-wrap:wrap; gap:8px 20px; padding-top:22px; padding-bottom:4px; font-size:13.5px; }
  .guides a { color:var(--muted); }
  section { padding:96px 0; scroll-margin-top:70px; }
  h1,h2,h3 { font-family:var(--display); line-height:1.1; letter-spacing:-.025em; margin:0; font-weight:700; }
  h1 { font-size:clamp(34px,5.6vw,60px); letter-spacing:-.04em; }
  h2 { font-size:clamp(28px,3.6vw,44px); letter-spacing:-.035em; }
  h3 { font-size:17px; letter-spacing:-.015em; font-weight:650; }
  p { margin:0; }
  .lede { color:var(--muted); font-size:clamp(16px,1.55vw,18.5px); line-height:1.6; }
  .eyebrow {
    display:inline-flex; align-items:center; gap:8px; font-size:12px; font-weight:700;
    letter-spacing:.14em; text-transform:uppercase; color:var(--accent); margin-bottom:14px;
  }
  .eyebrow::before { content:""; width:18px; height:2px; border-radius:2px; background:currentColor; }

  .skip {
    position:absolute; left:-9999px; top:0; background:var(--accent); color:var(--accent-ink);
    padding:10px 16px; border-radius:0 0 8px 0; z-index:100; font-weight:600;
  }
  .skip:focus { left:0; }
  :focus-visible { outline:3px solid var(--accent); outline-offset:2px; border-radius:6px; }

  header {
    position:sticky; top:0; z-index:50; background:color-mix(in srgb, var(--bg) 84%, transparent);
    backdrop-filter:saturate(180%) blur(16px); -webkit-backdrop-filter:saturate(180%) blur(16px);
    border-bottom:1px solid var(--line);
  }
  /* Blur behind a sticky bar is costly to draw on budget phones: they get a solid bar. */
  @media (max-width: 1000px) {
    header { background:var(--bg); backdrop-filter:none; -webkit-backdrop-filter:none; }
  }
  .bar { display:flex; align-items:center; gap:16px; height:70px; }
  .brand { display:flex; align-items:center; gap:10px; font-family:var(--display); font-weight:700;
           letter-spacing:-.03em; font-size:19px; text-decoration:none; margin-right:auto; }
  .brand .mark {
    width:34px; height:34px; border-radius:10px; color:#fff;
    background:linear-gradient(145deg, #25d366 0%, #0c7f57 55%, #075e41 100%);
    display:grid; place-items:center; flex:none;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.35), 0 6px 16px -6px rgba(12,127,87,.6);
  }
  .brand .by { display:block; font-family:var(--sans); font-size:10.5px; font-weight:600; letter-spacing:.08em;
               text-transform:uppercase; color:var(--muted); margin-top:1px; }
  nav.links { display:flex; gap:30px; }
  nav.links a { text-decoration:none; color:var(--muted); font-size:14.5px; font-weight:550; }
  nav.links a:hover { color:var(--ink); }
  .actions { display:flex; align-items:center; gap:10px; }

  .btn {
    display:inline-flex; align-items:center; justify-content:center; gap:8px;
    min-height:44px; padding:0 20px; border-radius:12px; font-size:15px; font-weight:650;
    font-family:var(--sans); text-decoration:none; border:1px solid transparent; cursor:pointer; white-space:nowrap;
    transition:transform .15s ease, background .15s ease, border-color .15s ease, box-shadow .15s ease;
  }
  .btn:hover { transform:translateY(-1px); }
  .btn:active { transform:translateY(0); }
  .btn-primary {
    background:linear-gradient(180deg, color-mix(in srgb, var(--accent) 88%, #fff) 0%, var(--accent) 100%);
    color:var(--accent-ink);
    box-shadow:inset 0 1px 0 rgba(255,255,255,.25), 0 1px 2px color-mix(in srgb, var(--accent) 25%, transparent),
               0 10px 24px -10px color-mix(in srgb, var(--accent) 60%, transparent);
  }
  .btn-primary:hover { background:var(--accent-deep); }
  .btn-ghost { border-color:var(--line); background:var(--card); color:var(--ink); }
  .btn-ghost:hover { border-color:color-mix(in srgb, var(--accent) 40%, var(--line)); color:var(--accent); }
  .btn-lg { min-height:54px; padding:0 28px; font-size:16px; border-radius:14px; }
  .btn-quiet { text-decoration:none; color:var(--ink); font-weight:600; font-size:15px; padding:0 8px; }
  .btn-quiet:hover { color:var(--accent); }

  #nav-toggle { position:absolute; opacity:0; pointer-events:none; }
  .burger { display:none; width:44px; height:44px; border:1px solid var(--line); border-radius:12px;
            background:var(--card); place-items:center; cursor:pointer; flex:none; }
  .burger span, .burger span::before, .burger span::after {
    content:""; display:block; width:17px; height:2px; background:var(--ink); border-radius:2px;
  }
  .burger span::before { transform:translateY(-5px); }
  .burger span::after  { transform:translateY(3px); }
  .mobile-nav { display:none; }

  @media (max-width: 900px) {
    nav.links, .actions .desktop-only { display:none; }
    .burger { display:grid; }
    #nav-toggle:checked ~ .mobile-nav { display:block; }
    .mobile-nav {
      border-top:1px solid var(--line); background:var(--card); padding:12px 24px 22px;
    }
    .mobile-nav a { display:block; padding:13px 0; text-decoration:none; font-weight:550;
                    border-bottom:1px solid var(--line); color:var(--ink); }
    .mobile-nav .btn { width:100%; margin-top:14px; color:var(--accent-ink); border-bottom:0; }
  }

  /* ---------- Hero: dark, with a real-looking phone ---------- */
  .hero {
    position:relative; overflow:hidden; color:var(--night-ink); padding:88px 0 96px;
    background:
      radial-gradient(ellipse 60% 70% at 78% 35%, rgba(37,211,102,.20), transparent 65%),
      radial-gradient(ellipse 50% 50% at 8% 0%, rgba(12,127,87,.35), transparent 70%),
      linear-gradient(180deg, var(--night) 0%, var(--night-2) 100%);
  }
  .hero::before {
    content:""; position:absolute; inset:0; pointer-events:none; opacity:.55;
    background-image:
      linear-gradient(rgba(255,255,255,.045) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255,255,255,.045) 1px, transparent 1px);
    background-size:56px 56px;
    -webkit-mask-image:radial-gradient(ellipse 80% 70% at 50% 40%, #000 30%, transparent 75%);
    mask-image:radial-gradient(ellipse 80% 70% at 50% 40%, #000 30%, transparent 75%);
  }
  /* A grid floor that runs back to the horizon: the cheapest strong depth cue there is. */
  .hero::after, .final::after {
    content:""; position:absolute; left:-30%; right:-30%; bottom:0; height:44%; pointer-events:none; opacity:.5;
    background-image:
      linear-gradient(rgba(37,211,102,.34) 1px, transparent 1px),
      linear-gradient(90deg, rgba(37,211,102,.34) 1px, transparent 1px);
    background-size:68px 68px;
    transform:perspective(480px) rotateX(66deg); transform-origin:50% 100%;
    -webkit-mask-image:linear-gradient(to top, #000 5%, transparent 80%);
    mask-image:linear-gradient(to top, #000 5%, transparent 80%);
  }
  .hero .wrap, .final .wrap { position:relative; z-index:1; }
  .hero-grid { display:grid; grid-template-columns:1.1fr .9fr; gap:64px; align-items:center; }
  @media (max-width: 1000px) { .hero-grid { grid-template-columns:1fr; gap:56px; } }
  .hero h1 { font-size:clamp(34px,4.4vw,54px); color:#fff; }
  .badge {
    display:inline-flex; align-items:center; gap:9px; color:#bff3d6;
    background:rgba(37,211,102,.10); border:1px solid rgba(37,211,102,.28);
    border-radius:999px; padding:7px 15px 7px 12px; font-size:13px; font-weight:650; margin-bottom:26px;
  }
  .badge .dot { width:7px; height:7px; border-radius:50%; background:var(--accent-bright);
                box-shadow:0 0 0 4px rgba(37,211,102,.22); animation:pulse 2.4s ease-in-out 2; }
  @keyframes pulse { 50% { box-shadow:0 0 0 7px rgba(37,211,102,0); } }
  h1 .hl {
    background:linear-gradient(100deg, #5df0a0 0%, #25d366 45%, #b6f7cf 100%);
    -webkit-background-clip:text; background-clip:text; color:transparent;
  }
  .hero p.lede { margin-top:24px; max-width:54ch; color:var(--night-muted); }
  .cta-row { display:flex; gap:12px; flex-wrap:wrap; margin-top:34px; }
  .hero .btn-primary { background:linear-gradient(180deg, #2ee07a 0%, #1fbf62 100%); color:#03170c;
                       box-shadow:inset 0 1px 0 rgba(255,255,255,.4), 0 14px 34px -12px rgba(37,211,102,.7); }
  .hero .btn-primary:hover { background:#25d366; }
  .hero .btn-ghost { background:rgba(255,255,255,.04); color:#fff; border-color:rgba(255,255,255,.18); }
  .hero .btn-ghost:hover { border-color:rgba(255,255,255,.4); color:#fff; background:rgba(255,255,255,.08); }
  .reassure { display:flex; gap:10px 22px; flex-wrap:wrap; margin-top:22px; color:var(--night-muted); font-size:14px; }
  .reassure span { display:inline-flex; align-items:center; gap:7px; }
  .tick { color:var(--accent); font-weight:700; }
  .hero .tick { color:var(--accent-bright); }
  .made-by { margin-top:38px; padding-top:22px; border-top:1px solid var(--night-line);
             font-size:13.5px; color:var(--night-muted); }
  .made-by a { color:#fff; font-weight:600; text-decoration:none; }
  .made-by a:hover { text-decoration:underline; }

  /*
   * The hero picture is one 3D scene. .stage is the camera, .mock is the
   * scene it looks at, and the phone and cards sit at different depths
   * inside it. Nothing here may get filter, opacity, overflow or a mask
   * on .mock or .phone themselves: any of those flattens the 3D.
   */
  .stage { position:relative; display:flex; justify-content:center; padding:20px 0; perspective:1300px; }
  .mock {
    position:relative; transform-style:preserve-3d; --bx:5deg; --by:-15deg;
    transform:scale(var(--sc,1)) rotateX(calc(var(--bx) + var(--tx,0deg))) rotateY(calc(var(--by) + var(--ty,0deg)));
    transition:transform .3s ease-out;
  }
  /* A pool of light on the floor under the phone. */
  .mock::before {
    content:""; position:absolute; left:-45%; right:-45%; bottom:-130px; height:250px; border-radius:50%;
    pointer-events:none; transform:translateZ(-40px) rotateX(82deg);
    background:radial-gradient(closest-side, rgba(37,211,102,.42), rgba(37,211,102,.12) 55%, transparent 74%);
  }
  /* A thin ring behind the phone; a bright arc sweeps round it once. */
  .mock::after {
    content:""; position:absolute; width:520px; height:520px; left:50%; top:50%; margin:-260px 0 0 -260px;
    border-radius:50%; pointer-events:none; transform:translateZ(-150px) rotate(40deg);
    background:conic-gradient(transparent 0 52%, rgba(93,240,160,.95) 96%, transparent), rgba(255,255,255,.12);
    -webkit-mask:radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px));
    mask:radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px));
  }
  .stage::before {
    content:""; position:absolute; width:420px; height:420px; border-radius:50%; top:50%; left:50%;
    transform:translate(-50%,-50%); background:radial-gradient(circle, rgba(37,211,102,.28), transparent 65%);
    filter:blur(10px);
  }
  .phone {
    position:relative; width:310px; border-radius:48px; padding:11px;
    background:linear-gradient(160deg, #3a3f3d 0%, #121615 40%, #2a2f2d 100%);
    box-shadow:0 0 0 1.5px #5b625f inset, 0 50px 90px -30px rgba(0,0,0,.8), 0 0 0 1px rgba(255,255,255,.06);
    transform-style:preserve-3d;
  }
  /* The phone's right side, so it has thickness when the scene turns. */
  .phone::after {
    content:""; position:absolute; top:46px; bottom:46px; right:0; width:18px; border-radius:2px;
    background:linear-gradient(180deg, #4a504d, #151918 30%, #0b0e0d);
    transform-origin:100% 50%; transform:rotateY(-90deg);
  }
  .phone::before { content:""; position:absolute; right:-3px; top:120px; width:3px; height:64px; border-radius:2px; background:#2a2f2d; }
  .screen { border-radius:38px; overflow:hidden; background:#efeae2; position:relative; color:#111b21; }
  .island { position:absolute; top:10px; left:50%; transform:translateX(-50%); width:92px; height:26px;
            border-radius:20px; background:#000; z-index:3; }
  .status { display:flex; justify-content:space-between; align-items:center; padding:13px 26px 6px;
            font-size:12.5px; font-weight:650; background:#f0f2f5; color:#111b21; }
  .status .sig { display:flex; gap:4px; align-items:center; }
  .status .sig i { display:block; width:3px; background:#111b21; border-radius:1px; }
  .wa-top { display:flex; align-items:center; gap:10px; padding:8px 14px 10px; background:#f0f2f5;
            border-bottom:1px solid #dfe3e6; }
  .wa-top .back { color:#008069; font-size:22px; line-height:1; }
  .ava { width:36px; height:36px; border-radius:50%; display:grid; place-items:center; flex:none;
         background:linear-gradient(145deg,#ffb547,#f07c2b); color:#fff; font-weight:700; font-size:13px; }
  .wa-top b { display:block; font-size:14.5px; font-weight:650; line-height:1.2; }
  .wa-top small { color:#667781; font-size:11.5px; }
  .wa-body { padding:14px 10px 12px; display:flex; flex-direction:column; gap:7px; min-height:372px;
             background-color:#efeae2;
             background-image:radial-gradient(rgba(0,0,0,.045) 1px, transparent 1.2px);
             background-size:14px 14px; }
  .chat { display:flex; flex-direction:column; gap:10px; padding:18px 2px; }
  .wa-body.chat { padding:14px 10px 12px; gap:7px; }
  .bub { max-width:84%; padding:8px 11px 7px; border-radius:10px; font-size:13.5px; line-height:1.42;
         position:relative; box-shadow:0 1px .5px rgba(11,20,26,.13); }
  .bub .t { display:block; text-align:right; font-size:10.5px; color:#667781; margin-top:2px; }
  .bub .t .seen { color:#53bdeb; margin-left:3px; letter-spacing:-2px; }
  .bub.sys { align-self:center; max-width:100%; background:#fff8c5; color:#54656f; box-shadow:none;
             font-size:11.5px; font-weight:600; border-radius:8px; padding:5px 10px; }
  .bub.out { align-self:flex-start; background:#fff; color:#111b21; border-top-left-radius:3px; }
  .bub.in  { align-self:flex-end; background:#d9fdd3; color:#111b21; border-top-right-radius:3px; }
  .wa-input { display:flex; align-items:center; gap:8px; padding:8px 10px 16px; background:#efeae2; }
  .wa-input span { flex:1; background:#fff; border-radius:20px; padding:9px 14px; color:#8696a0; font-size:13px; }
  .wa-input i { width:38px; height:38px; border-radius:50%; background:#00a884; display:grid; place-items:center; color:#fff; font-style:normal; }

  .float {
    position:absolute; z-index:4; background:rgba(255,255,255,.97); color:#0b1511; border-radius:16px;
    box-shadow:0 24px 50px -18px rgba(0,0,0,.55), 0 0 0 1px rgba(37,211,102,.28), 0 0 34px -8px rgba(37,211,102,.5);
    padding:12px 14px; display:flex; gap:11px; align-items:center; font-size:13px; line-height:1.3;
  }
  .float b { display:block; font-size:13.5px; font-weight:650; }
  .float small { color:#5b6b64; font-size:12px; }
  .float .fi { width:36px; height:36px; border-radius:11px; display:grid; place-items:center; flex:none; color:#fff; }
  .f-call { top:-10px; left:-110px; transform:translateZ(70px); }
  .f-call .fi { background:linear-gradient(145deg,#ff6b6b,#e03131); }
  .f-alert { top:334px; right:-124px; transform:translateZ(50px); }
  .f-alert .fi { background:linear-gradient(145deg,#25d366,#0c7f57); }
  .leadcard {
    position:absolute; z-index:4; left:-64px; bottom:-52px; width:218px; transform:translateZ(150px);
    background:#fff; color:#0b1511; border-radius:18px; padding:16px 16px 14px;
    box-shadow:0 30px 60px -20px rgba(0,0,0,.6), 0 0 0 1px rgba(37,211,102,.28), 0 0 40px -8px rgba(37,211,102,.5);
  }
  .leadcard .top { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:11px; }
  .leadcard .top strong { font-family:var(--display); font-size:15px; letter-spacing:-.02em; }
  .pill { font-family:var(--mono); font-size:10px; font-weight:700; letter-spacing:.1em;
          text-transform:uppercase; padding:4px 10px; border-radius:999px;
          background:var(--accent-soft); color:var(--accent); white-space:nowrap; }
  .leadcard .pill { background:#e1f4ea; color:#0c7f57; }
  .pill.grey { background:var(--line); color:var(--muted); }
  .pill.amber { background:#fff1d6; color:#9a6200; }
  .leadcard dl { display:grid; grid-template-columns:auto 1fr; gap:6px 14px; margin:0; font-size:13.5px; }
  .leadcard dt { font-family:var(--mono); font-size:9.5px; letter-spacing:.1em; text-transform:uppercase;
                 color:#6b7b74; padding-top:3px; }
  .leadcard dd { margin:0; font-weight:600; }
  .leadcard .acts { display:flex; gap:8px; margin-top:13px; }
  .leadcard .acts span { flex:1; text-align:center; font-size:12.5px; font-weight:650; padding:8px 0; border-radius:10px; }
  .leadcard .acts .a1 { background:#0c7f57; color:#fff; }
  .leadcard .acts .a2 { background:#eef5f1; color:#0c7f57; }
  /*
   * How big the scene is at each width. Every rule here is open at one end,
   * so a window that is a fraction of a pixel wide of a breakpoint (a zoomed
   * browser) still lands in one of them and no card is cut off.
   * With no rule matching, it is a laptop: beside the headline, a little
   * smaller and nudged left.
   */
  .mock { --sc:.86; margin-right:76px; }
  /* Wide screens: full size. */
  @media (min-width: 1280px) { .mock { --sc:1; margin-right:24px; } .f-alert { right:-147px; } }
  /* Stacked under the text: full size, centred. */
  @media (max-width: 1000px) { .mock { --sc:1; margin-right:0; } .f-alert { right:-147px; } }
  @media (max-width: 720px) { .mock { --sc:.8; } }
  @media (max-width: 560px) {
    .mock { --sc:1; --bx:3deg; --by:-8deg; }
    .mock::after { width:400px; height:400px; margin:-200px 0 0 -200px; }
    .phone { width:270px; }
    .wa-body { min-height:330px; }
    .f-call { left:-30px; top:-14px; transform:translateZ(40px); }
    .f-alert { top:auto; bottom:-178px; right:-16px; transform:translateZ(40px); }
    .cta-row .btn { width:100%; }
    .leadcard { left:-30px; width:220px; bottom:-102px; transform:translateZ(70px); }
    .stage { padding-bottom:186px; }
  }

  /*
   * The story plays once when the scene comes into view, then stays still:
   * missed call, the chat, the lead, the alert. Under five seconds in all.
   * The page script adds .wait, then .go; without it the finished scene shows.
   */
  .stage.wait .bub, .stage.wait .float, .stage.wait .leadcard { opacity:0; }
  .stage.wait .phone { transform:translateZ(-220px) translateY(40px); }
  .stage.go .phone { animation:scene-rise .9s cubic-bezier(.2,.8,.2,1) both; }
  .stage.go .mock::after { animation:scene-orbit 4.2s cubic-bezier(.3,.1,.2,1) .2s both; }
  .stage.go .float, .stage.go .leadcard { animation:scene-drop .65s cubic-bezier(.2,.9,.3,1.15) both; }
  .stage.go .f-call { animation-delay:.35s; }
  .stage.go .leadcard { animation-delay:3.7s; }
  .stage.go .f-alert { animation-delay:4.2s; }
  .stage.go .bub { animation:scene-pop .4s ease-out both; }
  .stage.go .bub:nth-child(1) { animation-delay:.9s; }
  .stage.go .bub:nth-child(2) { animation-delay:1.3s; }
  .stage.go .bub:nth-child(3) { animation-delay:1.9s; }
  .stage.go .bub:nth-child(4) { animation-delay:2.4s; }
  .stage.go .bub:nth-child(5) { animation-delay:2.9s; }
  .stage.go .bub:nth-child(6) { animation-delay:3.4s; }
  @keyframes scene-rise { from { transform:translateZ(-220px) translateY(40px); } }
  @keyframes scene-drop { from { opacity:0; transform:translateZ(300px) translateY(-24px); } }
  @keyframes scene-pop { from { opacity:0; transform:translateY(10px) scale(.96); } }
  @keyframes scene-orbit { from { opacity:0; transform:translateZ(-150px) rotate(-320deg); } 20% { opacity:1; } }

  /*
   * Below the hero, blocks tip up into place as they scroll into view.
   * Scroll-driven, so it costs no script and runs off the main thread.
   * "backwards" hands the transform back afterwards, so hover still lifts cards.
   */
  @supports (animation-timeline: view()) {
    .head, .card, .video {
      animation:tip-in linear backwards; animation-timeline:view(); animation-range:entry 0% entry 55%;
    }
    .browser { animation:lay-flat linear backwards; animation-timeline:view(); animation-range:entry 0% cover 38%; }
    .flow::before { transform-origin:0 50%; animation:draw-line linear backwards; animation-timeline:view(); animation-range:entry 20% cover 45%; }
    @keyframes tip-in { from { opacity:0; transform:perspective(900px) translateY(28px) rotateX(12deg); } }
    @keyframes lay-flat { from { opacity:.35; transform:perspective(1300px) rotateX(24deg) scale(.9); } }
    @keyframes draw-line { from { transform:scaleX(0); } }
  }

  /* ---------- Fact band ---------- */
  .facts { background:var(--card); border-bottom:1px solid var(--line); padding:0; }
  .facts .wrap { display:grid; grid-template-columns:repeat(4,1fr); }
  .fact { padding:30px 24px; border-left:1px solid var(--line); }
  .fact:first-child { border-left:0; padding-left:0; }
  .fact b { display:block; font-family:var(--display); font-size:clamp(22px,2.4vw,30px); letter-spacing:-.035em; color:var(--accent); line-height:1.1; }
  .fact span { display:block; color:var(--muted); font-size:14px; margin-top:6px; line-height:1.4; }
  @media (max-width: 820px) {
    .facts .wrap { grid-template-columns:1fr 1fr; }
    .fact { padding:22px 16px; border-left:0; border-top:1px solid var(--line); }
    .fact:nth-child(-n+2) { border-top:0; }
    .fact:nth-child(odd) { padding-left:0; }
  }

  .head { text-align:center; max-width:680px; margin:0 auto 52px; }
  .head .lede { margin-top:14px; }
  .grid { display:grid; gap:18px; }
  .g3 { grid-template-columns:repeat(3,1fr); }
  .g4 { grid-template-columns:repeat(4,1fr); }
  .g5 { grid-template-columns:repeat(5,1fr); }
  @media (max-width: 1080px) { .g5 { grid-template-columns:repeat(3,1fr); } }
  @media (max-width: 900px) { .g3, .g4, .g5 { grid-template-columns:1fr 1fr; } }
  @media (max-width: 560px) { .g3, .g5 { grid-template-columns:1fr; } }

  .card {
    background:var(--card); border:1px solid var(--line); border-radius:var(--radius);
    padding:26px 24px; box-shadow:var(--shadow-sm); position:relative;
    transition:border-color .2s ease, box-shadow .2s ease, transform .2s ease;
  }
  .card:hover {
    border-color:color-mix(in srgb, var(--accent) 26%, var(--line));
    box-shadow:var(--shadow);
    transform:translateY(-3px);
  }
  .card.wide { grid-column:1 / -1; display:flex; align-items:center; gap:20px; flex-wrap:wrap;
               background:linear-gradient(120deg, var(--accent-soft), var(--card) 70%); }
  .card.wide .ico { margin:0; }
  .card.wide h3 { margin:0; }
  .card .ico {
    width:44px; height:44px; border-radius:13px; color:var(--accent);
    background:linear-gradient(145deg, var(--accent-soft), color-mix(in srgb, var(--accent-soft) 50%, var(--card)));
    border:1px solid color-mix(in srgb, var(--accent) 14%, transparent);
    display:grid; place-items:center; margin-bottom:16px;
  }
  .card h3 { margin-bottom:8px; }
  .card p { color:var(--muted); font-size:14.5px; line-height:1.55; }
  .card .num {
    font-family:var(--display); font-size:13px; font-weight:700; letter-spacing:.06em;
    color:var(--accent); margin-bottom:12px;
  }

  /* Problem: a cause-and-effect row with warm warning tones */
  .pain .card .ico { color:#c2410c; background:#fff1e8; border-color:#ffd9c2; }
  .pain .card:last-child .ico { color:#c92a2a; background:#fff0f0; border-color:#ffd0d0; }
  @media (prefers-color-scheme: dark) {
    .pain .card .ico { background:#2a1a10; border-color:#4a2a14; }
    .pain .card:last-child .ico { background:#2a1214; border-color:#4a1c20; }
  }
  .pain .card .step-no { position:absolute; top:20px; right:22px; font-family:var(--display); font-weight:800;
                         font-size:44px; line-height:1; color:var(--line); letter-spacing:-.04em; }

  /* How: numbered steps joined by a line */
  .flow { position:relative; }
  .flow::before {
    content:""; position:absolute; left:6%; right:6%; top:52px; height:2px;
    background:linear-gradient(90deg, transparent, color-mix(in srgb, var(--accent) 45%, transparent) 10%, color-mix(in srgb, var(--accent) 45%, transparent) 90%, transparent);
  }
  @media (max-width: 1080px) { .flow::before { display:none; } }
  .flow .card { text-align:left; }
  .flow .card .num {
    width:34px; height:34px; border-radius:50%; display:grid; place-items:center;
    background:var(--accent); color:var(--accent-ink); font-size:12.5px; letter-spacing:0;
    box-shadow:0 0 0 6px var(--wash);
  }
  .flow .card:last-child { border-color:color-mix(in srgb, var(--accent) 40%, var(--line)); }

  /* Dashboard: a browser window with sample leads */
  .browser {
    background:var(--card); border:1px solid var(--line); border-radius:20px;
    box-shadow:var(--shadow-lg); overflow:hidden; max-width:980px; margin:56px auto 0;
  }
  .b-chrome { display:flex; align-items:center; gap:14px; padding:12px 16px; border-bottom:1px solid var(--line);
              background:color-mix(in srgb, var(--wash) 70%, var(--card)); }
  .b-dots { display:flex; gap:7px; }
  .b-dots i { width:11px; height:11px; border-radius:50%; display:block; }
  .b-dots i:nth-child(1) { background:#ff5f57; } .b-dots i:nth-child(2) { background:#febc2e; } .b-dots i:nth-child(3) { background:#28c840; }
  .b-url { flex:1; max-width:420px; margin:0 auto; text-align:center; font-size:12.5px; color:var(--muted);
           background:var(--card); border:1px solid var(--line); border-radius:8px; padding:5px 12px; }
  .b-url::before { content:"🔒 "; font-size:10px; }
  .b-sample { font-size:11px; font-weight:650; color:var(--muted); letter-spacing:.06em; text-transform:uppercase; }
  .dash { display:grid; grid-template-columns:200px 1fr; min-height:380px; }
  .side { border-right:1px solid var(--line); padding:18px 14px; display:flex; flex-direction:column; gap:4px;
          background:color-mix(in srgb, var(--wash) 50%, var(--card)); }
  .side .brand { font-size:15px; margin:0 0 16px 4px; }
  .side .brand .mark { width:26px; height:26px; border-radius:8px; }
  .side span { font-size:13.5px; padding:8px 10px; border-radius:9px; color:var(--muted); font-weight:550; }
  .side span.on { background:var(--accent-soft); color:var(--accent); font-weight:650; }
  .dmain { min-width:0; }
  .kpis { display:grid; grid-template-columns:repeat(3,1fr); gap:12px; padding:18px 18px 4px; }
  .kpi { border:1px solid var(--line); border-radius:12px; padding:12px 14px; }
  .kpi small { display:block; font-size:11.5px; color:var(--muted); font-weight:600; letter-spacing:.04em; text-transform:uppercase; }
  .kpi b { font-family:var(--display); font-size:24px; letter-spacing:-.03em; }
  .dash-bar { padding:14px 18px 0; }
  .fake-search {
    background:var(--bg); border:1px solid var(--line); border-radius:10px;
    padding:11px 16px; color:var(--muted); font-size:14px;
  }
  .chips { display:flex; gap:8px; padding:14px 18px; flex-wrap:wrap; border-bottom:1px solid var(--line); }
  .chip {
    font-size:12.5px; font-weight:600; padding:6px 13px; border-radius:999px;
    border:1px solid var(--line); color:var(--muted); background:var(--card);
  }
  .chip.on { background:var(--accent); color:var(--accent-ink); border-color:var(--accent); }
  .rows { padding:4px 0; }
  .row {
    display:flex; align-items:center; justify-content:space-between; gap:16px;
    padding:15px 18px; border-bottom:1px solid var(--line);
  }
  .row:last-child { border-bottom:none; }
  .row .l { display:flex; align-items:center; gap:12px; min-width:0; }
  .row .av { width:36px; height:36px; border-radius:50%; display:grid; place-items:center; font-weight:700;
             font-size:13px; color:#fff; flex:none; }
  .who { font-weight:650; font-size:15px; }
  .what { color:var(--muted); font-size:13.5px; margin-top:2px; }
  .meta { text-align:right; font-size:12px; color:var(--muted); display:flex; align-items:center; gap:10px; }
  .rbtn { width:32px; height:32px; border-radius:9px; display:grid; place-items:center; border:1px solid var(--line); color:var(--accent); }
  @media (max-width: 760px) {
    .dash { grid-template-columns:1fr; }
    .side { display:none; }
    .kpis { grid-template-columns:repeat(3,1fr); gap:8px; }
    .kpi { padding:10px; }
    .kpi b { font-size:20px; }
    .rbtn { display:none; }
  }

  /* Who it is for */
  .who-grid .card { display:flex; align-items:center; gap:14px; padding:18px 20px; }
  .who-grid .card .ico { margin:0; width:42px; height:42px; }
  .who-grid .card h3 { margin:0; font-size:16px; }
  /* Phones: icon above the name, so two cards fit side by side with nothing cut off. */
  @media (max-width: 560px) {
    .who-grid .card { flex-direction:column; align-items:flex-start; gap:10px; padding:16px 14px; }
  }

  /* Demo */
  .demo-sec { background:var(--night); color:var(--night-ink); position:relative; overflow:hidden; }
  .demo-sec::before { content:""; position:absolute; inset:0; pointer-events:none;
    background:radial-gradient(ellipse 60% 60% at 50% 100%, rgba(37,211,102,.18), transparent 70%); }
  .demo-sec .wrap { position:relative; }
  .demo-sec .lede { color:var(--night-muted); }
  .demo-sec .eyebrow { color:var(--accent-bright); }
  .video {
    position:relative; max-width:900px; margin:0 auto; aspect-ratio:16/9;
    border-radius:22px; overflow:hidden; background:#000;
    border:1px solid var(--night-line);
    box-shadow:0 0 0 8px rgba(255,255,255,.04), 0 40px 80px -30px rgba(0,0,0,.8);
  }
  .video iframe { position:absolute; inset:0; width:100%; height:100%; border:0; }
  .note { text-align:center; color:var(--muted); font-size:14px; margin-top:24px; }
  .note a { color:var(--accent); font-weight:650; }
  .demo-sec .note { color:var(--night-muted); }
  .demo-sec .note a { color:var(--accent-bright); }
  .try { text-align:center; max-width:560px; margin:40px auto 0; }
  .try h3 { font-size:20px; margin:0 0 8px; }
  .try p { color:var(--night-muted); margin:0 0 18px; }
  .proof { max-width:720px; margin:40px auto 0; text-align:center; }
  .proof blockquote { margin:0; font-size:clamp(18px,2vw,22px); line-height:1.45; font-weight:550; }
  .proof figcaption { margin-top:12px; color:var(--night-muted); font-size:14px; }
  .proof img { display:block; margin:0 auto 18px; border-radius:var(--radius); border:1px solid var(--night-line); }

  /* FAQ */
  .faq-grid { display:grid; grid-template-columns:.8fr 1.2fr; gap:56px; align-items:start; }
  @media (max-width: 900px) { .faq-grid { grid-template-columns:1fr; gap:32px; } }
  .faq-grid .head { text-align:left; margin:0; }
  .help { margin-top:28px; background:var(--card); border:1px solid var(--line); border-radius:var(--radius); padding:22px; }
  .help b { display:block; font-family:var(--display); font-size:16px; margin-bottom:6px; }
  .help p { color:var(--muted); font-size:14.5px; }
  .help a { color:var(--accent); font-weight:650; }
  details.faq {
    background:var(--card); border:1px solid var(--line); border-radius:14px;
    margin-bottom:10px; overflow:hidden; transition:border-color .2s ease, box-shadow .2s ease;
  }
  details.faq[open] { border-color:color-mix(in srgb, var(--accent) 30%, var(--line)); box-shadow:var(--shadow); }
  details.faq summary {
    list-style:none; cursor:pointer; padding:19px 22px; font-weight:650; font-size:15.5px;
    display:flex; align-items:center; justify-content:space-between; gap:16px;
  }
  details.faq summary::-webkit-details-marker { display:none; }
  details.faq summary::after {
    content:"+"; color:var(--accent); font-size:20px; font-weight:500; flex:none; line-height:1;
    width:28px; height:28px; border-radius:50%; display:grid; place-items:center; background:var(--accent-soft);
  }
  details.faq[open] summary::after { content:"\\2212"; }
  details.faq p { padding:0 22px 20px; color:var(--muted); font-size:14.5px; max-width:78ch; line-height:1.6; }

  /* Pricing: dark closing section */
  .final {
    position:relative; overflow:hidden; color:var(--night-ink); text-align:center;
    background:
      radial-gradient(ellipse 70% 60% at 50% 0%, rgba(37,211,102,.16), transparent 70%),
      linear-gradient(180deg, var(--night-2) 0%, var(--night) 100%);
  }
  .final .lede { color:var(--night-muted); }
  .final .eyebrow { color:var(--accent-bright); }
  .final h2 { color:#fff; }
  .price-grid { display:grid; grid-template-columns:1fr 1fr; gap:22px; max-width:860px; margin:0 auto; }
  @media (max-width: 680px) { .price-grid { grid-template-columns:1fr; } }
  .plan {
    background:rgba(255,255,255,.035); border:1px solid var(--night-line); border-radius:22px;
    padding:34px 30px; display:flex; flex-direction:column; text-align:left; position:relative;
  }
  .plan.featured {
    background:linear-gradient(180deg, rgba(37,211,102,.12), rgba(255,255,255,.03) 60%);
    border-color:rgba(37,211,102,.55);
    box-shadow:0 0 0 1px rgba(37,211,102,.35), 0 30px 70px -30px rgba(37,211,102,.45);
  }
  .plan.featured::after {
    content:"Recommended"; position:absolute; top:18px; right:18px;
    font-size:11px; font-weight:700; letter-spacing:.08em; text-transform:uppercase;
    background:#25d366; color:#03170c; padding:5px 11px; border-radius:999px;
  }
  .plan h3 { font-family:var(--sans); font-size:13px; font-weight:700; color:var(--night-muted); letter-spacing:.12em; text-transform:uppercase; }
  .plan .amount { font-family:var(--display); font-size:46px; font-weight:700; letter-spacing:-.045em; margin:12px 0 4px; color:#fff; }
  .plan .per { color:var(--night-muted); font-size:14px; margin-bottom:24px; padding-bottom:22px; border-bottom:1px solid var(--night-line); }
  .plan ul { list-style:none; padding:0; margin:0; flex:1; }
  .plan li { display:flex; align-items:flex-start; gap:11px; padding:7px 0; font-size:14.5px; color:#dbe8e1; }
  .plan .tick { color:var(--accent-bright); }
  .final .cta-row { justify-content:center; margin-top:40px; }
  .final .btn-primary { background:linear-gradient(180deg, #2ee07a 0%, #1fbf62 100%); color:#03170c; }
  .final .btn-ghost { background:rgba(255,255,255,.04); color:#fff; border-color:rgba(255,255,255,.18); }
  .final .btn-ghost:hover { border-color:rgba(255,255,255,.4); color:#fff; }
  .final .note { color:var(--night-muted); }
  .final .note a { color:var(--accent-bright); }
  .assure { display:flex; justify-content:center; gap:10px 26px; flex-wrap:wrap; margin-top:20px; font-size:13.5px; color:var(--night-muted); }

  footer { padding:64px 0 64px; border-top:1px solid var(--line); background:var(--card); }
  .foot { display:flex; justify-content:space-between; gap:40px; flex-wrap:wrap; }
  .foot nav { display:flex; gap:12px 24px; flex-wrap:wrap; max-width:640px; }
  .foot a { color:var(--muted); text-decoration:none; font-size:14px; }
  .foot a:hover { color:var(--accent); }
  .foot .brand { color:var(--ink); }
  .foot-about { max-width:340px; }
  .foot-about p { color:var(--muted); font-size:14px; margin-top:12px; line-height:1.55; }
  .foot-about .co { margin-top:14px; font-size:13.5px; color:var(--muted); }
  .foot-about .co a { color:var(--ink); font-weight:650; }
  .fine { color:var(--muted); font-size:13px; margin-top:28px; padding-top:22px; border-top:1px solid var(--line); }

  .wa-float {
    position:fixed; right:18px; bottom:18px; z-index:60;
    display:inline-flex; align-items:center; gap:8px; padding:13px 20px; border-radius:999px;
    background:#25d366; color:#03170c; text-decoration:none; font-weight:700; font-size:15px;
    box-shadow:0 10px 30px -6px rgba(37,211,102,.6);
  }
  .wa-float:hover { background:#1fbf62; }
  body.has-chat footer { padding-bottom:110px; }
  @media print { .wa-float { display:none; } }
`;

/** Sora for headings and Inter for text, the same pair the OriginU company site uses. */
export const FONT_LINKS = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Sora:wght@600;700;800&display=swap">`;

/**
 * The picture WhatsApp, Facebook, LinkedIn and X show when a page is shared.
 * og-image.png sits in the project root, which Vercel serves as static files;
 * its source is scripts/og-image.html.
 */
export const OG_IMAGE_TAGS = `<meta property="og:image" content="${SITE_URL}/og-image.png">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="MissedCall: a missed call gets a WhatsApp reply from the business, and the customer's need and area become a new lead.">
<meta name="twitter:card" content="summary_large_image">`;

/** The browser-tab icon: favicon.svg in the project root, served as a static file like og-image.png. */
export const ICON_LINK = `<link rel="icon" href="/favicon.svg" type="image/svg+xml">`;

/**
 * Lets Vercel's CDN keep a public page for a day and serve it from the
 * region nearest the visitor, refreshing it in the background for a week
 * after that. Only for a page that is the same for every visitor and sets
 * no cookie. A new deployment starts a fresh cache; browsers still revalidate.
 */
export const PUBLIC_PAGE_CACHE = "public, max-age=0, s-maxage=86400, stale-while-revalidate=604800";

/**
 * The only script on the page (under 1 KB). It starts the hero story when
 * the scene is on screen, replays it on a tap, and on a desktop with a mouse
 * turns the scene a few degrees towards the pointer. Visitors who asked for
 * less motion get none of it, and with no script at all the finished scene
 * simply shows. Phones get the story only: no tilt.
 */
const HERO_SCRIPT = `(function(){
var st=document.querySelector('.stage'),m=st&&st.querySelector('.mock');
if(!m||!window.IntersectionObserver||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
st.classList.add('wait');
new IntersectionObserver(function(es,io){
if(es[0].isIntersecting){st.classList.remove('wait');st.classList.add('go');io.disconnect();}
},{threshold:.25}).observe(st);
st.addEventListener('click',function(){
if(!st.classList.contains('go'))return;
st.classList.remove('go');void st.offsetWidth;st.classList.add('go');});
if((navigator.connection||{}).saveData||navigator.deviceMemory<4||!matchMedia('(hover:hover) and (pointer:fine)').matches)return;
var h=st.closest('.hero'),raf=0,tx=0,ty=0;
function turn(x,y){tx=x;ty=y;if(raf)return;raf=requestAnimationFrame(function(){raf=0;
m.style.setProperty('--tx',tx.toFixed(2)+'deg');m.style.setProperty('--ty',ty.toFixed(2)+'deg');});}
h.addEventListener('pointermove',function(e){var r=h.getBoundingClientRect();
turn(((e.clientY-r.top)/r.height-.5)*-8,((e.clientX-r.left)/r.width-.5)*12);});
h.addEventListener('pointerleave',function(){turn(0,0);});
})();`;

/** A tiny inline icon set, so the page needs no image requests or icon font. */
export const icon = {
  logo: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 11.5a8 8 0 0 1-11.9 7L4 20l1.6-4A8 8 0 1 1 20 11.5Z" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="m9 12 2 2 4-4.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  phone: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 4h3l2 5-2 1a12 12 0 0 0 6 6l1-2 5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`,
  chat: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.9 7L4 20.5 5.6 16A8 8 0 1 1 21 12Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`,
  list: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M3.5 6h.01M3.5 12h.01M3.5 18h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  bell: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M18 8a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M10.5 20a2 2 0 0 0 3 0" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  bolt: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M13 2 4.5 13H11l-1 9 8.5-11H12l1-9Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`,
  missed: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 4h3l2 5-2 1a12 12 0 0 0 6 6l1-2 5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="m15 3 6 6M21 3l-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  mic: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" stroke-width="2"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  drop: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`,
  snow: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 2 3-2M9 20l3-2 3 2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  bug: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="7" y="8" width="10" height="12" rx="5" stroke="currentColor" stroke-width="2"/><path d="M12 8v12M9 5l1.5 3M15 5l-1.5 3M3 12h4M17 12h4M4 18l3-2M20 18l-3-2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  spark: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  scissors: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="6" cy="6" r="3" stroke="currentColor" stroke-width="2"/><circle cx="6" cy="18" r="3" stroke="currentColor" stroke-width="2"/><path d="M8.5 7.5 20 18M8.5 16.5 20 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  plus: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" stroke-width="2"/><path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  gear: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="3.2" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v2.2M12 19.3v2.2M21.5 12h-2.2M4.7 12H2.5M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6M18.7 18.7l-1.6-1.6M6.9 6.9 5.3 5.3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
};

const tick = `<span class="tick" aria-hidden="true">✓</span>`;

const card = (ic, title, body, cls = "") => `
  <article class="card${cls ? ` ${cls}` : ""}">
    <div class="ico">${ic}</div>
    <h3>${escapeHtml(title)}</h3>
    <p>${escapeHtml(body)}</p>
  </article>`;

const step = (n, ic, title, body) => `
  <article class="card">
    <div class="num">${escapeHtml(n)}</div>
    <div class="ico">${ic}</div>
    <h3>${escapeHtml(title)}</h3>
    <p>${escapeHtml(body)}</p>
  </article>`;

/** A problem card, with its place in the chain shown large in the corner. */
const painCard = (n, ic, title, body) => `
  <article class="card">
    <span class="step-no" aria-hidden="true">0${escapeHtml(n)}</span>
    <div class="ico">${ic}</div>
    <h3>${escapeHtml(title)}</h3>
    <p>${escapeHtml(body)}</p>
  </article>`;

/** Who the page speaks to, each with a small trade icon. */
const AUDIENCES = [
  ["Plumbers", icon.drop], ["Electricians", icon.bolt], ["AC technicians", icon.snow], ["Pest control", icon.bug],
  ["Cleaning services", icon.spark], ["Appliance repair", icon.gear], ["Salons", icon.scissors], ["Clinics", icon.plus],
];

const faq = (q, a) => `
  <details class="faq">
    <summary>${escapeHtml(q)}</summary>
    <p>${escapeHtml(a)}</p>
  </details>`;

/**
 * JSON for a <script type="application/ld+json"> block. "<" is escaped so
 * no text inside can close the script element early.
 */
export function jsonLd(data) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** Rupees as a number from a formatted price ("₹299 / month" → "299"), or null. */
function rupees(price) {
  const m = String(price ?? "").replace(/,/g, "").match(/\d+(?:\.\d+)?/);
  return m ? m[0] : null;
}

/** What the homepage tells search engines: who runs it, what the product costs, and the FAQ. */
function structuredData({ description, free, pro, firstPeriod, faqs }) {
  const proPrice = rupees(pro.price);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#org`,
        name: "OriginU Technologies",
        url: SITE_URL,
        email: "support@originutech.in",
        address: { "@type": "PostalAddress", addressLocality: "Hyderabad", addressRegion: "Telangana", addressCountry: "IN" },
      },
      {
        "@type": "SoftwareApplication",
        name: "MissedCall",
        url: `${SITE_URL}/`,
        description,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        publisher: { "@id": `${SITE_URL}/#org` },
        offers: [
          { "@type": "Offer", name: "Free", price: "0", priceCurrency: "INR",
            description: `Free for ${firstPeriod}, up to ${free.leads} leads` },
          ...(proPrice ? [{ "@type": "Offer", name: "Pro", price: proPrice, priceCurrency: "INR",
            description: `${pro.price}, up to ${pro.leads} leads a month` }] : []),
        ],
      },
      faqData(faqs),
    ],
  };
}

/** FAQPage data from [question, answer] pairs. */
export function faqData(faqs) {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map(([q, a]) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}

/**
 * A real customer's words or screenshot, shown under the demo. Renders
 * nothing until one is supplied: no placeholder quote ever goes live.
 * @param proof  { quote?, name?, business?, image?, imageAlt? }
 */
function proofBlock(proof) {
  if (!proof || !(proof.quote || proof.image)) return "";
  const who = [proof.name, proof.business].filter(Boolean).join(", ");
  return `
      <figure class="proof">
        ${proof.image ? `<img src="${escapeHtml(proof.image)}" alt="${escapeHtml(proof.imageAlt || "Screenshot from a MissedCall customer")}" loading="lazy">` : ""}
        ${proof.quote ? `<blockquote>“${escapeHtml(proof.quote)}”</blockquote>` : ""}
        ${who ? `<figcaption>${escapeHtml(who)}</figcaption>` : ""}
      </figure>`;
}

/**
 * @param plans  Real plan data, so prices and limits cannot drift from
 *               lib/billing.mjs by being retyped here.
 * @param chat   True when a support WhatsApp number is configured: the page
 *               then offers "Chat with us on WhatsApp" (GET /chat).
 * @param chatFrom The source those chat links carry (homeChatSource in routes/chat.mjs).
 * @param tryDemo True when a demo WhatsApp line is configured: the demo
 *               section then offers "Try it on WhatsApp" (GET /demo).
 * @param proof  A real customer quote or screenshot; see proofBlock. None by default.
 */
export function landingPage({ businessName = "", plans = null, chat = false, chatFrom = "site", tryDemo = false, proof = null } = {}) {
  const free = plans?.FREE ?? { price: "Free", leads: 25, messages: 250, trialDays: 30 };
  // "your first month" when the trial is the usual 30 days, the exact days otherwise.
  const firstPeriod = !free.trialDays || free.trialDays === 30 ? "your first month" : `your first ${free.trialDays} days`;
  const pro = plans?.PRO ?? { price: "₹299 / month", leads: 500, messages: 5000 };
  // The card is already headed "Free"; repeating it as the amount reads like a typo.
  const freeDays = free.trialDays || 30;
  const freeSpan = freeDays === 30 ? "1 month" : `${freeDays} days`;
  const freeCta = `Get MissedCall Free for ${freeDays === 30 ? "1 Month" : `${freeDays} Days`}`;
  const freeAmount = /^free$/i.test(String(free.price).trim()) ? "₹0" : free.price;
  const count = (n) => Number(n).toLocaleString("en-IN");
  // Without a payment method at Meta every send fails (error 131042, routes/whatsappConnect.mjs).
  const metaFee = `WhatsApp's own message fee is extra, also in ${firstPeriod}. Meta bills it to you, so you add your own payment method at Meta, such as a card. Without it, your callers get no message.`;


  // One list feeds both the answers on the page and the FAQ structured data,
  // so what Google reads can't drift from what visitors see.
  const faqs = [
    ["How does it work?",
      "When a call to your business goes unanswered, we send that caller a WhatsApp message. They reply with what they need, the conversation collects their problem, area, name and timing, and the result appears in your dashboard as a lead."],
    ["Isn't the free WhatsApp Business app enough?",
      "Not for missed calls. Its greeting and away messages go only to people who write to you first. A missed call is not a message, so that caller gets nothing. MissedCall sends them a WhatsApp message from your number."],
    ["When does the WhatsApp message get sent?",
      "Right after the missed call is reported to us. Repeat calls from the same number within a short window don't trigger a second message, so nobody gets spammed."],
    ["Will it message people who haven't called me?",
      "No. MissedCall only messages a number that just called your business and didn't get through, and then only to continue that conversation. It never sends cold messages, bulk messages or promotions."],
    ["Can I use my own WhatsApp number?",
      "Yes. Messages go out from your number, not ours. We can connect it for you, or you can do it yourself by signing in with Meta and choosing your number; we confirm the connection with Meta before marking it live."],
    ["What information does the system collect?",
      "The customer's problem, their area, their name and how urgent it is, plus the full conversation so you can see exactly what was said. It never quotes prices, diagnoses faults or promises appointment times."],
    ["Can I manage leads from my phone?",
      "Yes. The dashboard works on a phone, and each lead has call and WhatsApp buttons so you can reach the customer in one tap."],
    ["How much does it cost?",
      `It's free for ${firstPeriod}, for up to ${free.leads} leads. After that, Pro is ${pro.price} and covers up to ${pro.leads} leads a month. If you don't upgrade, new missed calls simply stop getting a WhatsApp reply; your leads and dashboard stay. ${metaFee}`],
    ...(chat ? [["Can I ask questions before signing up?",
      "Yes. Tap “Chat with us on WhatsApp” and send your question. Someone from our team replies in that chat."]] : []),
  ];

  // Visitors start the chat themselves, which WhatsApp's rules allow.
  const chatUrl = `/chat?from=${chatFrom}`;

  const navLinks = [
    ["#how", "How It Works"],
    ["#features", "Features"],
    ["#demo", "Demo"],
    ["#pricing", "Pricing"],
    ["#faq", "FAQ"],
  ];

  const description = `For clinics and shops: when you miss a call, MissedCall WhatsApps the caller from your number, asks what they need and alerts you. Free for ${firstPeriod}.`;

  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>Missed Call WhatsApp Reply for Clinics &amp; Shops | MissedCall</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${SITE_URL}/">
<meta property="og:title" content="MissedCall — turn missed calls into WhatsApp leads">
<meta property="og:description" content="Automatically follow up missed customer calls on WhatsApp and capture the lead.">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE_URL}/">
<meta property="og:site_name" content="MissedCall">
${OG_IMAGE_TAGS}
${ICON_LINK}
<script type="application/ld+json">${jsonLd(structuredData({ description, free, pro, firstPeriod, faqs }))}</script>
${FONT_LINKS}
<style>${STYLES}</style>
</head>
<body${chat ? ' class="has-chat"' : ""}>
<a class="skip" href="#main">Skip to content</a>

<header>
  <input type="checkbox" id="nav-toggle" aria-label="Open navigation menu">
  <div class="wrap bar">
    <a class="brand" href="/">
      <span class="mark" aria-hidden="true">${icon.logo}</span>
      MissedCall
    </a>
    <nav class="links" aria-label="Primary">
      ${navLinks.map(([href, label]) => `<a href="${href}">${escapeHtml(label)}</a>`).join("")}
    </nav>
    <div class="actions">
      <a class="btn-quiet desktop-only" href="${LOGIN_URL}">Login</a>
      <a class="btn btn-primary desktop-only" href="${SIGNUP_URL}">Start Free</a>
      <label class="burger" for="nav-toggle" aria-label="Toggle navigation menu"><span></span></label>
    </div>
  </div>
  <div class="mobile-nav">
    <nav aria-label="Mobile">
      ${navLinks.map(([href, label]) => `<a href="${href}">${escapeHtml(label)}</a>`).join("")}
      <a href="${LOGIN_URL}">Login</a>
    </nav>
    <a class="btn btn-primary" href="${SIGNUP_URL}">${escapeHtml(freeCta)}</a>
  </div>
</header>

<main id="main">

  <section class="hero" id="top">
    <div class="wrap hero-grid">
      <div>
        <span class="badge"><span class="dot" aria-hidden="true"></span> Free for ${escapeHtml(firstPeriod)}</span>
        <h1>Every missed call could be a lost customer. <span class="hl">MissedCall turns it into a WhatsApp lead.</span></h1>
        <p class="lede">Automatic WhatsApp reply within seconds. Collect the problem, area, name and urgency.
           Get alerted and call back before they choose someone else.</p>
        <div class="cta-row">
          <a class="btn btn-primary btn-lg" href="${SIGNUP_URL}">${escapeHtml(freeCta)}</a>
          ${chat
            ? `<a class="btn btn-ghost btn-lg" href="${chatUrl}">Chat with us on WhatsApp</a>`
            : `<a class="btn btn-ghost btn-lg" href="#demo">Watch the demo</a>`}
        </div>
        <p class="reassure">
          <span>${tick} No card needed to sign up</span>
          <span>${tick} Up to ${escapeHtml(String(free.leads))} leads in ${escapeHtml(firstPeriod)}</span>
          <span>${tick} We set it up for you</span>
        </p>
        <p class="made-by">A product of <a href="${COMPANY_URL}" rel="noopener">OriginU Technologies</a>, Hyderabad</p>
      </div>

      <div class="stage">
        <div class="mock" role="img"
             aria-label="Product walkthrough: a missed call to a dental clinic triggers a WhatsApp message, the patient replies that they need a teeth cleaning and which day suits them, and a new lead is created.">
          <div class="float f-call" aria-hidden="true">
            <span class="fi">${icon.missed}</span>
            <span><b>Missed call</b><small>+91 95051 41818 · just now</small></span>
          </div>
          <div class="phone">
            <div class="screen">
              <div class="island" aria-hidden="true"></div>
              <div class="status" aria-hidden="true"><span>10:42</span><span class="sig"><i style="height:5px"></i><i style="height:7px"></i><i style="height:9px"></i><i style="height:11px"></i></span></div>
              <div class="wa-top">
                <span class="back" aria-hidden="true">‹</span>
                <span class="ava" aria-hidden="true">SD</span>
                <span><b>Sample Dental Clinic</b><small>Business account</small></span>
              </div>
              <div class="wa-body chat">
                <div class="bub sys">Missed call · +91 95051 41818</div>
                <div class="bub out">Sorry we missed your call — this is Sample Dental Clinic. Reply here with what you need and your area.<span class="t">10:42</span></div>
                <div class="bub in">Teeth cleaning<span class="t">10:43 <span class="seen">✓✓</span></span></div>
                <div class="bub out">Okay, noted. Which day suits you for a visit? If it is an emergency, please call 108 now.<span class="t">10:43</span></div>
                <div class="bub in">Saturday<span class="t">10:43 <span class="seen">✓✓</span></span></div>
                <div class="bub sys">Lead created</div>
              </div>
              <div class="wa-input" aria-hidden="true"><span>Message</span><i>${icon.mic}</i></div>
            </div>
          </div>
          <div class="float f-alert" aria-hidden="true">
            <span class="fi">${icon.bell}</span>
            <span><b>Owner alerted</b><small>New lead on WhatsApp</small></span>
          </div>
          <div class="leadcard">
            <div class="top"><strong>New lead</strong><span class="pill">New</span></div>
            <dl>
              <dt>Name</dt><dd>Balu</dd>
              <dt>Problem</dt><dd>Teeth cleaning</dd>
              <dt>Timing</dt><dd>Saturday</dd>
            </dl>
            <div class="acts" aria-hidden="true"><span class="a1">Call</span><span class="a2">WhatsApp</span></div>
          </div>
        </div>
      </div>
    </div>
  </section>
  <script>${HERO_SCRIPT}</script>

  <div class="facts">
    <div class="wrap">
      <div class="fact"><b>Seconds</b><span>from a missed call to a WhatsApp reply</span></div>
      <div class="fact"><b>Your number</b><span>replies go out from your own business WhatsApp</span></div>
      <div class="fact"><b>₹0</b><span>for ${escapeHtml(firstPeriod)}, no card needed to sign up</span></div>
      <div class="fact"><b>One tap</b><span>to call or WhatsApp every lead back</span></div>
    </div>
  </div>

  <section id="problem" class="pain">
    <div class="wrap">
      <div class="head">
        <span class="eyebrow">The problem</span>
        <h2>You are on a job. The phone rings. You miss it.</h2>
        <p class="lede">The customer calls the next business. Most people won't wait or call twice.</p>
      </div>
      <div class="grid g3">
        ${painCard("1", icon.gear, "You're on a job", "Under a sink, up a ladder, with a customer or driving between sites.")}
        ${painCard("2", icon.phone, "The call goes unanswered", "The customer doesn't know when, or if, you'll get back to them.")}
        ${painCard("3", icon.bolt, "They call someone else", "The next business on the list picks up, and gets the job.")}
      </div>
    </div>
  </section>

  <section id="how" style="background:var(--wash);border-top:1px solid var(--line);border-bottom:1px solid var(--line)">
    <div class="wrap">
      <div class="head">
        <span class="eyebrow">The process</span>
        <h2>How it works</h2>
        <p class="lede">Five steps, and you only have to do the last one.</p>
      </div>
      <div class="grid g5 flow">
        ${step("01", icon.phone, "Missed call", "A customer rings your business number and you can't pick up.")}
        ${step("02", icon.chat, "Instant WhatsApp reply", "Within seconds they get a WhatsApp message from your own business number.")}
        ${step("03", icon.list, "Customer shares details", "They reply with the problem, their area, their name and how urgent it is.")}
        ${step("04", icon.bell, "You get alerted", "A WhatsApp alert reaches you as soon as the lead is ready.")}
        ${step("05", icon.phone, "You call back", "One tap to call or WhatsApp them, before they choose someone else.")}
      </div>
      <p class="note">We only message people who just called you. Never cold or bulk messages.</p>
    </div>
  </section>

  <section id="features">
    <div class="wrap">
      <div class="head">
        <span class="eyebrow">Features</span>
        <h2>What you get</h2>
        <p class="lede">Everything here is what the product does today.</p>
      </div>
      <div class="grid g3">
        ${card(icon.chat, "Automatic reply", "A WhatsApp message goes out from your number whenever a customer call is missed.")}
        ${card(icon.list, "Lead collection", "The chat collects the customer's problem, area, name and how urgent it is.")}
        ${card(icon.bell, "WhatsApp alert", "You get a WhatsApp message when a new lead is ready.")}
        ${card(icon.list, "Mobile dashboard", "See and manage every lead on your phone or a laptop.")}
        ${card(icon.phone, "One-tap call and WhatsApp", "Each lead has buttons to call or WhatsApp the customer straight away.")}
        ${card(icon.bolt, "Lead statuses", "Mark leads New, Contacted, In progress, Completed or Lost.")}
        ${card(icon.gear, "Done-for-you setup", "We connect your WhatsApp number for you. Meta bills WhatsApp messages to you, so you add your own payment method at Meta, such as a card.", "wide")}
      </div>

      <div class="browser" role="img" aria-label="The MissedCall lead dashboard with sample leads, filters and call buttons">
        <div class="b-chrome" aria-hidden="true">
          <div class="b-dots"><i></i><i></i><i></i></div>
          <div class="b-url">missedcall.originutech.in/leads</div>
          <span class="b-sample">Sample data</span>
        </div>
        <div class="dash" aria-hidden="true">
          <div class="side">
            <span class="brand"><span class="mark">${icon.logo}</span> MissedCall</span>
            <span class="on">Leads</span><span>Overview</span><span>WhatsApp</span><span>Business</span><span>Team</span><span>Billing</span>
          </div>
          <div class="dmain">
            <div class="kpis">
              <div class="kpi"><small>New</small><b>1</b></div>
              <div class="kpi"><small>Contacted</small><b>1</b></div>
              <div class="kpi"><small>Completed</small><b>1</b></div>
            </div>
            <div class="dash-bar">
              <div class="fake-search">Search name, area, problem, number</div>
            </div>
            <div class="chips">
              <span class="chip on">All</span><span class="chip">New</span><span class="chip">Contacted</span>
              <span class="chip">In progress</span><span class="chip">Completed</span><span class="chip">Lost</span>
            </div>
            <div class="rows">
              <div class="row">
                <div class="l"><span class="av" style="background:#0c7f57">B</span><div><div class="who">Balu</div><div class="what">Teeth cleaning</div></div></div>
                <div class="meta"><span class="pill">New</span><span>Saturday</span><span class="rbtn">${icon.phone}</span></div>
              </div>
              <div class="row">
                <div class="l"><span class="av" style="background:#2b6cb0">R</span><div><div class="who">Ravi</div><div class="what">Dental check-up</div></div></div>
                <div class="meta"><span class="pill amber">Contacted</span><span class="rbtn">${icon.phone}</span></div>
              </div>
              <div class="row">
                <div class="l"><span class="av" style="background:#8a5cf6">S</span><div><div class="who">Suresh</div><div class="what">Braces enquiry</div></div></div>
                <div class="meta"><span class="pill grey">Completed</span><span class="rbtn">${icon.phone}</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section id="who" style="background:var(--wash);border-top:1px solid var(--line);border-bottom:1px solid var(--line)">
    <div class="wrap">
      <div class="head">
        <span class="eyebrow">Industries</span>
        <h2>Who it is for</h2>
        <p class="lede">Local businesses that get customer calls while their hands are busy.</p>
      </div>
      <div class="grid g4 who-grid">
        ${AUDIENCES.map(([t, ic]) => `<article class="card"><div class="ico">${ic}</div><h3>${escapeHtml(t)}</h3></article>`).join("")}
      </div>
    </div>
  </section>

  <section id="demo" class="demo-sec">
    <div class="wrap">
      <div class="head">
        <span class="eyebrow">Demo</span>
        <h2>See it work in under a minute</h2>
        <p class="lede">A real missed call, the WhatsApp reply, and the lead it creates.</p>
      </div>
      <div class="video">
        <iframe src="${DEMO_EMBED_URL}" title="MissedCall demo: missed call auto reply on WhatsApp" loading="lazy"
                allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
      </div>
      <p class="note">Want the full walkthrough? <a href="${FULL_DEMO_URL}" rel="noopener" target="_blank">Watch the 5-minute demo on YouTube</a></p>
      ${tryDemo ? `<div class="try">
        <h3>Or try the chat yourself</h3>
        <p>Be your own customer for a minute. Tap the button, send the message that is already typed, and answer the questions. This is the chat your customers get after a missed call.</p>
        <a class="btn btn-primary btn-lg" href="/demo?from=site">Try it on WhatsApp</a>
      </div>` : ""}
      ${proofBlock(proof)}
    </div>
  </section>

  <section id="faq">
    <div class="wrap faq-grid">
      <div>
        <div class="head">
          <span class="eyebrow">FAQ</span>
          <h2>Questions</h2>
          <p class="lede">Straight answers about how MissedCall works and what it costs.</p>
        </div>
        <div class="help">
          <b>Still deciding?</b>
          <p>Write to <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>${chat ? ` or <a href="${chatUrl}">message us on WhatsApp</a>` : ""}. A real person replies, ${SUPPORT_HOURS}.</p>
        </div>
      </div>
      <div>
        ${faqs.map(([q, a]) => faq(q, a)).join("")}
      </div>
    </div>
  </section>

  <section id="pricing" class="final">
    <div class="wrap">
      <div class="head">
        <span class="eyebrow">Pricing</span>
        <h2>Try MissedCall free for ${escapeHtml(freeSpan)}</h2>
        <p class="lede">No card needed to sign up. If it brings you leads, move to Pro to keep replying to every missed call.</p>
      </div>
      <div class="price-grid">
        <div class="plan">
          <h3>Free</h3>
          <div class="amount">${escapeHtml(freeAmount)}</div>
          <div class="per">For ${escapeHtml(firstPeriod)} · no card needed to sign up</div>
          <ul>
            <li>${tick} Missed-call WhatsApp reply</li>
            <li>${tick} Lead collection</li>
            <li>${tick} WhatsApp alerts</li>
            <li>${tick} Mobile lead dashboard</li>
            <li>${tick} Up to ${escapeHtml(count(free.leads))} leads in ${escapeHtml(firstPeriod)}</li>
          </ul>
        </div>
        <div class="plan featured">
          <h3>Pro</h3>
          <div class="amount">${escapeHtml(pro.price)}</div>
          <div class="per">Billed monthly, after ${escapeHtml(firstPeriod)}</div>
          <ul>
            <li>${tick} Everything in Free</li>
            <li>${tick} Up to ${escapeHtml(count(pro.leads))} leads a month</li>
            <li>${tick} Up to ${escapeHtml(count(pro.messages))} WhatsApp messages a month</li>
            <li>${tick} Business settings</li>
            <li>${tick} Team members</li>
          </ul>
        </div>
      </div>
      <p class="note" style="max-width:700px;margin-left:auto;margin-right:auto">${escapeHtml(metaFee)}</p>
      <div class="cta-row">
        <a class="btn btn-primary btn-lg" href="${SIGNUP_URL}">${escapeHtml(freeCta)}</a>
        ${chat ? `<a class="btn btn-ghost btn-lg" href="${chatUrl}">Chat with us on WhatsApp</a>` : ""}
      </div>
      ${chat ? `<p class="note"><strong>A real person answers you on WhatsApp, also after you pay.</strong><br>${SUPPORT_HOURS}</p>` : ""}
      <p class="assure"><span>${tick} No card needed to sign up</span><span>${tick} Your leads stay if you don't upgrade</span><span>${tick} Prices in rupees</span></p>
      <p class="note">Already using MissedCall? <a href="${LOGIN_URL}">Log in to your dashboard</a></p>
    </div>
  </section>
</main>

<footer>
  <div class="wrap foot">
    <div class="foot-about">
      <a class="brand" href="/"><span class="mark" aria-hidden="true">${icon.logo}</span> MissedCall</a>
      <p>Turn missed calls into customers.</p>
      <p class="co">A product of <a href="${COMPANY_URL}" rel="noopener">OriginU Technologies</a>, Hyderabad · <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a></p>
    </div>
    <nav aria-label="Footer">
      <a href="#how">How It Works</a>
      <a href="#features">Features</a>
      <a href="#demo">Demo</a>
      <a href="#pricing">Pricing</a>
      <a href="#faq">FAQ</a>
      <a href="${LOGIN_URL}">Login</a>
      <a href="${SIGNUP_URL}">Get Started</a>
      ${chat ? `<a href="${chatUrl}">WhatsApp us</a>` : ""}
      <a href="/privacy">Privacy</a>
      <a href="/terms">Terms</a>
      <a href="/data-deletion">Data deletion</a>
    </nav>
  </div>
  <nav class="wrap guides" aria-label="Guides">
    ${SEO_PAGES.map((p) => `<a href="${p.path}">${escapeHtml(p.nav)}</a>`).join("")}
  </nav>
  <div class="wrap"><p class="fine">${escapeHtml(businessName ? `Run by ${businessName}.` : "")} WhatsApp is a trademark of Meta Platforms, Inc.</p></div>
</footer>
${chat ? `<a class="wa-float" href="${chatUrl}">${icon.chat}<span>Chat with us</span></a>` : ""}
</body></html>`;
}
