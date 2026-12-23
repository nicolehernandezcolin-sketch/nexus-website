/* ════════════════════════════════════════════
   NEXUS TICKETS EMBED — https://nexusglobal.info/embed.js
   Sell a Nexus event on any website, in that site's own look. The buyer never leaves the page.

   Ready-made form (takes its colors from the event):
     <div data-nexus-tickets="casita-de-te-2027"></div>
     <script src="https://nexusglobal.info/embed.js" async></script>

   Your own form:
     const ev = await NexusTickets.event('casita-de-te-2027');   // price, seats left, sales state
     const pay = await NexusTickets.checkout({
       event, quantity, name, email, phone, marketing: false,
       note: '',                                // optional, up to 400 characters: goes to the organizer and on the ticket
       mount: '#payment',                       // an empty element for the payment form
       onComplete: t => location.href = t.url   // t.url opens the buyer's live QR tickets
     });
     pay.close();                               // buyer went back: frees the seats

   Prices, seats and the 4-ticket limit are decided on the server (create-guest-checkout), never here.
   How to add an event: nexus-app/docs/WHITE-LABEL.md
════════════════════════════════════════════ */
(() => {
  if (window.NexusTickets) return;
  const API = 'https://valeivzqquetjjhspgjk.supabase.co/functions/v1/create-guest-checkout';
  const STRIPE_JS = 'https://js.stripe.com/endive/stripe.js';
  const OFFLINE = 'Couldn’t reach the box office. Check your connection and try again.';
  const quotes = {};
  let stripeJs = null;

  async function call(body) {
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok && !d.error) d.error = 'Something went wrong. Please try again.';
      return d;
    } catch (e) { return { error: OFFLINE, offline: true }; }
  }
  function loadStripe() {
    return stripeJs = stripeJs || new Promise((ok, no) => {
      if (window.Stripe) return ok();
      const s = document.createElement('script');
      s.src = STRIPE_JS; s.onload = ok;
      s.onerror = () => { stripeJs = null; s.remove(); no(new Error('blocked')); };
      document.head.appendChild(s);
    });
  }

  /** state: 'on_sale' | 'closed' (sold out or sales ended) | 'offline' | 'not_found' */
  async function event(slug) {
    const q = await call({ mode: 'quote', event: slug });
    if (q.onSale) quotes[slug] = q;
    return {
      state: q.onSale ? 'on_sale' : q.offline ? 'offline' : q.onSale === false ? 'closed' : 'not_found',
      error: q.error || null,
      title: q.event?.title || '', when: q.event?.when || '', where: q.event?.where || '',
      ticket: q.tier?.name || '', salesEnd: q.tier?.until || null,
      price: q.allInCents != null ? q.allInCents / 100 : null, // per ticket, fee included
      left: q.left ?? null, limit: q.limit || 4, brand: q.brand || null,
    };
  }

  /** Holds the seats for 30 minutes and shows the payment form in `mount`. Throws an Error with a message for the buyer. */
  async function checkout(o) {
    const mount = typeof o.mount === 'string' ? document.querySelector(o.mount) : o.mount;
    if (!mount) throw new Error('NexusTickets.checkout needs an element to show the payment form in.');
    try { await loadStripe(); } catch (e) { throw new Error('Payment couldn’t load. If you use an ad blocker, pause it for this page and try again.'); }
    if (!quotes[o.event]) { const e = await event(o.event); if (e.state !== 'on_sale') throw new Error(e.error || 'Tickets aren’t on sale right now.'); }
    const res = await call({ event: o.event, quantity: Number(o.quantity) || 1, name: o.name, email: o.email, phone: o.phone, marketingOptIn: o.marketing === true, company: o.company || '', note: o.note || undefined });
    if (res.error || !res.clientSecret) { const err = new Error(res.error || 'Something went wrong. Please try again.'); err.soldOut = !!res.soldOut; throw err; }
    let form = null, open = true;
    const ticket = { ref: res.ticket, url: 'https://nexusglobal.info/ticket/#' + res.ticket, quantity: Number(o.quantity) || 1, name: o.name };
    const close = () => {
      if (!open) return; open = false;
      if (form) try { (form.destroy || form.unmount).call(form); } catch (e) {}
      call({ mode: 'cancel', ticket: res.ticket }); // a paid order is never cancelled by this
    };
    try {
      const stripe = window.Stripe(quotes[o.event].publishableKey);
      const opts = {
        fetchClientSecret: async () => res.clientSecret,
        onComplete: () => { if (!open) return; open = false; try { (form.destroy || form.unmount).call(form); } catch (e) {} if (o.onComplete) o.onComplete(ticket); },
      };
      form = stripe.createEmbeddedCheckoutPage ? await stripe.createEmbeddedCheckoutPage(opts) : await stripe.initEmbeddedCheckout(opts);
      form.mount(mount);
    } catch (e) { close(); throw new Error('Payment couldn’t load. Please refresh and try again.'); }
    return { close, ticket };
  }

  /* ── The ready-made form ── */
  const CSS = `.nxt{--a:#3E4A26;--p:#F2EEE4;--i:#1F201C;--r:99px;box-sizing:border-box;max-width:520px;margin:0 auto;padding:clamp(18px,5vw,30px);background:var(--p);color:var(--i);font-size:16px;line-height:1.5;text-align:left}
.nxt *{box-sizing:border-box}.nxt [hidden]{display:none!important}.nxt h3{margin:0 0 4px;font-size:1.7em;line-height:1.15;color:var(--a)}.nxt p{margin:0 0 10px}
.nxt label{display:block;margin:12px 0 0;font-size:14px}.nxt input:not([type=checkbox]){display:block;width:100%;min-height:46px;margin-top:4px;padding:10px 12px;font:inherit;font-size:16px;color:var(--i);background:#fff;border:1px solid color-mix(in srgb,var(--i) 45%,transparent);border-radius:min(var(--r),10px)}
.nxt .nxt-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:14px 0}.nxt .nxt-qty{display:flex;align-items:center;gap:12px}.nxt .nxt-qty button{width:44px;height:44px;border:1px solid var(--a);border-radius:var(--r);background:none;color:var(--a);font:inherit;font-size:20px;cursor:pointer}.nxt .nxt-qty button:disabled{opacity:.35}
.nxt .nxt-go{display:block;width:100%;min-height:50px;margin-top:16px;border:0;border-radius:var(--r);background:var(--a);color:var(--p);font:inherit;font-weight:700;text-align:center;text-decoration:none;line-height:50px;cursor:pointer}.nxt .nxt-go:disabled{opacity:.6}
.nxt .nxt-back{border:0;background:none;padding:10px 0;color:var(--a);font:inherit;text-decoration:underline;cursor:pointer}.nxt .nxt-check{display:flex;gap:10px;align-items:flex-start}.nxt .nxt-check input{margin-top:4px}
.nxt .nxt-err{color:#a3121a;min-height:1.5em;margin:10px 0 0}.nxt small{display:block;margin-top:12px;font-size:13px}.nxt a:not(.nxt-go){color:var(--a)}.nxt .nxt-hp{position:absolute!important;left:-9999px}.nxt :focus-visible{outline:2px solid var(--a);outline-offset:2px}`;
  const usd = n => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
  async function form(root) {
    const slug = root.dataset.nexusTickets;
    if (!slug || root.dataset.nxtReady) return;
    root.dataset.nxtReady = '1';
    if (!document.getElementById('nxt-css')) { const s = document.createElement('style'); s.id = 'nxt-css'; s.textContent = CSS; document.head.appendChild(s); }
    const box = document.createElement('div'); box.className = 'nxt'; box.textContent = 'Loading tickets…'; root.replaceChildren(box);
    const ev = await event(slug), b = ev.brand;
    if (b) { box.style.setProperty('--a', b.accent); box.style.setProperty('--p', b.paper); box.style.setProperty('--i', b.ink); box.style.setProperty('--r', { pill: '99px', rounded: '10px' }[b.shape] || '0px'); }
    if (ev.state !== 'on_sale') { box.textContent = ev.error || 'Tickets aren’t on sale right now.'; return; }
    // Fixed markup only; anything from the server goes in with textContent.
    box.innerHTML = `<h3 data-t="title"></h3><p data-t="info"></p>
      <form novalidate><div class="nxt-row"><span><b data-t="price"></b> each, fees included</span><span class="nxt-qty"><button type="button" data-q="-1" aria-label="One fewer ticket">−</button><output aria-live="polite">1</output><button type="button" data-q="1" aria-label="One more ticket">+</button></span></div>
      <label>Full name<input name="fullname" autocomplete="name" required></label><label>Email<input name="email" type="email" autocomplete="email" required></label><label>Mobile<input name="phone" type="tel" autocomplete="tel" required></label>
      <label class="nxt-check"><input type="checkbox" name="optin"><span data-t="optin"></span></label><input class="nxt-hp" name="company" tabindex="-1" autocomplete="off" aria-hidden="true">
      <p class="nxt-err" role="alert"></p><button class="nxt-go"></button><small>All sales are final. Tickets by <a href="https://nexusglobal.info" target="_blank" rel="noopener">Nexus</a> · <a href="https://nexusglobal.info/terms/" target="_blank" rel="noopener">Terms</a> · <a href="https://nexusglobal.info/privacy/" target="_blank" rel="noopener">Privacy</a></small></form>
      <div data-s="pay" hidden><button type="button" class="nxt-back">Back</button><div data-s="stripe"></div></div>
      <div data-s="done" hidden><h3>You’re in.</h3><p>Your tickets are in your email too.</p><a class="nxt-go" target="_blank" rel="noopener">Open my tickets</a></div>`;
    const t = (k, v) => { box.querySelector(`[data-t="${k}"]`).textContent = v; }, s = k => box.querySelector(`[data-s="${k}"]`);
    const f = box.querySelector('form'), go = f.querySelector('.nxt-go'), err = f.querySelector('.nxt-err'), max = Math.min(ev.limit, ev.left ?? ev.limit);
    let qty = 1, pay = null;
    t('title', ev.title); t('info', [ev.when, ev.where].filter(Boolean).join(' · ')); t('price', usd(ev.price));
    t('optin', `Tell me about future events from ${b ? b.name + ' and ' : ''}Nexus.`);
    const draw = () => { f.querySelector('output').textContent = qty; go.textContent = 'Continue to payment · ' + usd(ev.price * qty); f.querySelector('[data-q="-1"]').disabled = qty <= 1; f.querySelector('[data-q="1"]').disabled = qty >= max; };
    f.querySelectorAll('[data-q]').forEach(x => x.onclick = () => { qty = Math.max(1, Math.min(max, qty + Number(x.dataset.q))); draw(); });
    draw();
    f.onsubmit = async e => {
      e.preventDefault(); err.textContent = '';
      const wrong = check({ name: f.fullname.value, email: f.email.value, phone: f.phone.value });
      if (wrong) { err.textContent = wrong.message; f[wrong.field === 'name' ? 'fullname' : wrong.field].focus(); return; }
      go.disabled = true; go.textContent = 'One moment…';
      s('pay').hidden = false; // the payment form measures its box, so it has to be visible
      try {
        pay = await checkout({ event: slug, quantity: qty, name: f.fullname.value, email: f.email.value, phone: f.phone.value, marketing: f.optin.checked, company: f.company.value, mount: s('stripe'),
          onComplete: tk => { s('pay').hidden = true; s('done').hidden = false; s('done').querySelector('a').href = tk.url; root.dispatchEvent(new CustomEvent('nexus:purchase', { bubbles: true, detail: tk })); } });
        f.hidden = true;
      } catch (x) { s('pay').hidden = true; err.textContent = x.message; }
      go.disabled = false; draw();
    };
    box.querySelector('.nxt-back').onclick = () => { if (pay) pay.close(); pay = null; s('pay').hidden = true; f.hidden = false; };
  }

  /** Sends the organizer a note without buying a ticket. Resolves to { ok } or { error }. */
  async function note(o) {
    try {
      const r = await fetch(API.replace('create-guest-checkout', 'postcard-note'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event: o.event, note: o.note, name: o.name, email: o.email }) });
      const d = await r.json().catch(() => ({}));
      return r.ok && d.ok ? { ok: true } : { error: d.error || 'Your note didn’t go through. Please try again.' };
    } catch (e) { return { error: 'Your note didn’t go through. Check your connection and try again.' }; }
  }

  /** The first problem with a buyer's details, or null. */
  function check(d) {
    if (String(d.name || '').trim().length < 2) return { field: 'name', message: 'Please enter your full name.' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(d.email || '').trim())) return { field: 'email', message: 'Please enter a valid email address.' };
    if (String(d.phone || '').replace(/\D/g, '').length < 10) return { field: 'phone', message: 'Please enter your mobile number.' };
    return null;
  }

  window.NexusTickets = { event, checkout, check, note };
  const start = () => document.querySelectorAll('[data-nexus-tickets]').forEach(form);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
