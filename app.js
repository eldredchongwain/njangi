/* NjangiKwat app. Every rule is enforced by the database; this file only shows and asks. */
(() => {
const C = window.NJ_CONFIG || {};
// Hidden test switch: open the site with ?wa=1 to try WhatsApp sign-in before it is shown to everyone.
try { if (/[?&]wa=1\b/.test(location.search)) localStorage.setItem('nj.watest', '1'); if (localStorage.getItem('nj.watest') === '1') C.phoneAuth = true; } catch (e) {}
const T = window.NJ_T, LED = window.NJ_LED;
const sb = window.supabase.createClient(C.url, C.key);
// Money actions need a fresh money PIN on the server. When one is needed, ask for it once and try again.
const rawRpc = sb.rpc.bind(sb);
sb.rpc = async (fn, args, opt) => { let r = await rawRpc(fn, args, opt); if (r.error && r.error.message === 'pin_needed' && await pinPrompt()) r = await rawRpc(fn, args, opt); return r; };
const COLORS = ['#ffc233','#ff7a59','#3ccf94','#59a8ff','#c77dff','#ff5c8a','#9ad94f','#ffa133'];
const LANGS = ['en','fr','pcm'];
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
             set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
             del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
let lang = ls.get('nj.lang', null) || ((navigator.language || '').startsWith('fr') ? 'fr' : 'en');
const t = k => (T[lang] && T[lang][k]) ?? T.en[k] ?? k;
const loc = () => lang === 'fr' ? 'fr-FR' : 'en-GB';
let CUR = 'XAF';
const CURLBL = { XAF: 'FCFA', CAD: 'CAD', EUR: '€', USD: 'US$', GBP: '£' };
const num = n => new Intl.NumberFormat(loc()).format(n || 0);
const fmt = (n, c) => { const k = c || CUR; return (k === 'XAF' || k === 'CAD') ? num(n) + ' ' + CURLBL[k] : CURLBL[k] + ' ' + num(n); };
const pd = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const ds = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => ds(new Date());
const addDays = (d, n) => { const x = pd(d); x.setDate(x.getDate() + (n || 0)); return ds(x); };
const nice = s => s ? pd(s).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const when = s => s ? new Date(s).toLocaleString(loc(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
const stamp = () => new Date().toLocaleString(loc(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const ini = n => String(n || '?').trim().split(/\s+/).map(w => w[0] || '').slice(0, 2).join('').toUpperCase();
const first = n => String(n || '').split(' ')[0];
const phoneNo = p => { let d = String(p || '').replace(/\D/g, ''); if (d.length === 9) d = '237' + d; return d.length >= 8 ? d : ''; };
const wa = (n, txt) => 'https://wa.me/' + (n || '') + '?text=' + encodeURIComponent(txt);
const base = () => C.siteUrl || (location.origin + location.pathname);
const errText = e => { const m = (e && (e.message || e.error_description)) || String(e); return (T[lang].err && T[lang].err[m]) || T.en.err[m] || m; };
const isNetErr = e => !navigator.onLine || /Failed to fetch|NetworkError|Load failed|network/i.test((e && e.message) || '');

let S = { session: null, profile: null, groups: [], g: null, gid: null, tab: 'round', authMode: 'email', sentTo: null, offline: false };
let chan = null, reloadTimer = null;

function toast(m) { const e = document.createElement('div'); e.className = 'toast'; e.textContent = m; document.body.append(e); setTimeout(() => e.remove(), 3200); }
function confetti() { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; for (let i = 0; i < 60; i++) { const e = document.createElement('i'); e.className = 'conf'; e.style.left = Math.random() * 100 + 'vw'; e.style.background = COLORS[i % 8]; e.style.animationDelay = Math.random() * .6 + 's'; document.body.append(e); setTimeout(() => e.remove(), 2600); } }
function modal(html, wide) { $('modal').innerHTML = html ? `<div class="ov" data-a="ovclose"><div class="modal${wide ? ' wide' : ''}" role="dialog" aria-modal="true">${html}</div></div>` : ''; const f = $('modal').querySelector('input:not([type=checkbox]),textarea,select,button.pri'); f && f.focus(); }
async function copy(text) { try { await navigator.clipboard.writeText(text); toast(t('copied')); } catch (e) { toast(text); } }
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/csv' })); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
const csvCell = v => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const toCsv = rows => '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\n');

/* ───────────── app lock (PIN, this device only) ───────────── */
async function sha(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
const lockKey = () => 'nj.pin.' + (S.session?.user?.id || '');
let hiddenAt = 0;
function needLock() { return !!ls.get(lockKey(), null); }
function showLock() {
  if (!needLock() || $('lock')) return;
  const d = document.createElement('div'); d.id = 'lock'; d.className = 'lock';
  d.innerHTML = `<form id="f-unlock" class="card stack" style="max-width:340px;width:100%"><img src="icon.svg" alt="" width="56" height="56" style="margin:auto"><h2 style="text-align:center">NjangiKwat</h2>
    <label>${esc(t('pin'))}<input id="u-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="6" required></label>
    <button class="pri" type="submit">${esc(t('unlock'))}</button><button type="button" class="ghost" data-a="forgotpin">${esc(t('forgotPin'))}</button></form>`;
  document.body.append(d); setTimeout(() => $('u-pin') && $('u-pin').focus(), 50);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); else if (hiddenAt && Date.now() - hiddenAt > 5 * 60 * 1000) showLock(); });

/* ───────────── money PIN (checked by the server) ───────────── */
function pinPrompt() { if (pinPrompt.p) return pinPrompt.p;
  return pinPrompt.p = new Promise(async res => {
    const { data } = await rawRpc('nj_pin_status'); const st = data || {};
    const box = document.createElement('div'); box.id = 'pinbox'; box.className = 'ov'; box.style.zIndex = 30; document.body.append(box);
    const done = ok => { box.remove(); pinPrompt.p = null; res(ok); };
    const pinIn = (id, lbl) => `<label>${esc(lbl)}<input id="${id}" type="password" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" autocomplete="off" required></label>`;
    const draw = (mode, msg) => {
      const body = mode === 'ask' ? `<p class="m0">${esc(t('pinAsk'))}</p>${pinIn('pq-1', t('pinT'))}`
        : mode === 'forgot' ? `<p class="m0">${esc(t('pinForgotHow'))}</p>`
        : `<p class="m0">${esc(t('pinCreate'))}</p>${pinIn('pq-1', t('pinNew'))}${pinIn('pq-2', t('pinAgain'))}`;
      const acts = mode === 'forgot' ? `<button type="button" class="pri" data-p="signout">${esc(t('pinSignOut'))}</button><button type="button" class="ghost" data-p="back">${esc(t('cancel'))}</button>`
        : `<button class="pri" type="submit">${esc(mode === 'ask' ? t('pinGo') : t('pinSetNew'))}</button>${mode === 'ask' ? `<button type="button" class="ghost" data-p="forgot">${esc(t('pinForgot'))}</button>` : ''}<button type="button" class="ghost" data-p="cancel">${esc(t('cancel'))}</button>`;
      box.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><form class="stack" id="pin-f"><h3 class="m0">🔒 ${esc(t('pinT'))}</h3>${body}${msg ? `<div class="note small">${esc(msg)}</div>` : ''}<div class="acts">${acts}</div></form></div>`;
      const f1 = $('pq-1'); f1 && f1.focus();
      box.querySelector('form').onsubmit = async ev => { ev.preventDefault(); ev.stopPropagation();
        const a1 = $('pq-1').value.trim(), a2 = $('pq-2') ? $('pq-2').value.trim() : null;
        if (!/^\d{4,6}$/.test(a1)) return draw(mode, errText({ message: 'bad_pin' }));
        if (mode === 'ask') { const { data: v, error } = await rawRpc('nj_pin_verify', { p_pin: a1 }); if (error) return draw(mode, errText(error));
          if (v && v.ok) return done(true);
          if (v && v.reason === 'no_pin') return draw('set');
          return draw(mode, v && v.reason === 'pin_locked' ? t('pinLockedT').replace('{time}', when(v.until)) : t('pinWrong')); }
        if (a1 !== a2) return draw(mode, t('pinMismatch'));
        const { error } = await rawRpc('nj_pin_set', { p_old: null, p_new: a1 }); if (error) return draw(mode, errText(error));
        toast(t('pinSaved')); done(true); };
      box.querySelectorAll('[data-p]').forEach(b => b.onclick = async () => { const p = b.dataset.p;
        if (p === 'cancel') done(false); else if (p === 'forgot') draw(st.can_reset ? 'set' : 'forgot'); else if (p === 'back') draw('ask');
        else if (p === 'signout') { done(false); registerDevice.done = false; await sb.auth.signOut({ scope: 'local' }); location.hash = 'home'; } }); };
    draw(st.has_pin ? (st.locked_until && new Date(st.locked_until) > new Date() ? 'ask' : 'ask') : 'set',
         st.locked_until && new Date(st.locked_until) > new Date() ? t('pinLockedT').replace('{time}', when(st.locked_until)) : null); }); }
async function pinCard() { const el = $('pin-card'); if (!el) return; const { data: st } = await rawRpc('nj_pin_status'); if (!st) return;
  el.innerHTML = `<h2>🔒 ${esc(t('pinT'))}</h2><p class="mut m0">${esc(t('pinHint'))}</p><p class="m0">${esc(st.has_pin ? t('pinIsSet') : t('pinNone'))}</p>
   ${st.has_pin && !st.can_reset ? `<label>${esc(t('pinOld'))}<input id="mp-old" type="password" inputmode="numeric" maxlength="6" autocomplete="off"></label>` : ''}
   <label>${esc(t('pinNew'))}<input id="mp-new" type="password" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" autocomplete="new-password" required></label>
   <div class="acts"><button class="sun" type="submit">${esc(st.has_pin ? t('pinChange') : t('pinSetNew'))}</button></div>${st.has_pin && !st.can_reset ? `<p class="mut small m0">${esc(t('pinForgotHow'))}</p>` : ''}`; }

/* ───────────── offline: saved copies and queued actions ───────────── */
const QK = 'nj.queue';
const queue = () => ls.get(QK, []);
function enqueue(fn, args) { const q = queue(); q.push({ fn, args, at: Date.now() }); ls.set(QK, q); renderQueue(); }
function renderQueue() { const n = queue().length, el = $('qbar'); if (!el) return; el.hidden = !n; el.textContent = n ? `${n} ${t('queued')}` : ''; }
async function flushQueue() {
  const q = queue(); if (!q.length || !navigator.onLine) return;
  const left = []; let sent = 0;
  for (const it of q) { const { error } = await sb.rpc(it.fn, it.args); if (error) { if (isNetErr(error)) left.push(it); else toast(errText(error)); } else sent++; }
  ls.set(QK, left); renderQueue(); if (sent) { toast(t('sentQueued')); refresh(); }
}
addEventListener('online', flushQueue);

/* ───────────── push notifications ───────────── */
const b64u = s => { const p = '='.repeat((4 - s.length % 4) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map(c => c.charCodeAt(0))); };
function pushSupported() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!C.vapidPublicKey; }
async function enablePush() {
  if (!pushSupported()) return toast(t('notifyNo'));
  const perm = await Notification.requestPermission(); if (perm !== 'granted') return toast(t('notifyBlocked'));
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(C.vapidPublicKey) });
  const j = sub.toJSON();
  const { error } = await sb.rpc('nj_push_subscribe', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
  if (error) return toast(errText(error)); ls.set('nj.push', true); toast(t('notifyDone')); go();
}

/* ───────────── routing ───────────── */
function route() { const p = location.hash.slice(1).split('/');
  if (p[0] === 'view') return { name: 'view', token: p[1] };
  if (p[0] === 'join') return { name: 'join', code: p[1] };
  if (p[0] === 'g') return { name: 'group', id: p[1], tab: p[2] || 'round' };
  if (p[0] === 'me') return { name: 'me' };
  if (p[0] === 'admin') return { name: 'admin' };
  if (p[0] === 'ads') return { name: 'ads' };
  if (p[0] === 'terms' || p[0] === 'privacy') return { name: p[0] };
  return { name: 'home' }; }
addEventListener('hashchange', go);
function chrome() { if ($('wm')) $('wm').hidden = true; $('lang').textContent = t('langNext'); $('tag').textContent = t('tag'); if ($('follow')) $('follow').textContent = t('follow'); $('out').textContent = t('out'); document.documentElement.lang = lang === 'pcm' ? 'en' : lang; }
async function go() {
  const r = route(); chrome(); renderQueue();
  if (r.name === 'view') return publicView(r.token);
  if (r.name === 'terms' || r.name === 'privacy') return legalPage(r.name);
  $('out').hidden = !S.session;
  if (!S.session) { if (r.name === 'join') ls.set('nj.join', r.code); return signIn(); }
  showLock();
  if (!S.profile) return S.offline ? home() : profileForm();
  if (!S.profile.terms_accepted_at && !S.offline) return termsGate();
  const pending = ls.get('nj.join', null);
  if (r.name === 'join' || pending) { const code = r.name === 'join' ? r.code : pending; ls.del('nj.join');
    const { data, error } = await sb.rpc('nj_join', { p_code: code }); if (error) { toast(errText(error)); location.hash = 'home'; return; } location.hash = 'g/' + data + '/members'; return; }
  if (r.name === 'me') return profileForm();
  if (r.name === 'admin') return adminPage();
  if (r.name === 'ads') return adsPage();
  if (r.name === 'group') return openGroup(r.id, r.tab);
  return home(); }
function setTabs(html) { $('tabs').innerHTML = html || ''; showHow(); setBnav(null); }
/* bottom bar on phones, as in Boutikwat: your pages (home, offers, admin, me) or a group's (round, members, votes, money, more) */
const BN_IC = { home: 'M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4z', offers: 'M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zm13-3a5 5 0 0 1 0 8m2.5-10.5a8.5 8.5 0 0 1 0 13',
  admin: 'M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z', me: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 8c1-4 4-6 8-6s7 2 8 6',
  round: 'M12 3.5a8.5 8.5 0 1 0 8.5 8.5M12 3.5v4M12 12l3-3', members: 'M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 19c.8-3.5 3.4-5 6.5-5s5.7 1.5 6.5 5M17 6.5a2.5 2.5 0 0 1 0 5M18 14c2 .4 3.3 1.8 3.7 4',
  votes: 'M3 13h18v7H3zM8 7l3 3 5-6', money: 'M2.5 6h19v13h-19zM12 15.3a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z', more: 'M5 12h.01M12 12h.01M19 12h.01',
  ledger: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7', setup: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z' };
const bnIc = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${BN_IC[n]}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function setBnav(items, active) { document.querySelector('.bnav')?.remove(); document.body.classList.toggle('has-bnav', !!items); if (!items) return;
  const n = document.createElement('nav'); n.className = 'bnav'; n.setAttribute('aria-label', t('navMain'));
  n.innerHTML = items.map(it => { const on = it.key === active || (it.group || []).includes(active), b = it.badge ? `<span class="badge">${it.badge}</span>` : '';
    const inner = `${bnIc(it.icon)}${b}<span>${esc(it.label)}</span>`;
    return it.sheet ? `<button type="button" class="${on ? 'on' : ''}" data-a="bnsheet" data-k="${esc(it.key)}" ${on ? 'aria-current="page"' : ''}>${inner}</button>`
      : `<a href="${esc(it.href)}" class="${on ? 'on' : ''}" ${on ? 'aria-current="page"' : ''}>${inner}</a>`; }).join('');
  setBnav.items = items; document.body.appendChild(n); }
function userBnav(active) { const pub = S.pub || {};
  setBnav([{ key: 'home', href: '#home', icon: 'home', label: t('navHome') },
    ...(pub.ads_enabled === true ? [{ key: 'ads', href: '#ads', icon: 'offers', label: t('adsT') }] : []),
    ...(home.admin ? [{ key: 'admin', href: '#admin', icon: 'admin', label: t('adminT') }] : []),
    { key: 'me', href: '#me', icon: 'me', label: t('navMe') }], active);
  if (!S.pub && S.session) pubSettings().then(() => { if (S.pub && S.pub.ads_enabled === true && document.querySelector('.bnav') && !document.querySelector('.bnav [href="#ads"]') && ['home', 'me', 'admin', 'ads'].includes(route().name)) userBnav(active); }); }
// "How it works" sits under the sign-in card for visitors (and for search engines, as plain HTML); it disappears once signed in.
function showHow() { const h = $('how'); if (!h) return; h.hidden = !!S.session; if (S.session || h.dataset.lang === lang) return;
  h.dataset.lang = lang; const steps = [1, 2, 3, 4, 5, 6, 7];
  h.innerHTML = `<h2 id="how-t">${esc(t('howT'))}</h2><p class="mut">${esc(t('howLead'))}</p>
    <ol class="how-steps">${steps.map(i => `<li><span><b>${esc(t('how' + i + 't'))}</b>${esc(t('how' + i))}</span></li>`).join('')}</ol>
    <div class="how-grid">${['A', 'B', 'C'].map(k => `<div class="card"><h3>${esc(t('how' + k + 't'))}</h3><p class="m0">${esc(t('how' + k))}</p></div>`).join('')}</div>`; }

/* ───────────── sign-in & profile ───────────── */
async function pubSettings() { if (S.pub) return S.pub; try { const { data } = await sb.rpc('nj_public_settings'); S.pub = data || {}; } catch (e) { S.pub = {}; } return S.pub; }
const waOn = () => C.phoneAuth || !!(S.pub && S.pub.wa_signin === true);
const waCountryOk = p => { const c = S.pub && S.pub.wa_countries; return !Array.isArray(c) || c.some(x => p.replace(/\D/g, '').startsWith(x)); };
function signIn() { if (!S.pub) { pubSettings().then(() => { if (!S.session) signIn(); }); } setTabs(''); const ph = S.authMode === 'phone';
  $('view').innerHTML = `<div class="card stack narrow"><h2>${esc(t('signin'))}</h2><p class="mut m0">${esc(t('signinHint'))}</p>
  <form id="f-send" class="stack"><label>${esc(ph ? t('waNum') : t('email'))}<input id="a-to" ${ph ? 'type="tel" inputmode="tel" placeholder="677 12 34 56"' : 'type="email" autocomplete="email"'} required value="${esc(S.sentTo || '')}"></label>
  <button class="pri" type="submit">${esc(ph ? t('waCode') : t('sendCode'))}</button></form>
  ${S.sentTo ? `<div class="note">${esc(ph ? t('waSent') : t('codeSent'))}</div><form id="f-verify" class="stack"><label>${esc(t('code'))}<input id="a-code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required></label><button class="sun" type="submit">${esc(t('verify'))}</button></form>` : ''}
  ${waOn() ? `<button class="ghost" data-a="authmode">${esc(ph ? t('useEmail') : t('usePhone'))}</button>` : ''}<p class="note small m0">${esc(t('neverAsk'))}</p>${legalLinks()}</div>`; }
async function sendCode(channel) { const v = $('a-to').value.trim(); if (!v) return; let r;
  if (S.authMode === 'phone') { const p = '+' + phoneNo(v); if (!waCountryOk(p)) return toast(t('waCountries')); r = await sb.auth.signInWithOtp({ phone: p, options: channel ? { channel } : {} }); S.sentNorm = p; }
  else { r = await sb.auth.signInWithOtp({ email: v, options: { emailRedirectTo: base() + location.hash } }); S.sentNorm = v; }
  S.sentTo = v; if (r.error) return toast(r.error.message); signIn(); }
async function verify() { const token = $('a-code').value.trim();
  const r = S.authMode === 'phone' ? await sb.auth.verifyOtp({ phone: S.sentNorm, token, type: 'sms' }) : await sb.auth.verifyOtp({ email: S.sentNorm, token, type: 'email' });
  if (r.error) toast(r.error.message); }
const deviceId = () => { let d = ls.get('nj.device', null); if (!d) { d = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/-/g, ''); ls.set('nj.device', d); } return d; };
const deviceLabel = () => { const u = navigator.userAgent;
  const os = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac OS X/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : '';
  const br = /EdgA?\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /SamsungBrowser/.test(u) ? 'Samsung Internet' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /FxiOS|Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : 'browser';
  return (os ? os + ' · ' : '') + br; };
async function registerDevice() { if (registerDevice.done || !S.session) return; registerDevice.done = true;
  const { data, error } = await sb.rpc('nj_register_device', { p_device: deviceId(), p_label: deviceLabel() });
  if (!error && data && data.is_new) sb.functions.invoke('nj-device-alert', { body: { device: deviceId() } }).catch(() => {}); }
async function loadProfile() { if (!S.session) { S.profile = null; return; }
  const { data, error } = await sb.from('nj_profiles').select('*').eq('id', S.session.user.id).maybeSingle();
  if (error && isNetErr(error)) { S.offline = true; S.profile = ls.get('nj.profile', null); return; }
  S.offline = false; S.profile = data; if (data) registerDevice(); if (data) { ls.set('nj.profile', data); if (data.lang && LANGS.includes(data.lang) && !ls.get('nj.lang', null)) lang = data.lang; } }
function profileForm() { setTabs(`<a href="#home">←</a>`); if (S.profile) userBnav('me'); const p = S.profile || {}; const hasPin = needLock();
  const pushState = !pushSupported() ? `<p class="mut m0">${esc(t('notifyNo'))}</p>` : (typeof Notification !== 'undefined' && Notification.permission === 'granted' && ls.get('nj.push', false)) ? `<p class="m0"><span class="chip ok">✓ ${esc(t('notifyDone'))}</span></p>` : `<button type="button" class="sun" data-a="push">${esc(t('notifyOn'))}</button>`;
  $('view').innerHTML = `<div class="grid"><form id="f-prof" class="card stack"><h2>${esc(t('profile'))}</h2><p class="mut m0">${esc(t('profileHint'))}</p>
  <label>${esc(t('name'))}<input id="p-name" required maxlength="60" autocomplete="name" value="${esc(p.full_name || '')}"></label>
  <label>${esc(t('wa'))}<input id="p-phone" type="tel" inputmode="tel" placeholder="677 12 34 56" value="${esc(p.phone || S.session?.user?.phone || '')}"></label>
  <label class="chk"><input type="checkbox" id="p-share" ${p.share_reliability ? 'checked' : ''}>${esc(t('shareRel'))}</label>
  <label class="chk"><input type="checkbox" id="p-email" ${p.notify_email !== false ? 'checked' : ''}>${esc(t('notifyEmail'))}</label>
  <label class="chk"><input type="checkbox" id="p-push" ${p.notify_push !== false ? 'checked' : ''}>${esc(t('notifyPush'))}</label>
  ${p.terms_accepted_at ? legalLinks() : `<label class="chk"><input type="checkbox" id="p-terms" required>${esc(t('termsAgree'))}</label>${legalLinks()}`}
  <div class="acts"><button class="pri" type="submit">${esc(t('save'))}</button>${S.profile ? `<a class="btn ghost" href="#home">${esc(t('cancel'))}</a>` : ''}</div></form>
  ${S.profile ? `<div class="stack">${!S.offline && S.session ? phoneCard() : ''}<div class="card stack"><h2>${esc(t('notifyPush'))}</h2>${pushState}</div>
  <div class="card stack" id="devices"><h2>${esc(t('devicesT'))}</h2><p class="mut m0">${esc(t('devicesHint'))}</p><div id="dev-list" class="mut small">…</div>
   <button type="button" class="ghost" data-a="signoutothers">${esc(t('signOutOthers'))}</button><p class="note small m0">${esc(t('neverAsk'))}</p></div>
  <form id="pin-card" class="card stack"></form>
  <form id="f-pin" class="card stack"><h2>${esc(t('lock'))}</h2><p class="mut m0">${esc(t('lockHint'))}</p>
   ${hasPin ? `<button type="button" class="ghost" data-a="rmpin">${esc(t('removePin'))}</button>` : `<label>${esc(t('pin'))}<input id="pin-new" type="password" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" autocomplete="new-password" required></label><button class="sun" type="submit">${esc(t('setPin'))}</button>`}</form></div>` : ''}</div>`;
  if (S.profile && !S.offline) { loadDevices(); pinCard(); sb.rpc('nj_is_app_admin').then(({ data }) => { if (data && $('devices')) $('devices').insertAdjacentHTML('beforebegin', `<div class="card stack"><h2>${esc(t('adminT'))}</h2><p class="mut m0">${esc(t('adminHint'))}</p><a class="btn sun" href="#admin">${esc(t('adminOpen'))}</a></div>`); }); } }
/* ───────────── group plans (switched off until the admin turns payments on) ───────────── */
const money = (n, cur) => fmt(n, cur);
async function loadPlan() { const G = S.g; if (!G) return; const gid = G.g.id;
  const { data: p } = await sb.rpc('nj_group_plan', { g: gid }); if (!p || !S.g || S.g.g.id !== gid) return; G.plan = p;
  const note = $('plan-note'), card = $('plan-card'); if (p.status === 'off') { if (note) note.innerHTML = ''; if (card) card.innerHTML = ''; return; }
  if (note) note.innerHTML = ['grace', 'expired'].includes(p.status) || (p.status === 'trial' && p.until && daysTo(p.until) <= 7)
    ? `<div class="note ${p.status === 'expired' ? 'warn' : ''} mt8">${esc(planLine(p))} ${p.can_pay ? `<a href="#g/${esc(gid)}/setup">${esc(t('planRenew'))}</a>` : esc(t('planAskOfficer'))}</div>` : '';
  if (card) card.innerHTML = planCard(p); }
const daysTo = d => Math.round((new Date(d + 'T12:00:00') - new Date(today() + 'T12:00:00')) / 864e5);
function planLine(p) { const d = p.until ? nice(p.until) : '';
  return { free: t('planFree'), small: t('planSmall').replace('{n}', p.free_members), active: t('planActive').replace('{date}', d), trial: t('planTrial').replace('{date}', d),
    grace: t('planGrace').replace('{date}', p.grace_until ? nice(p.grace_until) : ''), expired: t('planExpired') }[p.status] || ''; }
function planCard(p) { const G = S.g, xaf = p.currency === 'XAF';
  const chip = { free: 'ok', small: 'ok', active: 'ok', trial: 'due', grace: 'late', expired: 'bad' }[p.status] || 'neu';
  const opts = [1, 3, 12].map(m => { const amt = m === 12 && p.yearly ? p.yearly : p.monthly * m;
    return `<label class="chk"><input type="radio" name="pl-m" value="${m}" ${m === 3 ? 'checked' : ''}>${esc(t('planMonths' + m))} · <b>${esc(money(amt, p.currency))}</b></label>`; }).join('');
  return `<form id="f-gplan" class="card stack"><div class="sec m0"><h2>${esc(t('planT'))}</h2><span class="chip ${chip}">${esc(t('planSt_' + p.status))}</span></div>
    <p class="m0">${esc(planLine(p))}</p><p class="mut small m0">${esc(t('planWhat'))}</p>
    ${p.can_pay && !['free', 'small'].includes(p.status) ? `<fieldset class="stack"><legend>${esc(t('planPay'))}</legend>${opts}</fieldset>
      <div class="acts">${xaf ? `<label class="chk"><input type="radio" name="pl-w" value="momo" checked>MTN MoMo / Orange Money</label>` : ''}<label class="chk"><input type="radio" name="pl-w" value="card" ${xaf ? '' : 'checked'}>${esc(t('planCard'))}</label></div>
      ${xaf ? `<label>${esc(t('planPhone'))}<input id="pl-ph" type="tel" inputmode="tel" placeholder="6XX XX XX XX" value="${esc((S.profile && S.profile.phone || '').replace(/^\+?237/, ''))}"></label>` : ''}
      <div class="acts"><button class="pri" type="submit">${esc(t('planGo'))}</button></div><p class="mut small m0">${esc(t('planSafe'))}</p>`
    : p.monthly ? `<p class="mut small m0">${esc(t('planPrice').replace('{price}', money(p.monthly, p.currency)))}${p.can_pay ? '' : ' ' + esc(t('planAskOfficer'))}</p>` : ''}</form>`; }
// coming back from Flutterwave's page: ?plan=<payment id>
async function planReturn() { const id = new URLSearchParams(location.search).get('plan'); if (!id || !/^[0-9a-f-]{36}$/i.test(id) || !S.session) return;
  history.replaceState(null, '', location.pathname + location.hash); toast(t('planChecking'));
  for (let i = 0; i < 6; i++) { const { data, error } = await sb.functions.invoke('nj-sub-pay', { body: { action: 'check', payment_id: id } });
    if (error || !data) break; if (data.status === 'paid' || data.status === 'failed') { toast(t(data.status === 'paid' ? 'planPaidOk' : 'planPaidFail'));
      if (data.group_id) location.hash = 'g/' + data.group_id + '/setup'; if (S.g) loadPlan(); return; }
    await new Promise(r => setTimeout(r, 5000)); }
  toast(t('planPending')); }
/* ───────────── adverts: added by the app admin only; one switch turns them on or off for everyone; only counts are kept ───────────── */
const adsSeen = new Set();
const adImg = p => p ? sb.storage.from('nj-ads').getPublicUrl(p).data.publicUrl : '';
const YT_RE = /^https:\/\/(www\.|m\.)?(youtube\.com\/(watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;
document.addEventListener('play', ev => { const v = ev.target; if (!v.matches || !v.matches('video[data-ad]') || v.dataset.counted) return; v.dataset.counted = '1';
  sb.rpc('nj_ad_play', { p_ad: v.dataset.ad, p_place: v.dataset.place }); }, true);
const ytId = u => { const m = YT_RE.exec(u || ''); return m ? m[4] : null; };
function adCard(ad, place) { return `<div class="card adcard stack">
  <div class="sec m0"><span class="chip neu">${esc(t('adLabel'))}</span><span class="mut small">${esc(ad.sponsor)}</span></div>
  ${ytId(ad.video_url) ? `<button type="button" class="advid" data-a="adplay" data-id="${esc(ad.id)}" data-place="${place}" data-yt="${esc(ytId(ad.video_url))}" aria-label="${esc(t('adPlay'))}: ${esc(ad.title)}">
     <img src="${esc(ad.image_path ? adImg(ad.image_path) : 'https://i.ytimg.com/vi/' + ytId(ad.video_url) + '/hqdefault.jpg')}" alt="" loading="lazy"><span class="adplay" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span><span class="adtap">${esc(t('adTapPlay'))}</span></button>`
   : ad.video_path ? `<video class="advid" controls preload="none" playsinline data-ad="${esc(ad.id)}" data-place="${place}" ${ad.image_path ? `poster="${esc(adImg(ad.image_path))}"` : ''} src="${esc(adImg(ad.video_path))}" aria-label="${esc(t('adPlay'))}: ${esc(ad.title)}"></video>`
   : ad.image_path ? `<img class="adimg" src="${esc(adImg(ad.image_path))}" alt="${esc(ad.title)}" loading="lazy">` : ''}
  <h3 class="m0">${esc(ad.title)}</h3>${ad.body ? `<p class="m0">${esc(ad.body)}</p>` : ''}
  ${ad.link_url ? `<div><a class="btn sun sm" href="${esc(ad.link_url)}" target="_blank" rel="noopener sponsored" data-a="adgo" data-id="${esc(ad.id)}" data-place="${place}">${esc(ad.link_label || t('adOpen'))}</a></div>` : ''}</div>`; }
async function fillAds(place, slotId, many) { const el = $(slotId); if (!el || S.offline) return;
  const pub = await pubSettings(); if (pub.ads_enabled !== true) { el.innerHTML = ''; return; }
  const { data } = await sb.rpc('nj_ads_list', { p_place: place }); const list = Array.isArray(data) ? data : [];
  const box = $(slotId); if (!box) return;
  const pick = many ? list : list.length ? [list[Math.floor(Date.now() / 36e5) % list.length]] : []; // one card, a different one each hour
  box.innerHTML = pick.map(ad => adCard(ad, place)).join('') || (many ? `<div class="card mut">${esc(t('adNone'))}</div>` : '');
  pick.forEach(ad => { const k = ad.id + place; if (!adsSeen.has(k)) { adsSeen.add(k); sb.rpc('nj_ad_event', { p_ad: ad.id, p_place: place, p_click: false }); } }); }
async function adsPage() { setTabs(`<a href="#home">←</a><a class="on" href="#ads">${esc(t('adsT'))}</a>`); userBnav('ads');
  $('view').innerHTML = `<div class="sec"><h2 style="font-size:26px">${esc(t('adsT'))}</h2></div><p class="note small">${esc(t('adsSafe'))}</p><div id="ad-page" class="cards"><div class="card mut">…</div></div>`;
  fillAds('page', 'ad-page', true); }
/* ───────────── how members pay contributions: each other (default) or through NjangiKwat into the group's own account ───────────── */
async function loadPayMode() { const G = S.g; if (!G) return; const gid = G.g.id;
  const { data: p } = await sb.rpc('nj_group_pay', { g: gid }); if (!p || !S.g || S.g.g.id !== gid) return; G.pay = p;
  const card = $('pay-card'); if (card) card.innerHTML = payCard(p); }
function payCard(p) { if (!p.on) return '';
  const line = p.effective === 'platform' ? t('payModePlatformOn').replace('{acct}', p.payout_label || '') : t('payModeDirectOn');
  if (!p.can_set) return `<div class="card stack"><h2>${esc(t('payModeT'))}</h2><p class="m0">${esc(line)}</p></div>`;
  return `<form id="f-paymode" class="card stack"><h2>${esc(t('payModeT'))}</h2>
    <label class="chk"><input type="radio" name="pmode" value="direct" ${p.mode === 'direct' ? 'checked' : ''}>${esc(t('payModeDirect'))}</label>
    <label class="chk"><input type="radio" name="pmode" value="platform" ${p.mode === 'platform' ? 'checked' : ''} ${p.payout_ready ? '' : 'disabled'}>${esc(t('payModePlatform'))}</label>
    <p class="mut small m0">${esc(p.payout_ready ? t('payModeReady').replace('{acct}', p.payout_label || '') : t('payModeNotReady'))}</p>
    <p class="mut small m0">${esc(t('payModeSafe'))}</p>
    <div class="acts"><button class="pri" type="submit">${esc(t('save'))}</button></div></form>`; }
async function adminContrib() { const box = $('adm-contrib'); if (!box) return;
  const { data: d, error } = await sb.rpc('nj_admin_contrib'); if (error) { box.innerHTML = `<div class="card">${esc(errText(error))}</div>`; return; }
  box.innerHTML = `<form id="f-adm-contrib" class="card stack"><h2>${esc(t('contribAdminT'))}</h2>
    <label class="chk"><input type="checkbox" id="ac-on" ${d.enabled ? 'checked' : ''}>${esc(t('contribOn'))}</label>
    <p class="mut small m0">${esc(t('contribOnHint'))}</p>
    <p class="m0 small">${esc(t('contribCounts').replace('{ready}', d.ready).replace('{platform}', d.platform).replace('{groups}', d.groups))}</p>
    <div class="acts"><button class="pri" type="submit">${esc(t('save'))}</button></div></form>`; }
async function adminPay() { const box = $('adm-pay'); if (!box) return;
  const { data: d, error } = await sb.rpc('nj_admin_pay'); if (error) { box.innerHTML = `<div class="card">${esc(errText(error))}</div>`; return; }
  const chip = { free: 'ok', small: 'ok', active: 'ok', trial: 'due', grace: 'late', expired: 'bad', off: 'neu' };
  const prices = d.prices.map(p => `<tr><td><b>${esc(p.currency)}</b></td><td>${esc(num(p.monthly))} / ${esc(t('payMonth'))}</td><td>${p.yearly ? esc(num(p.yearly)) + ' / ' + esc(t('payYear')) : '–'}</td><td><button class="ghost sm" type="button" data-a="pricedel" data-cur="${esc(p.currency)}">${esc(t('adDelete'))}</button></td></tr>`).join('');
  const groups = d.groups.map(x => `<tr><td><b>${esc(x.name)}</b><div class="mut small">${x.members} ${esc(t('members').toLowerCase())} · ${esc(x.currency)}${x.note ? ' · ' + esc(x.note) : ''}</div></td>
    <td><span class="chip ${chip[x.state] || 'neu'}">${esc(t('planSt_' + x.state))}</span><div class="mut small">${x.paid_until ? esc(t('payPaidTo')) + ' ' + esc(nice(x.paid_until)) : x.trial_ends ? esc(t('payTrialTo')) + ' ' + esc(nice(x.trial_ends)) : ''}</div></td>
    <td><button class="ghost sm" type="button" data-a="planfree" data-id="${esc(x.id)}" data-name="${esc(x.name)}" data-free="${x.free ? 'true' : 'false'}">${esc(t(x.free ? 'payUnfree' : 'payFree'))}</button></td></tr>`).join('');
  box.innerHTML = `<form id="f-adm-pay" class="card stack"><h2>${esc(t('payAdminT'))}</h2>
    <label class="chk"><input type="checkbox" id="ap-on" ${d.enabled ? 'checked' : ''}>${esc(t('payOn'))}</label><p class="mut small m0">${esc(t('payOnHint'))}</p>
    <div class="two"><label>${esc(t('payTrial'))}<input id="ap-tr" type="number" min="0" max="366" value="${d.trial_days}"></label><label>${esc(t('payGrace'))}<input id="ap-gr" type="number" min="0" max="366" value="${d.grace_days}"></label></div>
    <label>${esc(t('payFreeMembers'))}<input id="ap-fm" type="number" min="0" max="366" value="${d.free_members}"></label><p class="mut small m0">${esc(t('payFreeMembersHint'))}</p>
    <div class="acts"><button class="pri" type="submit">${esc(t('save'))}</button></div>
    ${d.revenue.length ? `<p class="m0"><b>${esc(t('payRevenue'))}:</b> ${d.revenue.map(r => esc(money(r.total, r.currency)) + ` (${r.count})`).join(' · ')}</p>` : ''}</form>
  <form id="f-adm-price" class="card stack mt8"><h3 class="m0">${esc(t('payPrices'))}</h3><p class="mut small m0">${esc(t('payPricesHint'))}</p>
    ${prices ? `<div class="scroll"><table>${prices}</table></div>` : ''}
    <div class="two"><label>${esc(t('payCurrency'))}<input id="pp-c" maxlength="3" placeholder="XAF" autocapitalize="characters"></label><label>${esc(t('payMonthly'))}<input id="pp-m" type="number" min="1" inputmode="numeric"></label></div>
    <label>${esc(t('payYearly'))}<input id="pp-y" type="number" min="1" inputmode="numeric"></label><div class="acts"><button class="sun" type="submit">${esc(t('payPriceSave'))}</button></div></form>
  <div class="card stack mt8"><h3 class="m0">${esc(t('payGroups'))}</h3>${groups ? `<div class="scroll"><table>${groups}</table></div>` : `<p class="mut m0">${esc(t('noGroups'))}</p>`}</div>`; }
async function adminAds() { const box = $('adm-ads'); if (!box) return;
  const { data: d, error } = await sb.rpc('nj_admin_ads'); if (error) { box.innerHTML = `<div class="card">${esc(errText(error))}</div>`; return; }
  S.adminAds = d.ads || []; S.adminVU = !!d.video_uploads;
  const place = p => p.map(x => t('adPl_' + x)).join(' · ');
  const rows = S.adminAds.map(ad => `<tr><td><b>${esc(ad.title)}</b><div class="mut small">${ad.video_url || ad.video_path ? '▶ ' : ''}${esc(ad.sponsor)} · ${esc(place(ad.places))}${ad.starts_on || ad.ends_on ? ` · ${esc(ad.starts_on ? nice(ad.starts_on) : '…')} → ${esc(ad.ends_on ? nice(ad.ends_on) : '…')}` : ''}</div></td>
    <td><span class="chip ${ad.active ? 'ok' : 'neu'}">${esc(ad.active ? t('adActive') : t('adPaused'))}</span></td><td class="small">${ad.views} ${esc(t('adViews'))}<br>${ad.clicks} ${esc(t('adClicks'))}${ad.video_url || ad.video_path ? `<br>${ad.plays || 0} ${esc(t('adPlays'))}` : ''}</td>
    <td><div class="acts nowrap"><button class="ghost sm" data-a="adedit" data-id="${esc(ad.id)}">${esc(t('edit'))}</button><button class="ghost sm" data-a="addel" data-id="${esc(ad.id)}">${esc(t('adDelete'))}</button></div></td></tr>`).join('');
  box.innerHTML = `<form id="f-adm-ads" class="card stack"><div class="sec m0"><h2>${esc(t('adsAdminT'))}</h2><button class="sun sm" type="button" data-a="adnew">+ ${esc(t('adNew'))}</button></div>
    <label class="chk"><input type="checkbox" id="ad-on" ${d.enabled ? 'checked' : ''}>${esc(t('adsOn'))}</label><p class="mut small m0">${esc(t('adsOnHint'))}</p>
    <label class="chk"><input type="checkbox" id="ad-vu" ${d.video_uploads ? 'checked' : ''}>${esc(t('adVuOn'))}</label><p class="mut small m0">${esc(t('adVuHint').replace('{mb}', d.video_mb || 0))}</p>
    <div class="acts"><button class="pri sm" type="submit">${esc(t('save'))}</button></div>
    ${rows ? `<div class="scroll"><table>${rows}</table></div>` : `<p class="mut m0">${esc(t('adNoneAdmin'))}</p>`}</form>`; }
function adForm(ad) { ad = ad || { places: ['page', 'home'], active: true };
  modal(`<form id="f-ad" class="stack" data-id="${esc(ad.id || '')}"><h3 class="m0">${esc(ad.id ? t('edit') : t('adNew'))}</h3>
  <label>${esc(t('adSponsor'))}<input id="ad-sp" required maxlength="60" value="${esc(ad.sponsor || '')}"></label>
  <label>${esc(t('adTitle'))}<input id="ad-ti" required maxlength="80" value="${esc(ad.title || '')}"></label>
  <label>${esc(t('adBody'))}<textarea id="ad-bo" maxlength="280" rows="3">${esc(ad.body || '')}</textarea></label>
  <div class="two"><label>${esc(t('adLink'))}<input id="ad-li" type="url" inputmode="url" placeholder="https://" value="${esc(ad.link_url || '')}"></label>
  <label>${esc(t('adLinkLabel'))}<input id="ad-ll" maxlength="30" placeholder="${esc(t('adOpen'))}" value="${esc(ad.link_label || '')}"></label></div>
  <label>${esc(t('adVideo'))}<input id="ad-vi" type="url" inputmode="url" placeholder="https://youtu.be/…" value="${esc(ad.video_url || '')}"></label>
  <p class="mut small m0">${esc(t('adVideoHint'))}</p>
  ${S.adminVU ? `<label>${esc(t('adVideoFile'))}<input id="ad-vf" type="file" accept="video/mp4"></label><p class="mut small m0">${esc(t('adVideoFileHint'))}</p>` : ad.video_path ? `<p class="note small m0">${esc(t('adVideoKept'))}</p>` : ''}
  ${ad.video_path ? `<label class="chk"><input type="checkbox" id="ad-vfx">${esc(t('adVideoRemove'))}</label>` : ''}
  <label>${esc(t('adImage'))}<input id="ad-im" type="file" accept="image/jpeg,image/png,image/webp"></label>
  ${ad.image_path ? `<label class="chk"><input type="checkbox" id="ad-imx">${esc(t('adImageRemove'))}</label>` : ''}
  <fieldset class="stack"><legend>${esc(t('adWhere'))}</legend>${['page', 'home', 'group'].map(p => `<label class="chk"><input type="checkbox" name="ad-pl" value="${p}" ${ad.places.includes(p) ? 'checked' : ''}>${esc(t('adPl_' + p))}</label>`).join('')}</fieldset>
  <div class="two"><label>${esc(t('adFrom'))}<input id="ad-st" type="date" value="${esc(ad.starts_on || '')}"></label><label>${esc(t('adTo'))}<input id="ad-en" type="date" value="${esc(ad.ends_on || '')}"></label></div>
  <label class="chk"><input type="checkbox" id="ad-ac" ${ad.active ? 'checked' : ''}>${esc(t('adActive'))}</label>
  ${btns(t('save'))}</form>`); }
async function adminPage() { setTabs(`<a href="#me">←</a><a class="on" href="#admin">${esc(t('adminT'))}</a>`); home.admin = true; userBnav('admin');
  const { data: o, error } = await sb.rpc('nj_admin_overview');
  if (error) { $('view').innerHTML = `<div class="card">${esc(errText(error))}</div>`; return; }
  S.pub = null; const list = Array.isArray(o.wa_countries) ? o.wa_countries : null, upd = o.updated || {};
  const by = k => upd[k] && upd[k].by ? `<p class="mut small m0">${esc(t('adminChanged'))} ${esc(when(upd[k].at))} · ${esc(upd[k].by)}</p>` : '';
  $('view').innerHTML = `<div class="grid"><form id="f-adm-wa" class="card stack"><h2>${esc(t('adminWaT'))}</h2>
    <label class="chk"><input type="checkbox" id="ad-wa" ${o.wa_signin === true ? 'checked' : ''}>${esc(t('adminWaOn'))}</label>
    <p class="note small m0">${esc(t('adminWaHint'))}</p>${by('wa_signin')}
    <h3 class="m0">${esc(t('adminCountriesT'))}</h3>
    <label class="chk"><input type="radio" name="ad-cm" value="all" ${list ? '' : 'checked'}>${esc(t('adminAll'))}</label>
    <label class="chk"><input type="radio" name="ad-cm" value="list" ${list ? 'checked' : ''}>${esc(t('adminOnly'))}</label>
    <label>${esc(t('adminCodes'))}<input id="ad-codes" inputmode="numeric" placeholder="237, 1, 44, 33" value="${esc((list || ['237', '1']).join(', '))}"></label>
    <p class="mut small m0">${esc(t('adminCodesHint'))}</p>${by('wa_countries')}
    <div class="acts"><button class="pri" type="submit">${esc(t('save'))}</button></div></form>
    <div class="card stack"><h2>${esc(t('adminStatsT'))}</h2>
    <table><tr><td>${esc(t('adminUsers'))}</td><td>${o.users}</td></tr><tr><td>${esc(t('adminGroups'))}</td><td>${o.groups} (${o.groups_running} ${esc(t('adminRunning'))})</td></tr>
    <tr><td>${esc(t('adminCodes24'))}</td><td>${o.codes_24h}</td></tr><tr><td>${esc(t('adminCodes1h'))}</td><td>${o.codes_1h} / 300</td></tr></table>
    <p class="mut small m0">${esc(t('adminLimits'))}</p></div></div><div id="adm-pay" class="mt8"></div><div id="adm-contrib" class="mt8"></div><div id="adm-ads" class="mt8"></div><div id="insights" class="mt8"><div class="card mut">…</div></div>`;
  adminPay(); adminContrib(); adminAds(); loadInsights(); }
const moneyText = m => Object.entries(m || {}).sort((a, b) => b[1] - a[1]).map(([c, v]) => fmt(v, c)).join(' · ') || '0';
function barChart(title, months, key, fmtv) { // one series, one hue: a bar per month, value on hover and on the highest and latest bars
  const vals = months.map(m => +(typeof key === 'function' ? key(m) : m[key]) || 0), max = Math.max(1, ...vals), W = 360, H = 150, top = 18, base = 122, bw = W / vals.length;
  const hi = vals.indexOf(Math.max(...vals)), last = vals.length - 1;
  const bars = vals.map((v, i) => { const h = v ? Math.max(3, (base - top) * v / max) : 0, w = Math.min(bw - 6, 36), x = i * bw + (bw - w) / 2, y = base - h;
    const lab = fmtv(v), mo = new Date(months[i].month + '-01T12:00:00').toLocaleDateString(loc(), { month: 'short', year: '2-digit' });
    return `<g><title>${esc(mo)}: ${esc(lab)}</title><rect x="${i * bw}" y="0" width="${bw}" height="${H}" fill="transparent"/>${h ? `<path d="M${x} ${base}V${y + 4}q0-4 4-4h${w - 8}q4 0 4 4V${base}z" fill="var(--red)"/>` : ''}
      ${v && (i === hi || i === last) ? `<text x="${i === last ? x + w : x + w / 2}" y="${y - 5}" text-anchor="${i === last ? 'end' : 'middle'}" font-size="10" fill="currentColor">${esc(lab)}</text>` : ''}
      ${i % 2 === last % 2 ? `<text x="${x + w / 2}" y="${H - 12}" text-anchor="middle" font-size="9" fill="currentColor" opacity=".6">${esc(mo)}</text>` : ''}</g>`; }).join('');
  return `<div class="card stack"><h3 class="m0">${esc(title)}</h3><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(title)}"><line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="currentColor" opacity=".2"/>${bars}</svg></div>`; }
async function loadInsights() { const box = $('insights'); if (!box) return;
  const { data: d, error } = await sb.rpc('nj_admin_insights'); if (error) { box.innerHTML = `<div class="card">${esc(errText(error))}</div>`; return; }
  A._ins = d; const T = d.totals, first = d.months.findIndex(m => m.signups || m.groups_new || m.payments), M = d.months.slice(Math.max(0, Math.min(first < 0 ? 9 : first, d.months.length - 3))), k = (l, v) => `<div><div class="mut">${esc(l)}</div><div class="kpi">${esc(String(v))}</div></div>`;
  const cur = Object.entries(T.money || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || CUR;
  const countries = Object.entries(d.countries || {}).sort((a, b) => b[1] - a[1]);
  box.innerHTML = `<div class="sec"><h2>${esc(t('insT'))}</h2><button class="ghost sm" data-a="inscsv">${esc(t('csv'))}</button></div>
   <p class="mut small">${esc(t('insHint'))} ${esc(t('insAsOf'))} ${esc(when(T.as_of))}.</p>
   <div class="card"><div class="kpis">${k(t('adminUsers'), T.users)}${k(t('insMembers'), T.members)}${k(t('adminGroups'), `${T.groups} (${T.groups_running} ${t('adminRunning')})`)}
    ${k(t('insMoney'), moneyText(T.money))}${k(t('insOnTime'), T.on_time_pct == null ? '–' : T.on_time_pct + ' %')}${k(t('insPots'), T.pots_received)}
    ${k(t('insCycles'), `${T.cycles_completed} · ${T.groups_renewed} ${t('insRenewed')}`)}${k(t('insLoans'), `${T.loans} · ${moneyText(T.loans_money)}`)}${k(t('insSavings'), moneyText(T.savings_money))}</div></div>
   <div class="grid mt8">${barChart(t('insSignups'), M, 'signups', v => String(v))}${barChart(t('insMoneyMonth').replace('{cur}', CURLBL[cur] || cur), M, m => (m.money || {})[cur] || 0, v => fmt(v, cur))}
    ${barChart(t('insActive'), M, 'active_groups', v => String(v))}
    <div class="card stack"><h3 class="m0">${esc(t('insCountries'))}</h3>${countries.map(([c, n]) => `<div class="row" style="justify-content:space-between"><span>${esc(c === 'Email only (unknown)' ? t('insEmailOnly') : c)}</span><b>${n}</b></div>`).join('')}</div></div>
   <div class="card mt8" style="overflow-x:auto"><h3>${esc(t('insTable'))}</h3><table style="white-space:nowrap;font-size:14px"><tr><th>${esc(t('insMonth'))}</th><th>${esc(t('insSignups'))}</th><th>${esc(t('insNewGroups'))}</th><th>${esc(t('insActive'))}</th><th>${esc(t('insActiveMembers'))}</th><th>${esc(t('insPayments'))}</th><th>${esc(t('insOnTime'))}</th><th>${esc(t('insMoney'))}</th></tr>
    ${M.slice().reverse().map(m => `<tr><td>${esc(m.month)}</td><td>${m.signups}</td><td>${m.groups_new}</td><td>${m.active_groups}</td><td>${m.active_members}</td><td>${m.payments}</td><td>${m.on_time_pct == null ? '–' : m.on_time_pct + ' %'}</td><td>${esc(moneyText(m.money))}</td></tr>`).join('')}</table></div>`; }
function phoneCard() { const ph = S.session.user.phone, pend = S.linkPhone;
  return `<form id="f-link" class="card stack"><h2>${esc(t('linkT'))}</h2>
    <p class="mut m0">${esc(ph ? t('linkHas').replace('{phone}', '+' + ph.replace(/^\+/, '')) : t('linkHint'))}</p>
    ${pend ? `<label>${esc(t('linkCode').replace('{phone}', pend))}<input id="lk-code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required></label>
      <div class="acts"><button class="pri" type="submit">${esc(t('linkConfirm'))}</button><button type="button" class="ghost" data-a="linkcancel">${esc(t('cancel'))}</button></div>`
    : `<label>${esc(t('phone'))}<input id="lk-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+237 6… / +1 …" required></label>
      <button class="sun" type="submit">${esc(ph ? t('linkChange') : t('linkSend'))}</button>`}</form>`; }
async function loadDevices() { const box = $('dev-list'); if (!box) return;
  const { data, error } = await sb.from('nj_devices').select('device_id,label,first_seen,last_seen').order('last_seen', { ascending: false });
  if (error) { box.textContent = errText(error); return; }
  const me = deviceId();
  box.innerHTML = (data || []).map(d => `<div class="row" style="justify-content:space-between;gap:8px;padding:4px 0"><span>${esc(d.label || t('aDevice'))}${d.device_id === me ? ` <span class="chip ok">${esc(t('thisDevice'))}</span>` : ''}</span><span>${esc(t('lastUsed'))} ${esc(when(d.last_seen))}</span></div>`).join('') || esc(t('aDevice')); }
function newDeviceBanner(devs) { const me = deviceId(), seen = ls.get('nj.devAck', null);
  const fresh = (devs || []).filter(d => d.device_id !== me && (!seen || new Date(d.first_seen) > new Date(seen)) && Date.now() - new Date(d.first_seen).getTime() < 14 * 864e5);
  if (!fresh.length || !seen) { if (!seen) ls.set('nj.devAck', new Date().toISOString()); return ''; }
  const d = fresh[0];
  return `<div class="note acts" style="align-items:center;margin-bottom:16px"><span>${esc(t('newDeviceBanner').replace('{device}', d.label || t('aDevice')).replace('{when}', when(d.first_seen)))}</span>
    <button class="pri sm" data-a="signoutothers">${esc(t('signOutOthers'))}</button><button class="ghost sm" data-a="devok">${esc(t('itWasMe'))}</button></div>`; }

/* ───────────── home ───────────── */
async function home() {
  setTabs(`<a class="on" href="#home">${esc(t('home'))}</a>`); unsub(); if (S.session) userBnav('home');
  const uid = S.session.user.id; let mine, pays, rounds, devs = [];
  const saved = ls.get('nj.home', null);
  if (saved && saved.uid === uid) renderHome(uid, saved, [], true);
  try {
    [mine, pays, rounds, devs] = await Promise.all([
      sb.from('nj_members').select('id,role,status,hands,group_id,nj_groups(*)').eq('user_id', uid).neq('status', 'removed').then(r => { if (r.error) throw r.error; return r.data; }),
      sb.from('nj_payments').select('id,group_id,member_id,member_ack_at,officer_ack_at,created_by,status').in('status', ['pending', 'disputed']).then(r => r.data || []),
      sb.from('nj_rounds').select('id,group_id,status,beneficiary_id,recorded_by').in('status', ['recorded', 'approved']).then(r => r.data || []),
      sb.from('nj_devices').select('device_id,label,first_seen').then(r => r.data || [], () => [])]);
    ls.set('nj.home', { uid, mine, pays, rounds }); S.offline = false;
  } catch (e) { const c = ls.get('nj.home', null); if (!c) { $('view').innerHTML = `<div class="card">${esc(errText(e))}</div>`; return; } ({ mine, pays, rounds } = c); S.offline = true; }
  if (route().name !== 'home' || S.session?.user?.id !== uid) return;
  renderHome(uid, { mine, pays, rounds }, devs, false); }
function renderHome(uid, { mine, pays, rounds }, devs, quick) {
  const keep = $('j-code') ? $('j-code').value : '', focused = document.activeElement && document.activeElement.id === 'j-code';
  S.groups = (mine || []).filter(m => m.nj_groups);
  const count = {};
  for (const m of S.groups) { const g = m.group_id, off = m.role !== 'member' && m.status === 'active'; let c = 0;
    for (const p of pays.filter(p => p.group_id === g)) { if (p.member_id === m.id && !p.member_ack_at) c++; else if (off && p.member_id !== m.id && !p.officer_ack_at && p.created_by !== uid) c++; }
    for (const r of rounds.filter(r => r.group_id === g)) { if (r.status === 'approved' && r.beneficiary_id === m.id) c++; if (r.status === 'recorded' && off && r.recorded_by !== uid && r.beneficiary_id !== m.id) c++; }
    count[g] = c; }
  const cards = S.groups.map(m => { const g = m.nj_groups; return `<a class="card gcard" href="#g/${esc(g.id)}/round">
    <div class="sec m0"><h2>${esc(g.name)}</h2>${count[g.id] ? `<span class="chip bad">${count[g.id]} · ${esc(t('needsYou'))}</span>` : ''}</div>
    <div class="mut">${esc(fmt(g.amount, g.currency))} · ${esc(t(g.freq))} · ${esc(t(g.kind).split(' (')[0])}</div>
    <div><span class="chip ${g.status === 'active' ? 'ok' : g.status === 'done' ? 'neu' : 'due'}">${esc(t(g.status))}</span> <span class="chip neu">${esc(m.status === 'active' ? t(m.role) : t(m.status))}</span>${m.nj_groups.host_token ? ` <span class="chip neu">${esc(t('hosting'))}</span>` : ''}${m.hands > 1 ? ` <span class="chip neu">×${m.hands} ${esc(t('hands').toLowerCase())}</span>` : ''}</div></a>`; }).join('');
  const pushNudge = pushSupported() && !ls.get('nj.push', false) && !S.offline ? `<div class="note acts" style="align-items:center;margin-bottom:16px"><span style="flex:1 1 200px">${esc(t('notifyOn'))}</span><button class="sun sm" data-a="push">${esc(t('notifyOn').split(' ').slice(0, 3).join(' '))}</button></div>` : '';
  if (!S.offline && !quick) sb.rpc('nj_is_app_admin').then(({ data }) => { const was = home.admin; home.admin = !!data; if (home.admin && !was && route().name === 'home') userBnav('home'); const box = $('home-acts'); if (data && box && !$('home-admin')) box.insertAdjacentHTML('afterbegin', `<a id="home-admin" class="btn sun sm" href="#admin">${esc(t('adminT'))}</a>`); });
  const devBanner = S.offline || quick ? '' : newDeviceBanner(devs);
  $('view').innerHTML = `${S.offline ? `<div class="note warn" style="margin-bottom:14px">${esc(t('offlineView'))}</div>` : ''}${devBanner}${pushNudge}
  <div class="sec"><h2 style="font-size:26px">${esc(t('home'))}</h2><span class="acts" id="home-acts"><a class="btn ghost sm" href="#me">${esc(S.profile?.full_name || '')}</a></span></div>
  <div class="cards">${cards || `<div class="card"><p class="m0">${esc(t('noGroups'))}</p></div>`}</div><div id="ad-home" class="mt8"></div>
  <div class="two" style="margin-top:20px"><button class="pri" data-a="newgroup">${esc(t('create'))}</button>
  <form id="f-join" class="acts nowrap"><input id="j-code" placeholder="${esc(t('joinCode'))}" maxlength="10" style="text-transform:uppercase" aria-label="${esc(t('joinCode'))}"><button class="sun" type="submit">${esc(t('joinBtn'))}</button></form></div>`;
  if (keep) { $('j-code').value = keep; if (focused) $('j-code').focus(); }
  if (!quick && !S.offline) pubSettings().then(pub => { if (pub.ads_enabled !== true || route().name !== 'home') return; const box = $('home-acts');
    if (box && !$('home-ads')) box.insertAdjacentHTML('afterbegin', `<a id="home-ads" class="btn ghost sm" href="#ads">${esc(t('adsT'))}</a>`); fillAds('home', 'ad-home'); });
  if (!quick && home.admin) { const box = $('home-acts'); if (box && !$('home-admin')) box.insertAdjacentHTML('afterbegin', `<a id="home-admin" class="btn sun sm" href="#admin">${esc(t('adminT'))}</a>`); } }

function groupForm(g, locked) { g = g || { host_token: 0, post_mode: 'appoint', join_mode: 'officer', name: '', kind: 'rotation', currency: 'XAF', amount: 10000, freq: 'monthly', start_date: today(), late_fine: 500, late_grace_days: 0, absence_fine: 0, deposit: 0, social_amount: 0, require_guarantor: false, loans_enabled: false, loan_rate: 5, loan_late_fine: 0, loan_cap: 0, loan_guarantor: false, rules: '' };
  const dis = locked ? 'disabled' : '', vdis = locked ? 'disabled' : '';
  return `<label>${esc(t('gname'))}<input id="g-name" required maxlength="60" value="${esc(g.name)}"></label>
  <div class="two"><label>${esc(t('kind'))}<select id="g-kind" ${dis}><option value="rotation"${g.kind === 'rotation' ? ' selected' : ''}>${esc(t('rotation'))}</option><option value="bidding"${g.kind === 'bidding' ? ' selected' : ''}>${esc(t('bidding'))}</option></select></label>
  <label>${esc(t('currency'))}<select id="g-cur" ${dis}>${['XAF', 'CAD', 'EUR', 'USD', 'GBP'].map(c => `<option value="${c}"${g.currency === c ? ' selected' : ''}>${c === 'XAF' ? 'FCFA (XAF)' : c}</option>`).join('')}</select></label>
  <label>${esc(t('amount'))}<input id="g-amount" type="number" inputmode="numeric" min="1" step="1" required value="${esc(g.amount)}" ${dis}></label>
  <label>${esc(t('freq'))}<select id="g-freq" ${dis}>${['weekly', 'biweekly', 'monthly'].map(f => `<option value="${f}"${g.freq === f ? ' selected' : ''}>${esc(t(f))}</option>`).join('')}</select></label>
  <label>${esc(t('start'))}<input id="g-start" type="date" required value="${esc(g.start_date)}" ${dis}></label>
  <label>${esc(t('lateFine'))}<input id="g-late" type="number" inputmode="numeric" min="0" value="${esc(g.late_fine)}" ${vdis}></label>
  <label>${esc(t('graceDays'))}<input id="g-grace" type="number" inputmode="numeric" min="0" max="60" value="${esc(g.late_grace_days || 0)}" ${vdis}></label>
  <label>${esc(t('absFine'))}<input id="g-abs" type="number" inputmode="numeric" min="0" value="${esc(g.absence_fine)}" ${vdis}></label>
  <label>${esc(t('deposit'))}<input id="g-dep" type="number" inputmode="numeric" min="0" value="${esc(g.deposit)}" ${dis}></label>
  <label>${esc(t('socialAmt'))}<input id="g-soc" type="number" inputmode="numeric" min="0" value="${esc(g.social_amount || 0)}"></label>
  </div>${locked ? `<p class="mut m0 small">${esc(t('voteKeysHint'))}</p>` : ''}
  <label class="chk"><input type="checkbox" id="g-host" ${g.host_token ? 'checked' : ''} ${dis} data-toggle="g-host-box">${esc(t('hasHosting'))}</label>
  <div id="g-host-box" class="note stack" ${g.host_token ? '' : 'hidden'}><p class="m0 small">${esc(t('hostingHint'))}</p><label>${esc(t('hostToken'))}<input id="g-token" type="number" inputmode="numeric" min="0" value="${esc(g.host_token || 0)}" ${dis}></label></div>
  <label>${esc(t('postMode'))}<select id="g-postmode" ${dis}><option value="appoint"${g.post_mode !== 'elect' ? ' selected' : ''}>${esc(t('appointMode'))}</option><option value="elect"${g.post_mode === 'elect' ? ' selected' : ''}>${esc(t('electMode'))}</option></select></label>
  <label>${esc(t('joinMode'))}<select id="g-join" ${dis}><option value="officer"${g.join_mode !== 'vote' ? ' selected' : ''}>${esc(t('joinOfficer'))}</option><option value="vote"${g.join_mode === 'vote' ? ' selected' : ''}>${esc(t('joinVote'))}</option></select></label>
  <label class="chk"><input type="checkbox" id="g-guar" ${g.require_guarantor ? 'checked' : ''} ${dis}>${esc(t('reqG'))}</label>
  <label class="chk"><input type="checkbox" id="g-sav" ${g.savings_enabled ? 'checked' : ''}>${esc(t('savingsOn'))}</label>
  <label class="chk"><input type="checkbox" id="g-loans" ${g.loans_enabled ? 'checked' : ''} data-toggle="g-loan-box">${esc(t('loans'))}</label>
  <div id="g-loan-box" class="note stack" ${g.loans_enabled ? '' : 'hidden'}><p class="m0 small">${esc(t('loanHow'))}</p>
   <div class="two"><label>${esc(t('loanRateP'))}<input id="g-rate" type="number" inputmode="decimal" min="0" max="100" step="0.5" value="${esc(g.loan_rate)}" ${vdis}></label>
   <label>${esc(t('loanLate'))}<input id="g-llate" type="number" inputmode="numeric" min="0" value="${esc(g.loan_late_fine || 0)}" ${vdis}></label>
   <label>${esc(t('loanCap'))}<input id="g-cap" type="number" inputmode="decimal" min="0" max="100" step="0.5" value="${esc(g.loan_cap || 0)}" ${vdis}></label></div>
   <p class="mut m0 small">${esc(t('loanCapHint'))}</p>
   <label class="chk"><input type="checkbox" id="g-lguar" ${g.loan_guarantor ? 'checked' : ''}>${esc(t('loanGuar'))}</label></div>
  <div class="two"><label>${esc(t('vhands'))}<select id="g-vhands" ${vdis}><option value="0"${!g.vote_by_hands ? ' selected' : ''}>${esc(t('vhands0'))}</option><option value="1"${g.vote_by_hands ? ' selected' : ''}>${esc(t('vhands1'))}</option></select></label>
  <label>${esc(t('bshare'))}<select id="g-bshare" ${vdis}><option value="0"${!g.bids_to_members ? ' selected' : ''}>${esc(t('bshare0'))}</option><option value="1"${g.bids_to_members ? ' selected' : ''}>${esc(t('bshare1'))}</option></select></label></div>
  <p class="mut m0 small">${esc(t('bshareHint'))}</p>
  <label>${esc(t('rules'))}<textarea id="g-rules" rows="4" maxlength="4000" placeholder="${esc(t('rulesPh'))}">${esc(g.rules)}</textarea></label>`; }
const readGroup = () => ({ name: $('g-name').value.trim(), kind: $('g-kind').value, currency: $('g-cur').value, amount: +$('g-amount').value, freq: $('g-freq').value, start_date: $('g-start').value, late_fine: +$('g-late').value || 0, absence_fine: +$('g-abs').value || 0, deposit: +$('g-dep').value || 0, social_amount: +$('g-soc').value || 0, require_guarantor: $('g-guar').checked, loans_enabled: $('g-loans').checked, loan_rate: +$('g-rate').value || 0, rules: $('g-rules').value.trim(), host_token: $('g-host').checked ? (+$('g-token').value || 0) : 0, post_mode: $('g-postmode').value,
  late_grace_days: +$('g-grace').value || 0, loan_late_fine: +$('g-llate').value || 0, loan_cap: +$('g-cap').value || 0, loan_guarantor: $('g-lguar').checked, join_mode: $('g-join').value, savings_enabled: $('g-sav').checked, vote_by_hands: +$('g-vhands').value, bids_to_members: +$('g-bshare').value });

/* ───────────── group data ───────────── */
async function loadGroup(id) {
  const q = p => p.then(r => { if (r.error) throw r.error; return r.data; });
  await sb.rpc('nj_vote_refresh', { g: id });
  const [g, members, rounds, payments, bids, ledger, meetings, att, loans, reps, social, votes, ballots, fund, socialBal, minApprovals, fundPayouts, loanInfo, savings, savInfo] = await Promise.all([
    q(sb.from('nj_groups').select('*').eq('id', id).single()),
    q(sb.from('nj_members').select('*').eq('group_id', id).neq('status', 'removed').order('position', { nullsFirst: false }).order('created_at')),
    q(sb.from('nj_rounds').select('*').eq('group_id', id).order('cycle').order('idx')),
    q(sb.from('nj_payments').select('*').eq('group_id', id).neq('status', 'void')),
    q(sb.from('nj_bids').select('*,nj_rounds!inner(group_id)').eq('nj_rounds.group_id', id).order('amount', { ascending: false })),
    q(sb.from('nj_ledger').select('*').eq('group_id', id).order('id', { ascending: false }).limit(500)),
    q(sb.from('nj_meetings').select('*').eq('group_id', id).order('held_on', { ascending: false })),
    q(sb.from('nj_attendance').select('*,nj_meetings!inner(group_id)').eq('nj_meetings.group_id', id)),
    q(sb.from('nj_loans').select('*').eq('group_id', id).order('created_at', { ascending: false })),
    q(sb.from('nj_loan_repayments').select('*,nj_loans!inner(group_id)').eq('nj_loans.group_id', id).neq('status', 'void')),
    q(sb.from('nj_social').select('*').eq('group_id', id).neq('status', 'void').order('created_at', { ascending: false })),
    q(sb.from('nj_votes').select('*').eq('group_id', id).order('created_at', { ascending: false })),
    q(sb.from('nj_ballots').select('*,nj_votes!inner(group_id)').eq('nj_votes.group_id', id)),
    sb.rpc('nj_group_fund', { g: id }).then(r => r.data || 0),
    sb.rpc('nj_social_balance', { g: id }).then(r => r.data || 0),
    q(sb.from('nj_minute_approvals').select('*,nj_meetings!inner(group_id)').eq('nj_meetings.group_id', id)),
    q(sb.from('nj_fund_payouts').select('*').eq('group_id', id).order('created_at', { ascending: false })),
    sb.rpc('nj_group_loans', { g: id }).then(r => r.data || []),
    q(sb.from('nj_savings').select('*').eq('group_id', id).neq('status', 'void').order('created_at', { ascending: false })),
    sb.rpc('nj_group_savings', { g: id }).then(r => r.data || {})]);
  return { g, members, rounds, payments, bids, ledger, meetings, att, loans, reps, social, votes, ballots, fund, socialBal, minApprovals, fundPayouts, loanInfo, savings, savInfo, uid: S.session.user.id }; }
function derive(raw) {
  const G = raw, uid = G.uid; G.me = G.members.find(m => m.user_id === uid) || null;
  G.active = G.members.filter(m => m.status === 'active');
  G.hands = G.active.reduce((s, m) => s + (m.hands || 1), 0);
  G.cur = G.rounds.filter(r => r.cycle === G.g.cycle);
  G.curRound = G.cur.find(r => r.status !== 'received') || null;
  const act = !!G.me && G.me.status === 'active';
  G.officer = act && can(G.me.role, 'money');
  G.witness = act && can(G.me.role, 'witness');
  G.lead = act && can(G.me.role, 'lead');
  G.president = act && G.me.role === 'president';
  G.canMeet = act && can(G.me.role, 'meet');
  G.officers = G.active.filter(m => can(m.role, 'witness'));
  G.token = G.g.host_token || 0;
  return G; }
const CAN = { money: ['president', 'vice_president', 'treasurer'], witness: ['president', 'vice_president', 'treasurer', 'auditor'], lead: ['president', 'vice_president'], meet: ['president', 'vice_president', 'treasurer', 'secretary'] };
const can = (role, cap) => CAN[cap].includes(role);
const roleLabel = m => (m.post_title ? m.post_title + ' · ' : '') + t(m.role);
const M = id => S.g.members.find(m => m.id === id);
const byUser = u => S.g.members.find(m => m.user_id === u);
const color = m => COLORS[Math.max(0, S.g.members.indexOf(m)) % 8];
function canWitness(memberId, starter) { const G = S.g, me = G.me; if (!me || me.status !== 'active') return false; if (starter && starter === G.uid) return false; if (me.id === memberId) return false; if (can(me.role, 'witness')) return true; const subj = M(memberId); return G.officers.length < 2 && subj && can(subj.role, 'witness'); }
function canApprove(r) { const G = S.g, me = G.me; if (!me || me.status !== 'active' || r.recorded_by === G.uid) return false; const others = G.active.filter(o => o.user_id !== r.recorded_by && o.id !== r.beneficiary_id); if (me.id === r.beneficiary_id && others.length) return false; return G.witness || !others.some(o => can(o.role, 'witness')); }

async function openGroup(id, tab) {
  S.gid = id; S.tab = ['round', 'members', 'savings', 'social', 'votes', 'meetings', 'fund', 'dash', 'ledger', 'setup'].includes(tab) ? tab : 'round';
  try { const raw = await loadGroup(id); ls.set('nj.g.' + id, raw); S.g = derive(raw); S.offline = false; }
  catch (e) { const raw = ls.get('nj.g.' + id, null); if (!raw || !isNetErr(e)) { toast(errText(e)); location.hash = 'home'; return; } S.g = derive(raw); S.offline = true; }
  CUR = S.g.g.currency || 'XAF'; if (!S.offline) sub(id); renderGroup(); }
async function refresh() { if (!S.gid || route().name !== 'group') return route().name === 'home' ? home() : null; try { const raw = await loadGroup(S.gid); ls.set('nj.g.' + S.gid, raw); S.g = derive(raw); S.offline = false; renderGroup(); } catch (e) { if (!isNetErr(e)) toast(errText(e)); } }
function sub(id) { if (chan && chan.__id === id) return; unsub(); chan = sb.channel('nj-' + id); chan.__id = id;
  ['nj_payments', 'nj_rounds', 'nj_members', 'nj_ledger', 'nj_groups', 'nj_loans', 'nj_social', 'nj_votes', 'nj_ballots', 'nj_meetings', 'nj_fund_payouts', 'nj_savings'].forEach(tb => chan.on('postgres_changes', { event: '*', schema: 'public', table: tb, ...(tb === 'nj_ballots' ? {} : { filter: (tb === 'nj_groups' ? 'id=eq.' : 'group_id=eq.') + id }) }, () => { clearTimeout(reloadTimer); reloadTimer = setTimeout(() => { if (!$('modal').innerHTML) refresh(); }, 700); }));
  chan.subscribe(); }
function unsub() { if (chan) { sb.removeChannel(chan); chan = null; } }

/* ───────────── group page ───────────── */
function needsMe() { const G = S.g, me = G.me, out = []; if (!me) return out;
  if (me.status === 'active' && me.rules_version < G.g.rules_version) out.push('rules');
  for (const p of G.payments) { const r = G.rounds.find(x => x.id === p.round_id); if (!r || r.cycle !== G.g.cycle || p.status === 'settled') continue;
    if (p.member_id === me.id && !p.member_ack_at) out.push('pay'); else if (!p.officer_ack_at && canWitness(p.member_id, p.created_by)) out.push('pay'); }
  for (const r of G.cur) { if (r.status === 'approved' && r.beneficiary_id === me.id) out.push('recv'); if (r.status === 'recorded' && canApprove(r)) out.push('appr'); }
  if (G.officer) G.members.filter(m => m.status === 'pending').forEach(() => out.push('join'));
  G.members.filter(m => m.guarantor_id === me.id && !m.guarantor_ok).forEach(() => out.push('guar'));
  (G.loanInfo || []).filter(l => l.status === 'requested' && l.guarantor_id === me.id && !l.guarantor_ok).forEach(() => out.push('lguar'));
  (G.fundPayouts || []).filter(f => f.member_id === me.id && f.status === 'pending').forEach(() => out.push('share'));
  return out; }
function socialNeeds() { const G = S.g, me = G.me; if (!me) return 0; return G.social.filter(s => (s.kind === 'in' && s.status === 'pending' && ((s.member_id === me.id && !s.member_ack_at) || (!s.officer_ack_at && canWitness(s.member_id, s.created_by)))) || (s.kind === 'out' && s.status === 'pending' && s.created_by !== G.uid && canWitness(s.member_id, s.created_by)) || (s.kind === 'out' && s.status === 'approved' && s.member_id === me.id)).length; }
function voteNeeds() { const G = S.g, me = G.me; if (!me || me.status !== 'active') return 0; return G.votes.filter(v => v.status === 'open' && !G.ballots.some(b => b.vote_id === v.id && b.member_id === me.id)).length; }
function renderGroup() { const G = S.g, act = G.me && G.me.status === 'active';
  const badges = { round: needsMe().length, social: act ? socialNeeds() : 0, votes: act ? voteNeeds() : 0, savings: act ? savNeeds() : 0 };
  const tabs = ['round', 'members', ...(act ? [...(G.g.savings_enabled ? ['savings'] : []), 'social', 'votes', 'meetings', 'fund', 'dash'] : []), 'ledger', 'setup'];
  setTabs(`<a href="#home">←</a>` + tabs.map(k => `<a href="#g/${esc(G.g.id)}/${k}" class="${S.tab === k ? 'on' : ''}">${esc(t(k))}${badges[k] ? `<span class="badge">${badges[k]}</span>` : ''}</a>`).join(''));
  const base = '#g/' + esc(G.g.id) + '/', moneyTabs = act ? [...(G.g.savings_enabled ? ['savings'] : []), 'social', 'fund', 'dash'] : [], moreTabs = act ? ['meetings', 'ledger', 'setup'] : ['ledger', 'setup'];
  setBnav([{ key: 'round', href: base + 'round', icon: 'round', label: t('round'), badge: badges.round },
    { key: 'members', href: base + 'members', icon: 'members', label: t('members') },
    ...(act ? [{ key: 'votes', href: base + 'votes', icon: 'votes', label: t('votes'), badge: badges.votes },
      { key: 'money', icon: 'money', label: t('navMoney'), sheet: moneyTabs, group: moneyTabs, badge: (badges.savings || 0) + (badges.social || 0) || 0 }] : []),
    { key: 'more', icon: 'more', label: t('navMore'), sheet: moreTabs, group: moreTabs }], S.tab || 'round');
  const head = `<div class="sec"><h2 style="font-size:26px">${esc(G.g.name)}</h2><span class="chip ${G.g.status === 'active' ? 'ok' : G.g.status === 'done' ? 'neu' : 'due'}">${esc(t(G.g.status))} · ${esc(t('cycle'))} ${G.g.cycle}</span></div>`;
  const view = { round: vRound, members: vMembers, savings: vSavings, social: vSocial, votes: vVotes, meetings: vMeetings, fund: vFund, dash: vDash, ledger: vLedger, setup: vSetup }[S.tab] || vRound;
  $('view').innerHTML = (S.offline ? `<div class="note warn" style="margin-bottom:14px">${esc(t('offlineView'))}</div>` : '') + head + banners() + view()
    + ((S.tab || 'round') === 'round' ? '<div id="plan-note"></div><div id="ad-group" class="mt8"></div>' : '')
    + (G.me && G.me.status === 'active' ? `<p class="mut small privmark">🔒 ${esc(privateMark())}</p>` : '');
  if ((S.tab || 'round') === 'round') fillAds('group', 'ad-group');
  if (!S.offline) { loadPlan(); loadPayMode(); }
  watermark(G.me && ['active', 'left'].includes(G.me.status) ? `${G.me.display_name} · ${stamp()}` : null); }
/* faint repeated name + time across the group screens, so every screenshot shows who viewed it and when */
function watermark(text) { let el = $('wm');
  if (!text) { if (el) el.hidden = true; return; }
  if (!el) { el = document.createElement('div'); el.id = 'wm'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
  const x = text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // sparse (about 3 marks per phone screen) and readable; blended (multiply / screen) so text under a mark stays as dark or light as before
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="330"><text x="210" y="165" text-anchor="middle" transform="rotate(-20 210 165)" font-family="Arial,sans-serif" font-size="14" font-weight="700" fill="${dark ? '#8c7a70' : '#9a8a80'}" fill-opacity="${dark ? 0.32 : 0.38}">${x}</text></svg>`;
  el.style.backgroundImage = `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`; el.hidden = false; }
function banners() { const G = S.g, me = G.me; if (!me) return ''; let h = '';
  if (me.status === 'pending') h += `<div class="note mb">${esc(G.g.join_mode === 'vote' ? t('pendingVote') : t('pending') + '…')}</div>`;
  (G.loanInfo || []).filter(l => l.status === 'requested' && l.guarantor_id === me.id && !l.guarantor_ok).forEach(l => { h += `<div class="note acts mb" style="align-items:center"><span style="flex:1 1 220px"><b>${esc(l.name)}</b> ${esc(t('loanGReq'))} ${esc(fmt(l.principal))}</span><button class="pri sm" data-a="loanguar" data-id="${esc(l.id)}" data-ok="1">${esc(t('accept'))}</button><button class="ghost sm" data-a="loanguar" data-id="${esc(l.id)}" data-ok="0">${esc(t('decline'))}</button></div>`; });
  (G.fundPayouts || []).filter(f => f.member_id === me.id && f.status === 'pending').forEach(f => { h += `<div class="note acts mb" style="align-items:center"><span style="flex:1 1 220px">${esc(f.kind === 'savings' ? t('savBackWaiting') : t('shareWaiting'))} <b>${esc(fmt(f.amount))}</b></span><button class="sun sm" data-a="sharegot" data-id="${esc(f.id)}">${esc(t('gotIt'))}</button></div>`; });
  if (me.status === 'active' && me.rules_version < G.g.rules_version) h += `<div class="note warn stack mb"><b>${esc(t('rulesBanner'))}</b><div class="pre">${esc(G.g.rules || '—')}</div><div><button class="pri" data-a="acceptrules">${esc(t('acceptRules'))}</button></div></div>`;
  if (me.status === 'active' && G.g.require_guarantor && !me.guarantor_ok) { const opts = G.active.filter(m => m.id !== me.id).map(m => `<option value="${esc(m.id)}"${me.guarantor_id === m.id ? ' selected' : ''}>${esc(m.display_name)}</option>`).join('');
    h += `<div class="note stack mb"><b>${esc(t('pickG'))}</b>${me.guarantor_id ? `<span class="mut">${esc(M(me.guarantor_id)?.display_name)} · ${esc(t('pending'))}</span>` : ''}<div class="acts nowrap"><select id="pick-g" aria-label="${esc(t('guarantor'))}">${opts}</select><button class="sun" data-a="setguar">${esc(t('choose'))}</button></div></div>`; }
  G.members.filter(m => m.guarantor_id === me.id && !m.guarantor_ok).forEach(m => { h += `<div class="note acts mb" style="align-items:center"><span style="flex:1 1 200px"><b>${esc(m.display_name)}</b> ${esc(t('gReq'))}</span><button class="pri sm" data-a="guar" data-id="${esc(m.id)}" data-ok="1">${esc(t('accept'))}</button><button class="ghost sm" data-a="guar" data-id="${esc(m.id)}" data-ok="0">${esc(t('decline'))}</button></div>`; });
  return h; }

/* wheel: one dot per turn (a member with 2 hands has 2 dots) */
function wheelSvg(slots, pot, label) { const n = slots.length || 1, R = 150;
  const nodes = slots.map((s, i) => { const a = (-90 + i * 360 / n) * Math.PI / 180, x = 200 + R * Math.cos(a), y = 200 + R * Math.sin(a), r = s.cur ? 30 : n > 14 ? 16 : 22;
    return `<g>${s.cur ? `<circle class="ring" cx="${x}" cy="${y}" r="30" fill="none" stroke="#ffc233" stroke-width="4"/>` : ''}<circle cx="${x}" cy="${y}" r="${r}" fill="${s.got ? 'var(--leaf)' : s.cur ? '#ffc233' : 'var(--card)'}" stroke="${s.got ? 'var(--leaf)' : s.cur ? '#ffc233' : s.name ? 'var(--red)' : 'var(--line)'}" stroke-width="3"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="${s.cur ? 16 : n > 14 ? 10 : 13}" font-weight="700" fill="${s.got ? '#fff' : s.cur ? '#1d1512' : 'var(--ink)'}">${esc(s.name ? ini(s.name) : '?')}</text>${s.n ? `<text x="${x}" y="${y - r - 6}" text-anchor="middle" font-size="11" fill="var(--mut)">${s.n}</text>` : ''}</g>`; }).join('');
  return `<svg viewBox="0 0 400 400" role="img" aria-label="Rotation"><circle cx="200" cy="200" r="${R}" fill="none" stroke="var(--line)" stroke-width="10" stroke-dasharray="4 10" stroke-linecap="round"/>
  <text x="200" y="168" text-anchor="middle" font-size="14" fill="var(--mut)">${esc(t('pot'))}</text>
  <text x="200" y="206" text-anchor="middle" font-size="30" font-weight="800" font-family="Unbounded,sans-serif" fill="var(--ink)">${esc(num(pot))}</text>
  <text x="200" y="230" text-anchor="middle" font-size="14" fill="var(--mut)">${esc(CURLBL[CUR])}</text>
  <text x="200" y="258" text-anchor="middle" font-size="15" font-weight="700" fill="var(--red)">${esc(label || '')}</text>${nodes}</svg>`; }
function groupWheel(hi) { const G = S.g;
  const slots = G.cur.length ? G.cur.map(r => ({ name: r.beneficiary_id ? M(r.beneficiary_id)?.display_name : '', got: r.status === 'received', cur: hi && r.id === hi.id, n: r.idx + 1 }))
    : G.active.flatMap(m => Array.from({ length: m.hands || 1 }, () => ({ name: m.display_name })));
  const ben = hi && hi.beneficiary_id && M(hi.beneficiary_id);
  return wheelSvg(slots, G.g.amount * G.hands - (hi ? hi.bid_amount : 0), ben ? t('goesTo') + ' ' + first(ben.display_name) : hi ? t('biddingOpen') : ''); }

function vRound() { const G = S.g, g = G.g;
  if (g.status === 'forming') return vForming();
  if (g.status === 'done' || !G.curRound) return `<div class="grid"><div class="card wheel">${groupWheel(null)}</div><div class="card stack"><h2>${esc(t('done'))}</h2><p class="mut m0">${esc(t('newCycleHint'))}</p>${G.lead ? `<button class="pri" data-a="newcycle">${esc(t('newCycle'))}</button>` : ''}</div></div>` + vSchedule();
  const r = G.curRound, ben = r.beneficiary_id && M(r.beneficiary_id), pays = G.payments.filter(p => p.round_id === r.id);
  const settled = pays.filter(p => p.status === 'settled'), got = settled.reduce((s, p) => s + p.amount, 0), pot = g.amount * G.hands, pct = Math.round(got / Math.max(1, pot) * 100);
  const rows = G.active.map(m => payRow(m, r, pays.find(p => p.member_id === m.id))).join('');
  return `<div class="grid"><div class="card wheel">${groupWheel(r)}<p class="mut center">${esc(g.draw_method === 'agreed' ? t('agreed') : t('drawn'))} ${esc(when(g.drawn_at))}</p></div>
  <div class="card"><div class="mut">${esc(t('round'))} ${r.idx + 1} ${esc(t('of'))} ${G.cur.length} · ${esc(nice(r.due_date))}</div>
  <div class="big">${esc(fmt(got))}</div><div class="bar"><i style="width:${pct}%"></i></div>
  <div class="mut">${settled.length}/${G.active.length} ${esc(t('paidOf'))} · ${esc(fmt(Math.max(0, pot - got)))} ${esc(t('owed'))}</div>
  ${G.token ? `<div class="mut">${esc(t('tokens'))}: ${esc(fmt(settled.reduce((s, p) => s + (p.token || 0), 0)))} → ${esc(ben ? ben.display_name : '—')}</div>` : ''}
  ${g.kind === 'bidding' && !r.beneficiary_id ? bidPanel(r) : ''}
  ${ben && ben.status === 'left' ? `<div class="note small mt8">${esc(t('leftBenNote').replace('{name}', ben.display_name).replace('{amount}', fmt(refundLeft(ben))))}</div>` : ''}
  <div class="mt8">${rows}</div>${payoutPanel(r, ben, settled.length)}
  ${G.me && G.me.status === 'active' && r.status === 'open' ? `<div class="acts mt8"><button class="ghost sm" data-a="postpone" data-id="${esc(r.id)}">${esc(t('postponeBtn'))}</button>${canReshuffle() ? `<button class="ghost sm" data-a="reshuffle">${esc(t('reshuffleBtn'))}</button>` : ''}</div>` : ''}
  <a class="btn ghost wfull mt8" target="_blank" rel="noopener" href="${esc(wa('', summary(r)))}">${esc(t('share'))}</a></div></div>` + vSchedule(); }
function payRow(m, r, p) { const G = S.g, isMe = G.me && G.me.id === m.id, late = today() > addDays(r.due_date, G.g.late_grace_days), tok = r.beneficiary_id === m.id ? 0 : G.token, amt = G.g.amount * (m.hands || 1); let chip, acts = '';
  if (!p) { chip = `<span class="chip ${late ? 'bad' : 'due'}">${esc(late ? t('late') : t('due'))}</span>`;
    if (isMe) acts += `<button class="sun sm" data-a="pay" data-id="${esc(m.id)}">${esc(t('iPaid'))}</button>`;
    if (canWitness(m.id)) acts += `<button class="ghost sm" data-a="pay" data-id="${esc(m.id)}">${esc(t('record'))}</button>`;
    const no = phoneNo(m.phone); if (G.officer && !isMe && no) acts += `<a class="btn ghost sm" target="_blank" rel="noopener" href="${esc(wa(no, remindText(m, r)))}">${esc(t('remind'))}</a>`; }
  else if (p.status === 'settled') chip = `<span class="chip ok">${esc(t('paid'))} · ${esc(t(p.method))}${p.fine ? ' + ' + esc(t('fineLbl')) : ''}${p.provider_confirmed ? ' ✓' : ''}</span>`;
  else { const disp = p.status === 'disputed';
    chip = `<span class="chip ${disp ? 'bad' : 'due'}">${esc(disp ? t('disputed') : !p.member_ack_at ? (isMe ? t('waitYou') : t('waitMember')) : t('waitOfficer'))}</span>`;
    const canMe = isMe && !p.member_ack_at, canOff = !p.officer_ack_at && canWitness(m.id, p.created_by);
    if (canMe || canOff) acts += `<button class="pri sm" data-a="confirmpay" data-id="${esc(p.id)}">${esc(t('confirm'))}</button>`;
    if (!disp && (canMe || canOff)) acts += `<button class="ghost sm" data-a="disputepay" data-id="${esc(p.id)}">${esc(t('dispute'))}</button>`;
    if (G.officer || (p.created_by === G.uid && !disp)) acts += `<button class="ghost sm" data-a="voidpay" data-id="${esc(p.id)}">${esc(t('void'))}</button>`; }
  const detail = [m.hands > 1 || tok ? `${m.hands > 1 ? '×' + m.hands + ' · ' : ''}${fmt(amt)}${tok ? ' + ' + fmt(tok) + ' ' + t('tokenShort') : ''}` : '', p && p.reference && ('#' + p.reference), p && p.dispute_reason && ('“' + p.dispute_reason + '”')].filter(Boolean).join(' · ');
  return `<div class="row"><div class="av" style="background:${color(m)}">${esc(ini(m.display_name))}</div><div class="who"><b>${esc(m.display_name)}${r.beneficiary_id === m.id ? ' ★' : ''}</b><span class="mut">${esc(detail)}${p && p.proof_path ? ` <a href="#" data-a="proof" data-id="${esc(p.proof_path)}">📎</a>` : ''}</span></div>${chip}<div class="acts">${acts}</div></div>`; }
function bidPanel(r) { const G = S.g, bids = G.bids.filter(b => b.round_id === r.id), me = G.me, wins = me ? G.cur.filter(x => x.beneficiary_id === me.id).length : 0;
  return `<div class="note stack mt8"><h3>${esc(t('bids'))}</h3>${bids.length ? bids.map(b => `<div class="acts" style="justify-content:space-between"><span>${esc(M(b.member_id)?.display_name)}</span><b>${esc(fmt(b.amount))}</b></div>`).join('') : `<span class="mut">${esc(t('noBids'))}</span>`}
  ${me && me.status === 'active' && wins < (me.hands || 1) ? `<form id="f-bid" class="acts nowrap"><input id="b-amt" type="number" inputmode="numeric" min="0" required aria-label="${esc(t('yourBid'))}" placeholder="${esc(t('yourBid'))}"><button class="sun" type="submit">${esc(t('placeBid'))}</button></form>` : ''}
  ${G.officer ? `<button class="pri" data-a="closebid" data-id="${esc(r.id)}">${esc(t('closeBid'))}</button>` : ''}</div>`; }
function payoutPanel(r, ben, settledN) { const G = S.g; if (!ben) return ''; const who = x => esc(byUser(x)?.display_name || '?'); let h = `<div class="note stack mt8"><h3>${esc(t('payout'))}</h3>`;
  if (r.status === 'open') h += G.officer ? `<button class="pri" data-a="recpayout" data-id="${esc(r.id)}" data-all="${settledN >= G.active.length ? 1 : 0}">${esc(t('recordPayout'))} ${esc(ben.display_name)}</button>` : `<span class="mut">${esc(t('due'))}</span>`;
  else { h += `<div>${esc(fmt(r.payout_amount))}${r.token_total ? ' + ' + esc(fmt(r.token_total)) + ' ' + esc(t('tokenShort')) : ''} → <b>${esc(ben.display_name)}</b></div><div class="mut">${esc(t('recordedBy'))} ${who(r.recorded_by)} · ${esc(when(r.recorded_at))}${r.override_reason ? ` · “${esc(r.override_reason)}”` : ''}</div>`;
    if (r.approved_by) h += `<div class="mut">${esc(t('approvedBy'))} ${who(r.approved_by)} · ${esc(when(r.approved_at))}</div>`;
    if (r.status === 'recorded') h += canApprove(r) ? `<button class="pri" data-a="apppayout" data-id="${esc(r.id)}">${esc(t('approvePayout'))}</button>` : `<span class="chip due">${esc(t('waitApprove'))}</span>`;
    if (r.status === 'approved') h += G.me && G.me.id === r.beneficiary_id ? `<button class="sun" data-a="recvpayout" data-id="${esc(r.id)}">${esc(t('iReceived'))}</button>` : `<span class="chip due">${esc(t('waitReceive'))}</span>`; }
  return h + '</div>'; }
function vSchedule() { const G = S.g; if (!G.cur.length) return '';
  const rows = G.cur.map(r => { const b = r.beneficiary_id && M(r.beneficiary_id), n = G.payments.filter(p => p.round_id === r.id && p.status === 'settled').length;
    const st = r.status === 'received' ? `<span class="chip ok">${esc(t('payoutDone'))}</span>` : r.status !== 'open' ? `<span class="chip due">${esc(t(r.status === 'recorded' ? 'waitApprove' : 'waitReceive'))}</span>` : r === G.curRound ? `<span class="chip due">${esc(t('round'))}</span>` : '';
    return `<tr class="${r === G.curRound ? 'now' : ''}"><td>${r.idx + 1}</td><td>${esc(nice(r.due_date))}</td><td><b>${esc(b ? b.display_name : '—')}</b>${r.bid_amount ? ` <span class="mut">(−${esc(num(r.bid_amount))})</span>` : ''}</td><td>${n}/${G.active.length}</td><td>${st}</td></tr>`; }).join('');
  return `<div class="card mt20 scroll"><table><thead><tr><th>#</th><th>${esc(t('date'))}</th><th>${esc(t('goesTo'))}</th><th>${esc(t('paid'))}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`; }
function summary(r) { const G = S.g, ben = r.beneficiary_id && M(r.beneficiary_id), pays = G.payments.filter(p => p.round_id === r.id);
  return [`*${G.g.name}* — ${t('round')} ${r.idx + 1}/${G.cur.length} (${nice(r.due_date)})`, `${t('pot')}: ${fmt(G.g.amount * G.hands - r.bid_amount)}${ben ? ' → ' + ben.display_name : ''}`, '',
    ...G.active.map(m => { const p = pays.find(x => x.member_id === m.id); return (p && p.status === 'settled' ? '✅ ' : p ? '🕓 ' : '⏳ ') + m.display_name; }), '', t('publicLink') + ': ' + base() + '#view/' + G.g.share_token].join('\n'); }
function remindText(m, r) { const G = S.g, ben = r.beneficiary_id && M(r.beneficiary_id), a = fmt(G.g.amount * (m.hands || 1) + (r.beneficiary_id === m.id ? 0 : G.token)), link = base() + '#g/' + G.g.id + '/round';
  if (lang === 'fr') return `Salut ${first(m.display_name)}, petit rappel : ta cotisation de ${a} pour *${G.g.name}* (tour ${r.idx + 1}, ${nice(r.due_date)}) est en attente${ben ? '. La cagnotte va à ' + ben.display_name : ''}. Confirme dans l’appli : ${link}`;
  if (lang === 'pcm') return `Hello ${first(m.display_name)}, small reminder: ya ${a} for *${G.g.name}* (turn ${r.idx + 1}, ${nice(r.due_date)}) never enter${ben ? '. Pot go to ' + ben.display_name : ''}. Mark am for app: ${link}`;
  return `Hi ${first(m.display_name)}, friendly reminder: your ${a} for *${G.g.name}* (round ${r.idx + 1}, ${nice(r.due_date)}) is still pending${ben ? '. The pot goes to ' + ben.display_name : ''}. Mark it in the app: ${link}`; }

function vForming() { const G = S.g, g = G.g;
  const waiting = G.members.filter(m => m.status === 'pending' || m.status === 'invited').length;
  const ck = [[G.active.length >= 2 && !waiting, t('ckMembers')], [G.active.every(m => m.rules_version >= g.rules_version), t('ckRules')]];
  if (g.require_guarantor) ck.push([G.active.every(m => m.guarantor_ok), t('ckGuar')]);
  if (g.deposit) ck.push([G.active.every(m => m.deposit_paid), t('ckDep')]);
  const ready = ck.every(c => c[0]);
  return `<div class="grid"><div class="card stack">${inviteCard()}</div>
  <div class="card stack"><h2>${esc(t('checklist'))}</h2><ul class="plain">${ck.map(c => `<li>${c[0] ? '✅' : '⬜'} ${esc(c[1])}</li>`).join('')}</ul><p class="mut m0">${esc(t('drawHint'))}</p>
  ${G.lead ? `<div class="acts"><button class="pri" data-a="draw" ${ready ? '' : 'disabled'}>${esc(t('drawRandom'))}</button><button class="ghost" data-a="agreed" ${ready ? '' : 'disabled'}>${esc(t('drawAgreed'))}</button></div>` : ''}
  <div class="wheel">${groupWheel(null)}</div></div></div>`; }
function inviteCard() { const G = S.g, link = base() + '#join/' + G.g.invite_code;
  const msg = (lang === 'fr' ? `Rejoins notre njangi *${G.g.name}* (${fmt(G.g.amount)} / ${t(G.g.freq).toLowerCase()}). Code : ${G.g.invite_code}\n` : lang === 'pcm' ? `Join our njangi *${G.g.name}* (${fmt(G.g.amount)}, ${t(G.g.freq).toLowerCase()}). Code: ${G.g.invite_code}\n` : `Join our njangi *${G.g.name}* (${fmt(G.g.amount)}, ${t(G.g.freq).toLowerCase()}). Code: ${G.g.invite_code}\n`) + link;
  return `<h2>${esc(t('invite'))}</h2><p class="mut m0">${esc(t('inviteHint'))}</p><div class="code">${esc(G.g.invite_code)}</div>
  <div class="acts"><a class="btn sun" target="_blank" rel="noopener" href="${esc(wa('', msg))}">${esc(t('shareInvite'))}</a><button class="ghost" data-a="copy" data-v="${esc(link)}">${esc(t('copyLink'))}</button></div>
  ${G.officer ? `<button class="ghost" data-a="invitephone">${esc(t('addByPhone'))}</button>` : ''}`; }

/* ───────────── members ───────────── */
const hasOpenTurn = id => S.g.cur.some(r => r.status === 'open' && r.beneficiary_id === id);
const hasReceived = id => S.g.cur.some(r => r.status !== 'open' && r.beneficiary_id === id);
const paidThisCycle = id => S.g.payments.filter(p => p.member_id === id && p.status === 'settled' && S.g.cur.some(r => r.id === p.round_id)).reduce((s, p) => s + p.amount, 0);
const refundLeft = m => Math.max(0, (m.refund_due || 0) - S.g.cur.filter(r => r.beneficiary_id === m.id && r.status !== 'open' && r.recorded_at && m.left_at && r.recorded_at > m.left_at).reduce((s, r) => s + (r.payout_amount || 0), 0));
const canReshuffle = () => { const G = S.g; return G.officer && G.g.kind === 'rotation' && new Set(G.cur.filter(r => r.status === 'open' && M(r.beneficiary_id)?.status === 'active').map(r => r.beneficiary_id)).size >= 2; };
function vMembers() { const G = S.g, forming = G.g.status === 'forming';
  const rows = G.members.map(m => { const isMe = G.me && G.me.id === m.id;
    const tags = [m.status !== 'active' ? `<span class="chip due">${esc(t(m.status))}</span>` : `<span class="chip neu">${esc(roleLabel(m))}</span>`,
      m.status === 'left' ? `<span class="chip neu">${esc(t('getsBack'))} ${esc(fmt(refundLeft(m)))}</span>` : '',
      m.hands > 1 ? `<span class="chip neu">×${m.hands} ${esc(t('hands').toLowerCase())}</span>` : '',
      m.status === 'active' && m.rules_version < G.g.rules_version ? `<span class="chip bad">${esc(t('rulesNo'))}</span>` : '',
      G.g.deposit && m.status === 'active' ? `<span class="chip ${m.deposit_paid ? 'ok' : 'due'}">${esc(t('depositPaid'))}${m.deposit_paid ? ' ✓' : ''}</span>` : '',
      m.guarantor_id ? `<span class="chip ${m.guarantor_ok ? 'ok' : 'due'}">${esc(t('guarantor'))}: ${esc(M(m.guarantor_id)?.display_name || '?')}</span>` : ''].join(' ');
    let acts = '';
    if (G.officer && m.status === 'pending' && G.g.join_mode !== 'vote') acts += `<button class="pri sm" data-a="mstatus" data-id="${esc(m.id)}" data-s="active">${esc(t('approve'))}</button>`;
    if (m.status === 'pending' && G.g.join_mode === 'vote') acts += `<a class="btn ghost sm" href="#g/${esc(G.g.id)}/votes">${esc(t('byVote'))}</a>`;
    const meAct = G.me && G.me.status === 'active', started = G.g.status === 'active';
    if (meAct && started && m.status === 'active' && m.role !== 'president') acts += `<button class="ghost sm" data-a="replace" data-id="${esc(m.id)}">${esc(t('replace'))}</button>`;
    if (meAct && started && G.g.kind === 'rotation' && m.status === 'active' && m.role !== 'president' && (isMe || G.officer) && !hasReceived(m.id)) acts += `<button class="ghost sm" data-a="leave" data-id="${esc(m.id)}">${esc(isMe ? t('leaveBtn') : t('leaveFor'))}</button>`;
    if (meAct && started && G.g.kind === 'rotation' && m.status === 'active' && !isMe && hasOpenTurn(m.id) && hasOpenTurn(G.me.id)) acts += `<button class="ghost sm" data-a="swap" data-id="${esc(m.id)}">${esc(t('swapTurn'))}</button>`;
    if (G.officer && forming && m.status === 'active') acts += `<label class="inl">${esc(t('hands'))} <select data-hands="${esc(m.id)}" aria-label="${esc(t('hands'))}">${[1, 2, 3, 4, 5].map(h => `<option${(m.hands || 1) === h ? ' selected' : ''}>${h}</option>`).join('')}</select></label>`;
    if (G.officer && forming && m.role !== 'president' && !isMe) acts += `<button class="ghost sm" data-a="mstatus" data-id="${esc(m.id)}" data-s="removed">${esc(t('remove'))}</button>`;
    if (m.status === 'invited' && G.officer && phoneNo(m.phone)) acts += `<a class="btn ghost sm" target="_blank" rel="noopener" href="${esc(wa(phoneNo(m.phone), t('inviteHint') + ' ' + base() + '#join/' + G.g.invite_code))}">WhatsApp</a>`;
    if (G.g.post_mode !== 'elect' && G.lead && m.status === 'active' && (G.president || !can(m.role, 'lead'))) acts += `<button class="ghost sm" data-a="post" data-id="${esc(m.id)}">${esc(t('changePost'))}</button>`;
    if (G.g.post_mode === 'elect' && G.me && G.me.status === 'active' && m.status === 'active') acts += `<button class="ghost sm" data-a="propose" data-id="${esc(m.id)}">${esc(t('proposePost'))}</button>`;
    if (G.g.deposit && m.status === 'active' && !m.deposit_paid && canWitness(m.id)) acts += `<button class="ghost sm" data-a="deposit" data-id="${esc(m.id)}">${esc(t('depositMark'))}</button>`;
    if (m.status === 'active' && G.me && G.me.status === 'active') acts += `<button class="ghost sm" data-a="statement" data-id="${esc(m.id)}">${esc(t('statement'))}</button>`;
    if (m.user_id && m.status === 'active') acts += `<button class="ghost sm" data-a="track" data-id="${esc(m.user_id)}">${esc(t('track'))}</button>`;
    return `<div class="row"><div class="av" style="background:${color(m)}">${m.position || esc(ini(m.display_name))}</div><div class="who"><b>${esc(m.display_name)}</b><span>${tags}</span></div><div class="acts">${acts}</div></div>`; }).join('');
  return `<div class="grid"><div class="card"><p class="mut m0">${esc(G.g.post_mode === 'elect' ? t('electHint') : t('appointHint'))}</p>${forming && G.officer ? `<p class="mut m0">${esc(t('handsHint'))}</p>` : ''}${rows}</div><div class="card stack">${forming ? inviteCard() : `<h2>${esc(t('publicLink'))}</h2><p class="mut m0">${esc(t('publicHint'))}</p><div class="acts"><button class="sun" data-a="copy" data-v="${esc(base() + '#view/' + G.g.share_token)}">${esc(t('copyLink'))}</button><a class="btn ghost" href="#view/${esc(G.g.share_token)}">${esc(t('readOnly'))}</a></div>`}
  ${G.me && forming && G.me.role !== 'president' ? `<button class="ghost" data-a="mstatus" data-id="${esc(G.me.id)}" data-s="removed">${esc(t('leave'))}</button>` : ''}</div></div>`; }

/* ───────────── savings ───────────── */
const myBal = id => Number(((S.g.savInfo || {}).balances || {})[id] || 0);
function savCanAct(x) { const G = S.g, me = G.me; if (!me || me.status !== 'active') return false;
  if (x.kind === 'deposit' && x.status === 'pending') return (me.id === x.member_id && !x.member_ack_at) || (!x.officer_ack_at && canWitness(x.member_id, x.created_by));
  if (x.kind === 'withdrawal' && x.status === 'approved') return (!x.officer_ack_at && canWitness(x.member_id, x.created_by)) || (me.id === x.member_id && x.officer_ack_at && !x.member_ack_at);
  return false; }
function savNeeds() { return (S.g.savings || []).filter(savCanAct).length; }
function vSavings() { const G = S.g, me = G.me, info = G.savInfo || {}, mine = me ? myBal(me.id) : 0;
  const kv = (l, v, big) => `<div><div class="mut small">${esc(l)}</div><div class="${big ? 'big' : 'kpi'}">${esc(v)}</div></div>`;
  const row = x => { const m = M(x.member_id), w = x.kind === 'withdrawal'; let chip, act = '';
    if (x.status === 'settled') chip = ['ok', w ? t('withdrawn') : t('saved')];
    else if (x.status === 'requested') chip = ['due', t('waitVote')];
    else if (x.status === 'rejected') chip = ['bad', t('rejected')];
    else if (x.status === 'approved') chip = ['due', x.officer_ack_at ? t('waitMember') : t('toHand')];
    else chip = ['due', x.member_ack_at ? t('waitOfficer') : t('waitMember')];
    if (savCanAct(x)) act = `<button class="pri sm" data-a="savconfirm" data-id="${esc(x.id)}">${esc(w ? (me.id === x.member_id ? t('gotIt') : t('handedOver')) : t('confirm'))}</button>`;
    return `<div class="row"><div class="who"><b>${esc(m?.display_name || '?')} · ${w ? '−' : '+'}${esc(fmt(x.amount))}</b><span class="mut">${esc(nice(x.created_at))}${x.method ? ' · ' + esc(t(x.method)) : ''}${x.reference ? ' #' + esc(x.reference) : ''}${x.reason ? ' · “' + esc(x.reason) + '”' : ''}</span></div><span class="chip ${chip[0]}">${esc(chip[1])}</span><div class="acts">${act}</div></div>`; };
  const bal = G.active.map(m => `<tr><td>${esc(m.display_name)}</td><td>${esc(fmt(myBal(m.id)))}</td></tr>`).join('');
  return `<div class="stack"><div class="card stack"><div class="kpis">${kv(t('mySavings'), fmt(mine), true)}${kv(t('allSavings'), fmt(info.total || 0))}${kv(t('cashBox'), fmt(info.cash || 0))}</div>
   <p class="mut m0 small">${esc(t('savingsHint'))}</p>
   <div class="acts"><button class="sun" data-a="savenow">${esc(t('saveBtn'))}</button>${mine > 0 ? `<button class="ghost" data-a="withdraw">${esc(t('withdrawBtn'))}</button>` : ''}${G.officer ? `<button class="ghost" data-a="savshare">${esc(t('savShare'))}</button>` : ''}</div></div>
   <div class="card scroll"><h2>${esc(t('balances'))}</h2><table><tbody>${bal}</tbody></table></div>
   <div class="card"><h2>${esc(t('savingsEntries'))}</h2>${(G.savings || []).map(row).join('') || '<p class="mut m0">—</p>'}</div></div>`; }

/* ───────────── social / emergency fund ───────────── */
function vSocial() { const G = S.g, me = G.me;
  const ins = G.social.filter(s => s.kind === 'in'), outs = G.social.filter(s => s.kind === 'out');
  const inRow = s => { const m = M(s.member_id), can = s.status === 'pending' && ((me && me.id === s.member_id && !s.member_ack_at) || (!s.officer_ack_at && canWitness(s.member_id, s.created_by)));
    return `<div class="row"><div class="who"><b>${esc(m?.display_name)} · ${esc(fmt(s.amount))}</b><span class="mut">${esc(nice(s.created_at))} · ${esc(t(s.method || 'other'))}${s.reference ? ' #' + esc(s.reference) : ''}</span></div><span class="chip ${s.status === 'settled' ? 'ok' : 'due'}">${esc(s.status === 'settled' ? t('paid') : s.member_ack_at ? t('waitOfficer') : t('waitMember'))}</span>${can ? `<button class="pri sm" data-a="socconfirm" data-id="${esc(s.id)}">${esc(t('confirm'))}</button>` : ''}</div>`; };
  const outRow = s => { const m = M(s.member_id); let acts = '';
    if (s.status === 'pending' && s.created_by !== G.uid && canWitness(s.member_id, s.created_by)) acts = `<button class="pri sm" data-a="socdecide" data-id="${esc(s.id)}" data-ok="1">${esc(t('decideYes'))}</button><button class="ghost sm" data-a="socdecide" data-id="${esc(s.id)}" data-ok="0">${esc(t('decideNo'))}</button>`;
    if (s.status === 'approved' && me && me.id === s.member_id) acts = `<button class="sun sm" data-a="socrecv" data-id="${esc(s.id)}">${esc(t('gotIt'))}</button>`;
    const st = { pending: ['due', t('requested')], approved: ['due', t('approved')], settled: ['ok', t('received')], rejected: ['bad', t('rejected')] }[s.status] || ['neu', s.status];
    return `<div class="row"><div class="who"><b>${esc(m?.display_name)} · ${esc(fmt(s.amount))}</b><span class="mut">“${esc(s.reason)}” · ${esc(nice(s.created_at))}</span></div><span class="chip ${st[0]}">${esc(st[1])}</span><div class="acts">${acts}</div></div>`; };
  return `<div class="grid"><div class="card stack"><div><div class="mut">${esc(t('socialBal'))}</div><div class="big">${esc(fmt(G.socialBal))}</div><p class="mut m0 mt8">${esc(t('socialHint'))}</p></div>
   <div class="acts"><button class="sun" data-a="soccontrib">${esc(t('contribute'))}${G.g.social_amount ? ' · ' + esc(fmt(G.g.social_amount)) : ''}</button><button class="ghost" data-a="socrequest">${esc(t('requestSupport'))}</button></div>
   <h3>${esc(t('supportReqs'))}</h3>${outs.map(outRow).join('') || '<p class="mut m0">—</p>'}</div>
  <div class="card"><h3>${esc(t('contributions'))}</h3>${ins.map(inRow).join('') || '<p class="mut">—</p>'}</div></div>`; }

/* ───────────── votes ───────────── */
const perWord = () => t('per_' + (S.g?.g?.freq || 'monthly'));
function settingText(k, v) { v = Number(v); if (k === 'vote_by_hands') return t('vhands' + (v ? 1 : 0)); if (k === 'bids_to_members') return t('bshare' + (v ? 1 : 0)); return k === 'loan_rate' ? `${v}% ${perWord()}` : k === 'loan_cap' ? (v ? `×${v}` : t('noCap')) : k === 'late_grace_days' ? `${v} ${t('daysWord')}` : fmt(v); }
function voteTitle(v) { const nm = id => M(id)?.display_name;
  switch (v.action) {
    case 'set_post': return `${t('post')}: ${nm(v.action_member) || '?'} → ${t(v.action_role)}${v.action_title ? ' (' + v.action_title + ')' : ''}`;
    case 'set_setting': return `${t('settingChange')}: ${t('k_' + v.action_key)} → ${settingText(v.action_key, v.action_value)}`;
    case 'replace_member': return nm(v.action_member) ? `${t('replaceV')}: ${nm(v.action_member)} → ${v.action_title}` : v.question;
    case 'swap_turns': return `${t('swapV')}: ${nm(v.action_member) || '?'} ↔ ${nm(v.action_member2) || '?'}`;
    case 'approve_member': return nm(v.action_member) ? `${t('welcomeV')} ${nm(v.action_member)}?` : v.question;
    case 'share_out': return `${t('shareV')} ${fmt(v.action_value)} · ${t('basis_' + v.action_key)}`;
    case 'withdraw_savings': return `${t('withdrawV')}: ${nm(v.action_member) || '?'} · ${fmt(v.action_value)}`;
    case 'postpone_round': { const r = S.g.rounds.find(x => x.id === v.action_ref); return r ? `${t('postponeV')} ${r.idx + 1} → ${nice(addDays(r.due_date, v.status === 'passed' ? 0 : +v.action_value))}${v.action_key === 'all' ? ' · ' + t('andLater') : ''}` : v.question; }
    case 'reshuffle': return t('reshuffleV');
    case 'leave_group': return `${t('leaveV')}: ${nm(v.action_member) || '?'} · ${t('getsBack').toLowerCase()} ${fmt(v.action_value)}`;
    case 'savings_shareout': return `${t('savShareV')} · ${fmt(v.action_value)} ${t('earnedWord')}`;
    default: return v.question; } }
const nextMeeting = () => { const lim = addDays(today(), 60); return (S.g.meetings || []).filter(m => m.status === 'planned' && m.held_on >= today() && m.held_on <= lim).sort((a, b) => a.held_on < b.held_on ? -1 : 1)[0]; };
const meetPick = () => { const mt = nextMeeting(); return mt ? `<label class="chk"><input type="checkbox" id="v-mt" value="${esc(mt.id)}">${esc(t('atMeeting').replace('{date}', nice(mt.held_on)))}</label><p class="mut small m0">${esc(t('atMeetingHint'))}</p>` : ''; };
const voteWeight = mid => S.g.g.vote_by_hands ? (M(mid)?.hands || 1) : 1;
function vVotes() { const G = S.g, me = G.me, n = G.active.length;
  const n2 = G.g.vote_by_hands ? G.active.reduce((s, m) => s + (m.hands || 1), 0) : n;
  const cards = G.votes.map(v => { const bs = G.ballots.filter(b => b.vote_id === v.id), yes = bs.filter(b => b.choice).reduce((s, b) => s + voteWeight(b.member_id), 0), no = bs.filter(b => !b.choice).reduce((s, b) => s + voteWeight(b.member_id), 0), mine = me && bs.find(b => b.member_id === me.id);
    const vm = v.meeting_id && G.meetings.find(m => m.id === v.meeting_id);
    const tags = [v.majority === 'two_thirds' ? `<span class="chip info">${esc(t('twoThirds'))}</span>` : '', G.g.vote_by_hands ? `<span class="chip info">${esc(t('byHands'))}</span>` : '', vm ? `<span class="chip info">📅 ${esc(t('closesAtMeeting').replace('{date}', nice(vm.held_on)))}</span>` : ''].join('');
    const st = v.status === 'open' ? `<span class="chip due">${esc(t('open'))} · ${esc(t('closes'))} ${esc(when(v.closes_at))}</span>` : `<span class="chip ${v.status === 'passed' ? 'ok' : 'bad'}">${esc(t(v.status))}</span>`;
    const who = c => bs.filter(b => b.choice === c).map(b => M(b.member_id)?.display_name).filter(Boolean).join(', ');
    return `<div class="card stack"><div class="sec m0"><h3 style="margin-right:auto">${esc(voteTitle(v))}</h3>${st}</div>${tags ? `<div class="acts">${tags}</div>` : ''}${v.details ? `<div class="pre mut">${esc(v.details)}</div>` : ''}
    ${v.action === 'swap_turns' && v.status === 'open' ? `<div class="note small">${esc(t('swapNeeds').replace('{name}', M(v.action_member2)?.display_name || '?'))}</div>` : ''}
    ${v.action === 'set_setting' && v.status === 'open' ? `<div class="mut small">${esc(t('nowIs'))}: ${esc(settingText(v.action_key, G.g[v.action_key]))}</div>` : ''}
    <div class="bar dual"><i style="width:${yes / Math.max(1, n2) * 100}%"></i><b style="width:${no / Math.max(1, n2) * 100}%"></b></div>
    <div class="mut">${esc(t('yesV'))} ${yes} · ${esc(t('noV'))} ${no} · ${n2} ${esc(G.g.vote_by_hands ? t('hands').toLowerCase() : t('members').toLowerCase())}</div>
    ${yes ? `<div class="mut">✓ ${esc(who(true))}</div>` : ''}${no ? `<div class="mut">✗ ${esc(who(false))}</div>` : ''}
    ${v.status === 'open' && me && me.status === 'active' ? `<div class="acts"><button class="${mine && mine.choice ? 'pri' : 'ghost'}" data-a="vote" data-id="${esc(v.id)}" data-c="1">${esc(t('yesV'))}</button><button class="${mine && !mine.choice ? 'pri' : 'ghost'}" data-a="vote" data-id="${esc(v.id)}" data-c="0">${esc(t('noV'))}</button>${mine ? `<span class="mut">${esc(t('yourVote'))}: ${esc(mine.choice ? t('yesV') : t('noV'))}</span>` : ''}</div>` : ''}</div>`; }).join('');
  return `<div class="stack"><div class="card stack"><div class="sec m0"><h2>${esc(t('votes'))}</h2><button class="sun sm" data-a="newvote">${esc(t('newVote'))}</button></div><p class="mut m0">${esc(t('voteRule'))}</p></div>${cards}</div>`; }

/* ───────────── meetings ───────────── */
function nextHost() { const G = S.g, held = G.meetings.filter(m => m.host_id); const ord = G.active.slice().sort((a, b) => (a.position || 99) - (b.position || 99)); if (!ord.length) return null; const last = held[0] && ord.findIndex(m => m.id === held[0].host_id); return ord[(last >= 0 ? last + 1 : 0) % ord.length]; }
function minutesBlock(mt) { const G = S.g, me = G.me, appr = (G.minApprovals || []).filter(a => a.meeting_id === mt.id), mine = me && appr.some(a => a.member_id === me.id);
  const st = mt.minutes_status || 'draft', chip = { draft: 'due', signed: 'due', adopted: 'ok' }[st];
  const acts = (mt.actions || []).map(a => `<li>${esc(a.task)}${a.who ? ' — <b>' + esc(a.who) + '</b>' : ''}${a.by ? ' · ' + esc(nice(a.by)) : ''}</li>`).join('');
  let b = '';
  if (st === 'draft' && G.canMeet) b += `<button class="sun sm" data-a="minutes" data-id="${esc(mt.id)}">${esc(t('writeMinutes'))}</button>`;
  if (st === 'draft' && G.canMeet && (mt.notes || mt.decisions)) b += `<button class="ghost sm" data-a="minsign" data-id="${esc(mt.id)}">${esc(t('signMinutes'))}</button>`;
  if (st === 'signed' && me && me.status === 'active' && !mine) b += `<button class="pri sm" data-a="minapprove" data-id="${esc(mt.id)}">${esc(t('approveMinutes'))}</button>`;
  b += `<button class="ghost sm" data-a="minprint" data-id="${esc(mt.id)}">${esc(t('print'))}</button>`;
  return `<div class="stack"><div class="sec m0"><b style="margin-right:auto">${esc(t('minutes'))}</b><span class="chip ${chip}">${esc(t('min_' + st))}${st === 'signed' ? ` · ${appr.length}/${G.active.length}` : ''}</span></div>
   ${mt.decisions ? `<div><b class="small">${esc(t('decisions'))}</b><div class="pre">${esc(mt.decisions)}</div></div>` : ''}
   ${acts ? `<div><b class="small">${esc(t('actionItems'))}</b><ul class="plain">${acts}</ul></div>` : ''}
   ${mt.signed_by ? `<div class="mut small">${esc(t('signedBy'))} ${esc(byUser(mt.signed_by)?.display_name || '?')} · ${esc(when(mt.signed_at))}</div>` : ''}
   <div class="acts">${b}</div></div>`; }
function vMeetings() { const G = S.g, me = G.me;
  const card = mt => { const host = mt.host_id && M(mt.host_id), items = (mt.items || []).map(i => `<li><b>${esc(M(i.member)?.display_name || '?')}</b>: ${esc(i.item)}</li>`).join('');
    const abs = G.att.filter(a => a.meeting_id === mt.id && !a.present);
    return `<div class="card stack"><div class="sec m0"><h3 style="margin-right:auto">${esc(nice(mt.held_on))}${mt.location ? ' · ' + esc(mt.location) : ''}</h3><span class="chip ${mt.status === 'planned' ? 'due' : 'ok'}">${esc(mt.status === 'planned' ? t('planned') : '✓')}</span></div>
     ${host ? `<div class="mut">${esc(t('host'))}: <b>${esc(host.display_name)}</b></div>` : ''}${mt.agenda ? `<div><b>${esc(t('agenda'))}</b><div class="pre">${esc(mt.agenda)}</div></div>` : ''}
     ${items ? `<ul class="plain">${items}</ul>` : ''}
     ${(() => { const vs = G.votes.filter(v => v.meeting_id === mt.id); return vs.length ? `<div><b>🗳 ${esc(t('toDecide'))}</b><ul class="plain">${vs.map(v => `<li><a class="vlink" href="#g/${esc(S.gid)}/votes">${esc(voteTitle(v))}</a> · <span class="chip ${v.status === 'open' ? 'due' : v.status === 'passed' ? 'ok' : 'bad'}">${esc(t(v.status))}</span></li>`).join('')}</ul></div>` : ''; })()}
     ${mt.status === 'planned' && me && me.status === 'active' ? `<form class="acts nowrap f-bring" data-id="${esc(mt.id)}"><input name="item" maxlength="80" placeholder="${esc(t('bringPh'))}" aria-label="${esc(t('bring'))}"><button class="sun" type="submit">${esc(t('bring'))}</button></form>` : ''}
     ${mt.status === 'planned' && G.canMeet ? `<button class="pri" data-a="holdmeeting" data-id="${esc(mt.id)}">${esc(t('holdMeeting'))}</button>` : ''}
     ${mt.notes ? `<div><b>${esc(t('notes'))}</b><div class="pre">${esc(mt.notes)}</div></div>` : ''}
     ${mt.status === 'held' ? minutesBlock(mt) : ''}
     ${abs.length ? `<div><b>${esc(t('absent'))}</b>${abs.map(a => `<div class="acts" style="align-items:center"><span style="flex:1">${esc(M(a.member_id)?.display_name)}${a.fine ? ' · ' + esc(fmt(a.fine)) : ''}</span>${a.fine ? (a.fine_paid ? `<span class="chip ok">${esc(t('finePaid'))}</span>` : canWitness(a.member_id) ? `<button class="ghost sm" data-a="finepaid" data-m="${esc(mt.id)}" data-id="${esc(a.member_id)}">${esc(t('markFinePaid'))}</button>` : '') : ''}</div>`).join('')}</div>` : ''}</div>`; };
  return `<div class="stack">${G.canMeet ? `<div class="card acts" style="align-items:center"><h2 style="margin-right:auto">${esc(t('meetings'))}</h2><button class="sun" data-a="planmeeting">${esc(t('planMeeting'))}</button></div>` : ''}${G.meetings.map(card).join('') || '<div class="card"><p class="mut m0">—</p></div>'}</div>`; }

/* ───────────── fund & loans ───────────── */
function vFund() { const G = S.g, g = G.g, me = G.me, L = G.loanInfo || [];
  const kv = (l, v) => `<div><div class="mut small">${esc(l)}</div><b>${esc(v)}</b></div>`;
  const card = l => { const isB = me && me.id === l.member_id, gWait = l.status === 'requested' && l.guarantor_id && !l.guarantor_ok; let acts = '';
    if (l.status === 'requested' && canWitness(l.member_id)) acts += (gWait ? '' : `<button class="pri sm" data-a="loandecide" data-id="${esc(l.id)}" data-ok="1">${esc(t('decideYes'))}</button>`) + `<button class="ghost sm" data-a="loandecide" data-id="${esc(l.id)}" data-ok="0">${esc(t('decideNo'))}</button>`;
    if (l.status === 'approved' && canWitness(l.member_id)) acts += `<button class="pri sm" data-a="loandisb" data-id="${esc(l.id)}">${esc(t('disburse'))}</button>`;
    if (l.status === 'disbursed' && isB && !l.borrower_ack_at) acts += `<button class="sun sm" data-a="loanack" data-id="${esc(l.id)}">${esc(t('gotLoan'))}</button>`;
    if (l.status === 'disbursed' && (isB || canWitness(l.member_id))) acts += `<button class="ghost sm" data-a="loanrepay" data-id="${esc(l.id)}" data-owed="${esc(l.owed)}">${esc(t('repay'))}</button>`;
    const pend = (l.repayments || []).filter(x => x.status === 'pending').map(x => { const ok = (isB && !x.member_ack) || (!x.officer_ack && canWitness(l.member_id, x.created_by));
      return `<div class="mut">${esc(fmt(x.amount))} · ${esc(t(x.method))}${x.reference ? ' #' + esc(x.reference) : ''} ${ok ? `<button class="pri sm" data-a="repconfirm" data-id="${esc(x.id)}">${esc(t('confirm'))}</button>` : `· ${esc(x.member_ack ? t('waitOfficer') : t('waitMember'))}`}</div>`; }).join('');
    const st = { requested: gWait ? ['due', t('waitGuarantor')] : ['due', t('requested')], approved: ['due', t('approved')], disbursed: ['due', t('disbursed')], repaid: ['ok', t('repaid')], rejected: ['bad', l.reject_reason === 'guarantor_declined' ? t('gDeclined') : t('rejected')] }[l.status] || ['neu', l.status];
    const terms = l.rate_basis === 'period' ? `${l.rate}% ${perWord()}` : `${l.rate}% ${t('flatRate')}`;
    const money = ['disbursed', 'repaid'].includes(l.status) ? `<div class="kpis small">${kv(t('loanInterest'), fmt(l.interest))}${l.late ? kv(t('loanLateFees'), fmt(l.late)) : ''}${kv(t('repaidSoFar'), fmt(l.repaid))}${kv(t('stillOwed'), fmt(l.owed || 0))}</div>` : '';
    const next = l.next_due && l.owed > 0 ? `<div class="note small">${esc(t('nextInterest').replace('{amount}', fmt(l.next_interest)).replace('{date}', nice(l.next_due)))}</div>` : '';
    const ch = (l.charges || []).length ? `<details><summary class="small">${esc(t('chargeList'))} (${l.charges.length})</summary>${l.charges.map(c => `<div class="mut small">${esc(nice(c.date))} · ${esc(c.kind === 'late' ? t('loanLateFees') : t('loanInterest'))} ${esc(fmt(c.amount))}${c.kind === 'interest' ? ` (${l.rate}% × ${esc(fmt(c.base))})` : ''}</div>`).join('')}</details>` : '';
    return `<div class="card stack"><div class="sec m0"><b style="margin-right:auto">${esc(l.name)} · ${esc(fmt(l.principal))}</b><span class="chip ${st[0]}">${esc(st[1])}</span></div>
     <div class="mut small">${esc(terms)} · ${esc(t('dueBy'))} ${esc(nice(l.due_date))}${l.late_fine ? ' · ' + esc(t('loanLate')) + ' ' + esc(fmt(l.late_fine)) : ''}${l.purpose ? ' · ' + esc(l.purpose) : ''}${l.guarantor ? ` · ${esc(t('guarantor'))}: ${esc(l.guarantor)}${l.guarantor_ok ? ' ✓' : ''}` : ''}</div>
     ${money}${next}${pend}${ch}<div class="acts">${acts}</div></div>`; };
  const shares = (G.fundPayouts || []).slice(0, 40).map(f => `<div class="row"><div class="who"><b>${esc(M(f.member_id)?.display_name || '?')} · ${esc(fmt(f.amount))}</b><span class="mut">${esc(f.kind === 'savings' ? t('savBack') : t('earnShare'))} · ${esc(nice(f.created_at))}</span></div><span class="chip ${f.status === 'received' ? 'ok' : 'due'}">${esc(f.status === 'received' ? t('received') : t('waitMember'))}</span>${me && me.id === f.member_id && f.status === 'pending' ? `<button class="sun sm" data-a="sharegot" data-id="${esc(f.id)}">${esc(t('gotIt'))}</button>` : ''}</div>`).join('');
  return `<div class="stack"><div class="card stack"><div><div class="mut">${esc(t('fundBal'))}</div><div class="big">${esc(fmt(G.fund))}</div><p class="mut m0 mt8">${esc(t('fundHint'))}</p></div>
   ${G.officer && G.fund > 0 ? `<div><button class="ghost sm" data-a="shareout">${esc(t('shareOut'))}</button></div>` : ''}
   ${g.loans_enabled ? `<div class="note small">${esc(t('loanRulesNow').replace('{rate}', g.loan_rate + '% ' + perWord()).replace('{late}', g.loan_late_fine ? fmt(g.loan_late_fine) : '—').replace('{cap}', g.loan_cap > 0 ? '×' + g.loan_cap : t('noCap')))}</div>` : ''}
   <div class="sec m0"><h2>${esc(t('loanList'))}</h2>${g.loans_enabled && me && me.status === 'active' ? `<button class="sun sm" data-a="askloan">${esc(t('askLoan'))}</button>` : ''}</div></div>
   ${L.map(card).join('') || '<div class="card"><p class="mut m0">—</p></div>'}
   ${shares ? `<div class="card"><h2>${esc(t('shareOuts'))}</h2>${shares}</div>` : ''}</div>`; }

/* ───────────── dashboard, statements, reports ───────────── */
function stats() { const G = S.g, curIds = new Set(G.cur.map(r => r.id));
  const settled = G.payments.filter(p => p.status === 'settled');
  const per = G.active.map(m => { const ps = settled.filter(p => p.member_id === m.id), onT = ps.filter(p => !p.fine).length;
    const open = G.curRound && G.curRound.due_date <= today() && !G.payments.some(p => p.round_id === G.curRound.id && p.member_id === m.id && p.status !== 'void') ? G.g.amount * (m.hands || 1) : 0;
    return { m, paid: ps.reduce((s, p) => s + p.amount + (p.token || 0), 0), fines: ps.reduce((s, p) => s + p.fine, 0), count: ps.length, onTime: onT, turns: G.rounds.filter(r => r.beneficiary_id === m.id && r.status === 'received').reduce((s, r) => s + (r.payout_amount || 0) + (r.token_total || 0), 0), outstanding: open,
      social: G.social.filter(s => s.kind === 'in' && s.status === 'settled' && s.member_id === m.id).reduce((s, x) => s + x.amount, 0) }; });
  return { per, collected: settled.reduce((s, p) => s + p.amount, 0), fines: settled.reduce((s, p) => s + p.fine, 0), paidOut: G.rounds.filter(r => r.status === 'received').reduce((s, r) => s + (r.payout_amount || 0), 0),
    onTime: settled.length ? Math.round(settled.filter(p => !p.fine).length / settled.length * 100) : 0, outstanding: per.reduce((s, x) => s + x.outstanding, 0), curIds }; }
function vDash() { const G = S.g, st = stats(); const k = (l, v) => `<div><div class="mut">${esc(l)}</div><div class="kpi">${esc(v)}</div></div>`;
  const rows = st.per.map(x => `<tr><td><b>${esc(x.m.display_name)}</b>${x.m.hands > 1 ? ` ×${x.m.hands}` : ''}</td><td>${esc(fmt(x.paid))}</td><td>${x.count ? Math.round(x.onTime / x.count * 100) : 0}%</td><td>${esc(fmt(x.fines))}</td><td>${esc(fmt(x.turns))}</td><td>${x.outstanding ? `<span class="chip bad">${esc(fmt(x.outstanding))}</span>` : '—'}</td></tr>`).join('');
  return `<div class="card stack"><div class="sec m0"><h2>${esc(t('totals'))}</h2><div class="acts"><button class="ghost sm" data-a="report">${esc(t('report'))}</button><button class="ghost sm" data-a="csv">${esc(t('csv'))}</button></div></div>
  <div class="kpis">${k(t('collected'), fmt(st.collected))}${k(t('paidOut'), fmt(st.paidOut))}${k(t('fundBal'), fmt(G.fund))}${k(t('socialBal'), fmt(G.socialBal))}${k(t('onTimeRate'), st.onTime + '%')}${k(t('outstanding'), fmt(st.outstanding))}</div></div>
  <div class="card mt20 scroll"><h2>${esc(t('perMember'))}</h2><table><thead><tr><th>${esc(t('name'))}</th><th>${esc(t('contributed'))}</th><th>${esc(t('onTime'))}</th><th>${esc(t('finesT'))}</th><th>${esc(t('turns'))}</th><th>${esc(t('outstanding'))}</th></tr></thead><tbody>${rows}</tbody></table></div>`; }
function privateMark() { const G = S.g; return t('privateMark').replace('{g}', G.g.name).replace('{who}', G.me?.display_name || S.profile?.full_name || '?').replace('{date}', stamp()); }
function printDoc(html) { $('print').innerHTML = html + `<p style="margin-top:18pt;font-size:9pt;border-top:1px solid #999;padding-top:6pt">${esc(privateMark())}</p>`; setTimeout(() => window.print(), 50); }
function minutesHtml(mt) { const G = S.g, att = G.att.filter(a => a.meeting_id === mt.id), host = mt.host_id && M(mt.host_id);
  const names = ok => att.filter(a => a.present === ok).map(a => M(a.member_id)?.display_name || '?').join(', ') || '—';
  return `<h1>${esc(t('minutes'))}: ${esc(G.g.name)}</h1><p>${esc(nice(mt.held_on))}${mt.location ? ' · ' + esc(mt.location) : ''}${host ? ' · ' + esc(t('host')) + ': ' + esc(host.display_name) : ''}</p>
  <p><b>${esc(t('present'))}:</b> ${esc(names(true))}<br><b>${esc(t('absent'))}:</b> ${esc(names(false))}</p>
  ${mt.agenda ? `<h2>${esc(t('agenda'))}</h2><div class="pre">${esc(mt.agenda)}</div>` : ''}${mt.notes ? `<h2>${esc(t('notes'))}</h2><div class="pre">${esc(mt.notes)}</div>` : ''}
  ${mt.decisions ? `<h2>${esc(t('decisions'))}</h2><div class="pre">${esc(mt.decisions)}</div>` : ''}
  ${(mt.actions || []).length ? `<h2>${esc(t('actionItems'))}</h2><table><tbody>${mt.actions.map(a => `<tr><td>${esc(a.task)}</td><td>${esc(a.who || '')}</td><td>${esc(a.by ? nice(a.by) : '')}</td></tr>`).join('')}</tbody></table>` : ''}
  <p>${esc(t('min_' + (mt.minutes_status || 'draft')))}${mt.signed_by ? ' · ' + esc(t('signedBy')) + ' ' + esc(byUser(mt.signed_by)?.display_name || '?') + ' · ' + esc(when(mt.signed_at)) : ''}${mt.adopted_at ? ' · ' + esc(t('min_adopted')) + ' ' + esc(when(mt.adopted_at)) : ''}</p>`; }
function statementHtml(m) { const G = S.g; const rows = [];
  for (const r of G.rounds) { const p = G.payments.find(x => x.round_id === r.id && x.member_id === m.id); if (p) rows.push([p.created_at, `${t('cycle')} ${r.cycle} · ${t('round')} ${r.idx + 1} · ${t(p.method)}${p.reference ? ' #' + p.reference : ''}`, -(p.amount + (p.token || 0) + p.fine), p.status === 'settled' ? t('paid') : t('waitOfficer')]);
    if (r.beneficiary_id === m.id && r.status === 'received') rows.push([r.received_at, `${t('cycle')} ${r.cycle} · ${t('round')} ${r.idx + 1} · ${t('pot')}${r.token_total ? ' + ' + t('tokenShort') : ''}`, r.payout_amount + (r.token_total || 0), t('received')]); }
  G.social.filter(s => s.member_id === m.id && s.status === 'settled').forEach(s => rows.push([s.created_at, t('socialBal') + (s.reason ? ' · ' + s.reason : ''), s.kind === 'in' ? -s.amount : s.amount, t('settled')]));
  G.loans.filter(l => l.member_id === m.id && ['disbursed', 'repaid'].includes(l.status)).forEach(l => rows.push([l.disbursed_at, t('loanList') + (l.purpose ? ' · ' + l.purpose : ''), l.principal, t(l.status)]));
  G.reps.filter(x => G.loans.some(l => l.id === x.loan_id && l.member_id === m.id) && x.status === 'settled').forEach(x => rows.push([x.created_at, t('repay'), -x.amount, t('settled')]));
  (G.fundPayouts || []).filter(f => f.member_id === m.id && f.status === 'received').forEach(f => rows.push([f.received_at, f.kind === 'savings' ? t('savBack') : t('earnShare'), f.amount, t('received')]));
  (G.savings || []).filter(x => x.member_id === m.id && x.status === 'settled').forEach(x => rows.push([x.settled_at || x.created_at, x.kind === 'deposit' ? t('saved') : t('withdrawn'), x.kind === 'deposit' ? -x.amount : x.amount, t('settled')]));
  rows.sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  const out = rows.reduce((s, r) => s + (r[2] < 0 ? -r[2] : 0), 0), inn = rows.reduce((s, r) => s + (r[2] > 0 ? r[2] : 0), 0);
  return { rows, html: `<h1>${esc(t('statementOf'))} ${esc(m.display_name)}</h1><p>${esc(G.g.name)} · ${esc(t('generated'))} ${esc(when(new Date().toISOString()))}</p><p class="mut small">${esc(privateMark())}</p>
  <table><thead><tr><th>${esc(t('date'))}</th><th></th><th>${esc(t('contributed'))}</th><th>${esc(t('received'))}</th><th></th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(nice(r[0]))}</td><td>${esc(r[1])}</td><td>${r[2] < 0 ? esc(fmt(-r[2])) : ''}</td><td>${r[2] > 0 ? esc(fmt(r[2])) : ''}</td><td>${esc(r[3])}</td></tr>`).join('')}</tbody>
  <tfoot><tr><th colspan="2">${esc(t('totals'))}</th><th>${esc(fmt(out))}</th><th>${esc(fmt(inn))}</th><th></th></tr></tfoot></table>` }; }
function reportHtml() { const G = S.g, st = stats();
  return `<h1>${esc(t('report'))}: ${esc(G.g.name)}</h1><p>${esc(t('cycle'))} ${G.g.cycle} · ${esc(fmt(G.g.amount))} · ${esc(t(G.g.freq))} · ${esc(t('generated'))} ${esc(when(new Date().toISOString()))}</p>
  <table><tbody><tr><th>${esc(t('collected'))}</th><td>${esc(fmt(st.collected))}</td></tr><tr><th>${esc(t('paidOut'))}</th><td>${esc(fmt(st.paidOut))}</td></tr><tr><th>${esc(t('finesT'))}</th><td>${esc(fmt(st.fines))}</td></tr><tr><th>${esc(t('fundBal'))}</th><td>${esc(fmt(G.fund))}</td></tr><tr><th>${esc(t('socialBal'))}</th><td>${esc(fmt(G.socialBal))}</td></tr><tr><th>${esc(t('onTimeRate'))}</th><td>${st.onTime}%</td></tr></tbody></table>
  <h2>${esc(t('perMember'))}</h2><table><thead><tr><th>${esc(t('name'))}</th><th>${esc(t('hands'))}</th><th>${esc(t('contributed'))}</th><th>${esc(t('onTime'))}</th><th>${esc(t('finesT'))}</th><th>${esc(t('turns'))}</th><th>${esc(t('outstanding'))}</th></tr></thead><tbody>${st.per.map(x => `<tr><td>${esc(x.m.display_name)}</td><td>${x.m.hands || 1}</td><td>${esc(fmt(x.paid))}</td><td>${x.count ? Math.round(x.onTime / x.count * 100) : 0}%</td><td>${esc(fmt(x.fines))}</td><td>${esc(fmt(x.turns))}</td><td>${esc(fmt(x.outstanding))}</td></tr>`).join('')}</tbody></table>
  <h2>${esc(t('ledger'))}</h2><table><tbody>${G.ledger.slice().reverse().map(e => `<tr><td>${esc(when(e.created_at))}</td><td>${esc(ledSentence(e))}</td></tr>`).join('')}</tbody></table>`; }

/* ───────────── history ───────────── */
function ledSentence(e) { const d = e.detail || {}, a = e.actor ? (byUser(e.actor)?.display_name || '?') : '⚙︎';
  const v = { ...d, a, amount: d.amount != null ? fmt(d.amount) : '', principal: d.principal != null ? fmt(d.principal) : '', bid: d.bid != null ? fmt(d.bid) : '', method: d.method ? t(d.method) : '', ref: d.reference ? ' #' + d.reference : '', role: d.role ? (d.title ? d.title + ' (' + t(d.role).toLowerCase() + ')' : t(d.role).toLowerCase()) : '', order: Array.isArray(d.order) ? d.order.join(' → ') : '', date: d.date ? nice(d.date) : '', why: d.reason ? ` (“${d.reason}”)` : '', key: d.key ? t('k_' + d.key) : '', value: d.key && d.value != null ? settingText(d.key, d.value) : '' };
  const tpl = (LED[lang] && LED[lang][e.action]) || LED.en[e.action] || e.action; return tpl.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? ''); }
function vLedger() { const G = S.g;
  return `<div class="card"><div class="sec"><h2>${esc(t('ledger'))}</h2><button class="ghost sm" data-a="copyledger">${esc(t('copyLedger'))}</button></div><p class="mut">${esc(t('ledgerHint'))}</p>
  ${G.ledger.map(e => `<div class="led"><time datetime="${esc(e.created_at)}">${esc(when(e.created_at))}</time><span>${esc(ledSentence(e))}</span></div>`).join('') || '<p class="mut">—</p>'}</div>`; }

/* ───────────── setup ───────────── */
function vSetup() { const G = S.g, g = G.g, locked = g.status !== 'forming';
  return `<div id="plan-card"></div><div id="pay-card"></div><div class="grid"><form id="f-gset" class="card stack"><h2>${esc(t('settings'))}</h2>${locked ? `<p class="mut m0">${esc(t('lockedHint'))}</p>` : ''}
   <fieldset class="bare" ${G.officer ? '' : 'disabled'}>${groupForm(g, locked)}</fieldset>${G.officer ? `<button class="pri" type="submit">${esc(t('save'))}</button>` : ''}</form>
  <div class="card stack"><h2>${esc(t('publicLink'))}</h2><p class="mut m0">${esc(t('publicHint'))}</p>
   <div class="acts"><button class="sun" data-a="copy" data-v="${esc(base() + '#view/' + g.share_token)}">${esc(t('copyLink'))}</button>${G.officer ? `<button class="ghost" data-a="resetlink">${esc(t('resetLink'))}</button>` : ''}</div>
   ${G.president && g.status === 'forming' && !G.rounds.length ? `<button class="ghost" data-a="delgroup">${esc(t('deleteGroup'))}</button>` : ''}</div>
  ${locked && G.me && G.me.status === 'active' ? `<form id="f-setting" class="card stack"><h2>${esc(t('changeRule'))}</h2><p class="mut m0">${esc(t('changeRuleHint'))}</p>
   <label>${esc(t('rule'))}<select id="st-k">${['loan_rate', 'loan_late_fine', 'loan_cap', 'late_fine', 'late_grace_days', 'absence_fine', 'vote_by_hands', 'bids_to_members'].map(k => `<option value="${k}">${esc(t('k_' + k))} (${esc(settingText(k, g[k]))})</option>`).join('')}</select></label>
   <label>${esc(t('newValue'))}<input id="st-v" type="number" inputmode="decimal" min="0" step="0.5" required></label>
   <label>${esc(t('days'))}<input id="st-n" type="number" min="1" max="14" value="3" required></label><button class="sun" type="submit">${esc(t('proposeVote'))}</button></form>` : ''}</div>`; }

/* ───────────── terms & privacy ───────────── */
const legalLinks = () => `<p class="mut small m0"><a href="#terms">${esc(t('termsT'))}</a> · <a href="#privacy">${esc(t('privacyT'))}</a></p>`;
function legalPage(name) { unsub(); setTabs(S.session ? `<a href="#home">←</a>` : ''); $('out').hidden = !S.session;
  const L = (T[lang].legal && T[lang].legal[name]) || T.en.legal[name];
  $('view').innerHTML = `<div class="card stack narrow doc"><h2>${esc(t(name === 'terms' ? 'termsT' : 'privacyT'))}</h2><p class="mut small m0">${esc(t('legalUpdated'))}</p>
   ${L.map(([h, x]) => `<div><h3>${esc(h)}</h3><p class="m0">${esc(x)}</p></div>`).join('')}
   <div class="acts"><a class="btn ghost" href="#${S.session ? 'home' : ''}">${esc(t('back'))}</a></div></div>`; }
function termsGate() { setTabs('');
  $('view').innerHTML = `<div class="card stack narrow"><h2>${esc(t('termsGateT'))}</h2><p class="m0">${esc(t('termsGate'))}</p>${legalLinks()}
   <div class="acts"><button class="pri" data-a="acceptterms">${esc(t('termsAccept'))}</button></div></div>`; }

/* ───────────── public read-only view ───────────── */
async function publicView(token) { setTabs(''); unsub(); $('out').hidden = !S.session;
  const { data, error } = await sb.rpc('nj_public_view', { p_token: token });
  if (error || !data) { $('view').innerHTML = `<div class="card"><p>${esc(error ? errText(error) : '—')}</p></div>`; return; }
  CUR = data.currency || 'XAF';
  const r = data.rounds || [], mem = data.members || [], cur = r.find(x => x.idx === data.current), mby = id => mem.find(m => m.id === id);
  const slots = r.length ? r.map(x => ({ name: mby(x.beneficiary)?.name || '', got: x.status === 'received', cur: cur && x.idx === cur.idx, n: x.idx + 1 })) : mem.flatMap(m => Array.from({ length: m.hands || 1 }, () => ({ name: m.name })));
  const ben = cur && mby(cur.beneficiary);
  const rowsNow = cur ? mem.map((m, i) => { const ok = cur.paid.includes(m.id), cl = cur.claimed.includes(m.id), late = today() > cur.due; return `<div class="row"><div class="av" style="background:${COLORS[i % 8]}">${esc(ini(m.name))}</div><div class="who"><b>${esc(m.name)}${cur.beneficiary === m.id ? ' ★' : ''}</b>${m.hands > 1 ? `<span class="mut">×${m.hands}</span>` : ''}</div><span class="chip ${ok ? 'ok' : cl ? 'due' : late ? 'bad' : 'due'}">${esc(ok ? t('paid') : cl ? t('waitOfficer') : late ? t('late') : t('due'))}</span></div>`; }).join('') : '';
  const sched = r.map(x => `<tr class="${x.idx === data.current ? 'now' : ''}"><td>${x.idx + 1}</td><td>${esc(nice(x.due))}</td><td><b>${esc(mby(x.beneficiary)?.name || '—')}</b></td><td>${x.paid.length}/${mem.length}</td><td>${x.status === 'received' ? `<span class="chip ok">${esc(t('payoutDone'))}</span>` : ''}</td></tr>`).join('');
  $('view').innerHTML = `<div class="sec"><h2 style="font-size:26px">${esc(data.name)}</h2><span class="chip neu">${esc(t('readOnly'))}</span></div>
  <div class="grid"><div class="card wheel">${wheelSvg(slots, (data.pot || 0) - (cur?.bid || 0), ben ? t('goesTo') + ' ' + first(ben.name) : cur ? t('biddingOpen') : '')}
   ${data.drawn_at ? `<p class="mut center">${esc(data.draw_method === 'agreed' ? t('agreed') : t('drawn'))} ${esc(when(data.drawn_at))}</p>` : ''}</div>
  <div class="card">${cur ? `<div class="mut">${esc(t('round'))} ${cur.idx + 1} ${esc(t('of'))} ${r.length} · ${esc(nice(cur.due))}</div>` : `<h2>${esc(t(data.status))}</h2>`}
   ${rowsNow}<p class="mut">${esc(t('fundBal'))}: ${esc(fmt(data.fund))} · ${esc(t('socialBal'))}: ${esc(fmt(data.social || 0))} · ${esc(t('updated'))}: ${esc(when(data.updated))}</p><a class="btn pri wfull" href="#home">${esc(t('signInToAct'))}</a></div></div>
  ${sched ? `<div class="card mt20 scroll"><table><tbody>${sched}</tbody></table></div>` : ''}`;
  clearTimeout(publicView.t); publicView.t = setTimeout(() => { if (route().name === 'view') publicView(token); }, 60000); }

/* ───────────── actions ───────────── */
async function rpc(fn, args, ok) {
  if (!navigator.onLine) { enqueue(fn, args); modal(''); toast(t('offlineSaved')); return true; }
  const { data, error } = await sb.rpc(fn, args);
  if (error) { if (isNetErr(error)) { enqueue(fn, args); modal(''); toast(t('offlineSaved')); return true; } toast(errText(error)); return undefined; }
  if (ok) toast(ok); modal(''); await refresh(); return data ?? true; }
function ask(msg, label, fn, withReason) { modal(`<p class="m0" style="font-weight:600">${esc(msg)}</p>${withReason ? `<label>${esc(t('reason'))}<textarea id="ask-r" rows="2" maxlength="300" required></textarea></label>` : ''}<div class="acts"><button class="pri" data-a="askyes">${esc(label)}</button><button class="ghost" data-a="close">${esc(t('cancel'))}</button></div>`); ask.fn = fn; }
const methodSel = (id = 'pm-m', cover = false) => `<select id="${id}">${['momo', 'om', 'cash', 'bank', 'other', ...(cover ? ['guarantor', 'deposit'] : [])].map(k => `<option value="${k}">${esc(t(k))}</option>`).join('')}</select>`;
const memberSel = (id, sel) => `<select id="${id}">${S.g.active.map(m => `<option value="${esc(m.id)}"${m.id === sel ? ' selected' : ''}>${esc(m.display_name)}</option>`).join('')}</select>`;
const btns = (submit) => `<div class="acts"><button class="pri" type="submit">${esc(submit)}</button><button class="ghost" type="button" data-a="close">${esc(t('cancel'))}</button></div>`;

const A = {
  inscsv() { const d = A._ins; if (!d) return; const curs = [...new Set(d.months.flatMap(m => Object.keys(m.money || {})))];
    download('njangi-insights.csv', toCsv([['month', 'signups', 'new_njangis', 'active_njangis', 'active_members', 'payments', 'on_time_pct', ...curs.map(c => 'money_' + c)],
      ...d.months.map(m => [m.month, m.signups, m.groups_new, m.active_groups, m.active_members, m.payments, m.on_time_pct ?? '', ...curs.map(c => (m.money || {})[c] || 0)])])); },
  close() { modal(''); }, ovclose(el, ev) { if (ev.target === el) modal(''); },
  askyes() { const r = $('ask-r'); if (r && r.value.trim().length < 3) { toast(errText({ message: 'reason_needed' })); return; } const f = ask.fn; ask.fn = null; f && f(r ? r.value.trim() : null); },
  authmode() { S.authMode = S.authMode === 'phone' ? 'email' : 'phone'; S.sentTo = null; signIn(); },
  sendwa() { sendCode('whatsapp'); },
  push() { enablePush(); },
  signoutothers() { ask(t('signOutOthersQ'), t('signOutOthers'), async () => {
    const { error } = await sb.auth.signOut({ scope: 'others' }); if (error) return toast(errText(error));
    await sb.rpc('nj_forget_other_devices', { p_keep: deviceId() }); ls.set('nj.devAck', new Date().toISOString()); toast(t('signedOutOthers')); go(); }); },
  devok() { ls.set('nj.devAck', new Date().toISOString()); go(); },
  async rmpin() { ls.del(lockKey()); toast('✓'); profileForm(); },
  async forgotpin() { ls.del(lockKey()); registerDevice.done = false; await sb.auth.signOut({ scope: 'local' }); $('lock')?.remove(); location.hash = 'home'; },
  newgroup() { modal(`<form id="f-newg" class="stack"><h2>${esc(t('create'))}</h2>${groupForm()}${btns(t('createBtn'))}</form>`, true); },
  copy(el) { copy(el.dataset.v); },
  copyledger() { copy(S.g.ledger.slice().reverse().map(e => when(e.created_at) + '  ' + ledSentence(e)).join('\n')); },
  invitephone() { modal(`<form id="f-inv" class="stack"><h3>${esc(t('addByPhone'))}</h3><p class="mut m0">${esc(t('addByPhoneHint'))}</p><label>${esc(t('name'))}<input id="i-name" required maxlength="60"></label><label>${esc(t('wa'))}<input id="i-phone" type="tel" inputmode="tel" required placeholder="677 12 34 56"></label>${btns(t('save'))}</form>`); },
  acceptrules() { rpc('nj_accept_rules', { g: S.gid }); },
  setguar() { rpc('nj_set_guarantor', { g: S.gid, p_guarantor: $('pick-g').value }); },
  guar(el) { rpc('nj_guarantor_respond', { p_member: el.dataset.id, p_ok: el.dataset.ok === '1' }); },
  mstatus(el) { const go2 = () => rpc('nj_set_member_status', { p_member: el.dataset.id, p_status: el.dataset.s }); el.dataset.s === 'removed' ? ask(t('confirmDel'), t('remove'), go2) : go2(); },
  post(el) { const m = M(el.dataset.id), roles = S.g.president ? ['member', 'treasurer', 'secretary', 'auditor', 'vice_president', 'president'] : ['member', 'treasurer', 'secretary', 'auditor'];
    modal(`<form id="f-post" class="stack" data-id="${esc(m.id)}"><h3>${esc(t('changePost'))} · ${esc(m.display_name)}</h3><label>${esc(t('post'))}<select id="po-r">${roles.map(r => `<option value="${r}"${m.role === r ? ' selected' : ''}>${esc(t(r))}</option>`).join('')}</select></label><label>${esc(t('customTitle'))}<input id="po-t" maxlength="40" value="${esc(m.post_title || '')}" placeholder="${esc(t('customTitlePh'))}"></label><p class="mut m0">${esc(t('postPowers'))}</p>${btns(t('save'))}</form>`); },
  propose(el) { const m = M(el.dataset.id);
    modal(`<form id="f-propose" class="stack" data-id="${esc(m.id)}"><h3>${esc(t('proposePost'))} · ${esc(m.display_name)}</h3><label>${esc(t('post'))}<select id="pp-r">${['member', 'treasurer', 'secretary', 'auditor', 'vice_president', 'president'].map(r => `<option value="${r}"${m.role === r ? ' selected' : ''}>${esc(t(r))}</option>`).join('')}</select></label><label>${esc(t('customTitle'))}<input id="pp-t" maxlength="40" value="${esc(m.post_title || '')}" placeholder="${esc(t('customTitlePh'))}"></label><label>${esc(t('days'))}<input id="pp-n" type="number" min="1" max="14" value="3" required></label><p class="mut m0">${esc(t('postPowers'))}</p>${btns(t('send'))}</form>`); },
  deposit(el) { rpc('nj_mark_deposit', { p_member: el.dataset.id, p_paid: true }); },
  async track(el) { const { data } = await sb.rpc('nj_reliability', { p_user: el.dataset.id }); const m = S.g.members.find(x => x.user_id === el.dataset.id);
    modal(`<h3>${esc(t('track'))} · ${esc(m?.display_name)}</h3>${data ? `<div class="two"><div><div class="big">${data.payments ? Math.round(data.on_time / data.payments * 100) : 0}%</div><span class="mut">${esc(t('onTime'))} (${data.on_time}/${data.payments} ${esc(t('payments'))})</span></div><div><div class="big">${data.missed}</div><span class="mut">${esc(t('missed'))}</span></div><div><div class="big">${data.cycles_completed}</div><span class="mut">${esc(t('cyclesDone'))}</span></div><div><div class="big">${data.loans_repaid}</div><span class="mut">${esc(t('loansRepaid'))}</span></div></div>` : `<p class="mut">${esc(t('hidden'))}</p>`}<button class="ghost" data-a="close">OK</button>`); },
  statement(el) { const m = M(el.dataset.id), s = statementHtml(m); A._st = { m, s };
    modal(`<div class="doc">${s.html}</div><div class="acts"><button class="pri" data-a="printst">${esc(t('print'))}</button><button class="ghost" data-a="csvst">${esc(t('csv'))}</button><button class="ghost" data-a="close">OK</button></div>`, true); },
  printst() { printDoc(A._st.s.html); },
  csvst() { const { m, s } = A._st; download(`statement-${m.display_name.replace(/\W+/g, '-')}.csv`, toCsv([[t('date'), '', t('contributed'), t('received'), ''], ...s.rows.map(r => [String(r[0] || '').slice(0, 10), r[1], r[2] < 0 ? -r[2] : '', r[2] > 0 ? r[2] : '', r[3]])])); },
  report() { printDoc(reportHtml()); },
  csv() { const st = stats(); download(`njangi-${S.g.g.name.replace(/\W+/g, '-')}.csv`, toCsv([[t('name'), t('hands'), t('contributed'), t('onTime') + ' %', t('finesT'), t('turns'), t('socialBal'), t('outstanding')], ...st.per.map(x => [x.m.display_name, x.m.hands || 1, x.paid, x.count ? Math.round(x.onTime / x.count * 100) : 0, x.fines, x.turns, x.social, x.outstanding])])); },
  draw() { ask(t('drawConfirm'), t('drawRandom'), async () => { if (await rpc('nj_draw', { g: S.gid })) confetti(); }); },
  agreed() { A._order = S.g.active.flatMap(m => Array.from({ length: m.hands || 1 }, () => m.id)); A.renderAgreed(); },
  renderAgreed() { modal(`<h3>${esc(t('drawAgreed'))}</h3><p class="mut m0">${esc(t('agreedHint'))}</p>${A._order.map((id, i) => `<div class="row"><b style="width:28px">${i + 1}</b><span class="who">${esc(M(id).display_name)}</span><div class="acts"><button class="ghost sm" data-a="mv" data-i="${i}" data-d="-1" ${i ? '' : 'disabled'} aria-label="up">↑</button><button class="ghost sm" data-a="mv" data-i="${i}" data-d="1" ${i < A._order.length - 1 ? '' : 'disabled'} aria-label="down">↓</button></div></div>`).join('')}<div class="acts"><button class="pri" data-a="agreedgo">${esc(t('save'))}</button><button class="ghost" data-a="close">${esc(t('cancel'))}</button></div>`); },
  mv(el) { const i = +el.dataset.i, j = i + +el.dataset.d, o = A._order; [o[i], o[j]] = [o[j], o[i]]; A.renderAgreed(); },
  agreedgo() { ask(t('drawConfirm'), t('drawAgreed'), () => rpc('nj_draw', { g: S.gid, p_agreed_order: A._order })); },
  pay(el) { const m = M(el.dataset.id), isMe = S.g.me && S.g.me.id === m.id;
    const tk = S.g.curRound.beneficiary_id === m.id ? 0 : S.g.token;
    modal(`<form id="f-pay" class="stack" data-id="${esc(m.id)}"><h3>${esc(m.display_name)} · ${esc(fmt(S.g.g.amount * (m.hands || 1) + tk))}</h3>${tk ? `<p class="mut m0">${esc(fmt(S.g.g.amount * (m.hands || 1)))} + ${esc(fmt(tk))} ${esc(t('tokenShort'))}</p>` : ''}
    ${isMe && S.g.pay && S.g.pay.effective === 'platform' ? `<div class="note stack"><label>${esc(t('payPhone'))}<input id="mm-phone" type="tel" inputmode="tel" value="${esc(m.phone || '')}"></label><button type="button" class="sun" data-a="paynow" data-id="${esc(m.id)}">${esc(t('payNow'))}</button></div>` : ''}
    ${isMe ? `<p class="note small m0">${esc(t('payOnlyTreasurer'))}</p>` : ''}<label>${esc(t('method'))}${methodSel('pm-m', !isMe)}</label><label>${esc(t('ref'))}<input id="pm-ref" maxlength="60" autocomplete="off"></label><label>${esc(t('proof'))}<input id="pm-file" type="file" accept="image/*"></label><label>${esc(t('note'))}<input id="pm-note" maxlength="300"></label>${btns(t('send'))}</form>`); },
  async paynow(el) { const phone = $('mm-phone').value.trim(); if (!phone) return;
    const pid = await (async () => { const { data, error } = await sb.rpc('nj_pay', { p_round: S.g.curRound.id, p_member: el.dataset.id, p_method: 'momo', p_reference: null, p_proof: null, p_note: null }); if (error) { toast(errText(error)); return null; } return data; })();
    if (!pid) return; const { error } = await sb.functions.invoke('nj-payment-start', { body: { payment_id: pid, phone } });
    modal(''); toast(error ? errText({ message: 'payments_off' }) : t('payPrompt')); refresh(); },
  confirmpay(el) { rpc('nj_confirm_payment', { p_payment: el.dataset.id }); },
  disputepay(el) { ask(t('reasonDispute'), t('dispute'), r => rpc('nj_dispute_payment', { p_payment: el.dataset.id, p_reason: r }), true); },
  voidpay(el) { ask(t('reasonVoid'), t('void'), r => rpc('nj_void_payment', { p_payment: el.dataset.id, p_reason: r }), true); },
  async proof(el, ev) { ev.preventDefault(); const { data, error } = await sb.storage.from('nj-proofs').createSignedUrl(el.dataset.id, 300); if (error) return toast(error.message); window.open(data.signedUrl, '_blank', 'noopener'); },
  recpayout(el) { const r = S.g.curRound, ben = M(r.beneficiary_id), go2 = reason => rpc('nj_record_payout', { p_round: el.dataset.id, p_reason: reason || null });
    el.dataset.all === '1' ? ask(`${t('recordPayout')} ${ben.display_name}?`, t('yes'), () => go2()) : ask(t('unpaidReason'), t('yes'), go2, true); },
  apppayout(el) { rpc('nj_approve_payout', { p_round: el.dataset.id }); },
  async recvpayout(el) { if (await rpc('nj_confirm_received', { p_round: el.dataset.id })) confetti(); },
  closebid(el) { ask(t('closeBid') + '?', t('yes'), () => rpc('nj_close_bidding', { p_round: el.dataset.id })); },
  newcycle() { ask(t('newCycle') + '?', t('yes'), () => rpc('nj_new_cycle', { g: S.gid })); },
  resetlink() { ask(t('resetLink') + '?', t('yes'), () => rpc('nj_rotate_share_token', { g: S.gid })); },
  delgroup() { ask(t('confirmDel'), t('deleteGroup'), async () => { const { error } = await sb.rpc('nj_delete_group', { g: S.gid }); if (error) return toast(errText(error)); modal(''); S.gid = null; location.hash = 'home'; }); },
  soccontrib() { const me = S.g.me; modal(`<form id="f-soc" class="stack"><h3>${esc(t('contribute'))}</h3><label>${esc(t('forWhom'))}${S.g.officer ? memberSel('sc-m', me.id) : `<input disabled value="${esc(me.display_name)}"><input type="hidden" id="sc-m" value="${esc(me.id)}">`}</label><label>${esc(t('principal'))}<input id="sc-a" type="number" inputmode="numeric" min="1" required value="${esc(S.g.g.social_amount || '')}"></label><label>${esc(t('method'))}${methodSel('sc-meth')}</label><label>${esc(t('ref'))}<input id="sc-r" maxlength="60"></label>${btns(t('send'))}</form>`); },
  socconfirm(el) { rpc('nj_social_confirm', { p_id: el.dataset.id }); },
  socrequest() { modal(`<form id="f-socr" class="stack"><h3>${esc(t('requestSupport'))}</h3><label>${esc(t('forWhom'))}${memberSel('sr-m', S.g.me.id)}</label><label>${esc(t('principal'))}<input id="sr-a" type="number" inputmode="numeric" min="1" required></label><label>${esc(t('reason'))}<input id="sr-r" maxlength="300" required></label>${btns(t('send'))}</form>`); },
  socdecide(el) { rpc('nj_social_decide', { p_id: el.dataset.id, p_approve: el.dataset.ok === '1' }); },
  socrecv(el) { rpc('nj_social_received', { p_id: el.dataset.id }); },
  newvote() { modal(`<form id="f-vote" class="stack"><h3>${esc(t('newVote'))}</h3><label>${esc(t('question'))}<input id="v-q" maxlength="300" required></label><label>${esc(t('details'))}<textarea id="v-d" rows="3" maxlength="2000"></textarea></label><label>${esc(t('days'))}<input id="v-n" type="number" min="1" max="14" value="3" required></label>
   <label class="chk"><input type="checkbox" id="v-23">${esc(t('twoThirds'))}</label><p class="mut small m0">${esc(t('twoThirdsHint'))}</p>${meetPick()}${btns(t('send'))}</form>`); },
  vote(el) { rpc('nj_vote_cast', { p_vote: el.dataset.id, p_choice: el.dataset.c === '1' }); },
  planmeeting() { const nh = nextHost(); modal(`<form id="f-plan" class="stack"><h3>${esc(t('planMeeting'))}</h3><label>${esc(t('date'))}<input id="mp-d" type="date" required value="${today()}"></label><label>${esc(t('host'))} <span class="mut">(${esc(t('nextHost'))}: ${esc(nh?.display_name || '—')})</span>${memberSel('mp-h', nh?.id)}</label><label>${esc(t('location'))}<input id="mp-l" maxlength="120"></label><label>${esc(t('agenda'))}<textarea id="mp-a" rows="3" maxlength="2000"></textarea></label>${btns(t('save'))}</form>`); },
  holdmeeting(el) { modal(`<form id="f-hold" class="stack" data-id="${esc(el.dataset.id)}"><h3>${esc(t('holdMeeting'))}</h3><div><b class="small">${esc(t('present'))}</b>${S.g.active.map(m => `<label class="chk"><input type="checkbox" name="pr" value="${esc(m.id)}" checked>${esc(m.display_name)}</label>`).join('')}</div><label>${esc(t('notes'))}<textarea id="mh-n" rows="4" maxlength="4000"></textarea></label>${btns(t('save'))}</form>`); },
  finepaid(el) { rpc('nj_absence_fine_paid', { p_meeting: el.dataset.m, p_member: el.dataset.id }); },
  askloan() { const G = S.g, g = G.g, opts = G.active.filter(m => m.id !== G.me.id).map(m => `<option value="${esc(m.id)}">${esc(m.display_name)}</option>`).join('');
    const paid = g.savings_enabled ? myBal(G.me.id) : G.payments.filter(p => p.member_id === G.me.id && p.status === 'settled').reduce((s, p) => s + p.amount, 0), max = g.loan_cap > 0 ? Math.min(G.fund, Math.floor(g.loan_cap * paid)) : G.fund;
    modal(`<form id="f-loan" class="stack"><h3>${esc(t('askLoan'))}</h3>
    <div class="note small">${esc(t('loanTerms').replace('{rate}', g.loan_rate + '% ' + perWord()).replace('{late}', g.loan_late_fine ? fmt(g.loan_late_fine) : '—'))}</div>
    <p class="mut m0">${esc(t('fundBal'))}: ${esc(fmt(G.fund))}${g.loan_cap > 0 ? ` · ${esc(t('yourLimit'))}: ${esc(fmt(Math.max(0, max)))}` : ''}</p>
    <label>${esc(t('principal'))}<input id="ln-p" type="number" inputmode="numeric" min="1" ${max > 0 ? `max="${max}"` : ''} required></label><label>${esc(t('dueBy'))}<input id="ln-d" type="date" min="${addDays(today(), 1)}" required></label><label>${esc(t('purpose'))}<input id="ln-w" maxlength="200"></label>
    <label>${esc(t('guarantor'))}${g.loan_guarantor ? ' *' : ''}<select id="ln-g" ${g.loan_guarantor ? 'required' : ''}><option value="">—</option>${opts}</select></label>${g.loan_guarantor ? `<p class="mut m0 small">${esc(t('loanGuarHint'))}</p>` : ''}${btns(t('send'))}</form>`); },
  loandecide(el) { rpc('nj_loan_decide', { p_loan: el.dataset.id, p_approve: el.dataset.ok === '1' }); },
  loandisb(el) { rpc('nj_loan_disburse', { p_loan: el.dataset.id }); },
  loanack(el) { rpc('nj_loan_ack', { p_loan: el.dataset.id }); },
  loanrepay(el) { modal(`<form id="f-rep" class="stack" data-id="${esc(el.dataset.id)}"><h3>${esc(t('repay'))}</h3>${el.dataset.owed ? `<p class="mut m0">${esc(t('stillOwed'))}: <b>${esc(fmt(+el.dataset.owed))}</b></p>` : ''}<label>${esc(t('principal'))}<input id="rp-a" type="number" inputmode="numeric" min="1" required></label><label>${esc(t('method'))}${methodSel()}</label><label>${esc(t('ref'))}<input id="pm-ref" maxlength="60"></label>${btns(t('send'))}</form>`); },
  repconfirm(el) { rpc('nj_loan_repay_confirm', { p_rep: el.dataset.id }); },
  async acceptterms() { const { error } = await sb.rpc('nj_accept_terms'); if (error) return toast(errText(error)); await loadProfile(); go(); },
  loanguar(el) { const go2 = () => rpc('nj_loan_guarantor_respond', { p_loan: el.dataset.id, p_ok: el.dataset.ok === '1' }); el.dataset.ok === '1' ? ask(t('loanGConfirm'), t('accept'), go2) : go2(); },
  sharegot(el) { rpc('nj_fund_payout_received', { p_id: el.dataset.id }); },
  shareout() { modal(`<form id="f-share" class="stack"><h3>${esc(t('shareOut'))}</h3><p class="mut m0">${esc(t('shareOutHint'))}</p><p class="m0">${esc(t('fundBal'))}: <b>${esc(fmt(S.g.fund))}</b></p>
    <label>${esc(t('principal'))}<input id="so-a" type="number" inputmode="numeric" min="1" max="${esc(S.g.fund)}" required value="${esc(S.g.fund)}"></label>
    <label>${esc(t('shareBasis'))}<select id="so-b"><option value="hands">${esc(t('basis_hands'))}</option><option value="contributions">${esc(t('basis_contributions'))}</option></select></label>
    <label>${esc(t('days'))}<input id="so-n" type="number" min="1" max="14" value="3" required></label>${btns(t('proposeVote'))}</form>`); },
  replace(el) { const m = M(el.dataset.id); modal(`<form id="f-replace" class="stack" data-id="${esc(m.id)}"><h3>${esc(t('replace'))} · ${esc(m.display_name)}</h3><p class="mut m0">${esc(t('replaceHint'))}</p>
    <label>${esc(t('newMember'))}<input id="rp-n" required maxlength="60"></label><label>${esc(t('wa'))}<input id="rp-p" type="tel" inputmode="tel" required placeholder="677 12 34 56"></label>
    <label>${esc(t('days'))}<input id="rp-d" type="number" min="1" max="14" value="3" required></label>${btns(t('proposeVote'))}</form>`); },
  postpone(el) { const r = S.g.rounds.find(x => x.id === el.dataset.id), nxt = S.g.cur.find(x => x.idx === r.idx + 1);
    modal(`<form id="f-postpone" class="stack" data-id="${esc(r.id)}"><h3>${esc(t('postponeBtn'))} · ${esc(t('round'))} ${r.idx + 1}</h3><p class="mut m0">${esc(t('postponeHint').replace('{date}', nice(r.due_date)))}</p>
    <label>${esc(t('newDate'))}<input id="pp-d" type="date" required min="${esc(addDays(r.due_date, 1))}" max="${esc(addDays(r.due_date, 90))}" value="${esc(addDays(r.due_date, 7))}"></label>
    ${nxt ? `<label class="inl"><input id="pp-all" type="checkbox"> ${esc(t('shiftAll'))}</label><p class="mut small m0">${esc(t('shiftAllHint').replace('{date}', nice(nxt.due_date)))}</p>` : ''}
    <label>${esc(t('reason'))}<input id="pp-r" required minlength="3" maxlength="300"></label>
    <label>${esc(t('days'))}<input id="pp-n" type="number" min="1" max="14" value="2" required></label>${btns(t('proposeVote'))}</form>`); },
  reshuffle() { modal(`<form id="f-reshuffle" class="stack"><h3>${esc(t('reshuffleBtn'))}</h3><p class="mut m0">${esc(t('reshuffleHint'))}</p>
    <label>${esc(t('reason'))}<input id="rs-r" maxlength="300"></label>
    <label>${esc(t('days'))}<input id="rs-n" type="number" min="1" max="14" value="3" required></label>${btns(t('proposeVote'))}</form>`); },
  leave(el) { const m = M(el.dataset.id), isMe = S.g.me.id === m.id;
    modal(`<form id="f-leave" class="stack" data-id="${esc(m.id)}"><h3>${esc(isMe ? t('leaveBtn') : t('leaveFor'))} · ${esc(m.display_name)}</h3>
    <p class="m0">${esc(t('leaveHint').replace('{amount}', fmt(paidThisCycle(m.id))))}</p><p class="mut small m0">${esc(t('leaveRules'))}</p>
    <label>${esc(t('reason'))}<input id="lv-r" maxlength="300"></label>
    <label>${esc(t('days'))}<input id="lv-n" type="number" min="1" max="14" value="3" required></label>${btns(t('proposeVote'))}</form>`); },
  swap(el) { const m = M(el.dataset.id); modal(`<form id="f-swap" class="stack" data-id="${esc(m.id)}"><h3>${esc(t('swapTurn'))} · ${esc(m.display_name)}</h3><p class="mut m0">${esc(t('swapHint').replace('{name}', m.display_name))}</p>
    <label>${esc(t('days'))}<input id="sw-d" type="number" min="1" max="14" value="3" required></label>${btns(t('proposeVote'))}</form>`); },
  minutes(el) { const mt = S.g.meetings.find(x => x.id === el.dataset.id); const lines = (mt.actions || []).map(a => [a.task, a.who || '', a.by || ''].join(' | ')).join('\n');
    modal(`<form id="f-minutes" class="stack" data-id="${esc(mt.id)}"><h3>${esc(t('writeMinutes'))} · ${esc(nice(mt.held_on))}</h3>
    <label>${esc(t('notes'))}<textarea id="mn-n" rows="5" maxlength="4000">${esc(mt.notes || '')}</textarea></label>
    <label>${esc(t('decisions'))}<textarea id="mn-d" rows="4" maxlength="4000">${esc(mt.decisions || '')}</textarea></label>
    <label>${esc(t('actionItems'))}<textarea id="mn-a" rows="4" placeholder="${esc(t('actionsPh'))}">${esc(lines)}</textarea></label><p class="mut m0 small">${esc(t('actionsHint'))}</p>${btns(t('save'))}</form>`, true); },
  minsign(el) { ask(t('signConfirm'), t('signMinutes'), () => rpc('nj_minutes_sign', { p_meeting: el.dataset.id })); },
  minapprove(el) { rpc('nj_minutes_approve', { p_meeting: el.dataset.id }); },
  savenow() { const G = S.g, me = G.me; modal(`<form id="f-save" class="stack"><h3>${esc(t('saveBtn'))}</h3><label>${esc(t('forWhom'))}${G.officer ? memberSel('sv-m', me.id) : `<input disabled value="${esc(me.display_name)}"><input type="hidden" id="sv-m" value="${esc(me.id)}">`}</label>
    <label>${esc(t('principal'))}<input id="sv-a" type="number" inputmode="numeric" min="1" required></label><label>${esc(t('method'))}${methodSel('sv-meth')}</label><label>${esc(t('ref'))}<input id="sv-r" maxlength="60"></label>${btns(t('send'))}</form>`); },
  withdraw() { const bal = myBal(S.g.me.id); modal(`<form id="f-wd" class="stack"><h3>${esc(t('withdrawBtn'))}</h3><p class="mut m0">${esc(t('withdrawHint'))}</p><p class="m0">${esc(t('mySavings'))}: <b>${esc(fmt(bal))}</b></p>
    <label>${esc(t('principal'))}<input id="wd-a" type="number" inputmode="numeric" min="1" max="${esc(bal)}" required></label><label>${esc(t('reason'))}<input id="wd-r" maxlength="300"></label>
    <label>${esc(t('days'))}<input id="wd-d" type="number" min="1" max="14" value="3" required></label>${btns(t('proposeVote'))}</form>`); },
  savconfirm(el) { rpc('nj_savings_confirm', { p_id: el.dataset.id }); },
  async savshare() { const { data, error } = await sb.rpc('nj_savings_preview', { g: S.gid }); if (error) return toast(errText(error)); const d = data || {};
    modal(`<form id="f-savshare" class="stack"><h3>${esc(t('savShare'))}</h3><p class="mut m0">${esc(t('savShareHint'))}</p>
    ${d.loans_out ? `<div class="note warn small">${esc(errText({ message: 'loans_out' }))}</div>` : ''}
    <div class="kpis small"><div><div class="mut small">${esc(t('allSavings'))}</div><b>${esc(fmt(d.savings || 0))}</b></div><div><div class="mut small">${esc(t('earnedForGroup'))}</div><b>${esc(fmt(d.profit || 0))}</b></div></div>
    <table><thead><tr><th>${esc(t('name'))}</th><th>${esc(t('savBack'))}</th><th>${esc(t('earnShare'))}</th></tr></thead><tbody>${(d.members || []).map(x => `<tr><td>${esc(M(x.member_id)?.display_name || '?')}</td><td>${esc(fmt(x.balance))}</td><td>${esc(fmt(x.share))}</td></tr>`).join('')}</tbody></table>
    <label>${esc(t('days'))}<input id="ss-d" type="number" min="1" max="14" value="3" required></label>${btns(t('proposeVote'))}</form>`, true); },
  minprint(el) { printDoc(minutesHtml(S.g.meetings.find(x => x.id === el.dataset.id))); }
};
const ONCE = new Set(['savconfirm', 'loanguar', 'sharegot', 'minapprove', 'acceptterms', 'confirmpay', 'apppayout', 'recvpayout', 'socconfirm', 'socdecide', 'socrecv', 'vote', 'finepaid', 'loandecide', 'loandisb', 'loanack', 'repconfirm', 'acceptrules', 'guar', 'deposit', 'role', 'setguar']);
Object.assign(A, {
  bnsheet(el) { const it = (setBnav.items || []).find(x => x.key === el.dataset.k); if (!it || !S.g) return; const base = '#g/' + S.g.g.id + '/';
    const icon = { savings: 'money', social: 'members', fund: 'money', dash: 'round', meetings: 'members', ledger: 'ledger', setup: 'setup' };
    modal(`<div class="stack"><h3 class="m0">${esc(it.label)}</h3><div class="bsheet">${it.sheet.map(k => `<a href="${esc(base + k)}" data-a="close" class="${S.tab === k ? 'on' : ''}">${bnIc(icon[k] || 'more')}<span>${esc(t(k))}</span></a>`).join('')}</div>
      <div class="acts"><button class="ghost" type="button" data-a="close">${esc(t('cancel'))}</button></div></div>`); },
  adgo(el) { sb.rpc('nj_ad_event', { p_ad: el.dataset.id, p_place: el.dataset.place, p_click: true }); },
  adplay(el) { const id = el.dataset.yt; if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return; sb.rpc('nj_ad_play', { p_ad: el.dataset.id, p_place: el.dataset.place });
    const f = document.createElement('iframe'); f.className = 'advid'; f.title = el.getAttribute('aria-label') || 'Video';
    f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&playsinline=1&rel=0&modestbranding=1';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin'; el.replaceWith(f); },
  adnew() { adForm(); },
  async pricedel(el) { if (!confirm(t('payPriceDelAsk').replace('{cur}', el.dataset.cur))) return; const { error } = await sb.rpc('nj_admin_price_set', { p_currency: el.dataset.cur, p_monthly: null, p_yearly: null }); if (error) return toast(errText(error)); adminPay(); },
  async planfree(el) { const on = el.dataset.free !== 'true'; if (!confirm(t(on ? 'payFreeAsk' : 'payUnfreeAsk').replace('{name}', el.dataset.name))) return;
    const { error } = await sb.rpc('nj_admin_group_plan', { g: el.dataset.id, p: { free: on } }); if (error) return toast(errText(error)); adminPay(); },
  adedit(el) { adForm((S.adminAds || []).find(x => x.id === el.dataset.id)); },
  async addel(el) { const ad = (S.adminAds || []).find(x => x.id === el.dataset.id); if (!ad || !confirm(t('adDeleteAsk').replace('{title}', ad.title))) return;
    const { error } = await sb.rpc('nj_admin_ad_delete', { p_id: ad.id }); if (error) return toast(errText(error));
    const files = [ad.image_path, ad.video_path].filter(Boolean); if (files.length) sb.storage.from('nj-ads').remove(files); adminAds(); } });
document.addEventListener('click', ev => { const el = ev.target.closest('[data-a]'); if (!el) return; const f = A[el.dataset.a]; if (!f) return; if (el.dataset.a !== 'ovclose' && el.tagName !== 'A') ev.preventDefault();
  if (ONCE.has(el.dataset.a)) { if (el.disabled) return; el.disabled = true; setTimeout(() => { el.disabled = false; }, 4000); } f(el, ev); });
document.addEventListener('change', ev => { const tg = ev.target.closest('[data-toggle]'); if (tg) { const box = $(tg.dataset.toggle); if (box) box.hidden = !tg.checked; }
  const h = ev.target.closest('[data-hands]'); if (h) rpc('nj_set_hands', { p_member: h.dataset.hands, p_hands: +h.value }); });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && $('modal').innerHTML) modal(''); });

const FORMS = {
  'f-send'() { sendCode(); }, 'f-verify': verify,
  async 'f-unlock'() { const v = $('u-pin').value.trim(); if (await sha(S.session.user.id + ':' + v) === ls.get(lockKey(), null)) $('lock').remove(); else { toast(t('wrongPin')); $('u-pin').value = ''; } },
  async 'pin-card'() { const o = $('mp-old'), n = $('mp-new').value.trim(); const { error } = await rawRpc('nj_pin_set', { p_old: o ? o.value.trim() : null, p_new: n }); if (error) return toast(errText(error)); toast(t('pinSaved')); pinCard(); },
  async 'f-pin'() { const v = $('pin-new').value.trim(); if (!/^\d{4,6}$/.test(v)) return toast(t('pin')); ls.set(lockKey(), await sha(S.session.user.id + ':' + v)); toast(t('pinSet')); profileForm(); },
  async 'f-prof'() { const { error } = await sb.rpc('nj_save_profile', { p_name: $('p-name').value.trim(), p_phone: $('p-phone').value.trim(), p_share: $('p-share').checked, p_email: $('p-email').checked, p_push: $('p-push').checked }); if (error) return toast(errText(error)); sb.rpc('nj_set_lang', { p_lang: lang }); if ($('p-terms')) await sb.rpc('nj_accept_terms'); await loadProfile(); location.hash = 'home'; go(); },
  async 'f-join'() { const c = $('j-code').value.trim(); if (!c) return; const { data, error } = await sb.rpc('nj_join', { p_code: c }); if (error) return toast(errText(error)); location.hash = 'g/' + data + '/members'; },
  async 'f-newg'() { const { data, error } = await sb.rpc('nj_create_group', { p: readGroup() }); if (error) return toast(errText(error)); modal(''); location.hash = 'g/' + data + '/round'; },
  'f-gset'() { rpc('nj_update_group', { g: S.gid, p: readGroup() }, '✓'); },
  'f-post'(f) { const r = $('po-r').value, go2 = () => rpc('nj_set_role', { p_member: f.dataset.id, p_role: r, p_title: $('po-t').value }); r === 'president' ? ask(t('makePresidentConfirm'), t('yes'), go2) : go2(); },
  async 'f-propose'(f) { if (await rpc('nj_propose_post', { p_member: f.dataset.id, p_role: $('pp-r').value, p_title: $('pp-t').value, p_days: +$('pp-n').value })) location.hash = 'g/' + S.gid + '/votes'; },
  'f-save'() { rpc('nj_save', { g: S.gid, p_member: $('sv-m').value, p_amount: +$('sv-a').value, p_method: $('sv-meth').value, p_reference: $('sv-r').value }); },
  async 'f-wd'() { if (await rpc('nj_request_withdrawal', { g: S.gid, p_amount: +$('wd-a').value, p_reason: $('wd-r').value, p_days: +$('wd-d').value })) location.hash = 'g/' + S.gid + '/votes'; },
  async 'f-savshare'() { if (await rpc('nj_propose_savings_shareout', { g: S.gid, p_days: +$('ss-d').value })) location.hash = 'g/' + S.gid + '/votes'; },
  async 'f-setting'() { if (await rpc('nj_propose_setting', { g: S.gid, p_key: $('st-k').value, p_value: +$('st-v').value, p_days: +$('st-n').value })) location.hash = 'g/' + S.gid + '/votes'; },
  async 'f-share'() { if (await rpc('nj_propose_share_out', { g: S.gid, p_amount: +$('so-a').value, p_basis: $('so-b').value, p_days: +$('so-n').value })) location.hash = 'g/' + S.gid + '/votes'; },
  async 'f-replace'(f) { if (await rpc('nj_propose_replacement', { p_member: f.dataset.id, p_name: $('rp-n').value.trim(), p_phone: $('rp-p').value.trim(), p_days: +$('rp-d').value })) location.hash = 'g/' + S.gid + '/votes'; },
  async 'f-postpone'(f) { if (await rpc('nj_propose_postpone', { p_round: f.dataset.id, p_new_date: $('pp-d').value, p_shift_rest: !!$('pp-all')?.checked, p_reason: $('pp-r').value.trim(), p_days: +$('pp-n').value })) location.hash = 'g/' + S.gid + '/votes'; },
  async 'f-reshuffle'() { if (await rpc('nj_propose_reshuffle', { g: S.gid, p_reason: $('rs-r').value.trim(), p_days: +$('rs-n').value })) location.hash = 'g/' + S.gid + '/votes'; },
  async 'f-leave'(f) { if (await rpc('nj_request_leave', { p_member: f.dataset.id, p_reason: $('lv-r').value.trim(), p_days: +$('lv-n').value })) location.hash = 'g/' + S.gid + '/votes'; },
  async 'f-link'() {
    if (S.linkPhone) { const { error } = await sb.auth.verifyOtp({ phone: S.linkPhone, token: $('lk-code').value.trim(), type: 'phone_change' });
      if (error) return toast(errText(error)); S.linkPhone = null; const { data } = await sb.auth.getSession(); S.session = data.session; toast(t('linkDone')); return profileForm(); }
    await pubSettings(); const p = '+' + phoneNo($('lk-phone').value);
    if (p.length < 9) return toast(t('badPhone'));
    if (!waCountryOk(p)) return toast(t('waCountries'));
    const { error } = await sb.auth.updateUser({ phone: p });
    if (error) return toast(/already|exists|registered/i.test(error.message || '') ? t('linkTaken') : errText(error));
    S.linkPhone = p; toast(t('codeSentWa')); profileForm(); },
  linkcancel() { S.linkPhone = null; profileForm(); },
  async 'f-gplan'(f) { const G = S.g, p = G && G.plan; if (!p) return;
    const months = +(f.querySelector('input[name=pl-m]:checked') || {}).value || 1, method = (f.querySelector('input[name=pl-w]:checked') || {}).value || 'card';
    const phone = $('pl-ph') ? $('pl-ph').value : ''; if (method === 'momo' && !/^(\+?237)?\s*6[\d\s]{8,12}$/.test(phone.trim())) return toast(t('planBadPhone'));
    const btn = f.querySelector('button[type=submit]'); btn.disabled = true; toast(t('planOpening'));
    const { data, error } = await sb.functions.invoke('nj-sub-pay', { body: { action: 'start', group_id: G.g.id, months, method, phone } }); btn.disabled = false;
    if (data && data.url) { location.href = data.url; return; }
    let code = data && data.error; if (!code && error && error.context) { try { code = (await error.context.json()).error; } catch (e) { } }
    toast(errText({ message: code || 'provider_error' })); },
  async 'f-adm-contrib'() { const { error } = await sb.rpc('nj_admin_contrib_set', { p_on: $('ac-on').checked });
    if (error) return toast(errText(error)); toast(t('saved')); adminContrib(); },
  async 'f-paymode'(f) { const m = (f.querySelector('input[name=pmode]:checked') || {}).value; if (!m) return;
    const { error } = await sb.rpc('nj_set_pay_mode', { g: S.gid, p_mode: m }); if (error) return toast(errText(error)); toast(t('saved')); loadPayMode(); },
  async 'f-adm-pay'() { const v = id => $(id).value.trim();
    const { error } = await sb.rpc('nj_admin_pay_set', { p: { enabled: $('ap-on').checked, trial_days: +v('ap-tr'), grace_days: +v('ap-gr'), free_members: +v('ap-fm') } });
    if (error) return toast(errText(error)); S.pub = null; toast(t('saved')); adminPay(); },
  async 'f-adm-price'() { const cur = $('pp-c').value.trim().toUpperCase(), mo = parseInt($('pp-m').value, 10), yr = parseInt($('pp-y').value, 10) || null;
    if (!/^[A-Z]{3}$/.test(cur) || !(mo > 0)) return toast(t('payPriceBad'));
    const { error } = await sb.rpc('nj_admin_price_set', { p_currency: cur, p_monthly: mo, p_yearly: yr }); if (error) return toast(errText(error)); toast(t('saved')); adminPay(); },
  async 'f-adm-ads'() { let { error } = await sb.rpc('nj_admin_set', { p_key: 'ads_enabled', p_value: $('ad-on').checked }); if (error) return toast(errText(error));
    ({ error } = await sb.rpc('nj_admin_set', { p_key: 'video_uploads', p_value: $('ad-vu').checked })); if (error) return toast(errText(error)); S.pub = null; toast(t('saved')); adminAds(); },
  async 'f-ad'(f) { const link = $('ad-li').value.trim(); if (link && !/^https:\/\/\S+$/.test(link)) return toast(t('adBadLink'));
    const video = $('ad-vi').value.trim(); if (video && !ytId(video)) return toast(t('adBadVideo'));
    const places = [...document.querySelectorAll('input[name=ad-pl]:checked')].map(x => x.value); if (!places.length) return toast(t('adPickPlace'));
    const p = { id: f.dataset.id || null, sponsor: $('ad-sp').value, title: $('ad-ti').value, body: $('ad-bo').value, link_url: link, link_label: $('ad-ll').value,
      video_url: video, places, starts_on: $('ad-st').value, ends_on: $('ad-en').value, active: $('ad-ac').checked };
    const vfile = $('ad-vf') && $('ad-vf').files[0], old = (S.adminAds || []).find(x => x.id === f.dataset.id) || {};
    if (vfile && video) return toast(t('adOneVideo'));
    if (vfile && (vfile.type !== 'video/mp4' || vfile.size > 5242880)) return toast(t('adVideoTooBig'));
    const file = $('ad-im').files[0], btn = f.querySelector('button[type=submit]'); btn.disabled = true;
    if (vfile) { const vp = 'ads/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + '.mp4';
      const vu = await sb.storage.from('nj-ads').upload(vp, vfile, { contentType: 'video/mp4', upsert: false }); if (vu.error) { btn.disabled = false; return toast(errText(vu.error)); } p.video_path = vp; }
    else if (video || ($('ad-vfx') && $('ad-vfx').checked)) p.video_path = '';
    const dropVideo = old.video_path && p.video_path !== undefined && p.video_path !== old.video_path ? old.video_path : null;
    if (file) { if (file.size > 1048576) { btn.disabled = false; return toast(t('adTooBig')); }
      const path = 'ads/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + '.' + (file.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
      const up = await sb.storage.from('nj-ads').upload(path, file, { contentType: file.type, upsert: false }); if (up.error) { btn.disabled = false; return toast(up.error.message); } p.image_path = path; }
    else if ($('ad-imx') && $('ad-imx').checked) p.image_path = '';
    const { error } = await sb.rpc('nj_admin_ad_save', { p }); btn.disabled = false; if (error) return toast(errText(error));
    if (dropVideo) sb.storage.from('nj-ads').remove([dropVideo]); modal(''); toast(t('saved')); adminAds(); },
  async 'f-adm-wa'() { const mode = document.querySelector('input[name=ad-cm]:checked').value;
    const codes = [...new Set($('ad-codes').value.split(/[^0-9]+/).filter(Boolean))];
    if (mode === 'list' && !codes.length) return toast(t('adminCodesNeeded'));
    const a = await rpc('nj_admin_set', { p_key: 'wa_signin', p_value: $('ad-wa').checked });
    if (!a) return; const b = await rpc('nj_admin_set', { p_key: 'wa_countries', p_value: mode === 'all' ? 'all' : codes });
    if (b) { toast(t('adminSaved')); adminPage(); } },
  async 'f-swap'(f) { if (await rpc('nj_propose_swap', { p_other: f.dataset.id, p_days: +$('sw-d').value })) location.hash = 'g/' + S.gid + '/votes'; },
  'f-minutes'(f) { const actions = $('mn-a').value.split('\n').map(l => l.split('|').map(x => x.trim())).filter(x => x[0]).slice(0, 30).map(([task, who, by]) => ({ task: task.slice(0, 200), who: (who || '').slice(0, 60), by: /^\d{4}-\d{2}-\d{2}$/.test(by || '') ? by : '' }));
    rpc('nj_minutes_save', { p_meeting: f.dataset.id, p_notes: $('mn-n').value, p_decisions: $('mn-d').value, p_actions: actions }, '✓'); },
  'f-inv'() { rpc('nj_invite', { g: S.gid, p_name: $('i-name').value.trim(), p_phone: $('i-phone').value.trim() }); },
  async 'f-pay'(f) { const btn = f.querySelector('[type=submit]'); btn.disabled = true; let path = null; const file = $('pm-file').files[0];
    if (file) { if (!navigator.onLine) { btn.disabled = false; return toast(t('offlineSaved')); } path = S.gid + '/' + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)) + '.' + ((file.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')); const up = await sb.storage.from('nj-proofs').upload(path, file, { contentType: file.type }); if (up.error) { btn.disabled = false; return toast(up.error.message); } }
    await rpc('nj_pay', { p_round: S.g.curRound.id, p_member: f.dataset.id, p_method: $('pm-m').value, p_reference: $('pm-ref').value, p_proof: path, p_note: $('pm-note').value }); btn.disabled = false; },
  'f-bid'() { rpc('nj_bid', { p_round: S.g.curRound.id, p_amount: +$('b-amt').value }); },
  'f-soc'() { rpc('nj_social_contribute', { g: S.gid, p_member: $('sc-m').value, p_amount: +$('sc-a').value, p_method: $('sc-meth').value, p_reference: $('sc-r').value }); },
  'f-socr'() { rpc('nj_social_request', { g: S.gid, p_member: $('sr-m').value, p_amount: +$('sr-a').value, p_reason: $('sr-r').value }); },
  async 'f-vote'() { const mt = $('v-mt') && $('v-mt').checked ? $('v-mt').value : null;
    const id = await rpc('nj_vote_create', { g: S.gid, p_question: $('v-q').value, p_details: $('v-d').value, p_days: +$('v-n').value, p_two_thirds: $('v-23').checked });
    if (id && id !== true && mt) rpc('nj_vote_link_meeting', { p_vote: id, p_meeting: mt }); },
  'f-plan'() { rpc('nj_plan_meeting', { g: S.gid, p_date: $('mp-d').value, p_host: $('mp-h').value || null, p_location: $('mp-l').value, p_agenda: $('mp-a').value }); },
  'f-hold'(f) { rpc('nj_hold_meeting', { p_meeting: f.dataset.id, p_notes: $('mh-n').value, p_present: [...f.querySelectorAll('[name=pr]:checked')].map(x => x.value) }); },
  'f-loan'() { rpc('nj_loan_request', { g: S.gid, p_principal: +$('ln-p').value, p_due: $('ln-d').value, p_purpose: $('ln-w').value, p_guarantor: $('ln-g').value || null }); },
  'f-rep'(f) { rpc('nj_loan_repay', { p_loan: f.dataset.id, p_amount: +$('rp-a').value, p_method: $('pm-m').value, p_reference: $('pm-ref').value }); }
};
document.addEventListener('submit', ev => { ev.preventDefault(); const f = ev.target; if (f.classList.contains('f-bring')) { const v = f.querySelector('[name=item]').value.trim(); if (v) rpc('nj_meeting_bring', { p_meeting: f.dataset.id, p_item: v }); return; } const h = FORMS[f.id]; h && h(f); });
$('lang').addEventListener('click', () => { lang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]; ls.set('nj.lang', lang); if (S.session && S.profile) sb.rpc('nj_set_lang', { p_lang: lang }); if (S.g && route().name === 'group') { chrome(); renderGroup(); } else go(); });
$('out').addEventListener('click', async () => { registerDevice.done = false; await sb.auth.signOut({ scope: 'local' }); S.profile = null; S.gid = null; location.hash = 'home'; });

/* ───────────── boot ───────────── */
sb.auth.onAuthStateChange(async (ev, session) => { if (ev === 'INITIAL_SESSION') return; const changed = (S.session?.user?.id) !== (session?.user?.id); S.session = session; if (changed) { await loadProfile(); S.sentTo = null; go(); } });
let booted = false;
const bootTimer = setTimeout(() => { if (booted) return; booted = true; try { const k = Object.keys(localStorage).find(x => /^sb-.*-auth-token$/.test(x)); const v = k && JSON.parse(localStorage.getItem(k)); if (v && v.user) { S.session = v; S.offline = true; S.profile = ls.get('nj.profile', null); } } catch (e) {} go(); toast(t('slowNet')); }, 8000);
sb.auth.getSession().then(async ({ data }) => { S.session = data.session; setTimeout(planReturn, 1500);
  const sp = S.session && ls.get('nj.profile', null);
  if (sp && sp.id === S.session.user.id) { S.profile = sp; clearTimeout(bootTimer); if (!booted) { booted = true; go(); } loadProfile().then(() => { if (!S.profile) go(); }); flushQueue(); return; }
  await loadProfile(); clearTimeout(bootTimer); if (booted) { go(); return; } booted = true; go(); flushQueue(); }).catch(() => { clearTimeout(bootTimer); if (!booted) { booted = true; go(); } });
try { if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
})();
