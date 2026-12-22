/**
 * The pages a person sees before the dashboard: log in, create an account,
 * tell us about the business, and forgot / reset password.
 *
 * On a wide screen each sits beside a small 3D scene of the dashboard. That
 * scene is a sample, and the page says so under it.
 */
import { escapeHtml } from "./html.mjs";
import { appPage, brandHtml } from "./appShell.mjs";
import { googleButtonHtml, GOOGLE_BUTTON_STYLES } from "./googleAuth.mjs";

const AUTH_STYLES = `
  .auth { min-height:100dvh; display:grid; grid-template-columns:minmax(0,1.05fr) minmax(0,1fr); }
  .auth-stage { display:flex; flex-direction:column; gap:24px; padding:36px clamp(28px,4vw,60px) 44px; }

  .scene { flex:1; display:grid; place-items:center; perspective:1100px; min-height:300px; }
  .slab { position:relative; width:min(400px, 86%); aspect-ratio:5/4; transform-style:preserve-3d;
          transform:rotateX(calc(16deg + var(--rx, 0deg))) rotateY(calc(-18deg + var(--ry, 0deg))) rotateZ(2deg);
          transition:transform .25s ease-out; }
  .slab::before { content:""; position:absolute; inset:0; border-radius:26px; border:1px solid var(--night-line);
                  background:linear-gradient(160deg, rgba(255,255,255,.10), rgba(255,255,255,.02));
                  box-shadow:0 60px 80px -40px rgba(0,0,0,.7), inset 0 1px 0 rgba(255,255,255,.14); }
  .s-plate { position:absolute; inset:9% 8% 10% 9%; display:grid; align-content:start; gap:11px; }
  .s-plate i { display:block; height:11px; border-radius:6px; background:rgba(255,255,255,.10); }
  .s-plate i:first-child { width:38%; height:15px; background:rgba(231,184,255,.42); margin-bottom:8px; }
  .s-card { position:absolute; padding:14px 16px; border-radius:16px; border:1px solid rgba(255,255,255,.16);
            background:linear-gradient(160deg, rgba(40,28,92,.96), rgba(22,16,54,.96)); color:var(--night-ink);
            box-shadow:0 24px 40px -18px rgba(0,0,0,.75); font-size:13px; line-height:1.4;
            animation:hover3d 6s ease-in-out infinite; }
  .s-card b { display:block; font:700 14px/1.3 var(--display); }
  .s-card small { color:var(--night-muted); }
  .s-call { left:-9%; top:7%; width:62%; translate:0 0 70px; }
  .s-call em { display:inline-block; margin-top:8px; padding:3px 10px; border-radius:999px; font-style:normal; font-weight:700;
               font-size:11.5px; background:#cf8cff; color:#1a0429; }
  .s-sum { right:-10%; top:36%; width:58%; translate:0 0 120px; animation-delay:-2s; }
  .s-bars { left:5%; bottom:-5%; width:52%; height:36%; translate:0 0 40px; animation-delay:-4s;
            display:grid; grid-template-columns:repeat(7,1fr); gap:7px; align-items:end; }
  .s-bars i { display:block; height:var(--h); border-radius:4px 4px 0 0; background:linear-gradient(180deg,#eca0ff,#9b30d9);
              animation:grow 1.1s cubic-bezier(.2,.9,.2,1) both; animation-delay:calc(var(--i) * 90ms + .3s); }
  @keyframes hover3d { 0%,100% { transform:translateY(0); } 50% { transform:translateY(-9px); } }
  @keyframes grow { from { height:0; } }

  .stage-copy h2 { font-size:clamp(26px,3vw,38px); max-width:15ch; }
  .stage-copy .it { color:#e7b8ff; }
  .stage-copy p { margin-top:12px; color:var(--night-muted); max-width:38ch; }
  .stage-copy .fine { font-size:12.5px; opacity:.85; }

  .auth-form { display:flex; align-items:center; justify-content:center; padding:44px 22px; }
  .form-box { width:min(100%, 420px); animation:rise-in .5s ease both; }
  @keyframes rise-in { from { opacity:0; transform:translateY(10px); } }
  .form-box .brand { margin-bottom:26px; display:none; }
  .form-box h1 { font-size:clamp(28px,4vw,36px); }
  .form-box .lede { margin:10px 0 24px; color:var(--muted); }
  .form-row { display:flex; justify-content:space-between; align-items:baseline; }
  .form-row a { font-size:14px; }
  .alt { margin-top:22px; text-align:center; font-size:15px; color:var(--muted); }
  .fineprint { margin-top:14px; font-size:13px; color:var(--muted); text-align:center; }

  @media (max-width: 900px) {
    .auth { grid-template-columns:1fr; }
    .auth-stage { display:none; }
    .form-box .brand { display:inline-flex; }
    .auth-form { align-items:flex-start; padding-top:32px; }
  }
  ${GOOGLE_BUTTON_STYLES}
`;

const STAGE = `
<aside class="auth-stage night" data-tilt="6">
  ${brandHtml("/")}
  <div class="scene" aria-hidden="true">
    <div class="slab">
      <div class="s-plate">${[38, 92, 78, 86, 64, 90, 72, 84].map((w) => `<i style="width:${w}%"></i>`).join("")}</div>
      <div class="s-card s-call"><b>Call finished</b><small>1 min 36 sec · Telugu</small><br><em>Interested</em></div>
      <div class="s-card s-sum"><b>Summary</b><small>Has tooth pain. Wants to come in tomorrow evening.</small></div>
      <div class="s-card s-bars">${[34, 58, 42, 76, 52, 88, 64].map((h, i) => `<i style="--h:${h}%;--i:${i}"></i>`).join("")}</div>
    </div>
  </div>
  <div class="stage-copy">
    <h2>Every call, <span class="it">written down for you.</span></h2>
    <p>Who picked up, what they said, and who wants a call back.</p>
    <p class="fine">The screen above is a sample. Its details are made up.</p>
  </div>
</aside>`;

const note = (text, kind) => (text ? `<p class="note note-${kind}" role="${kind === "error" ? "alert" : "status"}">${escapeHtml(text)}</p>` : "");

function authPage({ title, heading, lede, error, notice, content }) {
  return appPage({
    title,
    styles: AUTH_STYLES,
    body: `<div class="auth">${STAGE}
<main class="auth-form"><div class="form-box">
  ${brandHtml("/")}
  <h1>${heading}</h1>
  <p class="lede">${escapeHtml(lede)}</p>
  ${note(error, "error")}${note(notice, "ok")}
  ${content}
</div></main></div>`,
  });
}

const emailField = (value = "") => `
    <div class="field"><label for="email">Email</label>
      <input id="email" name="email" type="email" autocomplete="email" inputmode="email" required value="${escapeHtml(value)}"></div>`;

export function loginPage({ error = "", notice = "", google = false, email = "" } = {}) {
  return authPage({
    title: "Log in",
    heading: "Log in",
    lede: "See every call your AI caller has made.",
    error, notice,
    content: `${google ? googleButtonHtml("Continue with Google") : ""}
  <form method="post" action="/login">${emailField(email)}
    <div class="field"><div class="form-row"><label for="password">Password</label><a href="/forgot-password">Forgot password?</a></div>
      <input id="password" name="password" type="password" autocomplete="current-password" required></div>
    <button class="btn btn-primary btn-block" type="submit">Log in</button>
  </form>
  <p class="alt">New here? <a href="/signup">Create an account</a></p>`,
  });
}

export function signupPage({ error = "", google = false, email = "" } = {}) {
  return authPage({
    title: "Create your account",
    heading: `Create your <span class="it">account</span>`,
    lede: "It is free to create. We set up your AI caller with you after you sign up.",
    error,
    content: `${google ? googleButtonHtml("Sign up with Google") : ""}
  <form method="post" action="/signup">${emailField(email)}
    <div class="field"><label for="password">Password</label>
      <input id="password" name="password" type="password" autocomplete="new-password" minlength="10" required aria-describedby="pw-hint">
      <span class="hint" id="pw-hint">At least 10 characters.</span></div>
    <button class="btn btn-primary btn-block" type="submit">Create account</button>
  </form>
  <p class="fineprint">By creating an account you agree to our <a href="/terms">Terms</a> and <a href="/privacy">Privacy</a> page.</p>
  <p class="alt">Already have an account? <a href="/login">Log in</a></p>`,
  });
}

export function onboardingPage({ error = "", values = {} } = {}) {
  const v = (key) => escapeHtml(values[key] ?? "");
  return authPage({
    title: "Your business",
    heading: `Tell us about your <span class="it">business</span>`,
    lede: "Three details, then your dashboard opens.",
    error,
    content: `
  <form method="post" action="/onboarding">
    <div class="field"><label for="name">Business name</label>
      <input id="name" name="name" autocomplete="organization" maxlength="120" required value="${v("name")}"></div>
    <div class="field"><label for="ownerName">Your name</label>
      <input id="ownerName" name="ownerName" autocomplete="name" maxlength="120" required value="${v("ownerName")}"></div>
    <div class="field"><label for="whatsapp">Your WhatsApp number</label>
      <input id="whatsapp" name="whatsapp" type="tel" autocomplete="tel" inputmode="tel" required aria-describedby="wa-hint" value="${v("whatsapp")}">
      <span class="hint" id="wa-hint">So we can help you set up your AI caller. Example: 98765 43210</span></div>
    <button class="btn btn-primary btn-block" type="submit">Open my dashboard</button>
  </form>
  <form method="post" action="/logout"><p class="alt"><button class="btn btn-line btn-sm" type="submit">Log out</button></p></form>`,
  });
}

export function forgotPasswordPage({ error = "", sent = false } = {}) {
  return authPage({
    title: "Forgot password",
    heading: "Forgot your password?",
    lede: sent
      ? "If that email has an account, a reset link is on its way. It works once and stops working after 1 hour."
      : "Enter your email and we will send you a link to set a new one.",
    error,
    content: sent
      ? `<p class="alt"><a href="/login">Back to log in</a></p>`
      : `<form method="post" action="/forgot-password">${emailField()}
    <button class="btn btn-primary btn-block" type="submit">Send reset link</button>
  </form>
  <p class="alt"><a href="/login">Back to log in</a></p>`,
  });
}

export function resetPasswordPage({ token, error = "" }) {
  return authPage({
    title: "Set a new password",
    heading: "Set a new password",
    lede: "Choose a password of at least 10 characters.",
    error,
    content: `<form method="post" action="/reset-password">
    <input type="hidden" name="token" value="${escapeHtml(token)}">
    <div class="field"><label for="password">New password</label>
      <input id="password" name="password" type="password" autocomplete="new-password" minlength="10" required></div>
    <div class="field"><label for="confirm">Type it again</label>
      <input id="confirm" name="confirm" type="password" autocomplete="new-password" minlength="10" required></div>
    <button class="btn btn-primary btn-block" type="submit">Save new password</button>
  </form>`,
  });
}

export function resetLinkInvalidPage() {
  return authPage({
    title: "Link not valid",
    heading: "This link no longer works",
    lede: "Reset links work once and stop working after 1 hour. Ask for a new one.",
    content: `<a class="btn btn-primary btn-block" href="/forgot-password">Send a new link</a>
  <p class="alt"><a href="/login">Back to log in</a></p>`,
  });
}
