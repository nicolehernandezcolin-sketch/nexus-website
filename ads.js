/* Nexus ad measurement: Meta (Facebook + Instagram), TikTok and Google.
   Nothing loads until an ID is filled in below. Each ID comes from that platform's ads account:
     meta:   Events Manager > Data sources > your pixel > Dataset ID (numbers only)
     tiktok: TikTok Ads Manager > Assets > Events > Web events > Pixel ID
     google: Google Ads > Tools > Conversions > Google tag ID (AW-…) or Google Analytics (G-…)
   consent 'ask' shows a small banner and loads nothing unless the visitor taps Allow.
   Visitors whose browser sends Global Privacy Control are never tracked.
   Only nexusglobal.info is measured, never previews or local copies. */
(function () {
  const ADS = {
    meta: '',
    tiktok: '',
    google: '',
    consent: 'ask',
  };

  const noop = () => {};
  window.nxAd = noop;
  const live = /(^|\.)nexusglobal\.info$/.test(location.hostname);
  if (!live || !(ADS.meta || ADS.tiktok || ADS.google)) return;
  if (navigator.globalPrivacyControl) return;

  let choice = null;
  try { choice = localStorage.getItem('nx_ads'); } catch (e) {}
  const queue = [];
  window.nxAd = (name, data) => { queue.push([name, data]); };
  if (ADS.consent !== 'ask' || choice === 'yes') start();
  else if (choice !== 'no') ask();

  function remember(v) { try { localStorage.setItem('nx_ads', v); } catch (e) {} }

  function ask() {
    const css = document.createElement('style');
    css.textContent = '#nx-ads{position:fixed;left:12px;right:12px;bottom:12px;z-index:99999;max-width:520px;margin:0 auto;background:#07090F;color:#ECEAE3;border:1px solid rgba(62,207,90,.45);border-radius:14px;padding:14px 16px;font:12px/1.55 "Space Mono",monospace;box-shadow:0 18px 40px rgba(0,0,0,.45);display:flex;gap:12px;align-items:center;flex-wrap:wrap}' +
      '#nx-ads p{margin:0;flex:1 1 240px}#nx-ads a{color:#3ECF5A}#nx-ads button{cursor:none;font:inherit;letter-spacing:.12em;text-transform:uppercase;font-size:10px;border-radius:999px;padding:9px 14px;border:1px solid #3ECF5A}' +
      '#nx-ads .y{background:#3ECF5A;color:#07090F}#nx-ads .n{background:none;color:#ECEAE3;border-color:rgba(236,234,227,.35)}';
    const bar = document.createElement('div');
    bar.id = 'nx-ads'; bar.setAttribute('role', 'dialog'); bar.setAttribute('aria-label', 'Ad measurement');
    bar.innerHTML = '<p>Can we measure which of our Instagram, Facebook and TikTok posts brought you here? It helps us fill the room. <a href="/privacy/">Privacy</a></p>' +
      '<button class="n" type="button">No thanks</button><button class="y" type="button">Allow</button>';
    const close = v => { remember(v); bar.remove(); if (v === 'yes') start(); };
    bar.querySelector('.y').onclick = () => close('yes');
    bar.querySelector('.n').onclick = () => close('no');
    document.head.appendChild(css);
    (document.body ? Promise.resolve() : new Promise(r => addEventListener('DOMContentLoaded', r))).then(() => document.body.appendChild(bar));
  }

  function script(src) { const s = document.createElement('script'); s.async = true; s.src = src; document.head.appendChild(s); }

  function start() {
    if (ADS.meta) {
      /* Meta pixel base code */
      const f = window.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); };
      if (!window._fbq) window._fbq = f;
      f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
      script('https://connect.facebook.net/en_US/fbevents.js');
      fbq('init', ADS.meta);
    }
    if (ADS.tiktok) {
      /* TikTok pixel base code */
      const t = window.ttq = window.ttq || [];
      t.methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie', 'holdConsent', 'revokeConsent', 'grantConsent'];
      t.setAndDefer = (o, m) => { o[m] = function () { o.push([m].concat([].slice.call(arguments, 0))); }; };
      t.methods.forEach(m => t.setAndDefer(t, m));
      t.load = id => { t._i = t._i || {}; t._i[id] = []; t._t = t._t || {}; t._t[id] = +new Date(); script('https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=' + id + '&lib=ttq'); };
      t.load(ADS.tiktok);
    }
    if (ADS.google) {
      script('https://www.googletagmanager.com/gtag/js?id=' + ADS.google);
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { dataLayer.push(arguments); };
      gtag('js', new Date());
      gtag('config', ADS.google, { send_page_view: false });
    }
    window.nxAd = send;
    queue.splice(0).forEach(([n, d]) => send(n, d));
  }

  /* One name in, each platform's own event out.
     page {path}, view {id, name}, checkout {id, name, value}, pay {id, value},
     purchase {id, name, value, qty, orderId}, signup {name}, lead {name} */
  const META = { view: 'ViewContent', checkout: 'InitiateCheckout', pay: 'AddPaymentInfo', purchase: 'Purchase', signup: 'CompleteRegistration', lead: 'Lead' };
  const TT = { view: 'ViewContent', checkout: 'InitiateCheckout', pay: 'AddPaymentInfo', purchase: 'CompletePayment', signup: 'CompleteRegistration', lead: 'SubmitForm' };
  const GA = { view: 'view_item', checkout: 'begin_checkout', pay: 'add_payment_info', purchase: 'purchase', signup: 'sign_up', lead: 'generate_lead' };
  function send(name, d) {
    d = d || {};
    try {
      if (name === 'page') {
        if (window.fbq) fbq('track', 'PageView');
        if (window.ttq) ttq.page();
        if (window.gtag) gtag('event', 'page_view', { page_path: d.path || location.pathname + location.hash, page_title: document.title });
        return;
      }
      const money = d.value != null ? { value: Math.round(d.value * 100) / 100, currency: 'USD' } : {};
      const ids = d.id ? [d.id] : undefined;
      if (window.fbq && META[name]) fbq('track', META[name], Object.assign({ content_name: d.name, content_ids: ids, content_type: 'product', num_items: d.qty }, money), d.orderId ? { eventID: d.orderId } : undefined);
      if (window.ttq && TT[name]) ttq.track(TT[name], Object.assign({ contents: ids ? [{ content_id: d.id, content_name: d.name, quantity: d.qty || 1 }] : undefined, content_type: 'product' }, money), d.orderId ? { event_id: d.orderId } : undefined);
      if (window.gtag && GA[name]) gtag('event', GA[name], Object.assign({ transaction_id: d.orderId, items: ids ? [{ item_id: d.id, item_name: d.name, quantity: d.qty || 1 }] : undefined }, money));
    } catch (e) {}
  }
})();
