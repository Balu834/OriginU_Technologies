/**
 * The Alerts page, the service worker that shows an alert, and the small
 * file that lets a phone keep the site on its Home Screen.
 */
import { crmPage } from "./leadViews.mjs";
import { OWNER_STYLES } from "./enquiryViews.mjs";
import { escapeHtml as e } from "./html.mjs";

const ALERT_LINE = "A new lead or call needs you. Tap to open your follow-ups.";

/** Runs in the browser's background. It never sees a lead: the push carries no words. */
export const SERVICE_WORKER = `self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (event) { event.waitUntil(self.clients.claim()); });
self.addEventListener('push', function (event) {
  event.waitUntil(self.registration.showNotification('CallNext', { body: ${JSON.stringify(ALERT_LINE)}, icon: '/favicon.svg', tag: 'callnext', renotify: true }));
});
self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (open) {
    for (var i = 0; i < open.length; i++) {
      if ('focus' in open[i]) { if ('navigate' in open[i]) open[i].navigate('/followups'); return open[i].focus(); }
    }
    return self.clients.openWindow('/followups');
  }));
});
`;

export const MANIFEST = JSON.stringify({
  name: "CallNext", short_name: "CallNext", start_url: "/dashboard", scope: "/", display: "standalone",
  background_color: "#0c0a1e", theme_color: "#0c0a1e",
  icons: [{ src: "/favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
});

const ALERTS_SCRIPT = String.raw`(function(){
var box=document.getElementById('alerts'); if(!box) return;
var key=box.getAttribute('data-key'), state=document.getElementById('al-state');
var on=document.getElementById('al-on'), off=document.getElementById('al-off'), test=document.getElementById('al-test');
function say(t){ state.textContent=t; }
function show(isOn){ on.hidden=isOn; off.hidden=!isOn; test.hidden=!isOn; }
function post(path,data){
  return fetch(path,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(data||{}).toString()})
    .then(function(r){ return r.json(); });
}
function bytes(text){ var s=atob(text.replace(/-/g,'+').replace(/_/g,'/')), a=new Uint8Array(s.length); for(var i=0;i<s.length;i++) a[i]=s.charCodeAt(i); return a; }
if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window)){
  on.hidden=true;
  say(/iPhone|iPad/.test(navigator.userAgent)
    ? 'On an iPhone, first put CallNext on your Home Screen: tap Share, then Add to Home Screen. Open CallNext from there and come back to this page.'
    : 'This browser cannot show alerts. Open CallNext in Chrome and try again.');
  return;
}
function failed(){ say('We could not switch alerts on. Try again.'); }
navigator.serviceWorker.register('/sw.js').then(function(reg){ return reg.pushManager.getSubscription(); }).then(function(sub){
  if(sub&&Notification.permission==='granted'){ show(true); say('Alerts are on for this device.'); post('/alerts/on',{endpoint:sub.endpoint}); return; }
  show(false);
  on.hidden=Notification.permission==='denied';
  say(Notification.permission==='denied'
    ? 'Notifications are blocked for this site in your browser. Allow them in the browser settings, then open this page again.'
    : 'Alerts are off on this device.');
}).catch(function(){ say('We could not set up alerts in this browser.'); });
on.addEventListener('click',function(){
  Notification.requestPermission().then(function(answer){
    if(answer!=='granted'){ say('You did not allow notifications, so alerts stay off.'); return; }
    return navigator.serviceWorker.ready.then(function(reg){ return reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(key)}); })
      .then(function(sub){ return post('/alerts/on',{endpoint:sub.endpoint}); })
      .then(function(res){ if(res&&res.ok){ show(true); say('Alerts are on for this device.'); } else failed(); });
  }).catch(failed);
});
off.addEventListener('click',function(){
  navigator.serviceWorker.ready.then(function(reg){ return reg.pushManager.getSubscription(); }).then(function(sub){
    if(!sub) return;
    var endpoint=sub.endpoint;
    return sub.unsubscribe().then(function(){ return post('/alerts/off',{endpoint:endpoint}); });
  }).then(function(){ show(false); say('Alerts are off on this device.'); }).catch(function(){ say('We could not switch alerts off. Try again.'); });
});
test.addEventListener('click',function(){
  say('Sending a test alert.');
  post('/alerts/test').then(function(res){
    say(res&&res.sent ? 'Test alert sent. Look for it on this device.' : 'The test alert could not be sent. Switch alerts off and on again.');
  }).catch(function(){ say('The test alert could not be sent. Try again.'); });
});
})();`;

const ALERT_STYLES = `${OWNER_STYLES}
  .al-state { margin-top:14px; padding:12px 14px; border-radius:12px; background:var(--wash); border:1px solid var(--line); font-weight:600; }
`;

export function alertsPage({ workspace, publicKey, helpUrl = "" }) {
  return crmPage({
    workspace, active: "", title: "Alerts", helpUrl, styles: ALERT_STYLES, script: ALERTS_SCRIPT,
    head: `<a class="back" href="/dashboard">← Calls</a><h1 style="margin-top:14px">Alerts</h1>
      <p class="lede">A pop-up on this phone or computer when a new enquiry comes in through your form, or when a call ends with someone interested or asking for a call back.</p>`,
    body: `<section class="card panel" id="alerts" data-key="${e(publicKey)}">
      <div class="panel-head"><h2>Alerts on this device</h2></div>
      <p class="al-state" id="al-state" role="status">Checking this device.</p>
      <div class="linkrow">
        <button class="btn btn-primary" type="button" id="al-on" hidden>Switch alerts on</button>
        <button class="btn btn-line btn-sm" type="button" id="al-test" hidden>Send a test alert</button>
        <button class="btn btn-line btn-sm" type="button" id="al-off" hidden>Switch alerts off</button>
      </div>
      <noscript><p class="sub">Alerts need JavaScript switched on in this browser.</p></noscript>
    </section>
    <section class="card panel">
      <div class="panel-head"><h2>How it works</h2></div>
      <ol class="howto">
        <li><b>Switch alerts on</b> and choose Allow when your browser asks.</li>
        <li><b>Do it once on each device</b> you want alerts on. Each person does it with their own login.</li>
        <li><b>The alert shows no name or number.</b> It says only: "${ALERT_LINE}"</li>
        <li><b>On an iPhone</b>, first put CallNext on your Home Screen (Share, then Add to Home Screen) and open it from there.</li>
      </ol>
    </section>`,
  });
}
