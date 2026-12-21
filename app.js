// HuKi Club: клиентское приложение (вход, клиент, заведение, владелец сети)
var SB_URL = 'https://jttlkgxecnxcloguumng.supabase.co';
var SB_KEY = 'sb_publishable_pD5bQuly52mMOnQ2u7k6qA_OQ65VgA_';
var authStore = {
  _s: function () { try { return localStorage.getItem('huki_keep') === '0' ? sessionStorage : localStorage; } catch (e) { return window.localStorage; } },
  getItem: function (k) { return this._s().getItem(k); },
  setItem: function (k, v) { this._s().setItem(k, v); },
  removeItem: function (k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) {} }
};
function togglePass(b) { var i = document.getElementById('f_pass'); if (!i) return; var show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.textContent = show ? '🙈' : '👁'; }
function setKeep() { var c = document.getElementById('f_keep'); try { localStorage.setItem('huki_keep', c && !c.checked ? '0' : '1'); } catch (e) {} }
var sb = supabase.createClient(SB_URL, SB_KEY, { auth: { storage: authStore } });

var S = { lang: 'ru', user: null, profile: null, myVenues: [], tab: 'home', authMode: 'login', regRole: 'client',
  data: {}, scan: null, venueId: null, lastPurchase: null, qrArmed: false };
try { S.lang = localStorage.getItem('huki_lang') || (navigator.language || '').slice(0, 2) === 'hy' ? 'hy' : 'ru'; var sl = localStorage.getItem('huki_lang'); if (sl) S.lang = sl; } catch (e) {}

var app = document.getElementById('app');
function t(k, p) { var s = (I18N[S.lang] && I18N[S.lang][k]); if (s === undefined) s = I18N.ru[k]; if (s === undefined) return k;
  if (typeof s === 'string' && p) Object.keys(p).forEach(function (x) { s = s.split('{' + x + '}').join(p[x]); }); return s; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function fmt(n) { return String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0'); }
function dt(s) { var d = new Date(s); return d.toLocaleDateString(S.lang === 'hy' ? 'hy-AM' : 'ru-RU') + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
function digits(p) { return String(p || '').replace(/\D/g, ''); }
function loginEmail(p) { return digits(p) + '@users.huki.invalid'; }
function val(id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; }

function toast(msg, bad) {
  var d = document.createElement('div'); d.className = 'toast' + (bad ? ' bad' : ''); d.textContent = msg; document.body.appendChild(d);
  setTimeout(function () { d.remove(); }, 3500);
}
function errText(e) {
  var m = (e && e.message) || String(e);
  var map = { 'not enough available points': t('not_enough'), 'gift unavailable': t('out_of_stock'), 'return period is over': t('refund_late'),
    'client not found': t('client_not_found'), 'venue not active': t('pending_venue'), 'venue paused': t('venue_paused_msg'), 'purchase refunded': t('error') };
  return map[m] || m;
}
function confetti() {
  var c = document.createElement('div'); c.className = 'confetti'; var em = ['🎁', '✨', '🎉', '⭐', '💜'];
  for (var i = 0; i < 24; i++) { var s = document.createElement('i'); s.textContent = em[i % em.length]; s.style.left = Math.random() * 100 + '%';
    s.style.animationDelay = Math.random() * 0.6 + 's'; c.appendChild(s); }
  document.body.appendChild(c); setTimeout(function () { c.remove(); }, 3200);
}
function setLang(l) { S.lang = l; try { localStorage.setItem('huki_lang', l); } catch (e) {} render(); }
var deferredInstall = null, notifUnread = 0, notifList = [];
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; if (S.user) render(); });
async function installApp() { if (!deferredInstall) return; deferredInstall.prompt(); try { await deferredInstall.userChoice; } catch (e) {} deferredInstall = null; render(); }
function topbar() {
  var bell = S.user ? '<button class="bell" onclick="go(\'notif\')">🔔' + (notifUnread ? '<i>' + notifUnread + '</i>' : '') + '</button> ' : '';
  return '<div class="top"><div class="logo" onclick="goHome()" style="cursor:pointer">HuKi Club</div><div class="lang">' + bell +
    '<button class="bell" onclick="go(\'help\')">❓</button> <button class="' + (S.lang === 'ru' ? 'on' : '') + '" onclick="setLang(\'ru\')">RU</button> ' +
    '<button class="' + (S.lang === 'hy' ? 'on' : '') + '" onclick="setLang(\'hy\')">ՀԱՅ</button></div></div>' +
    (deferredInstall && S.user ? '<button class="btn sm mint" onclick="installApp()">📲 ' + t('install') + '</button>' : '');
}

// ---------- запуск и вход ----------
async function init() {
  var r = await sb.auth.getSession(); S.user = r.data.session ? r.data.session.user : null;
  if (!S.user) { try { var c = JSON.parse(localStorage.getItem('huki_cred') || 'null'); if (c) { var rr = await sb.auth.signInWithPassword({ email: c.e, password: c.p }); if (!rr.error) S.user = rr.data.user; } } catch (e) {} }
  if (S.user) await loadProfile();
  startPolling();
  render();
  sb.auth.onAuthStateChange(function (ev, session) {
    if (ev === 'SIGNED_OUT') { S.user = null; S.profile = null; render(); }
  });
}
async function loadProfile() {
  var p = await sb.from('profiles').select('*').eq('id', S.user.id).single();
  S.profile = p.data;
  var v = await sb.from('venue_staff').select('role, venues(*)').eq('user_id', S.user.id);
  S.myVenues = (v.data || []).map(function (x) { return Object.assign({}, x.venues, { myRole: x.role }); }).filter(function (x) { return x.id; });
  if (S.myVenues.length && !S.venueId) S.venueId = S.myVenues[0].id;
  S.tab = S.profile && S.profile.role === 'owner' ? 'o_venues' : (S.myVenues.length ? 'cash' : 'home');
  if (S.profile && S.profile.role === 'venue_staff' && !S.myVenues.length) S.tab = 'reg';
  if (S.profile && S.profile.role === 'client') S.tab = 'home';
}
async function doLogin() {
  var ph = val('f_phone'), pe = document.getElementById('f_pass');
  if (digits(ph).length < 8) return toast(t('bad_phone'), true);
  if (!pe) {
    var k = await sb.rpc('phone_kind', { p_phone: ph });
    if (k.error) return toast(t('failed'), true);
    if (!k.data) return toast(t('no_such_phone'), true);
    if (k.data === 'staff') { S.loginKind = 'staff'; S.loginPhone = ph; return render(); }
    try { var c = JSON.parse(localStorage.getItem('huki_cred') || 'null'); if (c && c.e === loginEmail(ph)) { var rr = await sb.auth.signInWithPassword({ email: c.e, password: c.p }); if (!rr.error) { S.user = rr.data.user; await loadProfile(); return render(); } } } catch (e) {}
    S.loginKind = 'code'; S.loginPhone = ph; S.codeSent = false; S.noTg = false; return render();
  }
  var pw = pe.value; setKeep();
  var r = await sb.auth.signInWithPassword({ email: loginEmail(ph), password: pw });
  if (r.error) return toast(t('bad_login'), true);
  S.user = r.data.user; await loadProfile(); render();
}
function genSecret() { var a = new Uint8Array(18); crypto.getRandomValues(a); return Array.from(a).map(function (x) { return x.toString(16).padStart(2, '0'); }).join(''); }
async function doRegister() {
  var ph = val('f_phone'), nm = val('f_name'), isOwner = S.regRole === 'owner';
  var pw = isOwner ? document.getElementById('f_pass').value : genSecret();
  if (!nm) return toast(t('name'), true);
  if (digits(ph).length < 8) return toast(t('bad_phone'), true);
  if (pw.length < 8) return toast(t('weak_password'), true);
  var res = await fetch(SB_URL + '/functions/v1/signup', { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'apikey': SB_KEY },
    body: JSON.stringify({ phone: '+' + digits(ph), password: pw, name: nm, role: isOwner ? 'venue_staff' : 'client', language: S.lang }) });
  var j = await res.json().catch(function () { return {}; });
  if (!res.ok) return toast(t(j.error || 'failed'), true);
  setKeep();
  var r = await sb.auth.signInWithPassword({ email: loginEmail(ph), password: pw });
  if (r.error) return toast(t('failed'), true);
  if (!isOwner) { try { localStorage.setItem('huki_cred', JSON.stringify({ e: loginEmail(ph), p: pw })); } catch (e) {} }
  S.user = r.data.user;
  var a0 = val('f_addr0'); if (a0 && !isOwner) { await sb.rpc('set_my_address', { p_address: a0 }); }
  await loadProfile(); render();
}
async function logout() { S.loginKind = null; await sb.auth.signOut(); S.user = null; S.profile = null; S.myVenues = []; S.data = {}; stopScan(); render(); }

async function callLoginCode(body) {
  var res = await fetch(SB_URL + '/functions/v1/login-code', { method: 'POST', headers: { 'Content-Type': 'application/json', 'apikey': SB_KEY }, body: JSON.stringify(body) });
  var j = await res.json().catch(function () { return {}; }); j._ok = res.ok; return j;
}
async function sendCode() {
  var j = await callLoginCode({ action: 'send', phone: S.loginPhone });
  if (j.error === 'no_telegram') { S.noTg = true; S.botName = j.bot; return render(); }
  if (!j._ok) return toast(t('code_err_' + j.error) !== 'code_err_' + j.error ? t('code_err_' + j.error) : t('failed'), true);
  S.noTg = false; S.codeSent = true; toast(t('code_sent')); render();
}
async function verifyCode() {
  var c = val('f_code'); if (c.length < 6) return toast(t('code_err_bad_code'), true);
  var j = await callLoginCode({ action: 'verify', phone: S.loginPhone, code: c });
  if (!j._ok) return toast(t('code_err_' + j.error) !== 'code_err_' + j.error ? t('code_err_' + j.error) : t('failed'), true);
  var r = await sb.auth.signInWithPassword({ email: j.email, password: j.password });
  if (r.error) return toast(t('failed'), true);
  try { localStorage.setItem('huki_cred', JSON.stringify({ e: j.email, p: j.password })); } catch (e) {}
  S.loginKind = null; S.user = r.data.user; await loadProfile(); render();
}
function resetScreen() {
  var h = topbar() + '<div class="center"><h1>' + t('app') + '</h1></div><div class="card pop"><h3>' + t('reset_title') + '</h3><p class="mute">' + t('reset_info') + '</p>' +
    '<label>' + t('phone') + '</label><input id="r_phone" type="tel" inputmode="tel" value="' + esc(S.loginPhone || '') + '">' +
    '<label>' + t('reset_code') + '</label><input id="r_code" inputmode="numeric" maxlength="8" autocomplete="one-time-code">' +
    '<label>' + t('reset_newpass') + '</label><div style="position:relative"><input id="f_pass" type="password" autocomplete="new-password" placeholder="' + t('pass_hint') + '" style="padding-right:48px"><button type="button" onclick="togglePass(this)" aria-label="show/hide" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none;border:0;font-size:22px;cursor:pointer;width:auto;padding:6px 10px;box-shadow:none">👁</button></div>' +
    '<button class="btn" onclick="doReset()">' + t('reset_do') + '</button>' +
    '<p class="center"><a href="#" onclick="S.loginKind=\'staff\';render();return false" style="color:var(--violet);font-weight:800">← ' + t('back') + '</a></p></div>';
  return h;
}
async function doReset() {
  var ph = val('r_phone'), code = val('r_code'), pw = document.getElementById('f_pass').value;
  if (digits(ph).length < 8) return toast(t('bad_phone'), true);
  if (!digits(code)) return toast(t('reset_code'), true);
  if (pw.length < 8) return toast(t('weak_password'), true);
  var res = await fetch(SB_URL + '/functions/v1/reset-password', { method: 'POST', headers: { 'Content-Type': 'application/json', 'apikey': SB_KEY }, body: JSON.stringify({ phone: '+' + digits(ph), code: code, password: pw }) });
  var j = await res.json().catch(function () { return {}; });
  if (!res.ok) return toast(t('reset_err_' + (j.error || 'failed')) || t('failed'), true);
  setKeep();
  var r = await sb.auth.signInWithPassword({ email: loginEmail(ph), password: pw });
  if (r.error) { S.loginKind = 'staff'; S.loginPhone = ph; toast(t('reset_done')); return render(); }
  S.user = r.data.user; await loadProfile(); toast(t('reset_done')); render();
}
async function makeReset() {
  var ph = val('rs_phone');
  if (digits(ph).length < 8) return toast(t('bad_phone'), true);
  var r = await sb.rpc('make_reset_code', { p_phone: '+' + digits(ph) });
  if (r.error) return toast(t('reset_err_not_staff'), true);
  S.resetCode = r.data; S.resetFor = ph; render();
}
function resetCard() {
  var h = '<div class="card"><h3>' + t('reset_owner_title') + '</h3><p class="mute">' + t('reset_owner_hint') + '</p><label>' + t('phone') + '</label><input id="rs_phone" type="tel" inputmode="tel" placeholder="+374 ..."><button class="btn" onclick="makeReset()">' + t('reset_make') + '</button>';
  if (S.resetCode) h += '<p class="center" style="font-size:28px;font-weight:900;letter-spacing:4px">' + esc(S.resetCode) + '</p><p class="mute center">' + esc(S.resetFor || '') + ' · ' + t('reset_valid') + '</p>';
  return h + '</div>';
}

function codeScreen() {
  var h = topbar() + '<div class="center"><h1>' + t('app') + '</h1></div><div class="card pop"><h3>' + t('new_device_title') + '</h3><p class="mute">' + esc(S.loginPhone || '') + '</p>';
  if (S.noTg) h += '<p>' + t('tg_link_needed') + '</p><a class="btn" href="https://t.me/' + esc(S.botName || '') + '?start=login">✈️ ' + t('tg_open_bot') + '</a><button class="btn alt" onclick="sendCode()">' + t('code_get') + '</button>';
  else if (!S.codeSent) h += '<p class="mute">' + t('code_info') + '</p><button class="btn" onclick="sendCode()">' + t('code_get') + '</button>';
  else h += '<label>' + t('code_label') + '</label><input id="f_code" inputmode="numeric" maxlength="6" autocomplete="one-time-code"><button class="btn" onclick="verifyCode()">' + t('login') + '</button><button class="btn alt" onclick="sendCode()">' + t('code_again') + '</button>';
  h += '<p class="center"><a href="#" onclick="S.loginKind=null;render();return false" style="color:var(--violet);font-weight:800">← ' + t('back') + '</a></p></div>';
  return h;
}
function authScreen() {
  if (S.authMode !== 'register' && S.loginKind === 'code') return codeScreen();
  if (S.authMode !== 'register' && S.loginKind === 'reset') return resetScreen();
  var reg = S.authMode === 'register', own = S.regRole === 'owner';
  var h = topbar() + '<div class="center"><h1>' + t('app') + '</h1><p class="mute">' + t('tagline') + '</p></div><div class="card pop">';
  if (reg) h += '<div class="seg"><button class="' + (!own ? 'on' : '') + '" onclick="S.regRole=\'client\';render()">' + t('iam_client') + '</button>' +
    '<button class="' + (own ? 'on' : '') + '" onclick="S.regRole=\'owner\';render()">' + t('iam_owner') + '</button></div>' +
    '<label>' + t('name') + '</label><input id="f_name" autocomplete="name">';
  if (reg && !own) h += '<label>' + t('address') + ' (' + t('optional') + ')</label><textarea id="f_addr0" rows="2" maxlength="300" placeholder="' + t('address_hint') + '"></textarea>';
  h += '<label>' + t('phone') + '</label><input id="f_phone" type="tel" inputmode="tel" placeholder="+374 ..." autocomplete="username" value="' + esc(!reg && S.loginKind === 'staff' ? S.loginPhone || '' : '') + '">';
  if (reg ? own : S.loginKind === 'staff') h += '<label>' + t('password') + '</label><div style="position:relative"><input id="f_pass" type="password" autocomplete="' + (reg ? 'new-password' : 'current-password') + '" placeholder="' + (reg ? t('pass_hint') : '') + '" style="padding-right:48px"><button type="button" onclick="togglePass(this)" aria-label="show/hide" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none;border:0;font-size:22px;cursor:pointer;width:auto;padding:6px 10px;box-shadow:none">👁</button></div>'
    + '<label style="display:flex;gap:8px;align-items:center;margin-top:10px"><input id="f_keep" type="checkbox" checked style="width:auto"> ' + t('remember_me') + '</label>';
  h += '<button class="btn" onclick="' + (reg ? 'doRegister()' : 'doLogin()') + '">' + (reg ? t('register') : (S.loginKind === 'staff' ? t('login') : t('next'))) + '</button>';
  if (reg && !own) h += '<p class="mute center">' + t('client_hint') + '</p>';
  if (!reg && S.loginKind === 'staff') h += '<p class="center"><a href="#" onclick="S.loginKind=\'reset\';render();return false" style="color:var(--violet);font-weight:800">' + t('forgot_pass') + '</a></p>';
  if (!reg) h += '<p class="mute center">' + t('login_hint') + '</p>';
  h += '<p class="center"><a href="#" onclick="S.loginKind=null;S.authMode=\'' + (reg ? 'login' : 'register') + '\';render();return false" style="color:var(--violet);font-weight:800">' +
    (reg ? t('have_acc') : t('no_acc')) + '</a></p></div>';
  return h;
}

// ---------- общие вещи ----------
function tabsBar(list) {
  return '<div class="tabs"><div class="in">' + list.map(function (x) {
    var lk = I18N[S.lang]['tab_' + x[1]] ? 'tab_' + x[1] : x[1];
    return '<button class="' + (S.tab === x[0] ? 'on' : '') + '" onclick="go(\'' + x[0] + '\')"><span>' + x[2] + '</span><b class="tl">' + t(lk) + '</b></button>';
  }).join('') + '</div></div>';
}
function goHome() { stopScan(); if (S.user && S.profile) { S.tab = homeTab(); } else { S.loginKind = null; S.authMode = 'login'; } render(); window.scrollTo(0, 0); }
function go(tab) { S.tab = tab; stopScan(); render(); }
function header(extra) {
  return topbar() + '<div class="top"><div' + (S.profile && S.profile.role === 'client' && !S.myVenues.length ? ' onclick="go(\'prof\')" style="cursor:pointer"' : '') + '><b>' + esc((S.profile && S.profile.display_name) || '') + '</b><div class="mute">' + esc(S.profile ? S.profile.phone || '' : '') + '</div></div>' +
    '<button class="btn sm alt" onclick="logout()">' + t('logout') + '</button></div>' + (extra || '');
}

// ---------- уведомления ----------
var pollTimer = null, lastNotifId = 0;
function notifText(n) {
  var d = n.data || {}, k = n.kind;
  if (k === 'purchase') return t('n_purchase', { venue: d.venue, amount: fmt(d.amount) }) + ' ' + (d.points > 0 ? t('pts_earned', { n: fmt(d.points) }) : d.discount > 0 ? t('disc_got', { n: fmt(d.discount) }) : '');
  if (k === 'gift_status') return t('n_gift_status', { title: d.title, status: t('order_' + d.status) });
  if (k === 'venue_status') return t('n_venue_status', { name: d.name, status: t('st_' + d.status) });
  return t('n_' + k, { venue: d.venue, amount: fmt(d.amount), title: d.title });
}
async function loadNotifs() {
  if (!S.user) return;
  var r = await sb.from('notifications').select('*').order('id', { ascending: false }).limit(40);
  if (r.error) return;
  var fresh = (r.data || []).filter(function (n) { return n.id > lastNotifId && !n.read; });
  if (lastNotifId && fresh.length) { toast('🔔 ' + notifText(fresh[0])); }
  if (r.data && r.data.length) lastNotifId = Math.max(lastNotifId, r.data[0].id);
  notifList = r.data || []; var before = notifUnread; notifUnread = notifList.filter(function (n) { return !n.read; }).length;
  if (before !== notifUnread && S.tab !== 'notif' && !document.getElementById('modal') && !S.scan) {
    var bell = document.querySelector('.bell'); if (bell) bell.innerHTML = '🔔' + (notifUnread ? '<i>' + notifUnread + '</i>' : '');
    if (fresh.length && S.profile && S.profile.role === 'client' && (S.tab === 'home' || S.tab === 'hist')) { S.data = {}; render(); }
  }
}
function startPolling() { if (pollTimer) return; loadNotifs(); pollTimer = setInterval(loadNotifs, 30000); syncPush(); armPushAsk(); }
// как у всех приложений: системный запрос разрешения на уведомления при первом нажатии после входа
var pushArmed = false;
function armPushAsk() {
  if (pushArmed || !pushSupported() || Notification.permission !== 'default') return;
  pushArmed = true;
  document.addEventListener('click', function () { if (Notification.permission === 'default') Notification.requestPermission().then(function (p) { if (p === 'granted') syncPush(); }); }, { once: true });
}
function pushSupported() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
function b64ToBytes(s) { var p = '='.repeat((4 - s.length % 4) % 4), b = (s + p).replace(/-/g, '+').replace(/_/g, '/'), r = atob(b), o = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; }
async function syncPush() {
  if (!pushSupported() || Notification.permission !== 'granted' || !S.user) return;
  try {
    var reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    if (!sub) { var k = await sb.rpc('vapid_public_key'); if (k.error || !k.data) return; sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(k.data) }); }
    var j = sub.toJSON(); await sb.rpc('save_push_sub', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
  } catch (e) {}
}
async function enablePush() {
  if (!pushSupported()) return toast(t('push_unsupported'), true);
  var perm = await Notification.requestPermission();
  if (perm !== 'granted') { toast(t('push_denied'), true); return render(); }
  await syncPush(); toast(t('push_enabled')); render();
}
function pushCard() {
  if (!pushSupported()) return '<div class="card"><p class="mute">' + t('push_unsupported') + '</p></div>';
  if (Notification.permission === 'denied') return '<div class="card"><p class="mute">' + t('push_denied') + '</p></div>';
  return '';
}
function notifScreen() {
  var h = header() + '<h2>🔔 ' + t('notifications') + '</h2>' + pushCard() + '<div class="card">';
  if (!notifList.length) h += '<p class="mute">' + t('no_notif') + '</p>';
  notifList.forEach(function (n) { h += '<div class="row"><div>' + (n.read ? '' : '<span class="pill ok">new</span> ') + esc(notifText(n)) + '<div class="mute">' + dt(n.created_at) + '</div></div></div>'; });
  h += '</div><button class="btn alt" onclick="go(\'' + homeTab() + '\')">' + t('close') + '</button>';
  return h;
}
function homeTab() { var p = S.profile; return p.role === 'owner' ? 'o_venues' : (S.myVenues.length ? 'cash' : 'home'); }

// ---------- клиент ----------
async function loadClient() {
  var d = S.data;
  await sb.rpc('process_refund_timeouts');
  var b = await sb.rpc('my_balance'); d.bal = (b.data && b.data[0]) || { total: 0, available: 0, pending: 0 };
  var g = await sb.from('gifts').select('*').eq('active', true).order('price_points'); d.gifts = g.data || [];
  var p = await sb.from('purchases').select('*, venues(name)').eq('client_id', S.user.id).order('created_at', { ascending: false }).limit(60); d.purchases = p.data || [];
  var r = await sb.from('refunds').select('id, status, purchases(amount, points, venues(name))').in('status', ['waiting_client', 'under_review']); d.refunds = r.data || [];
  var o = await sb.from('gift_orders').select('*, gifts(title)').eq('client_id', S.user.id).order('created_at', { ascending: false }).limit(20); d.orders = o.data || [];
  var rv = await sb.rpc('my_reviews'); d.reviewed = {}; (rv.data || []).forEach(function (x) { d.reviewed[x.purchase_id] = 1; });
  var pr = await sb.from('profiles').select('last_choice, qr_code').eq('id', S.user.id).single(); if (pr.data) { S.profile.last_choice = pr.data.last_choice; S.profile.qr_code = pr.data.qr_code; }
}
function ringSvg(frac) {
  var r = 52, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(1, frac)));
  return '<svg width="130" height="130" viewBox="0 0 130 130"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc233"/><stop offset="1" stop-color="#ff6fa5"/></linearGradient></defs>' +
    '<circle cx="65" cy="65" r="' + r + '" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="13"/>' +
    '<circle cx="65" cy="65" r="' + r + '" fill="none" stroke="url(#rg)" stroke-width="13" stroke-linecap="round" stroke-dasharray="' + c + '" stroke-dashoffset="' + off + '" transform="rotate(-90 65 65)"/>' +
    '<text x="65" y="72" text-anchor="middle" font-size="28" fill="#fff">🎁</text></svg>';
}
function clientHome() {
  var d = S.data, b = d.bal || { total: 0, available: 0, pending: 0 }, gifts = d.gifts || []; b = { total: b.total, available: Math.max(0, b.available), pending: b.pending };
  var next = gifts.filter(function (g) { return g.price_points > b.available; })[0], frac = 1, msg = gifts.length ? t('all_gifts') : t('no_gifts');
  if (next) { frac = b.available / next.price_points; msg = t('next_gift', { g: next.title, n: fmt(next.price_points - b.available) }); }
  var h = header() + '<div class="card hero pop"><div class="ring">' + ringSvg(frac) + '<div><div class="mute">' + t('your_points') + '</div><div class="big">' + fmt(b.total) + '</div></div></div>' +
    '<p style="margin:10px 0 0;font-weight:700">' + esc(msg) + '</p></div>' +
    '<div class="card"><div class="row"><span>' + t('available') + '</span><b style="color:var(--ok)">' + fmt(b.available) + '</b></div>' +
    '<div class="row"><span>' + t('soon') + '</span><b style="color:#b7791f">' + fmt(b.pending) + '</b></div></div>';
  (d.refunds || []).forEach(function (r) {
    var p = r.purchases || {}; var vn = (p.venues && p.venues.name) || '';
    h += '<div class="card" style="border:2px solid var(--pink)"><h3>' + t('refund_ask') + '</h3><p class="mute">' + t('refund_text', { v: esc(vn), a: fmt(p.amount) }) + '</p>' +
      '<button class="btn sm" onclick="answerRefund(\'' + r.id + '\',true)">' + t('confirm') + '</button><button class="btn sm alt" onclick="answerRefund(\'' + r.id + '\',false)">' + t('reject') + '</button></div>';
  });
  var ch = S.profile.last_choice || 'points';
  h += '<h2>' + t('choose') + '</h2><div class="seg"><button class="' + (ch === 'discount' ? 'on' : '') + '" onclick="setChoice(\'discount\')">' + t('opt_discount') + '</button>' +
    '<button class="' + (ch === 'points' ? 'on' : '') + '" onclick="setChoice(\'points\')">' + t('opt_points') + '</button></div><p class="mute">' + t('choose_hint') + '</p>';
  return h + tabsBar(clientTabs);
}
var clientTabs = [['home', 'home', '🏠'], ['shops', 'shops_tab', '🏪'], ['gifts', 'gifts', '🎁'], ['hist', 'history', '🧾'], ['qr', 'myqr', '📱']];
async function setChoice(c) { var r = await sb.rpc('set_choice', { p_choice: c }); if (r.error) return toast(errText(r.error), true); S.profile.last_choice = c; render(); }
async function answerRefund(id, yes) {
  var r = await sb.rpc(yes ? 'confirm_refund' : 'reject_refund', { p_refund: id }); if (r.error) return toast(errText(r.error), true);
  await loadClient(); render(); toast(t('saved'));
}
function clientGifts() {
  var d = S.data, b = { available: Math.max(0, (d.bal || { available: 0 }).available) }, h = header() + '<h2>' + t('gifts') + '</h2><p class="mute">' + t('available') + ': <b>' + fmt(b.available) + '</b></p>';
  (d.gifts || []).forEach(function (g) {
    var can = b.available >= g.price_points && g.stock > 0, pct = Math.min(100, Math.round(100 * b.available / g.price_points));
    h += '<div class="card"><div class="gift"><div class="ic">' + (g.image_url ? '<img src="' + esc(g.image_url) + '" alt="" style="width:60px;height:60px;border-radius:18px;object-fit:cover">' : '🎁') + '</div><div style="flex:1"><h3>' + esc(g.title) + '</h3><div class="mute">' + fmt(g.price_points) + ' ' + t('pts') + ' · ' + t('left') + ' ' + g.stock + '</div>' +
      '<div class="bar"><i style="width:' + pct + '%"></i></div></div></div>' +
      '<button class="btn mint" ' + (can ? '' : 'disabled') + ' onclick="askGift(\'' + g.id + '\')">' + (can ? t('get_gift') : (g.stock <= 0 ? t('out_of_stock') : t('not_enough'))) + '</button></div>';
  });
  if ((d.orders || []).length) { h += '<h2>' + t('orders') + '</h2><div class="card">';
    d.orders.forEach(function (o) { h += '<div class="row"><span>' + esc(o.gifts ? o.gifts.title : '') + '</span><span class="pill">' + t('order_' + o.status) + '</span></div>'; }); h += '</div>'; }
  return h + tabsBar(clientTabs);
}
function modal(html) { var m = document.createElement('div'); m.className = 'modal'; m.id = 'modal'; m.innerHTML = '<div class="box pop">' + html + '</div>'; document.body.appendChild(m); }
function closeModal() { var m = document.getElementById('modal'); if (m) m.remove(); }
function askGift(id) {
  modal('<h3>' + t('address') + '</h3><textarea id="f_addr" rows="3" placeholder="' + t('address_hint') + '">' + esc((S.profile && S.profile.address) || '') + '</textarea>' +
    '<button class="btn" onclick="orderGift(\'' + id + '\')">' + t('confirm') + '</button><button class="btn alt" onclick="closeModal()">' + t('cancel') + '</button>');
}
async function orderGift(id) {
  var a = val('f_addr'); var r = await sb.rpc('order_gift', { p_gift: id, p_delivery: a });
  if (r.error) return toast(errText(r.error), true);
  if (a && !S.profile.address) { sb.rpc('set_my_address', { p_address: a }); S.profile.address = a; }
  closeModal(); confetti(); toast(t('gift_ok')); await loadClient(); render();
}
function clientHist() {
  var d = S.data, h = header() + '<h2>' + t('history') + '</h2><div class="card">';
  if (!(d.purchases || []).length) h += '<p class="mute">' + t('no_purchases') + '</p>';
  (d.purchases || []).forEach(function (p) {
    var st = p.status === 'refunded' ? '<span class="pill warn">' + t('refunded') + '</span>' : p.status === 'disputed' ? '<span class="pill bad">' + t('disputed') + '</span>' :
      p.status === 'refund_requested' ? '<span class="pill warn">' + t('refund_wait') + '</span>' : '';
    h += '<div class="row"><div><b>' + esc(p.venues ? p.venues.name : '') + '</b><div class="mute">' + dt(p.created_at) + ' ' + st + '</div>' +
      (p.discount_amount > 0 ? '<div class="mute">' + t('disc_got', { n: fmt(p.discount_amount) }) + '</div>' : '') + '</div>' +
      '<div style="text-align:right">' + (p.points > 0 && p.status !== 'refunded' ? '<b style="color:var(--ok)">' + t('pts_earned', { n: fmt(p.points) }) + '</b>' : '') +
      (p.status === 'confirmed' ? '<div><button class="btn sm alt" onclick="disputeP(\'' + p.id + '\')">' + t('dispute') + '</button></div>' : '') +
      (p.status !== 'refunded' && !(d.reviewed || {})[p.id] ? '<div><button class="btn sm mint" onclick="askReview(\'' + p.id + '\')">⭐ ' + t('leave_review') + '</button></div>' : '') + '</div></div>';
  });
  return h + '</div>' + tabsBar(clientTabs);
}
async function disputeP(id) { var r = await sb.rpc('dispute_purchase', { p_purchase: id }); if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadClient(); render(); }
async function loadShops() { var r = await sb.rpc('public_venues'); S.data.shops = r.data || []; }
function stars(n) { n = Math.round(n || 0); return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n); }
function clientShops() {
  var h = header() + '<h2>' + t('shops_tab') + '</h2><p class="mute">' + t('shops_hint') + '</p>';
  (S.data.shops || []).forEach(function (v) {
    h += '<div class="card"><b>' + esc(v.name) + '</b> <span class="pill">' + esc(v.category || '') + '</span><div class="mute">' + esc(v.address || '') + '</div>' +
      (v.rating ? '<div style="color:#f5a524;font-size:18px">' + stars(v.rating) + ' <span class="mute">' + v.rating + ' · ' + v.reviews + '</span></div>' : '') +
      (v.offer ? '<p>🎯 ' + esc(v.offer) + '</p>' : '') +
      (v.reviews > 0 ? '<button class="btn sm alt" onclick="showReviews(\'' + v.id + '\')">' + t('reviews') + '</button>' : '') + '</div>';
  });
  if (!(S.data.shops || []).length) h += '<div class="card"><p class="mute">' + t('no_data') + '</p></div>';
  return h + tabsBar(clientTabs);
}
async function showReviews(id) {
  var r = await sb.rpc('venue_reviews', { p_venue: id }); var h = '<h3>' + t('reviews') + '</h3>';
  (r.data || []).forEach(function (x) { h += '<div class="row"><div><span style="color:#f5a524">' + stars(x.rating) + '</span> <b>' + esc(x.who || '') + '</b><div>' + esc(x.comment || '') + '</div></div></div>'; });
  modal(h + '<button class="btn alt" onclick="closeModal()">' + t('close') + '</button>');
}
var reviewRating = 5;
function askReview(id) {
  reviewRating = 5;
  modal('<h3>' + t('leave_review') + '</h3><div id="stars" style="font-size:34px;color:#f5a524;cursor:pointer"></div><textarea id="rv_text" rows="3" maxlength="300" placeholder="' + t('comment') + '"></textarea>' +
    '<button class="btn" onclick="sendReview(\'' + id + '\')">' + t('send') + '</button><button class="btn alt" onclick="closeModal()">' + t('cancel') + '</button>');
  drawStars();
}
function drawStars() { var el = document.getElementById('stars'); if (!el) return; var h = ''; for (var i = 1; i <= 5; i++) h += '<span onclick="reviewRating=' + i + ';drawStars()">' + (i <= reviewRating ? '★' : '☆') + '</span>'; el.innerHTML = h; }
async function sendReview(id) {
  var r = await sb.rpc('leave_review', { p_purchase: id, p_rating: reviewRating, p_comment: val('rv_text') });
  if (r.error) return toast(errText(r.error), true);
  closeModal(); toast(t('saved')); await loadClient(); render();
}
function clientQR() {
  var h = header() + '<h2>' + t('myqr') + '</h2><div class="card center"><div id="qr"></div><p class="mute">' + t('qr_hint') + '</p><p><b style="font-size:20px;letter-spacing:2px">' + esc(S.profile.qr_code || '') + '</b></p>' +
    '<button class="btn alt" onclick="refreshQR()">' + t('refresh_qr') + '</button>' + (S.qrArmed ? '<p class="mute">' + t('refresh_sure') + '</p>' : '') + '</div>';
  return h + tabsBar(clientTabs);
}
function drawQR() {
  var el = document.getElementById('qr'); if (!el || !window.qrcode || !S.profile.qr_code) return;
  var q = qrcode(0, 'M'); q.addData('HUKI:' + S.profile.qr_code); q.make(); el.innerHTML = q.createSvgTag(6, 0);
}
async function refreshQR() {
  if (!S.qrArmed) { S.qrArmed = true; render(); return; }
  var r = await sb.rpc('refresh_qr'); S.qrArmed = false; if (r.error) return toast(errText(r.error), true);
  S.profile.qr_code = r.data; toast(t('qr_new')); render();
}

// ---------- заведение ----------
function curVenue() { return S.myVenues.filter(function (v) { return v.id === S.venueId; })[0] || S.myVenues[0]; }
var venueTabsAll = [['cash', 'cashier', '💳'], ['vp', 'purchases', '🧾'], ['rep', 'report', '📊'], ['team', 'team', '👥'], ['set', 'settings', '⚙️']];
function vTabs() { var v = curVenue(); return v && v.myRole === 'manager' ? venueTabsAll : venueTabsAll.slice(0, 2); }
function regForm() {
  var h = header() + '<h2>' + t('reg_venue') + '</h2><div class="card"><label>' + t('v_name') + '</label><input id="v_name"><label>' + t('v_cat') + '</label><select id="v_cat">' +
    t('cats').map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select><label>' + t('v_addr') + '</label><input id="v_addr">' +
    '<label>' + t('v_phone') + '</label><input id="v_phone" type="tel"><label>' + t('v_contact') + '</label><input id="v_contact"><label>' + t('v_desc') + '</label><textarea id="v_desc" rows="2"></textarea>' +
    '<label>' + t('v_tax') + '</label><input id="v_tax">' +
    '<h3>' + t('v_terms') + '</h3><p class="mute">' + t('v_terms_hint') + '</p><label>' + t('v_pct') + '</label><input id="v_pct" type="number" step="0.1" min="0" max="50">' +
    '<label>' + t('return_days') + '</label><input id="v_days" type="number" min="1" max="60" value="14"><label>' + t('offer_label') + '</label><textarea id="v_offer" rows="2" maxlength="200"></textarea>' +
    '<button class="btn" onclick="registerVenue()">' + t('send') + '</button></div>';
  return h;
}
async function registerVenue() {
  var n = val('v_name'); if (!n) return toast(t('v_name'), true);
  var r = await sb.rpc('register_venue', { p_name: n, p_category: val('v_cat'), p_address: val('v_addr'), p_phone: val('v_phone'), p_contact: val('v_contact'), p_description: val('v_desc'), p_tax_id: val('v_tax'), p_pct: val('v_pct') === '' ? null : parseFloat(val('v_pct')), p_return_days: val('v_days') === '' ? null : parseInt(val('v_days'), 10), p_offer: val('v_offer') || null });
  if (r.error) return toast(errText(r.error), true);
  toast(t('registered')); await loadProfile(); S.tab = 'cash'; render();
}
function venueHeader() {
  var v = curVenue(), sel = '';
  if (S.myVenues.length > 1) sel = '<select onchange="S.venueId=this.value;S.data={};render()">' + S.myVenues.map(function (x) { return '<option value="' + x.id + '"' + (x.id === v.id ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select>';
  return header('<div class="card"><b>' + esc(v.name) + '</b> <span class="pill ' + (v.status === 'active' ? 'ok' : 'warn') + '">' + t('st_' + v.status) + '</span>' + sel + '</div>');
}
function cashScreen() {
  var v = curVenue(); var h = venueHeader();
  if (v.status !== 'active') return h + '<div class="card"><p>' + t('pending_venue') + '</p></div>' + tabsBar(vTabs());
  if (v.paused) h += '<div class="card" style="border:2px solid var(--sun)"><b>⏸ ' + t('venue_paused_msg') + '</b></div>';
  var c = S.data.client, lp = S.lastPurchase;
  h += '<div class="card"><label>' + t('client_code') + '</label><input id="c_code" placeholder="HK-XXXXXXXX" autocapitalize="characters" value="' + esc(c ? c.code : '') + '">' +
    '<div class="two"><button class="btn sm alt" style="width:100%" onclick="findClient()">' + t('find') + '</button>' +
    '<button class="btn sm mint" style="width:100%" onclick="' + (S.scan ? 'stopScan();render()' : 'startScan()') + '">' + (S.scan ? t('stop_scan') : t('scan')) + '</button></div>' +
    (S.scan ? '<video id="cam" playsinline muted></video><canvas id="camc" style="display:none"></canvas>' : '') + '</div>';
  if (c && c.id) h += '<div class="card pop"><b>' + esc(c.name || '') + '</b><div class="mute">' + t('client_chose') + ': ' + (c.choice === 'discount' ? t('opt_discount') : t('opt_points')) + '</div>' +
    '<label>' + t('amount') + '</label><input id="c_amt" type="number" inputmode="numeric" placeholder="20000"><button class="btn" onclick="doPurchase()">' + t('process') + '</button></div>';
  if (lp) h += '<div class="card pop" style="border:2px solid var(--mint)"><b style="color:var(--ok)">' + t('done') + '</b><div class="mute">' + t('to_pay') + '</div><div class="big">' + fmt(lp.to_pay) + ' ֏</div><p class="mute">' + t('notified') + '</p></div>';
  return h + tabsBar(vTabs());
}
async function findClient(codeIn) {
  var code = (codeIn || val('c_code')).replace(/^HUKI:/i, '').toUpperCase();
  if (!code) return;
  var r = await sb.rpc('lookup_client', { p_code: code });
  if (r.error || !r.data || !r.data.length) { S.data.client = null; render(); return toast(t('client_not_found'), true); }
  var c = r.data[0]; S.data.client = { id: c.client_id, name: c.display_name, choice: c.choice, code: code }; S.lastPurchase = null; render();
}
async function doPurchase() {
  var a = parseInt(val('c_amt'), 10), c = S.data.client; if (!(a > 0) || !c) return toast(t('amount'), true);
  var r = await sb.rpc('create_purchase', { p_client: c.id, p_venue: curVenue().id, p_amount: a });
  if (r.error) return toast(errText(r.error), true);
  S.lastPurchase = r.data; S.data.client = null; render();
}
async function startScan() {
  try {
    var stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    S.scan = { stream: stream, on: true }; render();
    var v = document.getElementById('cam'), cv = document.getElementById('camc'); v.srcObject = stream; await v.play();
    var tick = function () {
      if (!S.scan || !S.scan.on) return;
      if (v.readyState >= 2 && window.jsQR) {
        cv.width = v.videoWidth; cv.height = v.videoHeight; var ctx = cv.getContext('2d'); ctx.drawImage(v, 0, 0);
        var img = ctx.getImageData(0, 0, cv.width, cv.height); var code = jsQR(img.data, cv.width, cv.height);
        if (code && code.data) { stopScan(); findClient(code.data); return; }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  } catch (e) { S.scan = null; toast(t('camera_err'), true); render(); }
}
function stopScan() { if (S.scan) { S.scan.on = false; try { S.scan.stream.getTracks().forEach(function (x) { x.stop(); }); } catch (e) {} S.scan = null; } }

async function loadVenue() {
  var v = curVenue(); if (!v) return;
  var p = await sb.from('purchases').select('*').eq('venue_id', v.id).order('created_at', { ascending: false }).limit(300); S.data.vp = p.data || [];
  var iv = await sb.from('invoices').select('*').eq('venue_id', v.id).order('created_at', { ascending: false }).limit(12); S.data.inv = iv.data || [];
  var vf = await sb.from('venues').select('*').eq('id', v.id).single(); if (vf.data) Object.assign(v, vf.data);
  var s = await sb.from('venue_staff').select('user_id, role, profiles(display_name, phone)').eq('venue_id', v.id); S.data.staff = s.data || [];
}
function canRefund(p) { var v = curVenue(); return p.status === 'confirmed' && Date.now() < new Date(p.created_at).getTime() + v.return_days * 86400000; }
function venuePurchases() {
  var v = curVenue(), h = venueHeader() + '<h2>' + t('purchases') + '</h2><div class="card scroll">';
  if (!(S.data.vp || []).length) h += '<p class="mute">' + t('no_purchases') + '</p>';
  (S.data.vp || []).forEach(function (p) {
    h += '<div class="row"><div><b>' + fmt(p.amount) + ' ֏</b> ' + (p.status !== 'confirmed' ? '<span class="pill warn">' + t('ps_' + p.status) + '</span>' : '') +
      '<div class="mute">' + dt(p.created_at) + (p.paid_at ? ' · ' + t('paid') : '') + '</div></div><div style="text-align:right">' +
      (canRefund(p) ? '<button class="btn sm alt" onclick="reqRefund(\'' + p.id + '\')">' + t('refund') + '</button>' : '') +
      (v.myRole === 'manager' ? '<button class="btn sm alt" onclick="toggleMark(\'' + p.id + '\',\'' + (p.mark === 'green' ? 'red' : 'green') + '\')">' + (p.mark === 'green' ? '🟢' : '🔴') + '</button>' : '') + '</div></div>';
  });
  return h + '</div>' + tabsBar(vTabs());
}
async function reqRefund(id) { var r = await sb.rpc('request_refund', { p_purchase: id }); if (r.error) return toast(errText(r.error), true); toast(t('refund_sent')); await loadVenue(); render(); }
async function toggleMark(id, m) { var r = await sb.rpc('set_mark', { p_purchase: id, p_mark: m }); if (r.error) return toast(errText(r.error), true); await loadVenue(); render(); }
function sums(list) { var s = { n: 0, amount: 0, fee: 0, unpaid: 0 }; list.forEach(function (p) { if (p.status === 'refunded') return; s.n++; s.amount += p.amount; s.fee += p.network_fee; if (!p.paid_at) s.unpaid += p.network_fee; }); return s; }
function venueReport() {
  var all = (S.data.vp || []), green = all.filter(function (p) { return p.mark === 'green'; }), a = sums(all), g = sums(green);
  var h = venueHeader() + '<h2>' + t('report') + '</h2><div class="card"><div class="row"><span>' + t('purchases_n') + '</span><b>' + a.n + '</b></div><div class="row"><span>' + t('sum') + '</span><b>' + fmt(a.amount) + ' ֏</b></div>' +
    '<div class="row"><span>' + t('total_fee') + '</span><b>' + fmt(a.fee) + ' ֏</b></div><div class="row"><span>' + t('unpaid') + '</span><b>' + fmt(a.unpaid) + ' ֏</b></div></div>' +
    '<button class="btn" style="background:linear-gradient(135deg,#e5484d,#ff6fa5)" onclick="csv(\'all\')">⬇ ' + t('red_act') + '</button>' +
    '<button class="btn mint" onclick="csv(\'green\')">⬇ ' + t('green_act') + ' (' + g.n + ')</button><p class="mute">' + t('report_hint') + '</p>';
  h += '<h2>' + t('invoices') + '</h2><div class="card">';
  if (!(S.data.inv || []).length) h += '<p class="mute">' + t('no_data') + '</p>';
  (S.data.inv || []).forEach(function (i) { h += '<div class="row"><div>' + dt(i.created_at) + '<div class="mute">' + i.purchases_count + ' ' + t('purchases_n') + '</div></div><div style="text-align:right"><b>' + fmt(i.amount) + ' ֏</b><div><span class="pill ' + (i.paid ? 'ok' : 'warn') + '">' + (i.paid ? t('paid') : t('unpaid')) + '</span></div></div></div>'; });
  h += '</div>';
  return h + tabsBar(vTabs());
}
function csv(kind) {
  var all = S.data.vp || [], list = kind === 'green' ? all.filter(function (p) { return p.mark === 'green'; }) : all;
  var rows = [[kind === 'green' ? 'ВЫБОРКА ЗАВЕДЕНИЯ, НЕ АКТ СЕТИ' : 'КРАСНЫЙ АКТ: ВСЕ ПОКУПКИ'], ['date', 'amount', 'to_pay', 'network_fee', 'status', 'paid']];
  list.forEach(function (p) { rows.push([p.created_at, p.amount, p.to_pay, p.network_fee, p.status, p.paid_at ? 'yes' : 'no']); });
  var text = '\ufeff' + rows.map(function (r) { return r.join(';'); }).join('\n');
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = (kind === 'green' ? 'green_act_' : 'red_act_') + new Date().toISOString().slice(0, 10) + '.csv'; document.body.appendChild(a); a.click(); a.remove();
}
function venueSettings() {
  var v = curVenue(), h = venueHeader() + '<h2>' + t('settings') + '</h2>';
  h += '<div class="card"><h3>' + t('pause') + '</h3><p class="mute">' + t('pause_hint') + '</p><div class="seg"><button class="' + (!v.paused ? 'on' : '') + '" onclick="setPaused(false)">▶ ' + t('resume') + '</button><button class="' + (v.paused ? 'on' : '') + '" onclick="setPaused(true)">⏸ ' + t('pause') + '</button></div></div>';
  h += '<div class="card"><h3>' + t('return_days') + '</h3><p class="mute">' + t('return_hint') + '</p><input id="s_days" type="number" min="1" max="60" value="' + v.return_days + '"><button class="btn sm" onclick="saveDays()">' + t('save') + '</button></div>';
  h += '<div class="card"><h3>' + t('offer_label') + '</h3><p class="mute">' + t('offer_hint') + '</p><textarea id="s_offer" rows="2" maxlength="200">' + esc(v.offer || '') + '</textarea><button class="btn sm" onclick="saveOffer()">' + t('save') + '</button></div>';
  return h + tabsBar(vTabs());
}
async function setPaused(p) { var r = await sb.rpc('set_venue_paused', { p_venue: curVenue().id, p_paused: p }); if (r.error) return toast(errText(r.error), true); curVenue().paused = p; toast(t('saved')); render(); }
async function saveDays() { var r = await sb.rpc('set_return_days', { p_venue: curVenue().id, p_days: parseInt(val('s_days'), 10) }); if (r.error) return toast(errText(r.error), true); curVenue().return_days = parseInt(val('s_days'), 10); toast(t('saved')); }
async function saveOffer() { var r = await sb.rpc('set_venue_offer', { p_venue: curVenue().id, p_offer: val('s_offer') }); if (r.error) return toast(errText(r.error), true); curVenue().offer = val('s_offer'); toast(t('saved')); }
function venueTeam() {
  var v = curVenue(), h = venueHeader() + '<h2>' + t('team') + '</h2><div class="card">';
  (S.data.staff || []).forEach(function (s) { h += '<div class="row"><span>' + esc(s.profiles ? s.profiles.display_name || s.profiles.phone : '') + '<div class="mute">' + esc(s.profiles ? s.profiles.phone || '' : '') + '</div></span><span class="pill">' + (s.role === 'manager' ? t('role_manager') : t('role_cashier')) + '</span></div>'; });
  h += '</div>';
  if (v.myRole === 'manager') h += '<div class="card"><label>' + t('staff_phone') + '</label><input id="s_phone" type="tel"><select id="s_role"><option value="cashier">' + t('role_cashier') + '</option><option value="manager">' + t('role_manager') + '</option></select>' +
    '<button class="btn" onclick="addStaff()">' + t('add_staff') + '</button><p class="mute">' + t('staff_hint') + '</p></div>';
  return h + tabsBar(vTabs());
}
async function addStaff() {
  var r = await sb.rpc('add_staff', { p_venue: curVenue().id, p_phone: '+' + digits(val('s_phone')), p_role: val('s_role') });
  if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadVenue(); render();
}

// ---------- владелец сети ----------
var ownerTabs = [['o_venues', 'venues', '🏪'], ['o_check', 'check_tab', '⚖️'], ['o_rules', 'rules', '％'], ['o_gifts', 'gifts', '🎁'], ['o_orders', 'orders', '📦']];
async function loadOwner() {
  var d = S.data;
  await sb.rpc('process_refund_timeouts');
  var ck = await sb.from('purchases').select('*, venues(name), profiles!purchases_client_id_fkey(display_name, phone)').in('status', ['disputed', 'refund_requested']).order('created_at', { ascending: false }); d.check = ck.data || [];
  var dq = await sb.from('disputes').select('purchase_id, client_id').eq('status', 'open'); d.dispBy = {}; (dq.data || []).forEach(function (x) { d.dispBy[x.purchase_id] = x.client_id; });
  var rf = await sb.from('refunds').select('purchase_id, status'); d.refStat = {}; (rf.data || []).forEach(function (x) { d.refStat[x.purchase_id] = x.status; });
  var iv = await sb.from('invoices').select('*').eq('paid', false).order('created_at', { ascending: false }); d.invoices = iv.data || [];
  var v = await sb.from('venues').select('*').order('created_at', { ascending: false }); d.venues = v.data || [];
  var vp = await sb.from('venue_private').select('*'); var pm = {}; (vp.data || []).forEach(function (x) { pm[x.venue_id] = x; });
  d.venues.forEach(function (x) { var q = pm[x.id] || {}; x.phone = q.phone; x.contact_name = q.contact_name; x.tax_id = q.tax_id; });
  var p = await sb.from('purchases').select('venue_id, network_fee, paid_at, status').eq('status', 'confirmed'); d.pur = p.data || [];
  var r = await sb.from('percent_rules').select('*').order('starts_at', { ascending: false }); d.rules = r.data || [];
  var g = await sb.from('gifts').select('*').order('price_points'); d.allGifts = g.data || [];
  var o = await sb.from('gift_orders').select('*, gifts(title), profiles(display_name, phone)').order('created_at', { ascending: false }).limit(100); d.gorders = o.data || [];
}
function ownerVenues() {
  var d = S.data, h = header() + '<h2>' + t('venues') + '</h2>';
  (d.venues || []).forEach(function (v) {
    var un = 0; (d.pur || []).forEach(function (p) { if (p.venue_id === v.id && !p.paid_at) un += p.network_fee; });
    h += '<div class="card"><b>' + esc(v.name) + '</b> <span class="pill ' + (v.status === 'active' ? 'ok' : 'warn') + '">' + t('st_' + v.status) + '</span><div class="mute">' + esc(v.category) + ' · ' + esc(v.address || '') + '<br>' + esc(v.contact_name || '') + ' ' + esc(v.phone || '') + '</div>' +
      (v.proposed_pct != null || v.proposed_return_days != null ? '<div class="row"><span>' + t('proposed') + ': <b>' + (v.proposed_pct != null ? v.proposed_pct + '%' : '—') + '</b>, ' + t('return_days') + ': <b>' + (v.proposed_return_days || '—') + '</b></span><button class="btn sm mint" onclick="applyTerms(\'' + v.id + '\')">' + t('apply_terms') + '</button></div>' : '') + (v.offer ? '<div class="mute">' + esc(v.offer) + '</div>' : '') +
      '<div class="row"><span>' + t('unpaid_sum') + '</span><b>' + fmt(un) + ' ֏</b></div>' +
      (v.status !== 'active' ? '<button class="btn sm" onclick="setVenue(\'' + v.id + '\',\'active\')">' + t('approve') + '</button>' : '<button class="btn sm alt" onclick="setVenue(\'' + v.id + '\',\'hidden\')">' + t('hide') + '</button>') +
      (un > 0 ? '<button class="btn sm mint" onclick="makeInvoice(\'' + v.id + '\')">' + t('make_invoice') + '</button><button class="btn sm alt" onclick="markPaid(\'' + v.id + '\')">' + t('mark_paid') + '</button>' : '') +
      (d.invoices || []).filter(function (i) { return i.venue_id === v.id; }).map(function (i) { return '<div class="row"><span>' + t('invoices') + ' ' + dt(i.created_at) + ': <b>' + fmt(i.amount) + ' ֏</b> (' + i.purchases_count + ')</span><button class="btn sm" onclick="payInvoice(\'' + i.id + '\')">' + t('pay_invoice') + '</button></div>'; }).join('') + '</div>';
  });
  if (!(d.venues || []).length) h += '<p class="mute">' + t('no_data') + '</p>';
  return h + tabsBar(ownerTabs);
}
async function setVenue(id, st) { var r = await sb.rpc('approve_venue', { p_venue: id, p_status: st }); if (r.error) return toast(errText(r.error), true); await loadOwner(); render(); }
async function markPaid(id) { var r = await sb.rpc('mark_paid', { p_venue: id }); if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadOwner(); render(); }
async function makeInvoice(id) { var r = await sb.rpc('create_invoice', { p_venue: id }); if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadOwner(); render(); }
async function payInvoice(id) { var r = await sb.rpc('pay_invoice', { p_invoice: id }); if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadOwner(); render(); }
function ownerCheck() {
  var h = header() + '<h2>⚖️ ' + t('check_tab') + '</h2><p class="mute">' + t('check_hint') + '</p>';
  (S.data.check || []).forEach(function (p) {
    var st = (S.data.refStat || {})[p.id];
    h += '<div class="card"><b>' + esc(p.venues ? p.venues.name : '') + '</b> · ' + fmt(p.amount) + ' ֏ <span class="pill warn">' + t('ps_' + p.status) + (st === 'under_review' ? ' · 48h' : '') + '</span>' +
      '<div class="mute">' + esc(p.profiles ? (p.profiles.display_name || '') + ' ' + (p.profiles.phone || '') : '') + ' · ' + dt(p.created_at) + '</div>' +
      ((S.data.dispBy || {})[p.id] === p.client_id ? '<button class="btn sm" onclick="resolveP(\'' + p.id + '\',true)">' + t('cancel_purchase') + '</button>' : '<p class="mute">' + t('only_buyer') + '</p>') +
      '<button class="btn sm alt" onclick="resolveP(\'' + p.id + '\',false)">' + t('keep_purchase') + '</button></div>';
  });
  if (!(S.data.check || []).length) h += '<div class="card"><p class="mute">' + t('no_data') + '</p></div>';
  return h + tabsBar(ownerTabs);
}
async function resolveP(id, cancel) { var r = await sb.rpc('owner_resolve_purchase', { p_purchase: id, p_cancel: cancel }); if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadOwner(); render(); }
function latestRules() {
  var seen = {}, out = []; (S.data.rules || []).forEach(function (r) { var k = r.level + '|' + (r.category || '') + '|' + (r.venue_id || ''); if (!seen[k]) { seen[k] = 1; out.push(r); } }); return out;
}
function ownerRules() {
  var d = S.data, h = header() + '<h2>' + t('rules') + '</h2><p class="mute">' + t('rules_hint') + '</p>';
  latestRules().forEach(function (r) {
    var who = r.level === 'all' ? t('lvl_all') : r.level === 'category' ? t('lvl_category') + ': ' + esc(r.category) : t('lvl_venue') + ': ' + esc(((d.venues || []).filter(function (v) { return v.id === r.venue_id; })[0] || {}).name || '');
    h += '<div class="card"><b>' + who + '</b><div class="two"><div><label>' + t('total_pct') + '</label><input id="r_t' + r.id + '" type="number" step="0.1" value="' + r.total_pct + '"></div><div></div>' +
      '<div><label>' + t('disc_share') + '</label><input id="r_d' + r.id + '" type="number" value="' + r.discount_network_share + '"></div><div><label>' + t('pts_share') + '</label><input id="r_p' + r.id + '" type="number" value="' + r.points_network_share + '"></div></div>' +
      '<button class="btn sm" onclick="saveRule(\'' + r.id + '\')">' + t('save') + '</button></div>';
  });
  h += '<div class="card"><h3>' + t('new_rule') + '</h3><label>' + t('level') + '</label><select id="n_lvl" onchange="ruleTarget()"><option value="all">' + t('lvl_all') + '</option><option value="category">' + t('lvl_category') + '</option><option value="venue">' + t('lvl_venue') + '</option></select>' +
    '<div id="n_target"></div><div class="two"><div><label>' + t('total_pct') + '</label><input id="n_t" type="number" step="0.1" value="10"></div><div></div><div><label>' + t('disc_share') + '</label><input id="n_d" type="number" value="30"></div><div><label>' + t('pts_share') + '</label><input id="n_p" type="number" value="50"></div></div>' +
    '<button class="btn" onclick="addRule()">' + t('add') + '</button></div>';
  return h + tabsBar(ownerTabs);
}
function ruleTarget() {
  var l = val('n_lvl'), el = document.getElementById('n_target'), d = S.data;
  if (l === 'category') el.innerHTML = '<label>' + t('v_cat') + '</label><select id="n_key">' + t('cats').map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select>';
  else if (l === 'venue') el.innerHTML = '<label>' + t('lvl_venue') + '</label><select id="n_key">' + (d.venues || []).map(function (v) { return '<option value="' + v.id + '">' + esc(v.name) + '</option>'; }).join('') + '</select>';
  else el.innerHTML = '';
}
async function insertRule(base, tp, ds, ps) {
  var row = { level: base.level, category: base.category || null, venue_id: base.venue_id || null, total_pct: tp, discount_network_share: ds, points_network_share: ps, created_by: S.user.id };
  var r = await sb.from('percent_rules').insert(row); if (r.error) return toast(errText(r.error), true);
  toast(t('saved')); await loadOwner(); render();
}
function saveRule(id) {
  var base = (S.data.rules || []).filter(function (r) { return r.id === id; })[0];
  insertRule(base, parseFloat(val('r_t' + id)), parseFloat(val('r_d' + id)), parseFloat(val('r_p' + id)));
}
function addRule() {
  var l = val('n_lvl'), key = val('n_key'), base = { level: l };
  if (l === 'category') base.category = key; if (l === 'venue') base.venue_id = key;
  insertRule(base, parseFloat(val('n_t')), parseFloat(val('n_d')), parseFloat(val('n_p')));
}
function ownerGifts() {
  var h = header() + '<h2>' + t('gifts') + '</h2>';
  (S.data.allGifts || []).forEach(function (g) {
    h += '<div class="card">' + (g.image_url ? '<img src="' + esc(g.image_url) + '" alt="" style="width:80px;height:80px;border-radius:18px;object-fit:cover;float:right">' : '') + '<b>' + esc(g.title) + '</b> ' + (g.active ? '' : '<span class="pill warn">off</span>') + '<div class="two"><div><label>' + t('gift_price') + '</label><input id="g_p' + g.id + '" type="number" value="' + g.price_points + '"></div><div><label>' + t('gift_stock') + '</label><input id="g_s' + g.id + '" type="number" value="' + g.stock + '"></div></div>' +
      '<label class="btn sm alt" style="cursor:pointer">📷 ' + t('upload_photo') + '<input type="file" accept="image/*" style="display:none" onchange="uploadGiftPhoto(\'' + g.id + '\',this)"></label><button class="btn sm" onclick="saveGift(\'' + g.id + '\',' + g.active + ')">' + t('save') + '</button><button class="btn sm alt" onclick="saveGift(\'' + g.id + '\',' + (!g.active) + ')">' + (g.active ? t('hide') : t('activate')) + '</button></div>';
  });
  h += '<div class="card"><h3>' + t('add') + '</h3><label>' + t('gift_title') + '</label><input id="ng_t"><div class="two"><div><label>' + t('gift_price') + '</label><input id="ng_p" type="number"></div><div><label>' + t('gift_stock') + '</label><input id="ng_s" type="number" value="1"></div></div><button class="btn" onclick="addGift()">' + t('add') + '</button></div>';
  return h + tabsBar(ownerTabs);
}
function resizeImage(file, max) {
  return new Promise(function (res, rej) {
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function () { var k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); c.toBlob(function (b) { b ? res(b) : rej(new Error('img')); }, 'image/jpeg', 0.82); };
    img.onerror = function () { rej(new Error('img')); }; img.src = url;
  });
}
async function uploadGiftPhoto(id, inp) {
  var f = inp.files && inp.files[0]; if (!f) return;
  try {
    var blob = await resizeImage(f, 800), name = id + '-' + Date.now() + '.jpg';
    var up = await sb.storage.from('gifts').upload(name, blob, { contentType: 'image/jpeg', upsert: true }); if (up.error) return toast(errText(up.error), true);
    var url = SB_URL + '/storage/v1/object/public/gifts/' + name;
    var r = await sb.from('gifts').update({ image_url: url }).eq('id', id); if (r.error) return toast(errText(r.error), true);
    toast(t('saved')); await loadOwner(); render();
  } catch (e) { toast(t('error'), true); }
}
async function saveGift(id, active) {
  var r = await sb.from('gifts').update({ price_points: parseInt(val('g_p' + id), 10), stock: parseInt(val('g_s' + id), 10), active: active }).eq('id', id);
  if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadOwner(); render();
}
async function addGift() {
  var r = await sb.from('gifts').insert({ title: val('ng_t'), price_points: parseInt(val('ng_p'), 10), stock: parseInt(val('ng_s'), 10) });
  if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadOwner(); render();
}
function ownerOrders() {
  var h = header() + '<h2>' + t('orders') + '</h2>';
  (S.data.gorders || []).forEach(function (o) {
    h += '<div class="card"><b>' + esc(o.gifts ? o.gifts.title : '') + '</b> <span class="pill">' + t('order_' + o.status) + '</span><div class="mute">' + esc(o.profiles ? (o.profiles.display_name || '') + ' ' + (o.profiles.phone || '') : '') + '<br>' + esc(o.delivery || '') + '</div>' +
      (o.status === 'new' ? '<button class="btn sm" onclick="setOrder(\'' + o.id + '\',\'sent\')">' + t('set_sent') + '</button>' : '') +
      (o.status === 'sent' ? '<button class="btn sm mint" onclick="setOrder(\'' + o.id + '\',\'delivered\')">' + t('set_delivered') + '</button>' : '') + '</div>';
  });
  if (!(S.data.gorders || []).length) h += '<p class="mute">' + t('no_data') + '</p>';
  return h + tabsBar(ownerTabs);
}
async function setOrder(id, st) { var r = await sb.from('gift_orders').update({ status: st }).eq('id', id); if (r.error) return toast(errText(r.error), true); await loadOwner(); render(); }

// ---------- вывод экрана ----------

// ---------- помощь и профиль ----------
async function loadHelp() { var r = await sb.from('app_settings').select('key, value'); S.help = {}; (r.data || []).forEach(function (x) { S.help[x.key] = x.value; }); }
function helpScreen() {
  var H = S.help || {}, h = header() + '<h2>' + t('help') + '</h2><p class="mute">' + t('help_hint') + '</p><div class="card">', any = false;
  var ph = digits(H.help_phone), vb = digits(H.help_viber), wa = digits(H.help_whatsapp), tg = (H.help_telegram || '').replace(/^@/, '').replace(/[^A-Za-z0-9_]/g, '');
  if (vb) { any = true; h += '<a class="btn" href="viber://chat?number=%2B' + vb + '">💜 Viber</a>'; }
  if (wa) { any = true; h += '<a class="btn mint" href="https://wa.me/' + wa + '">💬 WhatsApp</a>'; }
  if (tg) { any = true; h += '<a class="btn alt" href="https://t.me/' + tg + '">✈️ Telegram</a>'; }
  if (ph) { any = true; h += '<a class="btn alt" href="tel:+' + ph + '">📞 +' + ph + '</a>'; }
  if (!any) h += '<p class="mute center">' + t('help_soon') + '</p>';
  h += '</div>';
  if (!deferredInstall && !(window.matchMedia && matchMedia('(display-mode: standalone)').matches)) h += '<div class="card"><p class="mute">📲 ' + t('install_hint') + '</p></div>';
  if (S.profile && S.profile.role === 'owner') {
    h += '<div class="card"><h3>' + t('help_edit') + '</h3><label>' + t('help_phone') + '</label><input id="h_phone" type="tel" value="' + esc(H.help_phone || '') + '">' +
      '<label>Viber</label><input id="h_viber" type="tel" value="' + esc(H.help_viber || '') + '"><label>WhatsApp</label><input id="h_wa" type="tel" value="' + esc(H.help_whatsapp || '') + '">' +
      '<label>Telegram</label><input id="h_tg" value="' + esc(H.help_telegram || '') + '" placeholder="@username"><button class="btn" onclick="saveHelp()">' + t('save') + '</button></div>';
  }
  if (S.profile && S.profile.role === 'owner') h += resetCard();
  return h + '<button class="btn alt" onclick="go(homeTab())">← ' + t('back') + '</button>';
}
async function saveHelp() {
  var m = { help_phone: val('h_phone'), help_viber: val('h_viber'), help_whatsapp: val('h_wa'), help_telegram: val('h_tg') };
  for (var k in m) { var r = await sb.rpc('set_setting', { p_key: k, p_value: m[k] }); if (r.error) return toast(errText(r.error), true); }
  S.help = null; await loadHelp(); toast(t('saved')); render();
}
function tgCard() {
  var p = S.profile || {};
  if (p.tg_chat_id) return '<div class="card"><p class="mute">✈️ ' + t('tg_linked') + '</p></div>';
  return '<div class="card"><b>✈️ ' + t('tg_title') + '</b><p class="mute">' + t('tg_hint') + '</p><button class="btn" onclick="openBot()">' + t('tg_open_bot') + '</button></div>';
}
async function openBot() { var r = await sb.rpc('bot_username'); if (r.data) window.open('https://t.me/' + r.data + '?start=link', '_blank'); }
function profScreen() {
  var p = S.profile;
  return header() + '<h2>' + t('profile') + '</h2><div class="card"><label>' + t('address') + '</label><textarea id="p_addr" rows="3" maxlength="300" placeholder="' + t('address_hint') + '">' + esc(p.address || '') + '</textarea>' +
    '<p class="mute">' + t('address_note') + '</p><button class="btn" onclick="saveAddress()">' + t('save') + '</button></div>' + tgCard() + '<button class="btn alt" onclick="go(homeTab())">← ' + t('back') + '</button>';
}
async function saveAddress() { var a = val('p_addr'); var r = await sb.rpc('set_my_address', { p_address: a }); if (r.error) return toast(errText(r.error), true); S.profile.address = a || null; toast(t('saved')); }
async function applyTerms(id) { var r = await sb.rpc('apply_proposed_terms', { p_venue: id }); if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadOwner(); render(); }
async function render() {
  document.body.classList.toggle('wide', !!(S.profile && (S.profile.role === 'owner' || S.myVenues.length)));
  if (!S.user || !S.profile) { app.innerHTML = authScreen(); return; }
  armPushAsk();
  var role = S.profile.role, tab = S.tab, html = '';
  if (tab === 'notif') { await loadNotifs(); sb.rpc('mark_notifications_read').then(function () { notifUnread = 0; var b = document.querySelector('.bell'); if (b) b.innerHTML = '🔔'; }); app.innerHTML = notifScreen(); return; }
  if (tab === 'help') { if (!S.help) await loadHelp(); app.innerHTML = helpScreen(); return; }
  if (tab === 'prof' && role === 'client') { app.innerHTML = profScreen(); return; }
  if (role === 'owner') {
    if (!S.data.venues) { app.innerHTML = topbar() + '<p class="center mute">' + t('loading') + '</p>'; await loadOwner(); }
    html = tab === 'o_check' ? ownerCheck() : tab === 'o_rules' ? ownerRules() : tab === 'o_gifts' ? ownerGifts() : tab === 'o_orders' ? ownerOrders() : ownerVenues();
  } else if (S.myVenues.length || tab === 'reg') {
    if (!S.myVenues.length) html = regForm();
    else {
      if (!S.data.vp) { app.innerHTML = topbar() + '<p class="center mute">' + t('loading') + '</p>'; await loadVenue(); }
      var isMgr = curVenue().myRole === 'manager'; html = tab === 'vp' ? venuePurchases() : (tab === 'rep' && isMgr) ? venueReport() : (tab === 'team' && isMgr) ? venueTeam() : (tab === 'set' && isMgr) ? venueSettings() : cashScreen();
    }
  } else {
    if (!S.data.bal) { app.innerHTML = topbar() + '<p class="center mute">' + t('loading') + '</p>'; await loadClient(); }
    if (tab === 'shops' && !S.data.shops) await loadShops();
    html = tab === 'shops' ? clientShops() : tab === 'gifts' ? clientGifts() : tab === 'hist' ? clientHist() : tab === 'qr' ? clientQR() : clientHome();
    if (S.profile.role === 'client' && !S.myVenues.length) html += '<p class="note"><a href="#" style="color:var(--violet)" onclick="S.tab=\'reg\';render();return false">' + t('reg_venue') + '</a></p>';
  }
  app.innerHTML = html;
  if (tab === 'qr' && role === 'client') drawQR();
  if (S.scan && document.getElementById('cam') && !document.getElementById('cam').srcObject) { document.getElementById('cam').srcObject = S.scan.stream; document.getElementById('cam').play(); }
}
if ('serviceWorker' in navigator) { window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); }); }
init();
