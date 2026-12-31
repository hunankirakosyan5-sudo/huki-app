// HuKi Joy: клиентское приложение (вход, клиент, заведение, владелец сети)
// пропуск входа хранится на телефоне; пароль не хранится нигде
var TK = {
  get: function () { try { return localStorage.getItem('huki_tk') || sessionStorage.getItem('huki_tk') || ''; } catch (e) { return TK.m || ''; } },
  set: function (v) { TK.m = v; try { TK.clear(); (localStorage.getItem('huki_keep') === '0' ? sessionStorage : localStorage).setItem('huki_tk', v); } catch (e) {} TK.m = v; },
  clear: function () { TK.m = ''; try { localStorage.removeItem('huki_tk'); sessionStorage.removeItem('huki_tk'); } catch (e) {} }
};
var API_BASE = '/api/';
var sb = { rpc: async function (fn, args) {
  var res, j;
  try {
    var h = { 'Content-Type': 'application/json' }, tk = TK.get(); if (tk) h.Authorization = 'Bearer ' + tk;
    res = await fetch(API_BASE + fn, { method: 'POST', headers: h, body: JSON.stringify(args || {}) }); j = await res.json();
  } catch (e) { return { data: null, error: { message: 'net' } }; }
  if (res.status === 401 && S.user) { TK.clear(); S.user = null; S.profile = null; S.myVenues = []; S.data = {}; S.lists = {}; render(); }
  if (j.t) TK.set(j.t);
  return j.error ? { data: null, error: { message: j.error } } : { data: j.d, error: null };
} };
function togglePass(b) { var i = document.getElementById('f_pass'); if (!i) return; var show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.textContent = show ? '🙈' : '👁'; }
// «Сохранить вход»: снята галочка — после закрытия браузера вход и номер забываются
function keepOn() { try { return localStorage.getItem('huki_keep') !== '0'; } catch (e) { return true; } }
function savedPhone() { try { return localStorage.getItem('huki_phone') || ''; } catch (e) { return ''; } }
function rememberPhone() { try { if (keepOn() && S.profile) localStorage.setItem('huki_phone', S.profile.phone || ''); else localStorage.removeItem('huki_phone'); } catch (e) {} }
function setKeep() { var c = document.getElementById('f_keep'); try { localStorage.setItem('huki_keep', c && !c.checked ? '0' : '1'); } catch (e) {} }

var S = { lang: 'ru', user: null, profile: null, myVenues: [], tab: 'home', authMode: 'login', regRole: 'client',
  data: {}, lists: {}, scan: null, venueId: null, qrArmed: false };
try { S.lang = localStorage.getItem('huki_lang') || (navigator.language || '').slice(0, 2) !== 'ru' ? 'hy' : 'ru'; var sl = localStorage.getItem('huki_lang'); if (sl) S.lang = sl; } catch (e) {}

var app = document.getElementById('app');
function t(k, p) { var s = (I18N[S.lang] && I18N[S.lang][k]); if (s === undefined) s = I18N.ru[k]; if (s === undefined) return k;
  if (typeof s === 'string' && p) Object.keys(p).forEach(function (x) { s = s.split('{' + x + '}').join(p[x]); }); return s; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function fmt(n) { return String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0'); }
function dt(s) { var d = new Date(s), z = function (n) { return ('0' + n).slice(-2); }; return dOnly(s) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); }
function digits(p) { return String(p || '').replace(/\D/g, ''); }
function normPhone(p) { var d = digits(p); return d.length === 9 && d.charAt(0) === '0' ? '374' + d.slice(1) : d.length === 8 ? '374' + d : d; }
function val(id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; }

function toast(msg, bad) {
  var d = document.createElement('div'); d.className = 'toast' + (bad ? ' bad' : ''); d.textContent = msg; document.body.appendChild(d);
  setTimeout(function () { d.remove(); }, 3500);
}
function errText(e) {
  var m = (e && e.message) || String(e);
  var map = { 'already pending': t('claim_err_already'), 'already decided': t('ask_gone'), 'claim expired': t('ask_gone'), 'bad amount': t('claim_err_amount'), 'phone taken': t('exists'), 'name required': t('gf_name'), 'delivery address required': t('address'), 'phone confirmed': t('ph_ok'), 'bad phone': t('bad_phone'), 'not enough available points': t('not_enough'), 'nothing to invoice': t('no_debt'), 'no percent rule': t('vp_need'), 'gift code not found': t('gift_code_bad'), 'gift already used': t('gift_used'), 'gift unavailable': t('out_of_stock'), 'return period is over': t('refund_late'),
    'client not found': t('client_not_found'), 'venue not active': t('pending_venue'), 'venue paused': t('venue_paused_msg'), 'purchase refunded': t('error') };
  return map[m] || (m === 'net' ? t('no_net') : /[А-Яа-яԱ-ֆ]/.test(m) ? m : t('failed'));
}
function confetti() {
  var c = document.createElement('div'); c.className = 'confetti'; var em = ['🎁', '✨', '🎉', '⭐', '💜'];
  for (var i = 0; i < 24; i++) { var s = document.createElement('i'); s.textContent = em[i % em.length]; s.style.left = Math.random() * 100 + '%';
    s.style.animationDelay = Math.random() * 0.6 + 's'; c.appendChild(s); }
  document.body.appendChild(c); setTimeout(function () { c.remove(); }, 3200);
}
function setLang(l) { S.lang = l; try { localStorage.setItem('huki_lang', l); } catch (e) {} if (S.user) sb.rpc('set_language', { p_lang: l }); render(); }
var deferredInstall = null, notifUnread = 0, notifList = [];
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; if (S.user) return render(); var b = document.getElementById('inst'); if (b) b.innerHTML = instBtn(); });
// Android Chrome ставит одной кнопкой; iPhone и встроенные браузеры так не умеют: показываем шаги
function isIos() { return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
function isApp() { return navigator.standalone === true || !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches); }
function inChat() { return /Telegram|Instagram|FBAN|FBAV|Viber|; wv\)/.test(navigator.userAgent); }
function canInstall() { return !isApp() && (!!deferredInstall || isIos() || /Android/.test(navigator.userAgent)); }
function installHelp() {
  var ios = isIos(), st = inChat() ? [t(ios ? 'ih_safari' : 'ih_chrome')] : []; st = st.concat(ios ? [t('ih_i1'), t('ih_i2'), t('ih_i3'), t('ih_i4')] : [t('ih_a1'), t('ih_a2')]);
  modal('<h3>📲 ' + t('install') + '</h3>' + st.map(function (x, i) { return '<p><b>' + (i + 1) + '.</b> ' + x + '</p>'; }).join('') + '<button class="btn" onclick="closeModal()">' + t('close') + '</button>');
}
async function installApp() { if (!deferredInstall) return installHelp(); deferredInstall.prompt(); try { await deferredInstall.userChoice; } catch (e) {} deferredInstall = null; render(); }
function instBtn() { return '<button class="btn sm mint" onclick="installApp()">📲 ' + t('install') + '</button>'; }
function topbar() {
  var bell = S.user ? '<button class="bell" onclick="go(\'notif\')">🔔' + (notifUnread ? '<i>' + notifUnread + '</i>' : '') + '</button> ' : '';
  return '<div class="top"><div class="logo" onclick="goHome()" style="cursor:pointer">HuKi Joy</div><div class="lang">' + bell +
    '<button class="bell" onclick="go(\'help\')">❓</button> <button class="' + (S.lang === 'ru' ? 'on' : '') + '" onclick="setLang(\'ru\')">RU</button> ' +
    '<button class="' + (S.lang === 'hy' ? 'on' : '') + '" onclick="setLang(\'hy\')">ՀԱՅ</button></div></div>' +
    '<div id="inst">' + (canInstall() ? instBtn() : '') + '</div>';
}

// ---------- запуск и вход ----------
async function init() {
  if (TK.get()) { S.user = { id: 'me' }; await loadProfile(); if (!S.profile) { if (!TK.get()) S.user = null; else { app.innerHTML = '<div class="card center"><p>' + t('no_net') + '</p><button class="btn" onclick="location.reload()">' + t('retry') + '</button></div>'; return; } } }
  if (LINK) await useLink(); startPolling(); render();
}
async function loadProfile() {
  var r = await sb.rpc('me'); if (r.error || !r.data || !r.data.profile) { S.profile = null; return; }
  S.profile = r.data.profile; S.user = { id: S.profile.id }; S.myVenues = r.data.venues || [];
  if (S.myVenues.length && !S.venueId) S.venueId = S.myVenues[0].id;
  S.tab = homeTab();
  if (S.profile.role === 'venue_staff' && !S.myVenues.length) S.tab = 'reg';
  notifUnread = 0; notifList = []; lastNotifId = 0; S.notifReady = false; loadNotifs();
}
async function enter(r, phone) {
  if (r.error) { toast(r.error.message === 'too_many' ? t('code_err_too_many') : r.error.message === 'net' ? t('no_net') : t('failed'), true); return false; }
  if (!r.data || !r.data.token) return false;
  TK.set(r.data.token); S.user = { id: 'me' }; S.data = {}; S.lists = {}; S.venueId = null; await loadProfile();
  rememberPhone();
  S.loginKind = null; render(); syncPush(); return true;
}
async function doLogin() {
  var ph = val('f_phone'), pe = document.getElementById('f_pass');
  if (normPhone(ph).length < 8) return toast(t('bad_phone'), true);
  if (!pe) {
    var k = await sb.rpc('auth_kind', { p_phone: ph });
    if (k.error) return toast(errText(k.error), true);
    if (!k.data) return toast(t('no_such_phone'), true);
    if (k.data === 'staff') { S.loginKind = 'staff'; S.loginPhone = ph; return render(); }
    S.loginKind = 'client'; S.loginPhone = ph; S.codeSent = false; S.noTg = false; return render();
  }
  setKeep(); var r = await sb.rpc('auth_password', { p_phone: ph, p_password: pe.value });
  if (r.data && r.data.error) return toast(t(r.data.error === 'too_many' ? 'pin_err_pin_locked' : 'bad_login'), true);
  await enter(r, ph);
}
async function doRegister() {
  var ph = val('f_phone'), nm = val('f_name'), isOwner = S.regRole === 'owner', pw = document.getElementById('f_pass').value;
  if (isOwner && !nm) return toast(t('name'), true);
  if (normPhone(ph).length < 8) return toast(t('bad_phone'), true);
  if (isOwner && pw.length < 8) return toast(t('weak_password'), true);
  if (!isOwner && pw.length < 6) return toast(t('weak_client'), true);
  if (S.regBusy) return; S.regBusy = true;
  setKeep();
  var a = { p_phone: ph, p_name: nm, p_role: isOwner ? 'venue_staff' : 'client', p_lang: S.lang };
  a.p_password = pw; if (!isOwner) { var pr = (val('f_ref') || getRef() || '').trim(); if (pr) a.p_ref = pr; }
  var r = await sb.rpc('auth_register', a); S.regBusy = false;
  if (r.data && r.data.error === 'exists' && !isOwner) { S.authMode = 'login'; toast(t('exists')); render(); document.getElementById('f_phone').value = ph; return doLogin(); }
  if (r.data && r.data.error) return toast(t(r.data.error), true);
  if (await enter(r, ph)) { try { localStorage.removeItem('huki_ref'); } catch (e) {} }
}
async function logout() {
  S.loginKind = null; stopScan();
  try { var reg = 'serviceWorker' in navigator && await navigator.serviceWorker.getRegistration(), sub = reg && reg.pushManager && await reg.pushManager.getSubscription(); if (sub) await sb.rpc('remove_push_sub', { p_endpoint: sub.endpoint }); } catch (e) {}
  TK.clear(); S.user = null; S.profile = null; S.myVenues = []; S.venueId = null; S.data = {}; S.lists = {}; notifList = []; notifUnread = 0; S.push = ''; render();
}

function codeErr(e) { var k = 'code_err_' + e; return t(k) !== k ? t(k) : t('failed'); }
// пароль восстанавливается сам: бот проверяет номер и присылает код
function forgot() { S.loginPhone = val('f_phone') || S.loginPhone; if (normPhone(S.loginPhone).length < 8) return toast(t('bad_phone'), true); S.codeSent = false; S.noTg = false; S.loginKind = 'code'; render(); sendCode(); }
async function sendCode() {
  var r = await sb.rpc('auth_code_send', { p_phone: S.loginPhone }), j = r.data || {};
  if (j.error === 'no_telegram') { S.noTg = true; S.botName = j.bot; return render(); }
  if (j.error === 'not_client') { S.loginKind = 'reset'; return render(); }
  if (j.error === 'wait' && !S.codeSent) { S.codeSent = true; return render(); }
  if (r.error || j.error) return toast(codeErr(j.error || r.error.message), true);
  S.noTg = false; S.codeSent = true; toast(t('code_sent')); render();
}
function newPass() {
  modal('<h3>🔑 ' + t('pw_new') + '</h3><p class="mute">' + t('pw_set_new') + '</p><input id="np" type="text" autocomplete="new-password" placeholder="' + t(S.profile.role === 'client' ? 'pw_ph' : 'pass_hint') + '"><button class="btn" onclick="saveNewPass()">' + t('save') + '</button>');
}
async function saveNewPass() {
  var p = document.getElementById('np').value, cl = S.profile.role === 'client'; if (p.length < (cl ? 6 : 8)) return toast(t(cl ? 'weak_client' : 'weak_password'), true);
  var r = await sb.rpc(cl ? 'set_my_password' : 'change_password', { p_password: p });
  if (r.error || (cl && r.data !== 'ok')) return toast(t(r.error ? 'failed' : 'weak_client'), true); if (!cl) TK.set(r.data.token);
  closeModal(); toast(t('pw_saved'));
}
async function verifyCode() {
  var c = val('f_code'); if (c.length < 6) return toast(t('code_err_bad_code'), true);
  var r = await sb.rpc('auth_code_verify', { p_phone: S.loginPhone, p_code: c });
  if (r.data && r.data.error) return toast(codeErr(r.data.error), true);
  if (await enter(r, S.loginPhone)) newPass();
}
// ---------- семья: много телефонов, один счёт ----------
var LINK = (function () { try { var c = new URLSearchParams(location.search).get('l'); if (c) history.replaceState(null, '', location.pathname); return c || ''; } catch (e) { return ''; } })();
async function useLink() {
  var c = LINK; LINK = '';
  if (S.profile && S.profile.role !== 'client') return toast(t('fam_staff'), true);
  if (S.profile) { S.pendingLink = c; setTimeout(function () { modal('<h3>' + t('fam_switch') + '</h3><p class="mute">' + t('fam_switch_h', { n: esc(S.profile.display_name || fmtPhone(S.profile.phone)), p: fmtPhone(S.profile.phone) }) + '</p><button class="btn" onclick="closeModal();enterLink(S.pendingLink)">' + t('confirm') + '</button><button class="btn alt" onclick="closeModal()">' + t('cancel') + '</button>'); }, 300); return; }
  await enterLink(c);
}
async function enterLink(c) {
  try { localStorage.setItem('huki_keep', '1'); } catch (e) {}
  var r = await sb.rpc('auth_link', { p_code: c }); if (r.data && r.data.error) return toast(t('link_old'), true);
  if (await enter(r)) { toast(t('fam_in', { n: S.profile.display_name || fmtPhone(S.profile.phone) })); }
}
function linkBox(url, hint) {
  S.linkUrl = url; closeModal();
  modal('<div class="center"><h3>' + t('fam_btn') + '</h3><p>' + hint + '</p><div id="lqr"></div><button class="btn" onclick="sendLink()">📤 ' + t('fam_send') + '</button><p class="mute">⚠️ ' + t('fam_warn') + '</p><button class="btn alt" onclick="closeModal()">' + t('close') + '</button></div>');
  if (window.qrcode) { var q = qrcode(0, 'M'); q.addData(url); q.make(); document.getElementById('lqr').innerHTML = q.createSvgTag(5, 0); }
}
async function famLink() { var r = await sb.rpc('link_make'); if (r.error) return toast(errText(r.error), true); linkBox(appBase() + '?l=' + r.data, t('fam_scan')); }
async function ownerLink(id) { var r = await sb.rpc('owner_link', { p_client: id }); if (r.error) return toast(errText(r.error), true); linkBox(appBase() + '?l=' + r.data, t('ol_link_h')); }
async function sendLink() { try { if (navigator.share) return await navigator.share({ text: 'HuKi Joy', url: S.linkUrl }); } catch (e) { if (e && e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(S.linkUrl); toast(t('share_copied')); } catch (e) { toast(S.linkUrl); } }
async function dropPhones() {
  if (!S.dropArmed) { S.dropArmed = true; toast(t('fam_drop_sure')); return render(); }
  S.dropArmed = false; var r = await sb.rpc('drop_phones'); if (r.error || !r.data.token) return toast(t('failed'), true);
  TK.set(r.data.token); syncPush(); toast(t('fam_dropped')); render();
}
function famCard() {
  return '<div class="card"><h3>👨‍👩‍👧 ' + t('fam_title') + '</h3><p class="mute">' + t('fam_hint') + '</p><button class="btn" onclick="famLink()">➕ ' + t('fam_btn') + '</button><button class="btn sm alt" onclick="dropPhones()">' + t(S.dropArmed ? 'fam_drop_yes' : 'fam_drop') + '</button></div>';
}
// ---------- свой номер всегда на виду ----------
function fmtPhone(p) { var d = digits(p); return /^374\d{8}$/.test(d) ? '+374 ' + d.slice(3, 5) + ' ' + d.slice(5, 8) + ' ' + d.slice(8) : (p || ''); }
function phoneCard() {
  var p = S.profile;
  return '<div class="card"><div class="mute">' + t('ph_mine') + '</div><div style="font-size:24px;font-weight:900">📞 ' + esc(fmtPhone(p.phone)) + '</div>' + (p.phone_ok ? '' : '<p class="mute">' + t('ph_check') + ' <a href="#" onclick="fixPhone();return false" style="color:var(--violet);font-weight:800">' + t('ph_fix') + '</a></p>') + '</div>';
}
function fixPhone() { modal('<h3>' + t('ph_fix') + '</h3><label>' + t('phone') + '</label><input id="nph" type="tel" inputmode="tel" value="' + esc(S.profile.phone || '') + '"><button class="btn" onclick="savePhone()">' + t('save') + '</button><button class="btn alt" onclick="closeModal()">' + t('cancel') + '</button>'); }
async function savePhone() {
  var n = val('nph'); if (normPhone(n).length < 8) return toast(t('bad_phone'), true);
  var r = await sb.rpc('change_phone', { p_phone: n }); if (r.error) return toast(errText(r.error), true);
  S.profile.phone = r.data; rememberPhone();
  closeModal(); toast(t('saved')); render();
}
async function confirmPhone() {
  if (!S.help) await loadHelp(); var r = await sb.rpc('tg_code'); if (r.error || !S.help.bot) return toast(t('failed'), true);
  closeModal(); S.waitPhone = Date.now();
  modal('<div class="center"><h3>' + t('ph_conf') + '</h3><p>' + t('ph_conf_h') + '</p><a class="btn" href="https://t.me/' + esc(S.help.bot) + '?start=' + r.data + '" target="_blank" rel="noopener">✈️ ' + t('tg_open_bot') + '</a><p class="mute">' + t('ph_conf_no') + '</p><button class="btn alt" onclick="closeModal();recheckPhone(true)">' + t('ph_done') + '</button></div>');
}
async function recheckPhone(say) {
  var r = await sb.rpc('me'); if (r.error || !r.data || !r.data.profile) return; var was = S.profile.phone_ok; Object.assign(S.profile, r.data.profile);
  if (S.profile.phone_ok) { S.waitPhone = 0; if (!was) { closeModal(); confetti(); toast(t('ph_ok')); render(); } } else if (say) toast(t('ph_not_yet'), true);
}
function resetScreen() {
  var h = topbar() + '<div class="center"><h1>' + t('app') + '</h1></div><div class="card pop"><h3>' + t('reset_title') + '</h3>' +
    '<label>' + t('phone') + '</label><input id="r_phone" type="tel" inputmode="tel" value="' + esc(S.loginPhone || '') + '">' +
    '<label>' + t('reset_code') + '</label><input id="r_code" inputmode="numeric" maxlength="8" autocomplete="one-time-code">' +
    '<label>' + t('reset_newpass') + '</label><div style="position:relative"><input id="f_pass" type="password" autocomplete="new-password" placeholder="' + t('pass_hint') + '" style="padding-right:48px"><button type="button" onclick="togglePass(this)" aria-label="show/hide" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none;border:0;font-size:22px;cursor:pointer;width:auto;padding:6px 10px;box-shadow:none">👁</button></div>' +
    '<button class="btn" onclick="doReset()">' + t('reset_do') + '</button>' +
    '<p class="center"><a href="#" onclick="S.loginKind=\'staff\';render();return false" style="color:var(--violet);font-weight:800">← ' + t('back') + '</a></p></div>';
  return h;
}
async function doReset() {
  var ph = val('r_phone'), code = val('r_code'), pw = document.getElementById('f_pass').value;
  if (normPhone(ph).length < 8) return toast(t('bad_phone'), true);
  if (!digits(code)) return toast(t('reset_code'), true);
  if (pw.length < 8) return toast(t('weak_password'), true);
  setKeep(); var r = await sb.rpc('auth_reset', { p_phone: ph, p_code: code, p_password: pw });
  if (r.data && r.data.error) return toast(t('reset_err_' + r.data.error), true);
  if (await enter(r)) toast(t('reset_done'));
}
async function makeReset() {
  var ph = val('rs_phone');
  if (digits(ph).length < 8) return toast(t('bad_phone'), true);
  var r = await sb.rpc('make_reset_code', { p_phone: ph });
  if (r.error) return toast(t('reset_err_not_staff'), true);
  S.resetCode = r.data; S.resetFor = ph; render();
}
function changePassCard() {
  return '<div class="card"><h3>' + t('chpass_title') + '</h3><label>' + t('reset_newpass') + '</label><div style="position:relative"><input id="cp_pass" type="password" autocomplete="new-password" placeholder="' + t('pass_hint') + '" style="padding-right:48px"><button type="button" onclick="toggleCp(this)" aria-label="show/hide" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none;border:0;font-size:22px;cursor:pointer;width:auto;padding:6px 10px;box-shadow:none">👁</button></div><button class="btn" onclick="changePass()">' + t('reset_do') + '</button></div>';
}
function toggleCp(b) { var i = document.getElementById('cp_pass'); if (!i) return; var show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.textContent = show ? '🙈' : '👁'; }
async function changePass() {
  var p = val('cp_pass'); if (p.length < 8) return toast(t('reset_err_weak_password'), true);
  var r = await sb.rpc('change_password', { p_password: p }); if (r.error || !r.data.token) return toast(t('reset_err_failed'), true); TK.set(r.data.token);
  document.getElementById('cp_pass').value = ''; toast(t('chpass_done'));
}
function resetCard() {
  var h = '<div class="card"><h3>' + t('reset_owner_title') + '</h3><p class="mute">' + t('reset_owner_hint') + '</p><label>' + t('phone') + '</label><input id="rs_phone" type="tel" inputmode="tel" placeholder="+374 ..."><button class="btn" onclick="makeReset()">' + t('reset_make') + '</button>';
  if (S.resetCode) h += '<p class="center" style="font-size:28px;font-weight:900;letter-spacing:4px">' + esc(S.resetCode) + '</p><p class="mute center">' + esc(S.resetFor || '') + ' · ' + t('reset_valid') + '</p>';
  return h + '</div>';
}

function codeScreen() {
  var a = 'style="color:var(--violet);font-weight:800"', h = topbar() + '<div class="center"><h1>' + t('app') + '</h1></div><div class="card pop"><h3>' + t('new_device_title') + '</h3><p style="font-size:20px;font-weight:800">' + esc(fmtPhone(normPhone(S.loginPhone))) + '</p>';
  if (S.noTg) h += '<p><b>1.</b> ' + t('fg_open') + '</p><a class="btn" href="https://t.me/' + esc(S.botName || '') + '?start=reset" target="_blank" rel="noopener">✈️ ' + t('fg_btn') + '</a><p><b>2.</b> ' + t('fg_code') + '</p>';
  else h += S.codeSent ? '<p>✈️ ' + t('fg_sent') + '</p>' : '<p class="mute">' + t('loading') + '</p>';
  if (S.noTg || S.codeSent) h += '<input id="f_code" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="••••••" style="text-align:center;font-size:24px;letter-spacing:6px"><button class="btn" onclick="verifyCode()">' + t('login') + '</button>';
  if (S.codeSent) h += '<p class="center"><a href="#" onclick="sendCode();return false" ' + a + '>' + t('code_again') + '</a></p>';
  return h + '<p class="mute">' + t('nd_family') + '</p><p class="center"><a href="#" onclick="S.loginKind=null;render();return false" ' + a + '>← ' + t('back') + '</a></p></div>';
}
function authScreen() {
  if (S.authMode !== 'register' && S.loginKind === 'code') return codeScreen();
  if (S.authMode !== 'register' && S.loginKind === 'reset') return resetScreen();
  var reg = S.authMode === 'register', own = S.regRole === 'owner';
  var h = topbar() + '<div class="center"><h1>' + t('app') + '</h1><p class="mute">' + t('tagline') + '</p></div><div class="card pop">';
  if (reg && !own && getRef()) h += '<p style="font-weight:700;color:var(--ok)">🎁 ' + t('ref_banner') + '</p>';
  if (reg) h += '<div class="seg"><button class="' + (!own ? 'on' : '') + '" onclick="S.regRole=\'client\';render()">' + t('iam_client') + '</button>' +
    '<button class="' + (own ? 'on' : '') + '" onclick="S.regRole=\'owner\';render()">' + t('iam_owner') + '</button></div>' + (own ? '<label>' + t('name') + '</label><input id="f_name" autocomplete="name">' : '');
  h += '<label>' + t('phone') + '</label><input id="f_phone" type="tel" inputmode="tel" placeholder="+374 ..." autocomplete="username" value="' + esc(reg ? '' : S.loginKind ? S.loginPhone || '' : savedPhone()) + '">';
  if (reg || S.loginKind === 'staff' || S.loginKind === 'client') h += '<label>' + t(reg && !own ? 'pw_new' : 'password') + '</label><div style="position:relative"><input id="f_pass" type="password" autocomplete="' + (reg ? 'new-password' : 'current-password') + '" placeholder="' + (reg ? t(own ? 'pass_hint' : 'pw_ph') : '') + '" style="padding-right:48px"><button type="button" onclick="togglePass(this)" aria-label="show/hide" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none;border:0;font-size:22px;cursor:pointer;width:auto;padding:6px 10px;box-shadow:none">👁</button></div>'
    + '<label style="display:flex;gap:8px;align-items:center;margin-top:10px"><input id="f_keep" type="checkbox" checked style="width:auto"> ' + t('remember_me') + '</label>' + (reg && !own ? '<p class="mute">' + t('pw_why') + '</p><label>' + t('promo_in') + '</label><input id="f_ref" autocapitalize="characters" maxlength="20" value="' + esc(getRef()) + '">' : '');
  h += '<button class="btn" onclick="' + (reg ? 'doRegister()' : 'doLogin()') + '">' + (reg ? t('register') : (S.loginKind ? t('login') : t('next'))) + '</button>';
  if (reg && !own) h += '<p class="mute center">' + t('client_hint') + '</p>';
  if (!reg && S.loginKind === 'client') h += '<p class="center"><a href="#" onclick="forgot();return false" style="color:var(--violet);font-weight:800">' + t('forgot_pass') + '</a></p>';
  if (!reg && S.loginKind === 'staff') h += '<p class="center"><a href="#" onclick="forgot();return false" style="color:var(--violet);font-weight:800">' + t('forgot_pass') + '</a></p>';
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
function go(tab) {
  S.tab = tab; stopScan();
  if (S.profile && S.profile.role === 'owner') { S.data.dash = null; ['ov', 'oc', 'og', 'oo', 'op', 'om', 'ol'].forEach(function (k) { li(k).ok = false; }); }
  else if (S.myVenues.length) { if (tab === 'rep' || tab === 'vp') S.data.vp = null; }
  else if (Date.now() - (S.homeAt || 0) > 60000) S.data = {};
  render();
}
function header(extra) {
  return topbar() + '<div class="top"><div' + (S.profile && S.profile.role === 'client' && !S.myVenues.length ? ' onclick="go(\'prof\')" style="cursor:pointer"' : '') + '><b>' + esc(S.profile ? S.profile.display_name || fmtPhone(S.profile.phone) : '') + '</b><div class="mute">' + esc(S.profile && S.profile.display_name ? fmtPhone(S.profile.phone) : '')  + '</div></div>' +
    (S.profile && S.profile.role === 'client' ? '<button class="btn sm alt" onclick="go(\'prof\')">👤 ' + t('profile') + '</button>' : '<button class="btn sm alt" onclick="logout()">' + t('logout') + '</button>') + '</div>' + (extra || '');
}

// ---------- уведомления ----------
var pollTimer = null, lastNotifId = 0;
function notifText(n) {
  var d = n.data || {}, k = n.kind;
  if (k === 'purchase') return t('n_purchase', { venue: d.venue, amount: fmt(d.amount) }) + ' ' + [d.discount > 0 ? t('disc_got', { n: fmt(d.discount) }) : '', d.points > 0 ? t('pts_earned', { n: fmt(d.points) }) : ''].filter(Boolean).join(' · ');
  if (k === 'gift_status') return t('n_gift_status', { title: d.title, status: t('order_' + d.status) });
  if (k === 'venue_status') return t('n_venue_status', { name: d.name, status: t('st_' + d.status) });
  if (k === 'here') return t('n_here', { client: d.client || '' });
  if (k === 'ask_yes') return t('n_ask_yes', { amount: fmt(d.amount), pay: fmt(d.to_pay) });
  if (k === 'first_bonus') return t('n_first_bonus', { n: fmt(d.points) });
  if (k === 'points_gift') return t('n_points_gift', { from: d.from || '', n: fmt(d.points) });
  if (k === 'referral_signup') return t('n_referral_signup', { n: fmt(d.points) });
  if (k === 'referral_bonus') return t('n_referral_bonus', { n: fmt(d.points) });
  return t('n_' + k, { venue: d.venue, amount: fmt(d.amount), title: d.title, address: d.address });
}
async function loadNotifs() {
  if (!S.user || document.hidden) return;
  var first = !S.notifReady, r = await sb.rpc('notif_poll', { p_after: lastNotifId }); if (r.error || !S.user) return; S.notifReady = true;
  var items = r.data.items || [], fresh = first ? [] : items.filter(function (n) { return !n.read; });
  if (items.length) lastNotifId = Math.max(lastNotifId, items[0].id);
  notifList = items.concat(notifList).slice(0, 40);
  if (fresh.length) toast('🔔 ' + notifText(fresh[0]));
  var typing = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName), modalOn = document.getElementById('modal');
  if (fresh.some(function (n) { return n.kind === 'here' || /^ask_/.test(n.kind); }) && S.myVenues.length) pollQueue();
  if (fresh.some(function (n) { return n.kind === 'ask'; }) && S.profile && S.profile.role === 'client') loadAsks();
  if (notifUnread !== r.data.unread) { notifUnread = r.data.unread; var bell = document.querySelector('.bell'); if (bell) bell.innerHTML = '🔔' + (notifUnread ? '<i>' + (notifUnread > 99 ? '99+' : notifUnread) + '</i>' : ''); }
  if (fresh.length && S.profile && S.profile.role === 'client' && !modalOn && !typing && (S.tab === 'home' || S.tab === 'hist')) { S.data = {}; render(); }
}
function startPolling() {
  if (pollTimer) return; var last = Date.now();
  // касса узнаёт о заявке за 20 секунд, остальные реже; свёрнутое приложение сервер не трогает
  pollTimer = setInterval(function () { var gap = S.myVenues.length ? 20000 : 120000; if (Date.now() - last >= gap) { last = Date.now(); loadNotifs(); } }, 5000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && S.user && S.push !== 'on') syncPush(); if (!document.hidden && S.waitPhone && Date.now() - S.waitPhone < 3600000) recheckPhone(); if (!document.hidden && S.profile && S.profile.role === 'client' && Date.now() - last > 3000) loadAsks(); if (!document.hidden && Date.now() - last > 15000) { last = Date.now(); loadNotifs(); } });
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) { if (e.data === 'push') { last = Date.now(); loadNotifs(); } });
  // пока у кассы кто-то ждёт или клиент ждёт сумму, проверяем чаще
  setInterval(function () {
    if (document.hidden || !S.user || !S.profile) return;
    if (S.myVenues.length && S.tab === 'cash' && (S.data.queue || []).some(function (x) { return x.status === 'here' || (x.status === 'pending' && Date.now() - new Date(x.at) < 900000); }) && Date.now() - queueAt > 3500) pollQueue();
    if (S.waitAsk && S.profile.role === 'client') { if (Date.now() - S.waitAsk > 900000) S.waitAsk = 0; else loadAsks(); }
  }, 4000);
  syncPush(); armPushAsk();
}
// как у всех приложений: системный запрос разрешения на уведомления при первом нажатии после входа
var pushArmed = false;
function armPushAsk() {
  if (pushArmed || !pushSupported() || Notification.permission !== 'default') return;
  pushArmed = true;
  document.addEventListener('click', function () { if (Notification.permission === 'default') Notification.requestPermission().then(function (p) { if (p === 'granted') syncPush(); }); }, { once: true });
}
function pushSupported() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
function b64ToBytes(s) { var p = '='.repeat((4 - s.length % 4) % 4), b = (s + p).replace(/-/g, '+').replace(/_/g, '/'), r = atob(b), o = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; }
async function syncPush(fresh) {
  if (!pushSupported() || Notification.permission !== 'granted' || !S.user) { S.push = ''; return false; }
  var was = S.push;
  try {
    var reg = await Promise.race([navigator.serviceWorker.ready, new Promise(function (_, no) { setTimeout(function () { no(new Error('sw timeout')); }, 10000); })]), sub = await reg.pushManager.getSubscription();
    if (sub && fresh) { await sb.rpc('remove_push_sub', { p_endpoint: sub.endpoint }); await sub.unsubscribe(); sub = null; }
    if (!sub) { var k = await sb.rpc('push_key'); if (k.error || !k.data) throw new Error('key'); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(k.data) }); }
    var j = sub.toJSON(), r = await sb.rpc('save_push_sub', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth }); if (r.error) throw new Error(r.error.message);
    S.push = 'on';
  } catch (e) { S.push = 'err: ' + (e.name || '') + ' ' + (e.message || ''); }
  if (S.push !== was && S.tab === 'notif') render();
  return S.push === 'on';
}
async function enablePush() {
  if (!pushSupported()) return toast(t('push_unsupported'), true);
  var perm = await Notification.requestPermission();
  if (perm !== 'granted') { toast(t('push_denied'), true); return render(); }
  var ok = await syncPush(true); toast(t(ok ? 'push_enabled' : 'push_fail'), !ok); render();
}
async function testPush() { var r = await sb.rpc('push_test'); toast(r.error ? t('failed') : t('push_test_sent'), !!r.error); }
function pushCard() {
  if (!pushSupported()) return '<div class="card"><p class="mute">' + t('push_unsupported') + '</p></div>';
  if (Notification.permission === 'denied') return '<div class="card"><p class="mute">' + t('push_denied') + '</p></div>';
  if (Notification.permission === 'granted' && S.push === 'on') return '<div class="card"><p>✅ ' + t('push_enabled') + '</p><button class="btn alt" onclick="testPush()">' + t('push_test') + '</button><p class="center"><a href="#" onclick="enablePush();return false" style="color:var(--violet);font-weight:800">' + t('push_again') + '</a></p></div>';
  return '<div class="card"><h3>' + t('push_title') + '</h3><p class="mute">' + t('push_hint') + '</p><button class="btn" onclick="enablePush()">' + t('push_on') + '</button>' + (/^err/.test(S.push || '') ? '<p class="mute">' + t('push_fail') + ' (' + esc(S.push.slice(5, 120)) + ')</p>' : '') + '</div>';
}
function notifScreen() {
  var h = header() + '<h2>🔔 ' + t('notifications') + '</h2>' + pushCard() + '<div class="card">';
  if (!notifList.length) h += '<p class="mute">' + t('no_notif') + '</p>';
  notifList.forEach(function (n) { h += '<div class="row"><div>' + (n.read ? '' : '<span class="pill ok">new</span> ') + esc(notifText(n)) + '<div class="mute">' + dt(n.created_at) + '</div></div></div>'; });
  h += '</div><button class="btn alt" onclick="go(\'' + homeTab() + '\')">' + t('close') + '</button>';
  return h;
}
function homeTab() { var p = S.profile; return p.role === 'owner' ? 'o_main' : (S.myVenues.length ? 'cash' : 'home'); }

// ---------- клиент ----------
async function loadClient() {
  var rs = await Promise.all([sb.rpc('client_home'), sb.rpc('ads_list')]), r = rs[0], d = S.data; if (r.error) { d.bal = d.bal || { total: 0, available: 0, pending: 0 }; toast(errText(r.error), true); return; }
  d.ads = adLimit(rs[1].error || !rs[1].data ? { home: [], gift: [] } : rs[1].data);
  S.homeAt = Date.now(); Object.assign(d, r.data); d.reviewed = {}; (d.purchases || []).forEach(function (p) { if (p.rev) d.reviewed[p.id] = 1; });
}
// ---------- длинные списки: по 20, с поиском ----------
var LIST = {
  shops: function (l) { var a = { p_q: l.q, p_cat: l.x }; if (S.myPos) { a.p_lat = S.myPos.lat; a.p_lng = S.myPos.lng; } return ['venue_list', a]; },
  gs: function (l) { return ['gift_list', { p_big: false, p_q: li('gs').q }]; }, gb: function (l) { return ['gift_list', { p_big: true, p_q: li('gs').q }]; },
  ov: function (l) { return ['owner_venues', { p_q: l.q, p_status: l.x }]; }, oc: function () { return ['owner_check', {}]; },
  og: function (l) { return ['owner_gifts', { p_q: l.q }]; }, oo: function (l) { return ['owner_orders', { p_status: l.x }]; }, op: function () { return ['owner_purchases', {}]; },
  om: function (l) { return ['owner_money', { p_q: l.q }]; }, ol: function (l) { return ['owner_clients', { p_q: l.q }]; }
};
function li(k) { return S.lists[k] || (S.lists[k] = { items: [], q: '', x: k === 'oo' ? 'new' : '', more: false, ok: false }); }
async function loadList(k, more) {
  var l = li(k), want = more ? 1 : Math.min(5, Math.max(1, Math.ceil(l.items.length / 20))), items = more ? l.items : [], seq = l.seq = (l.seq || 0) + 1;
  for (var i = 0; i < want; i++) {
    var c = LIST[k](l); c[1].p_off = items.length; var r = await sb.rpc(c[0], c[1]); if (l.seq !== seq) return;
    if (r.error) { toast(errText(r.error), true); break; }
    l.more = r.data.length > 20; items = items.concat(r.data.slice(0, 20)); if (!l.more) break;
  }
  l.items = items; l.ok = true;
}
async function need(k) { if (!li(k).ok) await loadList(k); return li(k).items; }
async function moreList(k) { await loadList(k, true); var y = window.scrollY; await render(); window.scrollTo(0, y); }
function moreBtn(k) { return li(k).more ? '<button class="btn alt" onclick="this.disabled=true;moreList(\'' + k + '\')">' + t('show_more') + '</button>' : ''; }
function searchBox(k, opts) {
  var l = li(k);
  return '<form class="find" onsubmit="findList(\'' + k + '\');return false"><input id="q_' + k + '" type="search" enterkeyhint="search" placeholder="' + t('search_ph') + '" value="' + esc(l.q) + '"><button class="btn sm" type="submit" aria-label="' + t('find') + '">🔍</button></form>' +
    (opts ? '<select id="x_' + k + '" onchange="findList(\'' + k + '\')">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === l.x ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>' : '');
}
async function findList(k) {
  var l = li(k), q = document.getElementById('q_' + k), x = document.getElementById('x_' + k); if (q) l.q = q.value.trim(); if (x) l.x = x.value; l.items = [];
  await loadList(k); if (k === 'gs') { li('gb').items = []; await loadList('gb'); } var y = window.scrollY; S.keepMap = true; await render(); window.scrollTo(0, y);
}
function byId(list, id) { return (list || []).filter(function (x) { return x.id === id; })[0]; }
function giftBy(id) { return byId(li('gs').items, id) || byId(li('gb').items, id); }
function ringSvg(frac) {
  var r = 52, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(1, frac)));
  return '<svg width="130" height="130" viewBox="0 0 130 130"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc233"/><stop offset="1" stop-color="#ff6fa5"/></linearGradient></defs>' +
    '<circle cx="65" cy="65" r="' + r + '" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="13"/>' +
    '<circle cx="65" cy="65" r="' + r + '" fill="none" stroke="url(#rg)" stroke-width="13" stroke-linecap="round" stroke-dasharray="' + c + '" stroke-dashoffset="' + off + '" transform="rotate(-90 65 65)"/>' +
    '<text x="65" y="72" text-anchor="middle" font-size="28" fill="#fff">🎁</text></svg>';
}
function dOnly(s) { var d = new Date(s), z = function (n) { return ('0' + n).slice(-2); }; return z(d.getDate()) + '.' + z(d.getMonth() + 1) + '.' + d.getFullYear(); }
function ptsState(p) {
  if (!(p.points > 0) || p.status !== 'confirmed') return '';
  var later = new Date(p.points_available_at).getTime() > Date.now();
  if (p.paid_at && !later) return '<span style="color:var(--ok)">' + t('pts_open') + '</span>';
  return later ? t(p.paid_at ? 'pts_from' : 'pts_notbefore', { d: dOnly(p.points_available_at) }) : t('pts_wait_venue');
}
function nextOpen() {
  var w = (S.data.purchases || []).filter(function (p) { return p.points > 0 && p.status === 'confirmed' && new Date(p.points_available_at).getTime() > Date.now(); });
  w.sort(function (a, b) { return new Date(a.points_available_at) - new Date(b.points_available_at); });
  return w[0];
}
function clientHome() {
  var d = S.data, b = d.bal || { total: 0, available: 0, pending: 0 }; b = { total: b.total, available: Math.max(0, b.available), pending: b.pending };
  var next = d.next, frac = 1, msg = d.any_gift ? t('all_gifts') : t('no_gifts');
  if (next) { frac = b.available / next.price_points; msg = t('next_gift', { g: next.title, n: fmt(next.price_points - b.available) }); }
  var h = header() + asksHtml() + phoneCard() + '<div class="card hero pop"><div class="ring">' + ringSvg(frac) + '<div><div class="mute">' + t('your_points') + '</div><div class="big">' + fmt(b.total) + '</div></div></div>' +
    '<p style="margin:10px 0 0;font-weight:700">' + esc(msg) + '</p></div>' +
    '<div class="card"><div class="row"><span>' + t('available') + '</span><b style="color:var(--ok)">' + fmt(b.available) + '</b></div>' +
    '<div class="row"><span>' + t('soon') + '</span><b style="color:#b7791f">' + fmt(b.pending) + '</b></div>' + (nextOpen() ? '<p class="mute">📅 ' + t('next_open', { n: fmt(nextOpen().points), d: dOnly(nextOpen().points_available_at) }) + '</p>' : '') + (b.pending > 0 ? '<p class="mute">' + t('why_wait') + '</p>' : '') + '</div>';
  h += adsHtml('home');
  if (d.set && d.set.first_bonus_points > 0 && !(d.purchases || []).length) h += '<div class="card" style="border:2px solid var(--sun)"><b>🎉 ' + t('first_bonus_offer', { n: fmt(d.set.first_bonus_points), a: fmt(d.set.first_bonus_min_amount) }) + '</b></div>';
  (d.refunds || []).forEach(function (r) {
    var p = r.purchases || {}; var vn = (p.venues && p.venues.name) || '';
    h += '<div class="card" style="border:2px solid var(--pink)"><h3>' + t('refund_ask') + '</h3><p class="mute">' + t('refund_text', { v: esc(vn), a: fmt(p.amount) }) + '</p>' +
      '<button class="btn sm" onclick="answerRefund(\'' + r.id + '\',true)">' + t('confirm') + '</button><button class="btn sm alt" onclick="answerRefund(\'' + r.id + '\',false)">' + t('reject') + '</button></div>';
  });
  var ch = S.profile.last_choice || 'points';
  h += '<h2>' + t('choose') + '</h2><div class="seg"><button class="' + (ch === 'discount' ? 'on' : '') + '" onclick="setChoice(\'discount\')">' + t('opt_discount') + '</button>' +
    '<button class="' + (ch === 'points' ? 'on' : '') + '" onclick="setChoice(\'points\')">' + t('opt_points') + '</button></div><p class="mute">' + t('choose_hint') + ' ' + t('mix_client') + '</p>';
  h += '<div class="card"><h3>💝 ' + t('pg_btn') + '</h3><p class="mute">' + t('pg_hint') + '</p><button class="btn" onclick="pgModal()">' + t('pg_btn') + '</button></div>';
  h += famCard();
  h += '<div class="card"><h3>🎁 ' + t('invite_btn') + '</h3><p class="mute">' + t('invite_hint') + '</p>' + (S.profile.qr_code ? '<p class="mute" style="margin-bottom:0">' + t('promo_mine') + '</p><div style="font-size:28px;font-weight:900;letter-spacing:3px" id="mypromo">' + esc(S.profile.qr_code) + '</div><button class="btn sm alt" onclick="copyPromo()">📋 ' + t('promo_copy') + '</button> ' : '') + '<button class="btn mint" onclick="shareInvite()">📤 ' + t('invite_btn') + '</button></div>';
  return h + tabsBar(clientTabs);
}
var clientTabs = [['home', 'home', '🏠'], ['shops', 'shops_tab', '🏪'], ['gifts', 'gifts', '🎁'], ['hist', 'history', '🧾'], ['qr', 'myqr', '📱']];
async function setChoice(c) { var r = await sb.rpc('set_choice', { p_choice: c }); if (r.error) return toast(errText(r.error), true); S.profile.last_choice = c; render(); }
async function answerRefund(id, yes) {
  var r = await sb.rpc(yes ? 'confirm_refund' : 'reject_refund', { p_refund: id }); if (r.error) return toast(errText(r.error), true);
  await loadClient(); render(); toast(t('saved'));
}
function giftPlace(g) { return g.venue_id ? '🏪 ' + t('at_venue', { v: esc((g.venues && g.venues.name) || '') }) : '🚚 ' + t('by_delivery'); }
function clientGifts() {
  var d = S.data, b = { available: Math.max(0, (d.bal || { available: 0 }).available) }, h = header() + '<h2>' + t('gifts') + '</h2><p class="mute">' + t('available') + ': <b>' + fmt(b.available) + '</b></p>';
  (d.orders || []).filter(function (o) { return o.status === 'ready'; }).forEach(function (o) {
    h += '<div class="card" style="border:2px solid var(--mint)"><b>🎁 ' + esc(o.gifts ? o.gifts.title : '') + '</b><div class="mute">' + t('take_at', { v: esc(o.venues ? o.venues.name : '') }) + (o.venues && o.venues.address ? ', ' + esc(o.venues.address) : '') + '</div><button class="btn mint" onclick="showGiftCode(\'' + o.id + '\')">' + t('show_code') + '</button></div>';
  });
  var ag = adsHtml('gift'); if (ag) h += '<h2>' + t('ad_rec') + '</h2>' + ag;
  if (li('gs').q || li('gs').more || li('gb').more) h += searchBox('gs');
  if (!li('gs').items.length && !li('gb').items.length) h += '<div class="card"><p class="mute">' + t(li('gs').q ? 'no_data' : 'no_gifts') + '</p></div>';
  [[li('gs').items, 'gifts_small', 'gs'], [li('gb').items, 'gifts_big', 'gb']].forEach(function (x) {
    if (!x[0].length) return;
    h += '<h2>' + t(x[1]) + '</h2>';
    x[0].forEach(function (g) {
      var can = b.available >= g.price_points && g.stock > 0, pct = Math.min(100, Math.round(100 * b.available / g.price_points));
      h += '<div class="card"><div class="gift"><div class="ic">' + (g.image_url ? '<img src="' + esc(g.image_url) + '" alt="" style="width:60px;height:60px;border-radius:18px;object-fit:cover">' : '🎁') + '</div><div style="flex:1"><h3>' + esc(g.title) + '</h3><div class="mute">' + fmt(g.price_points) + ' ' + t('pts') + ' · ' + t('left') + ' ' + g.stock + '</div><div class="mute">' + giftPlace(g) + '</div>' +
        '<div class="bar"><i style="width:' + pct + '%"></i></div></div></div>' +
        (g.video_url ? '<button class="btn sm alt" style="margin-top:8px" onclick="showVideo(\'' + g.id + '\')">▶️ ' + t('gv_show') + '</button>' : '') +
        '<button class="btn mint" ' + (can ? '' : 'disabled') + ' onclick="askGift(\'' + g.id + '\')">' + (can ? t('get_gift') : (g.stock <= 0 ? t('out_of_stock') : t('need_more', { n: fmt(g.price_points - b.available) }))) + '</button><button class="btn sm alt" style="margin-top:8px" onclick="shareGift(\'' + g.id + '\')">📤 ' + t('share_gift') + '</button></div>';
    });
    h += moreBtn(x[2]);
  });
  if ((d.orders || []).length) { h += '<h2>' + t('orders') + '</h2><div class="card">';
    d.orders.forEach(function (o) { h += '<div class="row"><span>' + esc(o.gifts ? o.gifts.title : '') + '</span><span class="pill">' + t('order_' + o.status) + '</span></div>'; }); h += '</div>'; }
  return h + tabsBar(clientTabs);
}
function showGiftCode(id) {
  var o = (S.data.orders || []).filter(function (x) { return x.id === id; })[0]; if (!o) return;
  modal('<div class="center"><h3>' + esc(o.gifts ? o.gifts.title : '') + '</h3><p class="mute">' + t('code_hint') + '</p><div id="gqr"></div><p><b style="font-size:22px;letter-spacing:2px">' + esc(o.code) + '</b></p><button class="btn alt" onclick="closeModal()">' + t('close') + '</button></div>');
  if (window.qrcode) { var q = qrcode(0, 'M'); q.addData('HUKIGIFT:' + o.code); q.make(); document.getElementById('gqr').innerHTML = q.createSvgTag(6, 0); }
}
function modal(html) { var m = document.createElement('div'); m.className = 'modal'; m.id = 'modal'; m.innerHTML = '<div class="box pop">' + html + '</div>'; document.body.appendChild(m); }
function closeModal() { if (window._vmap) { try { window._vmap.remove(); } catch (e) {} window._vmap = null; } var m = document.getElementById('modal'); if (m) m.remove(); }
// видео подарка: YouTube открывается здесь же, остальное на своей странице
function ytId(u) { var m = String(u || '').match(/^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/); return m ? m[1] : null; }
function showVideo(id) {
  var g = giftBy(id) || byId(li('og').items, id); if (!g || !/^https:\/\//.test(g.video_url || '')) return;
  var y = ytId(g.video_url); if (!y) { window.open(g.video_url, '_blank', 'noopener'); return; }
  modal('<h3>' + esc(g.title) + '</h3><iframe src="https://www.youtube-nocookie.com/embed/' + y + '?playsinline=1&rel=0" style="width:100%;aspect-ratio:' + (/shorts\//.test(g.video_url) ? '9/14' : '16/9') + ';border:0;border-radius:16px" allow="autoplay; encrypted-media; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe><button class="btn alt" onclick="closeModal()">' + t('close') + '</button>');
}
function goodVideo(u) { return u === '' || /^https:\/\/[^\s"'<>]+$/.test(u); }
function askGift(id) {
  var g = giftBy(id) || {};
  modal('<h3>' + esc(g.title || '') + '</h3><p>' + t('spend_q', { n: fmt(g.price_points) }) + '</p>' + (g.venue_id ? '<p class="mute">' + t('venue_gift_note', { v: esc(g.venues ? g.venues.name : '') }) + '</p>' :
    '<label>' + t('gf_name') + '</label><input id="f_gname" autocomplete="name" maxlength="80" value="' + esc((S.profile && S.profile.display_name) || '') + '"><label>' + t('address') + '</label><textarea id="f_addr" rows="3" placeholder="' + t('address_hint') + '">' + esc((S.profile && S.profile.address) || '') + '</textarea><p class="mute">' + t('gift_delivery_note') + '</p>') +
    '<button class="btn" onclick="orderGift(\'' + id + '\')">' + t('confirm') + '</button><button class="btn alt" onclick="closeModal()">' + t('cancel') + '</button>');
}
async function orderGift(id) {
  var a = val('f_addr'), nm = val('f_gname'), dl = !!document.getElementById('f_gname'); if (dl && nm.length < 2) return toast(t('gf_name'), true); if (dl && a.length < 5) return toast(t('address'), true);
  var r = await sb.rpc('order_gift', { p_gift: id, p_delivery: a || null, p_name: nm || null }); if (!r.error && nm) S.profile.display_name = nm;
  if (r.error) return toast(errText(r.error), true);
  if (a && !S.profile.address) { sb.rpc('set_my_address', { p_address: a }); S.profile.address = a; }
  closeModal(); confetti(); toast(t(r.data && r.data.status === 'ready' ? 'gift_ready_ok' : 'gift_ok')); await loadClient(); await loadList(giftBy(id) && giftBy(id).price_points > 2000 ? 'gb' : 'gs'); render(); if (r.data && r.data.status === 'ready') showGiftCode(r.data.id);
}
function clientHist() {
  var d = S.data, h = header() + '<h2>' + t('history') + '</h2><div class="card">';
  if (!(d.purchases || []).length) h += '<p class="mute">' + t('no_purchases') + '</p>';
  (d.purchases || []).forEach(function (p) {
    var st = p.status === 'refunded' ? '<span class="pill warn">' + t('refunded') + '</span>' : p.status === 'disputed' ? '<span class="pill bad">' + t('disputed') + '</span>' :
      p.status === 'refund_requested' ? '<span class="pill warn">' + t('refund_wait') + '</span>' : '';
    h += '<div class="row"><div><b>' + esc(p.venues ? p.venues.name : '') + '</b><div class="mute">' + dt(p.created_at) + ' ' + st + '</div>' +
      (p.discount_amount > 0 ? '<div class="mute">' + t('disc_got', { n: fmt(p.discount_amount) }) + '</div>' : '') + '</div>' +
      '<div style="text-align:right">' + (p.points > 0 && p.status !== 'refunded' ? '<b style="color:var(--ok)">' + t('pts_earned', { n: fmt(p.points) }) + '</b><div class="mute">' + ptsState(p) + '</div>' : '') +
      (p.status === 'confirmed' ? '<div><button class="btn sm alt" onclick="disputeP(\'' + p.id + '\')">' + t('dispute') + '</button></div>' : '') +
      (p.status !== 'refunded' && !(d.reviewed || {})[p.id] ? '<div><button class="btn sm mint" onclick="askReview(\'' + p.id + '\')">⭐ ' + t('leave_review') + '</button></div>' : '') + '</div></div>';
  });
  h += '</div>';
  if ((d.transfers || []).length) {
    h += '<div class="card"><h3>💝 ' + t('pg_hist') + '</h3>';
    d.transfers.forEach(function (x) { h += '<div class="row"><div>' + t(x.points < 0 ? 'pg_out' : 'pg_in') + '<div class="mute">' + dt(x.created_at) + '</div></div><b>' + (x.points > 0 ? '+' : '') + fmt(x.points) + '</b></div>'; });
    h += '</div>';
  }
  return h + tabsBar(clientTabs);
}
async function disputeP(id) { var r = await sb.rpc('dispute_purchase', { p_purchase: id }); if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadClient(); render(); }
function offerText(q) { if (q.mix && !(q.pts > 0)) return t('of_d1', { d: fmt(q.disc) }); if (q.mix && !(q.disc > 0)) return t('of_p1', { p: fmt(q.pts) }); return q.mix ? t('of_mix', { d: fmt(q.disc), p: fmt(q.pts) }) : t('of_or', { d: fmt(q.disc), p: fmt(q.pts) }); }
function stars(n) { n = Math.round(n || 0); return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n); }
function distKm(a, b) { var R = 6371, dLat = (b.lat - a.lat) * Math.PI / 180, dLng = (b.lng - a.lng) * Math.PI / 180, x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLng / 2) * Math.sin(dLng / 2); return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x)); }
function navLink(v) { var android = /Android/i.test(navigator.userAgent); return android ? 'geo:' + v.lat + ',' + v.lng + '?q=' + v.lat + ',' + v.lng + '(' + encodeURIComponent(v.name) + ')' : 'https://www.google.com/maps/dir/?api=1&destination=' + v.lat + ',' + v.lng; }
function shopCard(v, brief) {
  var hasPos = v.lat != null && v.lng != null, km = hasPos && S.myPos ? distKm(S.myPos, v) : null;
  return (v.photo_url ? '<img class="vph" src="' + esc(v.photo_url) + '" alt="">' : '') + '<b>' + esc(v.name) + '</b> <span class="pill">' + esc(catName(v.category)) + '</span>' + (v.top ? ' <span class="pill warn">⭐ ' + t('ml_top') + '</span>' : '') + (km !== null ? ' <span class="mute">' + t('map_km', { n: km.toFixed(1) }) + '</span>' : '') +
    '<div class="mute">' + esc(v.address || '') + '</div>' +
    (v.hours ? '<div class="mute">🕒 ' + esc(v.hours) + '</div>' : '') + (v.phone ? '<div>📞 <a href="tel:' + esc(telHref(v.phone)) + '">' + esc(v.phone) + '</a></div>' : '') + (v.link && /^https?:\/\//i.test(v.link) ? '<div>🔗 <a href="' + esc(v.link) + '" target="_blank" rel="noopener">' + esc(v.link.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '').slice(0, 40)) + '</a></div>' : '') +
    (v.rating ? '<div style="color:#f5a524;font-size:18px">' + stars(v.rating) + ' <span class="mute">' + v.rating + ' · ' + v.reviews + '</span></div>' : '') +
    (v.q ? '<div class="offer"><span class="mute">' + t('of_from') + '</span><br><b>' + offerText(v.q) + '</b></div>' : '') +
    (v.description ? '<p>' + esc(v.description) + '</p>' : '') + (v.offer ? '<p>🎯 ' + esc(v.offer) + '</p>' : '') +
    (v.phone ? '<a class="btn sm" style="display:inline-block;text-decoration:none;text-align:center" href="tel:' + esc(telHref(v.phone)) + '">📞 ' + t('call') + '</a> ' : '') +
    (hasPos ? '<a class="btn sm mint" style="display:inline-block;text-decoration:none;text-align:center" href="' + esc(navLink(v)) + '">🧭 ' + t('map_route') + '</a> ' : '') +
    (v.reviews > 0 ? '<button class="btn sm alt" onclick="showReviews(\'' + v.id + '\')">' + t('reviews') + '</button>' : '');
}
function clientShops() {
  var l = li('shops');
  var h = header() + '<h2>' + t('shops_tab') + '</h2><div id="shopmap" class="map"></div>' + (S.pins && !S.pins.length ? '<p class="mute">' + t('map_no_pins') + '</p>' : '') +
    searchBox('shops', [['', t('all_cats')]].concat(I18N.hy.cats.map(function (c, i) { return [c, t('cats')[i]]; }))) + '<button class="btn sm alt" onclick="nearMe()">📍 ' + t('map_near') + '</button>';
  l.items.forEach(function (v) { h += '<div class="card">' + shopCard(v) + '</div>'; });
  if (!l.items.length) h += '<div class="card"><p class="mute">' + t('no_data') + '</p></div>';
  return h + moreBtn('shops') + tabsBar(clientTabs);
}
function levelSeg(id, l) { return '<label>' + t('ml_title') + '</label><div class="seg">' + [0, 1, 2, 3].map(function (n) { return '<button style="padding:10px 3px;font-size:13px" class="' + (n === (l == null ? 1 : l) ? 'on' : '') + '" onclick="setLevel(\'' + id + '\',' + n + ')">' + t('ml_' + n) + '</button>'; }).join('') + '</div><p class="mute">' + t('ml_hint') + '</p>'; }
async function setLevel(id, n) {
  var r = await sb.rpc('set_map_level', { p_venue: id, p_level: n }); if (r.error) return toast(errText(r.error), true);
  var v = byId(li('ov').items, id); if (v) v.map_level = n; (S.pins || []).forEach(function (p) { if (p[0] === id) p[5] = n; }); closeModal(); toast(t('saved')); S.keepMap = true; var y = window.scrollY; await render(); window.scrollTo(0, y);
}
async function loadPins() { var own = S.profile && S.profile.role === 'owner'; if (S.pins && Date.now() - S.pinsAt < (own ? 15000 : 300000)) return; var r = await sb.rpc(own ? 'owner_pins' : 'venue_pins'); if (!r.error) { S.pins = r.data || []; S.pinsAt = Date.now(); } }
if (window.L) L.Icon.Default.imagePath = '/';
var TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
var shopMap = null, setMap = null, setPin = null;
async function drawShopMap() {
  var el = document.getElementById('shopmap'); if (!el || !window.L) return;
  await loadPins(); el = document.getElementById('shopmap'); if (!el) return;
  var view = shopMap && S.keepMap ? { c: shopMap.getCenter(), z: shopMap.getZoom() } : null; S.keepMap = false;
  if (shopMap) { shopMap.remove(); shopMap = null; }
  var cat = S.profile && S.profile.role === 'client' ? li('shops').x : '', pts = (S.pins || []).filter(function (p) { return !cat || p[2] === cat; });
  shopMap = L.map(el, { preferCanvas: true }).setView(view ? view.c : S.myPos ? [S.myPos.lat, S.myPos.lng] : [40.18, 44.51], view ? view.z : S.myPos ? 14 : 8);
  L.tileLayer(TILES, { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(shopMap);
  var g = L.markerClusterGroup({ chunkedLoading: true, maxClusterRadius: 60, showCoverageOnHover: false });
  // важность места: 3 крупно и с названием, 2 заметно, 1 обычно, 0 слабо. Важные не прячутся в кружки
  pts.forEach(function (p) { var l = p[5] == null ? 1 : p[5], m = L.marker([p[3], p[4]], { title: p[1], icon: pinIcon(l, p[1], p[6]), zIndexOffset: l * 1000 }).on('click', function () { showShop(p[0]); }); (l >= 2 ? shopMap : g).addLayer(m); }); shopMap.addLayer(g);
  if (S.myPos) L.circleMarker([S.myPos.lat, S.myPos.lng], { radius: 8, color: '#6d5efc' }).addTo(shopMap);
  else if (!view && pts.length) shopMap.fitBounds(pts.map(function (p) { return [p[3], p[4]]; }), { padding: [30, 30], maxZoom: 15 });
}
function pinIcon(l, name, st) {
  var z = [18, 28, 38, 48][l], c = st && st !== 'active' ? '#9a96ad' : ['#a9a4c4', '#6d5efc', '#ff6fa5', '#ffa800'][l];
  return L.divIcon({ className: 'hpin', iconSize: [z, z * 1.3], iconAnchor: [z / 2, z * 1.3], html: '<svg viewBox="0 0 40 52" width="' + z + '" height="' + z * 1.3 + '"><path d="M20 51C20 51 38 31 38 19A18 18 0 1 0 2 19C2 31 20 51 20 51Z" fill="' + c + '" stroke="#fff" stroke-width="3"/>' + (l === 3 ? '<path d="M20 8l3.4 7 7.6 1-5.600 5.300 1.400 7.700-6.800-3.700-6.800 3.700 1.400-7.700L9 16l7.600-1z" fill="#fff"/>' : '<circle cx="20" cy="19" r="7" fill="#fff"/>') + '</svg>' + (l === 3 ? '<b>' + esc(name) + '</b>' : '') });
}
async function showShop(id) {
  if (S.profile && S.profile.role === 'owner') { var q = (S.pins || []).filter(function (x) { return x[0] === id; })[0]; if (!q) return; closeModal(); return modal('<h3>' + esc(q[1]) + '</h3><p class="mute">' + esc(catName(q[2])) + ' · ' + esc(q[7] || '') + '</p><p><span class="pill">' + t('st_' + q[6]) + '</span></p>' + levelSeg(id, q[5]) + '<button class="btn alt" onclick="closeModal()">' + t('close') + '</button>'); }
  var v = byId(li('shops').items, id); if (!v) { var r = await sb.rpc('venue_card', { p_venue: id }); if (r.error) return toast(errText(r.error), true); v = r.data; } if (!v) return;
  closeModal(); modal(shopCard(v) + (v.lat != null && v.lng != null && window.L ? '<div id="vmap" class="map" style="height:200px"></div>' : '') + '<button class="btn alt" style="margin-top:10px" onclick="closeModal()">' + t('close') + '</button>');
  if (v.lat != null && v.lng != null && window.L && document.getElementById('vmap')) {
    var vm = L.map('vmap').setView([v.lat, v.lng], 16); L.tileLayer(TILES, { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(vm); L.marker([v.lat, v.lng], { title: v.name }).addTo(vm); window._vmap = vm; setTimeout(function () { vm.invalidateSize(); }, 80);
  }
}
function adLimit(ads) {
  var day = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Yerevan' });
  ['home', 'gift'].forEach(function (pl) {
    ads[pl] = (ads[pl] || []).filter(function (a) {
      if (!a.max_per_day) return true; var k = 'huki_ad_' + a.id + '_' + day, n = 0;
      try { n = +localStorage.getItem(k) || 0; } catch (e) {}
      if (n >= a.max_per_day) return false; try { localStorage.setItem(k, String(n + 1)); } catch (e) {} return true;
    });
  });
  return ads;
}
function telHref(p) { return String(p || '').replace(/[^\d+]/g, ''); }
function adsHtml(place) {
  var l = (S.data.ads && S.data.ads[place]) || []; if (!l.length) return '';
  return l.map(function (a) {
    return '<div class="card ad" onclick="openAd(\'' + a.id + '\',\'' + a.venue_id + '\')">' + (a.photo_url ? '<img class="adimg" src="' + esc(a.photo_url) + '" alt="">' : '<div class="adimg adnone">🏪</div>') +
      '<div style="flex:1"><span class="pill warn">' + t('ad_tag') + '</span> <b>' + esc(a.name) + '</b><div>' + esc(a.body || a.offer || '') + '</div><div class="mute">' + esc(a.address || '') + '</div></div></div>';
  }).join('');
}
function openAd(id, venueId) { sb.rpc('ad_click', { p_id: id }); showShop(venueId); }
function nearMe() {
  if (!navigator.geolocation) return toast(t('map_geo_fail'), true);
  navigator.geolocation.getCurrentPosition(function (p) { S.myPos = { lat: p.coords.latitude, lng: p.coords.longitude }; li('shops').items = []; loadList('shops').then(render); }, function () { toast(t('map_geo_fail'), true); }, { enableHighAccuracy: true, timeout: 10000 });
}
function drawSetMap() {
  var el = document.getElementById('setmap'), v = S.tab === 'reg' ? {} : curVenue(); if (!el || !window.L || !v) return;
  if (setMap) { setMap.remove(); setMap = null; }
  var has = v.lat != null && v.lng != null; setPin = has ? { lat: v.lat, lng: v.lng } : null;
  setMap = L.map(el).setView(has ? [v.lat, v.lng] : [40.18, 44.51], has ? 16 : 12);
  L.tileLayer(TILES, { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(setMap);
  var mk = has ? L.marker([v.lat, v.lng], { draggable: true, autoPan: true, icon: pinIcon(2, '') }).addTo(setMap) : null;
  function put(lat, lng) { setPin = { lat: lat, lng: lng }; if (!mk) { mk = L.marker([lat, lng], { draggable: true, autoPan: true, icon: pinIcon(2, '') }).addTo(setMap); mk.on('dragend', function () { var p = mk.getLatLng(); setPin = { lat: p.lat, lng: p.lng }; }); } else mk.setLatLng([lat, lng]); }
  if (mk) mk.on('dragend', function () { var p = mk.getLatLng(); setPin = { lat: p.lat, lng: p.lng }; });
  setMap.on('click', function (e) { put(e.latlng.lat, e.latlng.lng); });
  window._setPut = function (lat, lng) { put(lat, lng); setMap.setView([lat, lng], 17); };
}
// адрес сам становится точкой на карте (поиск OpenStreetMap), точку можно подвинуть
var geoLast = '', geoBusy = false;
async function geoFind(q) { var r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=am&accept-language=' + S.lang + '&q=' + encodeURIComponent(q)); if (!r.ok) throw new Error('geo'); return (await r.json())[0]; }
async function findAddr(again) {
  var a = val('v_addr'), msg = document.getElementById('ga_msg'); if (a.length < 4 || geoBusy || (!again && a === geoLast)) return; geoLast = a; geoBusy = true; if (msg) msg.textContent = '…';
  // дома нет на карте: ищем улицу, потом город
  var tries = [a, a.replace(/[,\s]*\d+[^\s,]*\s*$/, ''), a.split(',')[0]].filter(function (x, i, l) { return x.trim().length > 2 && l.indexOf(x) === i; }), f = null, n = 0;
  try { for (; n < tries.length && !f; n++) { if (n) await new Promise(function (ok) { setTimeout(ok, 1100); }); f = await geoFind(tries[n]); } } catch (e) {}
  geoBusy = false; msg = document.getElementById('ga_msg'); if (!msg || !window._setPut) return;
  if (!f) { msg.textContent = '⚠️ ' + t('ga_none'); return; }
  var exact = n === 1 && /building|house|place|amenity|shop|office/.test(f.addresstype || ''); window._setPut(parseFloat(f.lat), parseFloat(f.lon)); if (!exact) setMap.setZoom(15);
  msg.textContent = (exact ? '✅ ' + t('ga_ok') : '📍 ' + t('ga_near')) + ' ' + (f.display_name || '').split(',').slice(0, 4).join(',');
}
function hereVenue() {
  if (!navigator.geolocation) return toast(t('map_geo_fail'), true);
  navigator.geolocation.getCurrentPosition(function (p) { window._setPut(p.coords.latitude, p.coords.longitude); }, function () { toast(t('map_geo_fail'), true); }, { enableHighAccuracy: true, timeout: 10000 });
}
function parseMapLink(x) { var m = x.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || x.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || x.match(/[?&](?:q|ll|query|destination)=(-?\d+\.\d+)(?:,|%2C)(-?\d+\.\d+)/); return m ? { lat: parseFloat(m[1]), lng: parseFloat(m[2]) } : null; }
function useMapLink() { var p = parseMapLink(val('s_glink')); if (!p) return toast(t('map_link_bad'), true); window._setPut(p.lat, p.lng); }
async function saveLoc() {
  if (!setPin) return toast(t('biz_map_hint'), true);
  var r = await sb.rpc('set_venue_place', { p_venue: curVenue().id, p_address: val('v_addr'), p_lat: setPin.lat, p_lng: setPin.lng }); if (r.error) return toast(errText(r.error), true);
  curVenue().address = val('v_addr') || curVenue().address; curVenue().lat = setPin.lat; curVenue().lng = setPin.lng; toast(t('saved'));
}
async function saveContacts() {
  var v = curVenue(), r = await sb.rpc('set_venue_contacts', { p_venue: v.id, p_phone: val('s_cphone'), p_hours: val('s_chours'), p_link: fixLink(val('s_clink')) });
  if (r.error) return toast(errText(r.error), true); v.phone = val('s_cphone') || null; v.hours = val('s_chours') || null; v.link = fixLink(val('s_clink')); toast(t('saved'));
}
async function saveProfile(photo) {
  var v = curVenue(), r = await sb.rpc('set_venue_profile', { p_venue: v.id, p_description: val('s_desc'), p_photo: photo === undefined ? (v.photo_url || '') : photo });
  if (r.error) return toast(errText(r.error), true); v.description = val('s_desc'); if (photo !== undefined) v.photo_url = photo; toast(t('saved'));
}
async function sendImage(file, max) {
  var blob = await resizeImage(file, max), b64 = await new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1]); }; r.onerror = no; r.readAsDataURL(blob); });
  var r = await sb.rpc('image_save', { p_mime: 'image/jpeg', p_b64: b64 }); if (r.error) throw new Error('img'); return '/img/' + r.data + '.jpg';
}
async function uploadVenuePhoto(inp) {
  var f = inp.files && inp.files[0]; if (!f) return;
  try { await saveProfile(await sendImage(f, 1000)); render(); } catch (e) { toast(t('error'), true); }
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
// категория хранится одинаково (по-армянски), показывается на языке экрана
function catOptions() { return I18N.hy.cats.map(function (c, i) { return '<option value="' + esc(c) + '">' + esc(t('cats')[i]) + '</option>'; }).join(''); }
function catName(c) { var i = I18N.hy.cats.indexOf(c); if (i < 0) i = I18N.ru.cats.indexOf(c); return i < 0 ? (c || '') : t('cats')[i]; }
function regForm() {
  var h = header() + '<h2>' + t('reg_venue') + '</h2><div class="card"><label>' + t('v_name') + '</label><input id="v_name"><label>' + t('v_cat') + '</label><select id="v_cat">' +
    catOptions() + '</select><label>' + t('v_addr') + '</label><input id="v_addr" placeholder="' + t('v_addr_ph') + '" onchange="findAddr()"><button class="btn sm mint" type="button" onclick="findAddr(true)">🔎 ' + t('ga_btn') + '</button><p id="ga_msg" class="mute"></p>' +
    '<h3>📍 ' + t('biz_map') + '</h3><p class="mute">' + t('biz_map_hint') + '</p><div id="setmap" class="map"></div><button class="btn sm alt" onclick="hereVenue()">📍 ' + t('biz_here') + '</button>' +
    '<label>' + t('v_phone') + '</label><input id="v_phone" type="tel" autocomplete="tel"><p class="mute">' + t('v_phone_need') + '</p>' +
    '<label>' + t('v_hours') + '</label><input id="v_hours" maxlength="120" placeholder="' + t('v_hours_ph') + '"><label>' + t('v_link') + '</label><input id="v_link" inputmode="url" maxlength="200" placeholder="https://">' +
    '<label>' + t('v_desc') + '</label><textarea id="v_desc" rows="2" maxlength="600"></textarea><label>' + t('v_contact_hint') + '</label><input id="v_contact">' +
    '<details class="more"><summary>' + t('more_optional') + '</summary>' +
    '<label>' + t('v_tax') + '</label><input id="v_tax">' +
    '<h3>' + t('v_terms') + '</h3><label>' + t('v_pct') + '</label><input id="v_pct" type="number" step="0.1" min="0" max="50">' +
    '<label>' + t('return_days') + '</label><input id="v_days" type="number" min="1" max="60" value="14"><label>' + t('offer_label') + '</label><textarea id="v_offer" rows="2" maxlength="200"></textarea></details>' +
    '<button class="btn" onclick="registerVenue()">' + t('send') + '</button></div>';
  return h;
}
function fixLink(x) { x = String(x || '').trim(); return x ? (/^https?:\/\//i.test(x) ? x : 'https://' + x) : null; }
async function registerVenue() {
  var n = val('v_name'), pin = setPin; if (!n) return toast(t('v_name'), true);
  if (val('v_phone').replace(/\D/g, '').length < 6) { var ph = document.getElementById('v_phone'); if (ph) ph.scrollIntoView({ block: 'center' }); return toast(t('v_phone_need'), true); }
  if (window.L && !pin) { var mp = document.getElementById('setmap'); if (mp) mp.scrollIntoView({ block: 'center' }); return toast(t('reg_need_map'), true); }
  var r = await sb.rpc('register_venue', { p_name: n, p_category: val('v_cat'), p_address: val('v_addr'), p_phone: val('v_phone'), p_contact: val('v_contact'), p_description: val('v_desc'), p_tax_id: val('v_tax'), p_pct: val('v_pct') === '' ? null : parseFloat(val('v_pct')), p_return_days: val('v_days') === '' ? null : parseInt(val('v_days'), 10), p_offer: val('v_offer') || null, p_hours: val('v_hours') || null, p_link: fixLink(val('v_link')) });
  if (r.error) return toast(errText(r.error), true);
  if (pin && r.data && r.data.id) { var l = await sb.rpc('set_venue_location', { p_venue: r.data.id, p_lat: pin.lat, p_lng: pin.lng }); if (l.error) toast(errText(l.error), true); }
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
  h += '<div id="queue">' + queueHtml() + '</div>';
  var c = S.data.client;
  h += '<div class="card"><label>' + t('client_code') + '</label><input id="c_code" placeholder="HK-XXXXXXXX / G-XXXXXXXX" autocapitalize="characters" value="' + esc(c ? c.code : '') + '">' +
    '<div class="two"><button class="btn sm alt" style="width:100%" onclick="findClient()">' + t('find') + '</button>' +
    '<button class="btn sm mint" style="width:100%" onclick="' + (S.scan ? 'stopScan();render()' : 'startScan()') + '">' + (S.scan ? t('stop_scan') : t('scan')) + '</button></div>' +
    (S.scan ? '<video id="cam" playsinline muted></video><canvas id="camc" style="display:none"></canvas>' : '') + '</div>';
  var gf = S.data.giftFound;
  if (gf) h += '<div class="card pop" style="border:2px solid var(--mint)"><h3>🎁 ' + esc(gf.title) + '</h3><div class="mute">' + esc(gf.name || '') + '</div>' + (gf.status === 'ready' ? '<button class="btn mint" onclick="redeemGift()">' + t('give_gift') + '</button>' : '<p style="color:var(--bad)"><b>' + t('gift_used') + '</b></p>') + '</div>';
  if (c && c.id) h += '<div class="card pop"><b>' + esc(c.name || '') + '</b><div class="mute">' + (curVenue().mix_discount_share != null ? modeText(curVenue()) : t('client_chose') + ': ' + (c.choice === 'discount' ? t('opt_discount') : t('opt_points'))) + '</div>' +
    '<label>' + t('amount') + '</label><input id="c_amt" type="number" inputmode="numeric" placeholder="20000"><button class="btn" onclick="doPurchase()">' + t('q_send') + '</button></div>';
  return h + tabsBar(vTabs());
}
async function findClient(codeIn) {
  var code = (codeIn || val('c_code')).replace(/^HUKI:/i, '').toUpperCase();
  if (/^(HUKIGIFT:)?G-/.test(code)) return findGift(code.replace(/^HUKIGIFT:/, ''));
  S.data.giftFound = null;
  if (!code) return;
  var r = await sb.rpc('lookup_client', { p_code: code });
  if (r.error || !r.data || !r.data.length) { S.data.client = null; render(); return toast(t('client_not_found'), true); }
  var c = r.data[0]; S.data.client = { id: c.client_id, name: c.display_name, choice: c.choice, code: code }; render();
}
async function findGift(code) {
  var r = await sb.rpc('gift_by_code', { p_code: code, p_venue: curVenue().id }), g = r.data && r.data[0];
  S.data.client = null; S.data.giftFound = g ? { code: code, title: g.title, name: g.client_name, status: g.status } : null; render();
  if (r.error || !g) toast(r.error ? errText(r.error) : t('gift_code_bad'), true);
}
async function redeemGift() {
  var g = S.data.giftFound; if (!g) return;
  var r = await sb.rpc('redeem_gift', { p_code: g.code, p_venue: curVenue().id });
  if (r.error) return toast(errText(r.error), true);
  S.data.giftFound = null; confetti(); toast(t('gift_given')); await loadVenue(); render();
}
async function doPurchase() {
  var a = parseInt(val('c_amt'), 10), c = S.data.client; if (!(a > 0) || !c) return toast(t('amount'), true);
  var r = await sb.rpc('offer_purchase', { p_client: c.id, p_venue: curVenue().id, p_amount: a });
  if (r.error) return toast(errText(r.error), true);
  S.data.client = null; toast(t('q_sent')); await pollQueue(true); render();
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

// очередь у кассы: клиент отметился → сумма → клиент подтвердил
function queueHtml() {
  var q = S.data.queue || [], mgr = curVenue().myRole === 'manager'; if (!q.length) return '';
  return q.map(function (r) {
    var n = '<b style="font-size:18px">' + esc(r.client || '') + '</b> ', x = "'" + r.id + "'";
    if (r.status === 'here') return '<div class="card pop" style="border:2px solid var(--pink)">' + n + '<span class="pill warn">' + t('q_here') + '</span><label>' + t('amount') + '</label><input class="qa" id="q_' + r.id + '" type="number" inputmode="numeric" placeholder="20000"><button class="btn" onclick="offerTo(' + x + ')">' + t('q_send') + '</button><button class="btn sm alt" onclick="cancelOffer(' + x + ')">' + t('q_drop') + '</button></div>';
    if (r.status === 'pending') return '<div class="card" style="border:2px solid var(--sun)">' + n + '· ' + fmt(r.amount) + ' ֏<div class="mute">⏳ ' + t('q_wait') + ' · ' + dt(r.at) + '</div><button class="btn sm alt" onclick="cancelOffer(' + x + ')">' + t('cancel') + '</button></div>';
    if (r.status === 'rejected') return '<div class="card" style="border:2px solid var(--bad)">' + n + '· ' + fmt(r.amount) + ' ֏<p style="color:var(--bad);font-weight:800">✖ ' + t('q_no') + '</p></div>';
    return '<div class="card" style="border:2px solid var(--mint)">' + n + '· ' + fmt(r.amount) + ' ֏<p style="color:var(--ok);font-weight:800;margin:4px 0">✓ ' + t('q_yes') + '</p><div class="mute">' + t('to_pay') + '</div><div class="big">' + fmt(r.to_pay) + ' ֏</div>' + (mgr ? markSeg({ id: r.pid, mark: r.mark }) : '') + '</div>';
  }).join('');
}
var queueAt = 0;
async function pollQueue(force) {
  if (!S.user || !S.myVenues.length) return; queueAt = Date.now();
  var r = await sb.rpc('venue_queue', { p_venue: curVenue().id }); if (r.error || !S.user) return;
  var was = JSON.stringify(S.data.queue || []); if (was === JSON.stringify(r.data)) return; S.data.queue = r.data;
  if (r.data.some(function (x) { return x.status === 'confirmed'; })) sb.rpc('venue_purchases', { p_venue: curVenue().id }).then(function (z) { if (!z.error) S.data.vp = z.data; });
  var el = document.getElementById('queue'); if (!el || force) return;
  // не стираем то, что кассир уже печатает
  var keep = {}; el.querySelectorAll('.qa').forEach(function (i) { keep[i.id] = i.value; }); var f = document.activeElement && document.activeElement.className === 'qa' ? document.activeElement.id : '';
  el.innerHTML = queueHtml(); Object.keys(keep).forEach(function (k) { var i = document.getElementById(k); if (i) i.value = keep[k]; }); if (f && document.getElementById(f)) document.getElementById(f).focus();
}
async function offerTo(id) {
  var a = parseInt(val('q_' + id), 10); if (!(a > 0)) return toast(t('amount'), true);
  var r = await sb.rpc('offer_purchase', { p_venue: curVenue().id, p_amount: a, p_request: id }); if (r.error) return toast(errText(r.error), true);
  toast(t('q_sent')); await pollQueue();
}
async function cancelOffer(id) { var r = await sb.rpc('cancel_offer', { p_id: id }); if (r.error) toast(errText(r.error), true); await pollQueue(); }
async function loadVenue() {
  var v = curVenue(); if (!v) return; var r = await sb.rpc('venue_home', { p_venue: v.id }), d = S.data;
  if (r.error) { d.vp = d.vp || []; return toast(errText(r.error), true); }
  d.vp = r.data.vp; d.vpMore = d.vp.length >= 50; d.inv = r.data.inv; d.staff = r.data.staff; d.queue = r.data.claims; Object.assign(v, r.data.v);
  if (v.myRole === 'manager') await loadStats();
}
async function moreVp() {
  var d = S.data, r = await sb.rpc('venue_purchases', { p_venue: curVenue().id, p_before: d.vp[d.vp.length - 1].created_at }); if (r.error) return toast(errText(r.error), true);
  d.vp = d.vp.concat(r.data); d.vpMore = r.data.length >= 50; var y = window.scrollY; await render(); window.scrollTo(0, y);
}
function canRefund(p) { var v = curVenue(); return p.status === 'confirmed' && Date.now() < new Date(p.created_at).getTime() + v.return_days * 86400000; }
function venuePurchases() {
  var v = curVenue(), h = venueHeader() + '<h2>' + t('purchases') + '</h2>' + (v.myRole === 'manager' ? '<p class="mute">' + t('mk_hint') + '</p>' : '') + '<div class="card scroll">';
  if (!(S.data.vp || []).length) h += '<p class="mute">' + t('no_purchases') + '</p>';
  (S.data.vp || []).forEach(function (p) {
    h += '<div class="row"><div><b>' + fmt(p.amount) + ' ֏</b> ' + (p.status !== 'confirmed' ? '<span class="pill warn">' + t('ps_' + p.status) + '</span>' : '') +
      '<div class="mute">' + dt(p.created_at) + (p.paid_at ? ' · ' + t('paid') : '') + '</div></div><div style="text-align:right">' +
      (canRefund(p) ? '<button class="btn sm alt" onclick="reqRefund(\'' + p.id + '\')">' + t('refund') + '</button>' : '') +
      (v.myRole === 'manager' ? '<button class="btn sm alt" onclick="toggleMark(\'' + p.id + '\',\'' + (p.mark === 'green' ? 'red' : 'green') + '\')">' + (p.mark === 'green' ? '🟢 ' + t('mk_green') : '🔴 ' + t('mk_red')) + '</button>' : '') + '</div></div>';
  });
  return h + '</div>' + (S.data.vpMore ? '<button class="btn alt" onclick="this.disabled=true;moreVp()">' + t('show_more') + '</button>' : '') + tabsBar(vTabs());
}
async function reqRefund(id) { var r = await sb.rpc('request_refund', { p_purchase: id }); if (r.error) return toast(errText(r.error), true); toast(t('refund_sent')); await loadVenue(); render(); }
// отметка заведения: красный акт показывает все покупки, зелёный только отмеченные зелёным
function markSeg(p) {
  return '<label>' + t('mk_title') + '</label><div class="seg">' + [['green', '🟢'], ['red', '🔴']].map(function (x) { return '<button class="' + ((p.mark === 'green' ? 'green' : 'red') === x[0] ? 'on' : '') + '" onclick="toggleMark(\'' + p.id + '\',\'' + x[0] + '\')">' + x[1] + ' ' + t('mk_' + x[0]) + '</button>'; }).join('') + '</div><p class="mute">' + t('mk_hint') + '</p>';
}
async function toggleMark(id, m) { var r = await sb.rpc('set_mark', { p_purchase: id, p_mark: m }); if (r.error) return toast(errText(r.error), true); var p = byId(S.data.vp, id); if (p) p.mark = m; (S.data.queue || []).forEach(function (q) { if (q.pid === id) q.mark = m; }); loadStats(); var y = window.scrollY; await render(); window.scrollTo(0, y); }
async function loadStats() { var r = await sb.rpc('venue_stats', { p_venue: curVenue().id, p_days: S.repDays === undefined ? 30 : S.repDays }); S.data.stats = r.data || {}; }
async function setRep(n) { S.repDays = n; if (S.profile.role === 'owner') await loadDash(); else await loadStats(); render(); }
function periodSeg() { var c = S.repDays === undefined ? 30 : S.repDays; return '<div class="seg">' + [[14, 'p14'], [30, 'p30'], [0, 'pall']].map(function (x) { return '<button class="' + (c === x[0] ? 'on' : '') + '" onclick="setRep(' + x[0] + ')">' + t(x[1]) + '</button>'; }).join('') + '</div>'; }
function rowKV(k, v, c) { return '<div class="row"><span>' + k + '</span><b' + (c ? ' style="color:' + c + '"' : '') + '>' + v + '</b></div>'; }
function venueReport() {
  var a = S.data.stats || {}, h = venueHeader() + '<h2>' + t('report') + '</h2>' + periodSeg();
  h += '<div class="card"><h3>' + t('st_clients') + '</h3>' + rowKV('🆕 ' + t('st_new'), fmt(a.new)) + rowKV('🔁 ' + t('st_back'), fmt(a.returned)) + rowKV('💰 ' + t('st_back_sum'), fmt(a.returned_amount) + ' ֏', 'var(--ok)') + rowKV('🎁 ' + t('st_gifts'), fmt(a.gifts)) + '<p class="mute">' + t('st_hint') + '</p></div>';
  h += '<div class="card"><h3>' + t('st_money') + '</h3>' + rowKV(t('d_n'), fmt(a.n)) + rowKV(t('sum'), fmt(a.amount) + ' ֏') + rowKV(t('total_fee'), fmt(a.fee) + ' ֏') + rowKV(t('st_debt'), fmt(a.unpaid) + ' ֏') + (a.credit > 0 ? rowKV(t('st_credit'), '−' + fmt(a.credit) + ' ֏', 'var(--ok)') : '') + '</div>' +
    '<button class="btn" style="background:linear-gradient(135deg,#e5484d,#ff6fa5)" onclick="csv(\'all\')">⬇ ' + t('red_act') + '</button>' +
    '<button class="btn mint" onclick="csv(\'green\')">⬇ ' + t('green_act') + '</button><p class="mute">' + t('report_hint') + ' ' + t('act_all_time') + '</p>';
  h += '<h2>' + t('invoices') + '</h2><div class="card">';
  if (!(S.data.inv || []).length) h += '<p class="mute">' + t('no_data') + '</p>';
  (S.data.inv || []).forEach(function (i) { h += '<div class="row"><div>' + dt(i.created_at) + '<div class="mute">' + i.purchases_count + ' ' + t('purchases_n') + (i.credit_total > 0 ? '<br>' + fmt(i.fee_total) + ' − ' + fmt(i.credit_total) + ' (' + t('inv_credit') + ')' : '') + '</div></div><div style="text-align:right"><b>' + fmt(i.amount) + ' ֏</b><div><span class="pill ' + (i.paid ? 'ok' : 'warn') + '">' + (i.paid ? t('paid') : t('unpaid')) + '</span></div></div></div>'; });
  h += '</div>';
  return h + tabsBar(vTabs());
}
async function csv(kind) {
  var H = I18N.hy, list = [], before = null;
  while (true) {
    var r = await sb.rpc('venue_purchases', { p_venue: curVenue().id, p_before: before, p_green: kind === 'green', p_limit: 2000 }); if (r.error) return toast(errText(r.error), true);
    list = list.concat(r.data); if (r.data.length < 2000) break; before = r.data[r.data.length - 1].created_at;
  }
  var sm = { a: 0, d: 0, p: 0, f: 0 };
  var rows = [[kind === 'green' ? H.act_green_title : H.act_red_title], [curVenue().name], H.act_cols];
  list.forEach(function (p) {
    if (p.status !== 'refunded') { sm.a += p.amount; sm.d += p.discount_amount; sm.p += p.to_pay; sm.f += p.network_fee; }
    var x = new Date(p.created_at), z = function (n) { return ('0' + n).slice(-2); };
    rows.push([z(x.getDate()) + '.' + z(x.getMonth() + 1) + '.' + x.getFullYear() + ' ' + z(x.getHours()) + ':' + z(x.getMinutes()), p.amount, p.discount_amount, p.to_pay, p.network_fee, H['ps_' + p.status] || p.status, p.paid_at ? H.act_yes : H.act_no]);
  });
  rows.push([H.act_total, sm.a, sm.d, sm.p, sm.f, '', '']);
  var cell = function (c) { c = String(c == null ? '' : c); if (/^[=+\-@]/.test(c) && isNaN(c)) c = "'" + c; return /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; };
  var text = '\ufeff' + rows.map(function (r) { return r.map(cell).join(';'); }).join('\r\n');
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = (kind === 'green' ? 'green_act_' : 'red_act_') + new Date().toISOString().slice(0, 10) + '.csv'; document.body.appendChild(a); a.click(); a.remove();
}
function venueSettings() {
  var v = curVenue(), h = venueHeader() + '<h2>' + t('settings') + '</h2>';
  h += '<div class="card center"><h3>' + t('sticker_title') + '</h3><div id="stk"></div><p class="mute">' + t('sticker_hint') + '</p><button class="btn" onclick="printSticker()">🖨 ' + t('sticker_print') + '</button></div>';
  h += '<div class="card"><h3>📍 ' + t('biz_map') + '</h3><p class="mute">' + t('biz_move_hint') + '</p><label>' + t('v_addr') + '</label><input id="v_addr" maxlength="200" value="' + esc(v.address || '') + '"><button class="btn sm mint" type="button" onclick="findAddr(true)">🔎 ' + t('ga_btn') + '</button><p id="ga_msg" class="mute"></p><div id="setmap" class="map" style="height:360px"></div><button class="btn sm alt" onclick="hereVenue()">📍 ' + t('biz_here') + '</button><details class="more"><summary>' + t('biz_link') + '</summary><input id="s_glink" placeholder="https://..."><button class="btn sm alt" onclick="useMapLink()">' + t('biz_link_use') + '</button></details><button class="btn" onclick="saveLoc()">' + t('biz_save_loc') + '</button></div>';
  h += '<div class="card"><h3>📞 ' + t('biz_contacts') + '</h3><p class="mute">' + t('biz_contacts_hint') + '</p><label>' + t('v_phone') + '</label><input id="s_cphone" type="tel" maxlength="25" value="' + esc(v.phone || '') + '"><label>' + t('v_hours') + '</label><input id="s_chours" maxlength="120" placeholder="' + t('v_hours_ph') + '" value="' + esc(v.hours || '') + '"><label>' + t('v_link') + '</label><input id="s_clink" inputmode="url" maxlength="200" placeholder="https://" value="' + esc(v.link || '') + '"><button class="btn sm" onclick="saveContacts()">' + t('save') + '</button></div>';
  h += '<div class="card"><h3>' + t('biz_profile') + '</h3><p class="mute">' + t('biz_profile_hint') + '</p>' + (v.photo_url ? '<img class="vph" src="' + esc(v.photo_url) + '" alt="">' : '') +
    '<label class="btn sm alt" style="display:inline-block;cursor:pointer;margin:6px 0">' + t('biz_photo') + '<input type="file" accept="image/*" style="display:none" onchange="uploadVenuePhoto(this)"></label>' +
    '<label>' + t('biz_desc') + '</label><textarea id="s_desc" rows="3" maxlength="600">' + esc(v.description || '') + '</textarea><button class="btn sm" onclick="saveProfile()">' + t('save') + '</button></div>';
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
  var r = await sb.rpc('add_staff', { p_venue: curVenue().id, p_phone: val('s_phone'), p_role: val('s_role') });
  if (r.error) return toast(/no account/.test(r.error.message) ? t('staff_hint') : errText(r.error), true); toast(t('saved')); await loadVenue(); render();
}

// ---------- владелец сети ----------
var ownerTabs = [['o_main', 'o_main', '📊'], ['o_venues', 'venues', '🏪'], ['o_check', 'check_tab', '⚖️'], ['o_rules', 'rules', '％'], ['o_gifts', 'gifts', '🎁'], ['o_orders', 'orders', '📦']];
async function loadOwner() {
  var k = { o_venues: 'ov', o_check: 'oc', o_gifts: 'og', o_orders: 'oo', o_money: 'om', o_clients: 'ol' }[S.tab]; S.data.dash = null;
  if (k) await loadList(k); else if (S.tab === 'o_rules') await loadRules(); else { await loadDash(); await loadList('op'); }
}
async function loadRules() { var r = await sb.rpc('owner_rules'); S.data.rules = r.data || []; }
async function ownerTab(tab) {
  if (tab === 'o_check') { await need('oc'); return ownerCheck; } if (tab === 'o_gifts') { await need('og'); return ownerGifts; } if (tab === 'o_orders') { await need('oo'); return ownerOrders; }
  if (tab === 'o_money') { await need('om'); return ownerMoney; } if (tab === 'o_clients') { await need('ol'); return ownerClients; }
  if (tab === 'o_ads') { var ra = await sb.rpc('owner_ads'); S.data.oads = ra.data || []; return ownerAds; }
  if (tab === 'o_venues') { await need('ov'); return ownerVenues; } if (tab === 'o_rules') { if (!S.data.rules) await loadRules(); return ownerRules; }
  if (!S.data.dash) await loadDash(); await need('op'); return ownerMain;
}
async function loadDash() { var r = await sb.rpc('owner_dashboard', { p_days: S.repDays === undefined ? 30 : S.repDays }); S.data.dash = r.data || {}; S.data.set = S.data.dash.set || {}; if (r.error) toast(errText(r.error), true); }
// одна покупка глазами владельца сети: сколько платит заведение, сколько получил клиент, сколько осталось
function opRow(p) {
  var off = p.status === 'refunded';
  return '<details class="more"><summary><b>' + fmt(p.amount) + ' ֏</b> · ' + esc(p.venue) + (p.status !== 'confirmed' ? ' <span class="pill warn">' + t('ps_' + p.status) + '</span>' : '') + '<br><span class="mute">' + dt(p.created_at) + ' · ' + esc(p.client || '') + (off ? '' : ' · ' + t('op_left') + ': <b style="color:var(--ok)">' + fmt(p.left) + ' ֏</b>') + '</span></summary>' +
    (off ? '<p class="mute">' + t('op_refunded') + '</p>' : rowKV(t('op_fee'), fmt(p.fee) + ' ֏') + (p.discount > 0 ? rowKV(t('op_client') + ': ' + t('op_disc'), fmt(p.discount) + ' ֏') : '') + (p.points > 0 ? rowKV(t('op_client') + ': ' + t('op_pts'), fmt(p.points)) : '') + (p.bonus > 0 ? rowKV(t('op_client') + ': ' + t('op_bonus'), fmt(p.bonus) + ' ' + t('op_pts')) : '') + rowKV(t('op_left'), fmt(p.left) + ' ֏', 'var(--ok)')) + '</details>';
}
// деньги от каждого заведения и баллы каждого клиента
function backBtn() { return '<button class="btn sm alt" onclick="go(\'o_main\')">← ' + t('back') + '</button>'; }
function ownerMoney() {
  var h = header() + backBtn() + '<h2>🏪 ' + t('om_title') + '</h2><p class="mute">' + t('om_hint') + '</p>' + searchBox('om');
  li('om').items.forEach(function (v) {
    h += '<div class="card"><h3>' + esc(v.name) + '</h3>' + rowKV(t('d_n'), fmt(v.n) + ' · ' + fmt(v.turnover) + ' ֏') + rowKV(t('om_fee'), fmt(v.fee) + ' ֏') + rowKV(t('om_gifts'), fmt(v.gifts) + ' ֏', 'var(--violet)') + rowKV(t('op_left'), fmt(v.left) + ' ֏', 'var(--ok)') + rowKV(t('om_paid'), fmt(v.paid) + ' ֏') + rowKV(t('om_wait'), fmt(v.wait) + ' ֏') + '</div>';
  });
  if (!li('om').items.length) h += '<div class="card"><p class="mute">' + t('no_data') + '</p></div>';
  return h + moreBtn('om') + tabsBar(ownerTabs);
}
function ownerClients() {
  var h = header() + backBtn() + '<h2>👥 ' + t('ol_title') + '</h2>' + searchBox('ol');
  li('ol').items.forEach(function (c) {
    h += '<div class="card"><h3>' + esc(c.name || fmtPhone(c.phone)) + '</h3><p class="mute">' + esc(fmtPhone(c.phone)) + '</p>' + rowKV(t('ol_total'), fmt(c.total)) + rowKV(t('ol_ready'), fmt(c.ready), 'var(--ok)') + rowKV(t('ol_drams'), fmt(c.drams) + ' ֏', 'var(--violet)') + rowKV(t('ol_gifts'), fmt(c.gifts_n) + ' · ' + fmt(c.gifts_points)) + rowKV(t('d_n'), fmt(c.n) + ' · ' + fmt(c.spent) + ' ֏') + '<button class="btn sm alt" onclick="ownerLink(\'' + c.id + '\')">🔑 ' + t('ol_link') + '</button></div>';
  });
  if (!li('ol').items.length) h += '<div class="card"><p class="mute">' + t('no_data') + '</p></div>';
  return h + moreBtn('ol') + tabsBar(ownerTabs);
}
function ownerMain() {
  var a = S.data.dash || {}, st = S.data.set || {}, h = header() + '<h2>' + t('o_main') + '</h2>' + periodSeg();
  var todo = [[a.pending, 'td_pending', 'o_venues'], [a.checks, 'td_checks', 'o_check'], [a.orders, 'td_orders', 'o_orders']].filter(function (x) { return x[0] > 0; });
  if (todo.length) h += '<div class="card" style="border:2px solid var(--pink)"><h3>' + t('td_title') + '</h3>' + todo.map(function (x) { return '<div class="row" style="cursor:pointer" onclick="go(\'' + x[2] + '\')"><span>' + t(x[1]) + '</span><b>' + x[0] + ' →</b></div>'; }).join('') + '</div>';
  h += '<button class="btn" onclick="go(\'o_money\')">🏪 ' + t('om_title') + '</button><button class="btn mint" onclick="go(\'o_clients\')">👥 ' + t('ol_title') + '</button><button class="btn alt" onclick="go(\'o_ads\')">📣 ' + t('ads_title') + '</button>';
  h += '<div class="card"><h3>' + t('st_money') + '</h3>' + rowKV(t('d_fee'), fmt(a.fee) + ' ֏') + rowKV('− ' + t('d_cost_points'), fmt(a.cost_points) + ' ֏') + rowKV('− ' + t('d_cost_bonus'), fmt(a.cost_bonus) + ' ֏') + rowKV('= ' + t('d_income'), fmt(a.income) + ' ֏', 'var(--ok)') + '<p class="mute">' + t('d_income_hint') + '</p>' + rowKV(t('d_turnover'), fmt(a.turnover) + ' ֏') + rowKV(t('d_n'), fmt(a.n)) + rowKV(t('d_points_live'), fmt(a.points_live)) + '</div><div class="card"><h3>🎁 ' + t('gf_title') + '</h3>' + rowKV(t('gf_need'), fmt(a.gift_fund) + ' ֏', 'var(--violet)') + '<p class="mute">' + t('gf_hint') + '</p>' + rowKV(t('gf_spent'), fmt(a.gifts_n) + ' · ' + fmt(a.gifts_points) + ' ' + t('op_pts')) + rowKV(t('gf_paid'), fmt(a.paid) + ' ֏') + rowKV('− ' + t('gf_cost'), fmt(a.gifts_cost) + ' ֏') + rowKV('= ' + t('gf_rest'), fmt((a.paid || 0) - (a.gifts_cost || 0)) + ' ֏', (a.paid || 0) >= (a.gifts_cost || 0) ? 'var(--ok)' : 'var(--bad)') + '<p class="mute">' + t('gf_rest_hint') + '</p>' + (a.at && Date.now() - new Date(a.at) > 90000 ? '<p class="mute">' + t('data_at', { d: dt(a.at) }) + '</p>' : '') + '</div>';
  h += '<div class="card"><h3>' + t('op_title') + '</h3><p class="mute">' + t('op_hint') + '</p>' + (li('op').items.map(opRow).join('') || '<p class="mute">' + t('no_purchases') + '</p>') + '</div>' + moreBtn('op');
  h += '<div class="card"><h3>' + t('d_debts') + '</h3>' + (a.debt_n > 1 ? rowKV(t('debt_total', { n: fmt(a.debt_n) }), fmt(a.debt_total) + ' ֏') + (a.debt_late > 0 ? rowKV(t('d_late'), fmt(a.debt_late) + ' ֏', 'var(--bad)') : '') : '') + ((a.debts || []).length ? a.debts.map(function (x) {
    return '<div class="row"><div><b>' + esc(x.name) + '</b>' + (x.late > 0 ? ' <span class="pill bad">' + t('d_late') + '</span>' : '') + (x.credit > 0 ? '<div class="mute">' + t('d_credit') + ': ' + fmt(x.credit) + ' ֏</div>' : '') + '</div><b>' + fmt(x.unpaid) + ' ֏</b></div>'; }).join('') : '<p class="mute">' + t('d_nodebts') + '</p>') + '<p class="mute">' + t('d_auto') + '</p></div>';
  h += '<div class="card"><h3>' + t('d_people') + '</h3>' + rowKV(t('d_clients'), fmt(a.clients)) + rowKV(t('d_clients_new'), fmt(a.clients_new)) + rowKV(t('d_buyers'), fmt(a.buyers)) + rowKV(t('d_venues'), fmt(a.venues)) + '</div>';
  h += '<div class="card"><h3>🎉 ' + t('fb_title') + '</h3><p class="mute">' + t('fb_hint') + '</p><div class="two"><div><label>' + t('fb_points') + '</label><input id="fb_p" type="number" inputmode="numeric" min="0" value="' + (st.first_bonus_points || 0) + '"></div><div><label>' + t('fb_min') + '</label><input id="fb_m" type="number" inputmode="numeric" min="0" value="' + (st.first_bonus_min_amount || 0) + '"></div></div><button class="btn" onclick="saveFirstBonus()">' + t('save') + '</button></div>';
  return h + tabsBar(ownerTabs);
}
async function saveFirstBonus() {
  var a = parseInt(val('fb_p'), 10), m = parseInt(val('fb_m'), 10); if (!(a >= 0) || !(m >= 0)) return toast(t('error'), true);
  var r = await sb.rpc('set_first_bonus', { p_points: a, p_min: m }); if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadOwner(); render();
}
async function settleCredits(id) { var r = await sb.rpc('settle_credits', { p_venue: id }); if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadOwner(); render(); }
function venueRule(v) { return v.rule && v.rule.id ? v.rule : null; }
function venueMode(v) { var m = v.mix_discount_share; return m == null ? 'pick' : m === 100 ? 'disc' : m === 0 ? 'pts' : 'mix'; }
function modeText(v) { return t('md_' + venueMode(v)); }
// предложение заведения показываем, только если оно отличается от действующих условий
function termsDiffer(v) {
  var r = venueRule(v), own = r && r.level === 'venue';
  return (v.proposed_pct != null && !(own && Number(r.total_pct) === Number(v.proposed_pct))) || (v.proposed_return_days != null && v.proposed_return_days !== v.return_days);
}
function pctBox(v) {
  var r = venueRule(v), own = r && r.level === 'venue', m = venueMode(v);
  return '<div class="offer"><label>' + t('vp_label') + '</label><input id="vp_' + v.id + '" type="number" inputmode="decimal" step="0.1" min="0.1" max="50" value="' + (own ? r.total_pct : '') + '" placeholder="' + (r ? r.total_pct + '%' : t('vp_ph')) + '">' +
    '<p class="mute">' + (own ? t('vp_ok') : r ? t('vp_common', { n: r.total_pct }) : t('vp_none')) + '</p>' +
    '<label>' + t('md_label') + '</label><select id="md_' + v.id + '" onchange="document.getElementById(\'mxb_' + v.id + '\').style.display=this.value===\'mix\'?\'block\':\'none\'">' + ['pick', 'mix', 'disc', 'pts'].map(function (x) { return '<option value="' + x + '"' + (x === m ? ' selected' : '') + '>' + t('md_' + x) + '</option>'; }).join('') + '</select>' +
    '<div id="mxb_' + v.id + '" style="display:' + (m === 'mix' ? 'block' : 'none') + '"><label>' + t('md_share') + '</label><input id="mx_' + v.id + '" type="number" inputmode="numeric" min="1" max="99" value="' + (m === 'mix' ? v.mix_discount_share : 50) + '"></div>' +
    '<label>' + t('return_days') + '</label><input id="rd_' + v.id + '" type="number" inputmode="numeric" min="1" max="60" value="' + (v.return_days || 14) + '"><p class="mute">' + t('return_hint') + '</p>' +
    '<button class="btn" onclick="saveTerms(\'' + v.id + '\')">' + t('md_save') + '</button></div>';
}
async function saveTerms(id) {
  var raw = val('vp_' + id), n = parseFloat(raw.replace(',', '.')), m = val('md_' + id), x = Number(val('mx_' + id));
  var v = byId(li('ov').items, id), r0 = venueRule(v);
  if (raw === '' && !r0) return toast(t('vp_need'), true);
  if (raw !== '' && !(n > 0 && n <= 50)) return toast(t('vp_bad'), true);
  if (m === 'mix' && !(Number.isInteger(x) && x >= 1 && x <= 99)) return toast(t('mix_bad'), true);
  var dn = Number(val('rd_' + id)); if (!(Number.isInteger(dn) && dn >= 1 && dn <= 60)) return toast(t('rd_bad'), true);
  var r;
  if (raw !== '' && !(r0 && r0.level === 'venue' && Number(r0.total_pct) === n)) { r = await sb.rpc('set_venue_percent', { p_venue: id, p_pct: n }); if (r.error) return toast(errText(r.error), true); }
  r = await sb.rpc('set_venue_mix', { p_venue: id, p_share: m === 'pick' ? null : m === 'disc' ? 100 : m === 'pts' ? 0 : x }); if (r.error) return toast(errText(r.error), true);
  if (dn !== v.return_days) { r = await sb.rpc('set_return_days', { p_venue: id, p_days: dn }); if (r.error) return toast(errText(r.error), true); }
  toast(t('saved')); await loadOwner(); render();
}
function ownerVenues() {
  var h = header() + '<h2>' + t('venues') + '</h2><div class="card"><h3>' + t('poster_title') + '</h3><p class="mute">' + t('poster_hint') + '</p><button class="btn" onclick="ownerPoster()">🖨 ' + t('poster_common') + '</button></div><div class="card"><h3>' + t('owner_map') + '</h3><div id="shopmap" class="map"></div><p class="mute">' + t(S.pins && !S.pins.length ? 'owner_map_empty' : 'owner_map_tap') + '</p></div>' +
    searchBox('ov', [['', t('all_st')], ['pending', t('st_pending')], ['active', t('st_active')], ['hidden', t('st_hidden')]]);
  li('ov').items.forEach(function (v) {
    var db = v, un = 0, invd = 0; (v.invoices || []).forEach(function (i) { invd += i.amount; }); un = v.unpaid + invd;
    h += '<div class="card"><b>' + esc(v.name) + '</b> <span class="pill ' + (v.status === 'active' ? 'ok' : 'warn') + '">' + t('st_' + v.status) + '</span><div class="mute">' + esc(catName(v.category)) + ' · ' + esc(v.address || '') + '<br>' + esc(v.contact_name || '') + ' ' + esc(v.phone || '') + '</div>' +
      (v.lat != null && v.lng != null ? '<p><a href="https://www.google.com/maps/search/?api=1&query=' + v.lat + ',' + v.lng + '" target="_blank" rel="noopener" style="color:var(--violet);font-weight:800">📍 ' + t('ov_map') + '</a></p>' : '<p><span class="pill warn">📍 ' + t('ov_nomap') + '</span></p>') +
      (termsDiffer(v) ? '<div class="row"><span>' + t('proposed') + ': <b>' + (v.proposed_pct != null ? v.proposed_pct + '%' : '—') + '</b>, ' + t('return_days') + ': <b>' + (v.proposed_return_days || '—') + '</b></span><button class="btn sm mint" onclick="applyTerms(\'' + v.id + '\')">' + t('apply_terms') + '</button></div>' : '') + (v.offer ? '<div class="mute">' + esc(v.offer) + '</div>' : '') +
      pctBox(v) + (v.lat != null ? levelSeg(v.id, v.map_level) : '') +
      '<div class="row"><span>' + t('unpaid_sum') + '</span><b>' + fmt(un) + ' ֏</b></div>' +
      (v.status !== 'active' ? '<button class="btn sm" onclick="setVenue(\'' + v.id + '\',\'active\')">' + t('approve') + '</button>' : '<button class="btn sm alt" onclick="setVenue(\'' + v.id + '\',\'hidden\')">' + t('hide') + '</button><button class="btn sm" onclick="ownerPoster(\'' + v.id + '\')">🖨 ' + t('poster_btn') + '</button>') +
      (db.credit > 0 ? '<div class="row"><span>' + t('d_credit') + ': <b>' + fmt(db.credit) + ' ֏</b></span>' + (un > 0 ? '' : '<button class="btn sm alt" onclick="settleCredits(\'' + v.id + '\')">' + t('d_settled') + '</button>') + '</div>' : '') +
      (un > invd ? '<button class="btn sm mint" onclick="makeInvoice(\'' + v.id + '\')">' + t('make_invoice') + '</button>' : '') + (un > 0 ? '<button class="btn sm alt" onclick="markPaid(\'' + v.id + '\')">' + t('mark_paid') + '</button>' : '') +
      (v.invoices || []).map(function (i) { return '<div class="row"><span>' + t('invoices') + ' ' + dt(i.created_at) + ': <b>' + fmt(i.amount) + ' ֏</b> (' + i.purchases_count + ')</span><button class="btn sm" onclick="payInvoice(\'' + i.id + '\')">' + t('pay_invoice') + '</button></div>'; }).join('') + '</div>';
  });
  if (!li('ov').items.length) h += '<p class="mute">' + t('no_data') + '</p>';
  return h + moreBtn('ov') + tabsBar(ownerTabs);
}
async function setVenue(id, st) { var r = await sb.rpc('approve_venue', { p_venue: id, p_status: st }); if (r.error) return toast(errText(r.error), true); await loadOwner(); render(); }
async function markPaid(id) { var r = await sb.rpc('mark_paid', { p_venue: id }); if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadOwner(); render(); }
async function makeInvoice(id) { var r = await sb.rpc('create_invoice', { p_venue: id }); if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadOwner(); render(); }
async function payInvoice(id) { var r = await sb.rpc('pay_invoice', { p_invoice: id }); if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadOwner(); render(); }
function ownerCheck() {
  var h = header() + '<h2>⚖️ ' + t('check_tab') + '</h2><p class="mute">' + t('check_hint') + '</p>';
  li('oc').items.forEach(function (p) {
    var st = p.refund;
    h += '<div class="card"><b>' + esc(p.venues ? p.venues.name : '') + '</b> · ' + fmt(p.amount) + ' ֏ <span class="pill warn">' + t('ps_' + p.status) + (st === 'under_review' ? ' · 48h' : '') + '</span>' +
      '<div class="mute">' + esc(p.profiles ? (p.profiles.display_name || '') + ' ' + (p.profiles.phone || '') : '') + ' · ' + dt(p.created_at) + '</div>' +
      (p.by_client ? '<button class="btn sm" onclick="resolveP(\'' + p.id + '\',true)">' + t('cancel_purchase') + '</button>' : '<p class="mute">' + t('only_buyer') + '</p>') +
      '<button class="btn sm alt" onclick="resolveP(\'' + p.id + '\',false)">' + t('keep_purchase') + '</button></div>';
  });
  if (!li('oc').items.length) h += '<div class="card"><p class="mute">' + t('no_data') + '</p></div>';
  return h + moreBtn('oc') + tabsBar(ownerTabs);
}
async function resolveP(id, cancel) { var r = await sb.rpc('owner_resolve_purchase', { p_purchase: id, p_cancel: cancel }); if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadOwner(); render(); }
function ownerRules() {
  var d = S.data, h = header() + '<h2>' + t('rules') + '</h2><p class="mute">' + t('rules_hint') + '</p>';
  (d.rules || []).forEach(function (r) {
    var who = r.level === 'all' ? t('lvl_all') : r.level === 'category' ? t('lvl_category') + ': ' + esc(catName(r.category)) : '';
    h += '<div class="card"><b>' + who + '</b><div class="two"><div><label>' + t('total_pct') + '</label><input id="r_t' + r.id + '" type="number" step="0.1" value="' + r.total_pct + '"></div><div></div>' +
      '<div><label>' + t('disc_share') + '</label><input id="r_d' + r.id + '" type="number" value="' + r.discount_network_share + '"></div><div><label>' + t('pts_share') + '</label><input id="r_p' + r.id + '" type="number" value="' + r.points_network_share + '"></div></div>' +
      '<button class="btn sm" onclick="saveRule(\'' + r.id + '\')">' + t('save') + '</button></div>';
  });
  h += '<div class="card"><h3>' + t('new_rule') + '</h3><label>' + t('level') + '</label><select id="n_lvl" onchange="ruleTarget()"><option value="all">' + t('lvl_all') + '</option><option value="category">' + t('lvl_category') + '</option></select><p class="mute">' + t('rule_venue_note') + '</p>' +
    '<div id="n_target"></div><div class="two"><div><label>' + t('total_pct') + '</label><input id="n_t" type="number" step="0.1" value="10"></div><div></div><div><label>' + t('disc_share') + '</label><input id="n_d" type="number" value="30"></div><div><label>' + t('pts_share') + '</label><input id="n_p" type="number" value="50"></div></div>' +
    '<button class="btn" onclick="addRule()">' + t('add') + '</button></div>';
  return h + tabsBar(ownerTabs);
}
function ruleTarget() { document.getElementById('n_target').innerHTML = val('n_lvl') === 'category' ? '<label>' + t('v_cat') + '</label><select id="n_key">' + catOptions() + '</select>' : ''; }
async function insertRule(level, cat, tp, ds, ps) {
  if (!(tp > 0 && tp <= 50)) return toast(t('vp_bad'), true);
  var r = await sb.rpc('rule_save', { p_level: level, p_category: cat, p_total: tp, p_ds: ds, p_ps: ps }); if (r.error) return toast(errText(r.error), true);
  toast(t('saved')); await loadOwner(); render();
}
function saveRule(id) { var b = byId(S.data.rules, id); insertRule(b.level, b.category, parseFloat(val('r_t' + id)), parseFloat(val('r_d' + id)), parseFloat(val('r_p' + id))); }
function addRule() { var l = val('n_lvl'); insertRule(l, l === 'category' ? val('n_key') : null, parseFloat(val('n_t')), parseFloat(val('n_d')), parseFloat(val('n_p'))); }
// где получить подарок: выбор заведения через поиск (их может быть тысячи)
function placeSelect(id, cur, name) {
  return '<label>' + t('g_place') + '</label><input id="' + id + '" type="hidden" value="' + (cur || '') + '"><button type="button" class="btn sm alt" id="' + id + '_b" style="width:100%" onclick="pickPlace(\'' + id + '\')">' + (cur ? '🏪 ' + esc(name || '') : '🚚 ' + t('by_delivery')) + ' ▾</button>';
}
function pickPlace(id) {
  modal('<h3>' + t('g_place') + '</h3><button class="btn alt" onclick="setPlace(\'' + id + '\',\'\',\'\')">🚚 ' + t('by_delivery') + '</button><form class="find" onsubmit="findPlace(\'' + id + '\');return false"><input id="pl_q" type="search" placeholder="' + t('search_ph') + '"><button class="btn sm" type="submit">🔍</button></form><div id="pl_r"></div><button class="btn alt" onclick="closeModal()">' + t('close') + '</button>'); findPlace(id);
}
async function findPlace(id) {
  var r = await sb.rpc('owner_find_venue', { p_q: val('pl_q') }), el = document.getElementById('pl_r'); if (!el) return; S.places = r.data || [];
  el.innerHTML = S.places.map(function (v, i) { return '<div class="row" style="cursor:pointer" onclick="setPlace(\'' + id + '\',\'' + v.id + '\',S.places[' + i + '].name)"><div>🏪 <b>' + esc(v.name) + '</b><div class="mute">' + esc(v.address || '') + '</div></div></div>'; }).join('') || '<p class="mute">' + t('no_data') + '</p>';
}
function setPlace(id, v, n) { document.getElementById(id).value = v; document.getElementById(id + '_b').textContent = (v ? '🏪 ' + n : '🚚 ' + t('by_delivery')) + ' ▾'; closeModal(); }
function adDate(ts, back) { if (!ts) return ''; return new Date(new Date(ts).getTime() - (back ? 864e5 : 0)).toLocaleDateString('sv-SE', { timeZone: 'Asia/Yerevan' }); }
function adFields(p, a) {
  a = a || {}; var o = '';
  for (var k = 0; k <= 9; k++) o += '<option value="' + k + '"' + (k === (a.sort || 0) ? ' selected' : '') + '>' + k + '</option>';
  return '<label>' + t('ad_place') + '</label><select id="' + p + 'p"><option value="home"' + (a.place !== 'gift' ? ' selected' : '') + '>' + t('ad_home') + '</option><option value="gift"' + (a.place === 'gift' ? ' selected' : '') + '>' + t('ad_gift') + '</option></select>' +
    '<label>' + t('ad_text') + '</label><input id="' + p + 't" maxlength="120" value="' + esc(a.body || '') + '">' +
    '<label>' + t('ad_start') + '</label><input id="' + p + 's" type="date" value="' + adDate(a.starts_at) + '"><label>' + t('ad_end') + '</label><input id="' + p + 'e" type="date" value="' + adDate(a.ends_at, 1) + '">' +
    '<label>' + t('ad_hours') + '</label><div style="display:flex;gap:8px"><input id="' + p + 'f" type="number" min="0" max="23" placeholder="0–23" value="' + (a.hour_from == null ? '' : a.hour_from) + '"><input id="' + p + 'h" type="number" min="1" max="24" placeholder="1–24" value="' + (a.hour_to == null ? '' : a.hour_to) + '"></div><p class="mute">' + t('ad_hours_hint') + '</p>' +
    '<label>' + t('ad_max') + '</label><input id="' + p + 'm" type="number" min="1" max="50" value="' + (a.max_per_day == null ? '' : a.max_per_day) + '"><label>' + t('ad_prio') + '</label><select id="' + p + 'o">' + o + '</select>';
}
function adRead(p) {
  var n = function (id) { var x = val(id); return x === '' ? null : parseInt(x, 10); }, f = n(p + 'f'), h = n(p + 'h');
  if ((f === null) !== (h === null)) { toast(t('ad_hours_pair'), true); return null; }
  return { p_place: val(p + 'p'), p_body: val(p + 't'), p_start: val(p + 's') || null, p_end: val(p + 'e') || null, p_hour_from: f, p_hour_to: h, p_max_day: n(p + 'm'), p_sort: n(p + 'o') || 0 };
}
function adSummary(a) {
  var x = [];
  if (a.starts_at || a.ends_at) x.push((a.starts_at ? adDate(a.starts_at) : '…') + ' → ' + (a.ends_at ? adDate(a.ends_at, 1) : '…'));
  if (a.hour_from != null) x.push('🕒 ' + a.hour_from + ':00–' + a.hour_to + ':00');
  if (a.max_per_day) x.push(a.max_per_day + '×/' + t('ad_day'));
  if (a.sort) x.push('★ ' + a.sort);
  return x.join(' · ');
}
function ownerAds() {
  var h = header() + '<h2>📣 ' + t('ads_title') + '</h2><p class="mute">' + t('ads_hint') + '</p>';
  (S.data.oads || []).forEach(function (a) {
    h += '<div class="card"><b>' + esc(a.name) + '</b> <span class="pill">' + t(a.place === 'gift' ? 'ad_gift' : 'ad_home') + '</span> <span class="pill ' + (a.active ? 'ok' : 'warn') + '">' + t(a.active ? 'ad_on' : 'ad_off') + '</span><div>' + esc(a.body || '') + '</div><div class="mute">' + t('ad_clicks') + ': ' + a.clicks + '</div>' + (adSummary(a) ? '<div class="mute">' + esc(adSummary(a)) + '</div>' : '') +
      '<button class="btn sm alt" onclick="adEditOpen(\'' + a.id + '\')">✏️ ' + t('ad_edit') + '</button> <button class="btn sm alt" onclick="adSet(\'' + a.id + '\',' + !a.active + ')">' + t(a.active ? 'ad_off_btn' : 'ad_on_btn') + '</button> <button class="btn sm alt" onclick="adDel(\'' + a.id + '\')">' + t('ad_del') + '</button></div>';
  });
  if (!(S.data.oads || []).length) h += '<div class="card"><p class="mute">' + t('ad_none') + '</p></div>';
  h += '<div class="card"><h3>' + t('ad_add') + '</h3><label>' + t('ad_venue') + '</label><input id="ad_v" type="hidden" value=""><button type="button" class="btn sm alt" id="ad_v_b" style="width:100%" onclick="pickAdVenue()">🏪 ' + t('ad_pick') + ' ▾</button>' + adFields('ad_') + '<button class="btn" onclick="adAdd()">' + t('ad_add') + '</button></div>';
  return h + tabsBar(ownerTabs);
}
function pickAdVenue() {
  modal('<h3>' + t('ad_venue') + '</h3><form class="find" onsubmit="findPlace(\'ad_v\');return false"><input id="pl_q" type="search" placeholder="' + t('search_ph') + '"><button class="btn sm" type="submit">🔍</button></form><div id="pl_r"></div><button class="btn alt" onclick="closeModal()">' + t('close') + '</button>');
}
async function adAdd() {
  if (!val('ad_v')) return toast(t('ad_pick'), true);
  var a = adRead('ad_'); if (!a) return; a.p_venue = val('ad_v');
  var r = await sb.rpc('owner_ad_save', a);
  if (r.error) return toast(errText(r.error), true); toast(t('saved')); render();
}
function adEditOpen(id) {
  var a = (S.data.oads || []).filter(function (x) { return x.id === id; })[0]; if (!a) return; S.adEdit = id;
  modal('<h3>✏️ ' + esc(a.name) + '</h3>' + adFields('ae_', a) + '<button class="btn" onclick="adEditSave()">' + t('save') + '</button> <button class="btn alt" onclick="closeModal()">' + t('close') + '</button>');
}
async function adEditSave() {
  var a = adRead('ae_'); if (!a) return; a.p_id = S.adEdit;
  var r = await sb.rpc('owner_ad_update', a);
  if (r.error) return toast(errText(r.error), true); closeModal(); toast(t('saved')); render();
}
async function adSet(id, on) { var r = await sb.rpc('owner_ad_set', { p_id: id, p_active: on }); if (r.error) return toast(errText(r.error), true); render(); }
async function adDel(id) { var r = await sb.rpc('owner_ad_delete', { p_id: id }); if (r.error) return toast(errText(r.error), true); render(); }
function ownerGifts() {
  var h = header() + '<h2>' + t('gifts') + '</h2><p class="mute">' + t('g_hint') + '</p>';
  h += searchBox('og');
  li('og').items.forEach(function (g) {
    h += '<div class="card">' + (g.image_url ? '<img src="' + esc(g.image_url) + '" alt="" style="width:80px;height:80px;border-radius:18px;object-fit:cover;float:right">' : '') + '<b>' + esc(g.title) + '</b> ' + (g.active ? '' : '<span class="pill warn">off</span>') + '<div class="two"><div><label>' + t('gift_price') + '</label><input id="g_p' + g.id + '" type="number" value="' + g.price_points + '"></div><div><label>' + t('gift_stock') + '</label><input id="g_s' + g.id + '" type="number" value="' + g.stock + '"></div></div>' + placeSelect('g_v' + g.id, g.venue_id, g.venue_name) + '<label>' + t('g_cost') + '</label><input id="g_c' + g.id + '" type="number" inputmode="numeric" value="' + (g.cost || 0) + '">' + (g.cost * 2 > g.price_points ? '<p style="color:var(--bad)"><b>⚠️ ' + t('g_loss', { n: fmt(Math.ceil(g.cost - g.price_points / 2)), p: fmt(g.cost * 2) }) + '</b></p>' : '') + '<label>▶️ ' + t('gv_label') + '</label><input id="g_vd' + g.id + '" type="url" placeholder="https://..." value="' + esc(g.video_url || '') + '">' + (g.video_url ? '<button class="btn sm alt" onclick="showVideo(\'' + g.id + '\')">▶️ ' + t('gv_show') + '</button> ' : '') +
      '<label class="btn sm alt" style="cursor:pointer">📷 ' + t('upload_photo') + '<input type="file" accept="image/*" style="display:none" onchange="uploadGiftPhoto(\'' + g.id + '\',this)"></label><button class="btn sm" onclick="saveGift(\'' + g.id + '\',' + g.active + ')">' + t('save') + '</button><button class="btn sm alt" onclick="saveGift(\'' + g.id + '\',' + (!g.active) + ')">' + (g.active ? t('hide') : t('activate')) + '</button></div>';
  });
  h += moreBtn('og') + '<div class="card"><h3>' + t('add') + '</h3><label>' + t('gift_title') + '</label><input id="ng_t"><div class="two"><div><label>' + t('gift_price') + '</label><input id="ng_p" type="number"></div><div><label>' + t('gift_stock') + '</label><input id="ng_s" type="number" value="1"></div></div>' + placeSelect('ng_v') + '<label>' + t('g_cost') + '</label><input id="ng_c" type="number" inputmode="numeric" placeholder="0"><label>▶️ ' + t('gv_label') + '</label><input id="ng_vd" type="url" placeholder="https://..."><p class="mute">' + t('gv_hint') + '</p><label class="btn sm alt" style="cursor:pointer;display:inline-block;margin:6px 0">📷 ' + t('upload_photo') + '<input id="ng_f" type="file" accept="image/*" style="display:none" onchange="var n=this.files[0]?this.files[0].name:\'\';document.getElementById(\'ng_fn\').textContent=n"></label> <span id="ng_fn" class="mute"></span><br><button class="btn" onclick="addGift()">' + t('add') + '</button></div>';
  return h + tabsBar(ownerTabs);
}
function resizeImage(file, max) {
  return new Promise(function (res, rej) {
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function () { var k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); c.toBlob(function (b) { b ? res(b) : rej(new Error('img')); }, 'image/jpeg', 0.8); };
    img.onerror = function () { rej(new Error('img')); }; img.src = url;
  });
}
async function uploadGiftPhoto(id, inp) {
  var f = inp.files && inp.files[0]; if (!f) return;
  try { var r = await sb.rpc('gift_image', { p_id: id, p_image: await sendImage(f, 700) }); if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadOwner(); render(); } catch (e) { toast(t('error'), true); }
}
async function saveGift(id, active) {
  if (!goodVideo(val('g_vd' + id))) return toast(t('gv_bad'), true);
  var r = await sb.rpc('gift_save', { p_id: id, p_price: parseInt(val('g_p' + id), 10) || 0, p_stock: parseInt(val('g_s' + id), 10) || 0, p_active: active, p_venue: val('g_v' + id) || null, p_cost: parseInt(val('g_c' + id), 10) || 0, p_video: val('g_vd' + id) });
  if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadOwner(); render();
}
async function addGift() {
  if (!val('ng_t') || !(parseInt(val('ng_p'), 10) > 0)) return toast(t('gift_title'), true);
  if (!goodVideo(val('ng_vd'))) return toast(t('gv_bad'), true);
  var fi = document.getElementById('ng_f'), file = fi && fi.files && fi.files[0], a = { p_title: val('ng_t'), p_price: parseInt(val('ng_p'), 10), p_stock: parseInt(val('ng_s'), 10) || 0, p_active: true, p_venue: val('ng_v') || null, p_cost: parseInt(val('ng_c'), 10) || 0, p_video: val('ng_vd') };
  if (file) { try { a.p_image = await sendImage(file, 700); } catch (e) { return toast(t('error'), true); } }
  var r = await sb.rpc('gift_save', a); if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadOwner(); render();
}
function ownerOrders() {
  var h = header() + '<h2>' + t('orders') + '</h2>';
  h += '<select id="x_oo" onchange="findList(\'oo\')">' + [['new', t('order_new')], ['sent', t('order_sent')], ['ready', t('order_ready')], ['', t('all_st')]].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === li('oo').x ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>';
  li('oo').items.forEach(function (o) {
    h += '<div class="card"><b>' + esc(o.gifts ? o.gifts.title : '') + '</b> <span class="pill">' + t('order_' + o.status) + '</span><div class="mute">' + esc(o.profiles ? (o.profiles.display_name || '') + ' ' + (o.profiles.phone || '') : '') + '<br>' + (o.venue_id ? '🏪 ' + esc(o.venues ? o.venues.name : '') + ' · ' + esc(o.code || '') : esc(o.delivery || '')) + '</div>' +
      (o.status === 'new' ? '<button class="btn sm" onclick="setOrder(\'' + o.id + '\',\'sent\')">' + t('set_sent') + '</button>' : '') +
      (o.status === 'sent' ? '<button class="btn sm mint" onclick="setOrder(\'' + o.id + '\',\'delivered\')">' + t('set_delivered') + '</button>' : '') +
      (o.status === 'new' || o.status === 'ready' ? '<button class="btn sm alt" onclick="askCancelOrder(\'' + o.id + '\')">' + t('o_cancel') + '</button>' : '') + '</div>';
  });
  if (!li('oo').items.length) h += '<p class="mute">' + t('no_data') + '</p>';
  return h + moreBtn('oo') + tabsBar(ownerTabs);
}
function askCancelOrder(id) { modal('<h3>' + t('o_cancel') + '</h3><p>' + t('o_cancel_q') + '</p><button class="btn" onclick="cancelOrder(\'' + id + '\')">' + t('o_cancel') + '</button><button class="btn alt" onclick="closeModal()">' + t('close') + '</button>'); }
async function cancelOrder(id) { var r = await sb.rpc('cancel_gift_order', { p_order: id }); closeModal(); if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadOwner(); render(); }
async function setOrder(id, st) { var r = await sb.rpc('order_set', { p_order: id, p_status: st }); if (r.error) return toast(errText(r.error), true); await loadOwner(); render(); }

// ---------- вывод экрана ----------

// ---------- помощь и профиль ----------
async function loadHelp() { var r = await sb.rpc('help_info'); S.help = r.data || {}; }
function helpScreen() {
  var H = S.help || {}, h = header() + '<h2>' + t('help') + '</h2><p class="mute">' + t('help_hint') + '</p><div class="card">', any = false;
  var ph = digits(H.help_phone), vb = digits(H.help_viber), wa = digits(H.help_whatsapp), tg = (H.help_telegram || '').replace(/^@/, '').replace(/[^A-Za-z0-9_]/g, '');
  h += '<a class="btn" href="https://t.me/HuKiClubArm_bot?start=help" target="_blank" rel="noopener">✍️ ' + t('support_write') + '</a>'; any = true;
  if (vb) { any = true; h += '<a class="btn" href="viber://chat?number=%2B' + vb + '">💜 Viber</a>'; }
  if (wa) { any = true; h += '<a class="btn mint" href="https://wa.me/' + wa + '">💬 WhatsApp</a>'; }
  if (tg) { any = true; h += '<a class="btn alt" href="https://t.me/' + tg + '">✈️ Telegram</a>'; }
  if (ph) { any = true; h += '<a class="btn alt" href="tel:+' + ph + '">📞 +' + ph + '</a>'; }
  if (!any) h += '<p class="mute center">' + t('help_soon') + '</p>';
  h += '</div>';
  if (!isApp()) h += '<div class="card"><p class="mute">📲 ' + t('install_hint') + '</p><button class="btn sm mint" onclick="installApp()">' + t('install') + '</button></div>';
  if (S.profile && S.profile.role === 'owner') {
    h += '<div class="card"><h3>' + t('help_edit') + '</h3><label>' + t('help_phone') + '</label><input id="h_phone" type="tel" value="' + esc(H.help_phone || '') + '">' +
      '<label>Viber</label><input id="h_viber" type="tel" value="' + esc(H.help_viber || '') + '"><label>WhatsApp</label><input id="h_wa" type="tel" value="' + esc(H.help_whatsapp || '') + '">' +
      '<label>Telegram</label><input id="h_tg" value="' + esc(H.help_telegram || '') + '" placeholder="@username"><button class="btn" onclick="saveHelp()">' + t('save') + '</button></div>';
  }
  if (S.profile && S.profile.role === 'owner') h += resetCard();
  if (S.profile && S.profile.role !== 'client') h += changePassCard();
  return h + '<button class="btn alt" onclick="go(homeTab())">← ' + t('back') + '</button>';
}
async function saveHelp() {
  var m = { help_phone: val('h_phone'), help_viber: val('h_viber'), help_whatsapp: val('h_wa'), help_telegram: val('h_tg') };
  for (var k in m) { var r = await sb.rpc('set_setting', { p_key: k, p_value: m[k] }); if (r.error) return toast(errText(r.error), true); }
  S.help = null; await loadHelp(); toast(t('saved')); render();
}
function passCard() {
  return '<div class="card"><h3>🔑 ' + t('pw_mine') + '</h3><p class="mute">' + t('pw_mine_h') + '</p><div style="position:relative"><input id="cp_pass" type="password" autocomplete="new-password" placeholder="' + t('pw_ph') + '" style="padding-right:48px"><button type="button" onclick="toggleCp(this)" aria-label="show/hide" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none;border:0;font-size:22px;cursor:pointer;width:auto;padding:6px 10px;box-shadow:none">👁</button></div><button class="btn sm" onclick="saveMyPass()">' + t('save') + '</button></div>';
}
async function saveMyPass() {
  var r = await sb.rpc('set_my_password', { p_password: document.getElementById('cp_pass').value }); if (r.error || r.data !== 'ok') return toast(t(r.error ? 'failed' : 'weak_client'), true);
  document.getElementById('cp_pass').value = ''; toast(t('pw_saved'));
}
function askLogout() { modal('<h3>' + t('lo_q') + '</h3><p>' + t('lo_h') + '</p><button class="btn alt" onclick="closeModal();logout()">' + t('logout') + '</button><button class="btn" onclick="closeModal()">' + t('lo_stay') + '</button>'); }
function tgCard() { var p = S.profile || {}; return p.tg ? '<div class="card"><p class="mute">✈️ ' + t('tg_linked') + '</p></div>' : '<div class="card"><h3>✈️ ' + t('tg_opt') + '</h3><p class="mute">' + t('tg_opt_h') + '</p><button class="btn sm alt" onclick="confirmPhone()">' + t('tg_open_bot') + '</button></div>'; }
function profScreen() {
  var p = S.profile;
  return header() + '<h2>' + t('profile') + '</h2>' + phoneCard() + '<div class="card"><label>' + t('gf_name') + ' (' + t('optional') + ')</label><input id="p_name" autocomplete="name" maxlength="80" value="' + esc(p.display_name || '') + '"><label>' + t('address') + ' (' + t('optional') + ')</label><textarea id="p_addr" rows="3" maxlength="300" placeholder="' + t('address_hint') + '">' + esc(p.address || '') + '</textarea>' +
    '<p class="mute">' + t('address_note') + '</p><button class="btn" onclick="saveAddress()">' + t('save') + '</button></div>' + famCard() + passCard() + tgCard() + '<button class="btn sm alt" onclick="askLogout()">' + t('logout') + '</button>' + '<button class="btn alt" onclick="go(homeTab())">← ' + t('back') + '</button>';
}
async function saveAddress() { var a = val('p_addr'), n = val('p_name'), q = await sb.rpc('set_my_name', { p_name: n }); if (q.error) return toast(errText(q.error), true); S.profile.display_name = n || null; var r = await sb.rpc('set_my_address', { p_address: a }); if (r.error) return toast(errText(r.error), true); S.profile.address = a || null; toast(t('saved')); }
async function applyTerms(id) { var r = await sb.rpc('apply_proposed_terms', { p_venue: id }); if (r.error) return toast(errText(r.error), true); toast(t('saved')); await loadOwner(); render(); }
async function render() {
  document.body.classList.toggle('wide', !!(S.profile && (S.profile.role === 'owner' || S.myVenues.length)));
  if (!S.user || !S.profile) { app.innerHTML = authScreen(); return; }
  armPushAsk();
  var role = S.profile.role, tab = S.tab, html = '';
  if (tab === 'notif') { await loadNotifs(); if (S.tab !== 'notif') return; sb.rpc('notif_read').then(function () { notifUnread = 0; var b = document.querySelector('.bell'); if (b) b.innerHTML = '🔔'; }); app.innerHTML = notifScreen(); return; }
  if (tab === 'help') { if (!S.help) await loadHelp(); app.innerHTML = helpScreen(); return; }
  if (tab === 'prof' && role === 'client') { app.innerHTML = profScreen(); return; }
  if (role === 'owner') {
    if (!document.querySelector('.tabs')) app.innerHTML = topbar() + '<p class="center mute">' + t('loading') + '</p>';
    var draw = await ownerTab(tab); if (S.tab !== tab || !S.user) return; html = draw();
  } else if (S.myVenues.length || tab === 'reg') {
    if (!S.myVenues.length) html = regForm();
    else {
      if (!S.data.vp) { app.innerHTML = topbar() + '<p class="center mute">' + t('loading') + '</p>'; await loadVenue(); }
      var isMgr = curVenue().myRole === 'manager'; html = tab === 'vp' ? venuePurchases() : (tab === 'rep' && isMgr) ? venueReport() : (tab === 'team' && isMgr) ? venueTeam() : (tab === 'set' && isMgr) ? venueSettings() : cashScreen();
    }
  } else {
    if (!S.data.bal) { app.innerHTML = topbar() + '<p class="center mute">' + t('loading') + '</p>'; await loadClient(); }
    if (!S.profile) return; if (S.profile.role === 'client') await checkSticker();
    if (tab === 'shops') await need('shops'); if (tab === 'gifts') { await need('gs'); await need('gb'); } if (S.tab !== tab || !S.user) return;
    html = tab === 'shops' ? clientShops() : tab === 'gifts' ? clientGifts() : tab === 'hist' ? clientHist() : tab === 'qr' ? clientQR() : clientHome();
    if (S.profile.role === 'client' && !S.myVenues.length) html += '<p class="note"><a href="#" style="color:var(--violet)" onclick="S.tab=\'reg\';render();return false">' + t('reg_venue') + '</a></p>';
  }
  app.innerHTML = html;
  if (role === 'client' && (S.showAsk || (!S.askShown && (S.data.asks || []).some(function (a) { return a.status === 'pending'; })))) { S.showAsk = false; S.askShown = true; askModal(); }
  if (tab === 'cash' && S.myVenues.length && Date.now() - queueAt > 3000) pollQueue();
  if (tab === 'set') { drawSticker(); drawSetMap(); }
  if (tab === 'reg') drawSetMap();
  if ((tab === 'shops' && role === 'client') || (role === 'owner' && tab === 'o_venues')) drawShopMap();
  if (tab === 'qr' && role === 'client') drawQR();
  if (S.scan && document.getElementById('cam') && !document.getElementById('cam').srcObject) { document.getElementById('cam').srcObject = S.scan.stream; document.getElementById('cam').play(); }
}

// ---------- значок с QR, подтверждение покупки, поделиться, друг ----------
(function () { try { var q = new URLSearchParams(location.search), s0 = q.get('s'), r0 = q.get('r');
  if (s0 || r0 || q.get('j')) S.authMode = 'register';
  if (s0) localStorage.setItem('huki_sticker', s0.toUpperCase().slice(0, 20));
  if (r0) localStorage.setItem('huki_ref', r0.toUpperCase().slice(0, 20));
  if (s0 || r0 || q.get('j')) history.replaceState(null, '', location.pathname); } catch (e) {} })();
function appBase() { if (/workers\.dev$/.test(location.hostname)) return 'https://hukijoy.com/'; return location.origin + location.pathname.replace(/index\.html$/, ''); }
function getRef() { try { return localStorage.getItem('huki_ref') || ''; } catch (e) { return ''; } }
async function checkSticker() {
  var c = ''; try { c = localStorage.getItem('huki_sticker') || ''; } catch (e) {}
  if (!c || S.claimBusy) return; S.claimBusy = true;
  try { localStorage.removeItem('huki_sticker'); } catch (e) {}
  var r = await sb.rpc('venue_checkin', { p_code: c }); S.claimBusy = false;
  if (r.error) return toast(/not found/.test(r.error.message) ? t('claim_bad_code') : /too many/.test(r.error.message) ? t('claim_err_many') : errText(r.error), true);
  S.waitAsk = Date.now(); var a = await sb.rpc('my_asks'); if (!a.error) S.data.asks = a.data; S.showAsk = true;
}
// покупку подтверждает сам покупатель: сумму написало заведение
function askChoice(a) { return a.late ? 'points' : S.profile.last_choice || 'points'; }
function askBody(a) {
  if (a.status === 'here') return '<h3>🏪 ' + t('ck_title', { v: esc(a.venue) }) + '</h3><p>' + t('ck_hint') + '</p><p class="center" style="font-size:34px">⏳</p>';
  var ch = askChoice(a), x = "'" + a.id + "'";
  return '<h3>🧾 ' + t('ask_title', { v: esc(a.venue) }) + '</h3><div class="big">' + fmt(a.amount) + ' ֏</div><p>' + t('ask_q') + '</p>' +
    (a.mix ? '<div class="offer"><b>' + offerText(a) + '</b></div>' : a.late ? '<div class="offer"><b>' + t('of_p', { p: fmt(a.pts) }) + '</b></div><p class="mute">' + t('ask_late') + '</p>' :
      '<label>' + t('of_pick') + '</label><div class="seg"><button class="' + (ch === 'discount' ? 'on' : '') + '" onclick="pickAsk(\'discount\')">' + t('of_d', { d: fmt(a.disc) }) + '</button><button class="' + (ch === 'points' ? 'on' : '') + '" onclick="pickAsk(\'points\')">' + t('of_p', { p: fmt(a.pts) }) + '</button></div>') +
    '<button class="btn" onclick="answerAsk(' + x + ',true)">✓ ' + t('ask_yes') + '</button><button class="btn alt" onclick="answerAsk(' + x + ',false)">' + t('ask_no') + '</button>';
}
function asksHtml() { return (S.data.asks || []).map(function (a) { return '<div class="card pop" style="border:2px solid var(--pink)">' + askBody(a) + '</div>'; }).join(''); }
function askModal() {
  var a = (S.data.asks || [])[0], m = document.getElementById('modal'), mine = m && m.querySelector('#askbox');
  if (!a) { if (mine) closeModal(); return; }
  if (m && !mine) return; if (m) closeModal();
  modal('<div id="askbox">' + askBody(a) + '<p class="center"><a href="#" onclick="closeModal();return false" style="color:var(--violet);font-weight:800">' + t('close') + '</a></p></div>');
}
async function loadAsks() {
  if (!S.user || S.askBusy) return; S.askBusy = true; var r = await sb.rpc('my_asks'); S.askBusy = false; if (r.error || !S.user || !S.data) return;
  var was = JSON.stringify(S.data.asks || []); if (JSON.stringify(r.data) === was) return; S.data.asks = r.data;
  if (r.data.some(function (a) { return a.status === 'pending'; })) S.waitAsk = 0;
  if (S.tab === 'home' && !(document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName))) await render(); if (S.profile) askModal();
}
async function pickAsk(c) { S.profile.last_choice = c; sb.rpc('set_choice', { p_choice: c }); var o = document.getElementById('askbox'); if (S.tab === 'home') await render(); if (o) askModal(); }
async function answerAsk(id, yes) {
  if (S.ansBusy) return; S.ansBusy = true; var a = byId(S.data.asks, id) || {}, r = await sb.rpc('answer_offer', { p_id: id, p_yes: yes, p_choice: a.mix ? null : askChoice(a) }); S.ansBusy = false;
  if (r.error) { toast(errText(r.error), true); S.data.asks = []; closeModal(); return loadAsks(); }
  S.waitAsk = 0; closeModal(); await loadClient(); await render(); if (!yes) return toast(t('ask_declined'));
  confetti(); var d = r.data;
  modal('<div class="center"><h3 style="color:var(--ok)">✓ ' + t('ask_ok') + '</h3><p>' + esc(a.venue || '') + '</p><div class="mute">' + t('to_pay') + '</div><div class="big">' + fmt(d.to_pay) + ' ֏</div>' + (d.discount > 0 ? '<p>' + t('disc_got', { n: fmt(d.discount) }) + '</p>' : '') + (d.points > 0 ? '<p>' + t('pts_earned', { n: fmt(d.points) }) + '</p>' : '') + '<button class="btn" onclick="closeModal()">' + t('close') + '</button></div>');
}
function drawSticker() {
  var el = document.getElementById('stk'), v = curVenue(); if (!el || !window.qrcode || !v || !v.public_code) return;
  var q = qrcode(0, 'M'); q.addData(appBase() + '?s=' + encodeURIComponent(v.public_code)); q.make(); el.innerHTML = q.createSvgTag(6, 0);
}
// баннер для печати (А4): армянский и русский вместе. Один QR: новый человек попадает на регистрацию, зарегистрированный сразу отмечается у кассы, сумму пишет продавец
function posterHtml(v) {
  var q = qrcode(0, 'Q'); q.addData(appBase() + (v ? '?s=' + encodeURIComponent(v.public_code) : '?j=1')); q.make();
  var steps = v ? [['Սկանավորեք QR կոդը հեռախոսի տեսախցիկով', 'Наведите камеру телефона на QR-код'], ['Գրանցվեք մեկ րոպեում', 'Зарегистрируйтесь за минуту'], ['Վաճառողը կգրի գումարը, դուք կհաստատեք', 'Продавец напишет сумму, вы подтвердите']]
    : [['Սկանավորեք QR կոդը հեռախոսի տեսախցիկով', 'Наведите камеру телефона на QR-код'], ['Գրանցվեք մեկ րոպեում', 'Зарегистрируйтесь за минуту'], ['Գնեք գործընկերների մոտ, ցույց տվեք ձեր QR կոդը', 'Покупайте у наших партнёров и показывайте свой QR']];
  var gift = '<svg class="gift" viewBox="0 0 120 120"><g fill="none" stroke="#ffc233" stroke-width="8"><ellipse cx="45" cy="25" rx="15" ry="13"/><ellipse cx="75" cy="25" rx="15" ry="13"/></g><rect x="12" y="38" width="96" height="24" rx="7" fill="#fff"/><rect x="19" y="58" width="82" height="54" rx="7" fill="#fff"/><rect x="51" y="38" width="18" height="74" fill="#ffc233"/></svg>';
  return '<!doctype html><html lang="hy"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HuKi Joy</title><style>@page{size:A4;margin:0}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0;font-family:"Segoe UI","Noto Sans","Noto Sans Armenian",Roboto,"DejaVu Sans",Arial,sans-serif}' +
    '.p{position:relative;width:210mm;height:296.9mm;overflow:hidden;background:linear-gradient(160deg,#5b4bf5 0%,#a45ce0 48%,#ff6fa5 100%);color:#fff;text-align:center;padding:14mm 14mm 0}.o{position:absolute;border-radius:50%;background:rgba(255,255,255,.13)}.in{position:relative}' +
    '.brand{display:flex;align-items:center;justify-content:center;gap:4mm;font-size:30pt;font-weight:800}.gift{width:17mm;height:17mm}h1{margin:6mm 0 3mm;font-size:37pt;line-height:1.14;font-weight:800}h2{margin:0;font-size:21pt;line-height:1.2;font-weight:700;color:#ffe9a8}' +
    '.qr{margin:8mm auto 0;width:104mm;background:#fff;border-radius:9mm;padding:7mm 7mm 4mm;color:#2a2350}.qr svg{display:block;width:90mm;height:90mm}.vn{margin-top:3mm;font-size:17pt;font-weight:800;line-height:1.15;overflow-wrap:anywhere}' +
    '.st{margin:8mm auto 0;width:174mm;text-align:left}.s{display:flex;align-items:center;gap:5mm;margin-bottom:4mm}.n{flex:none;width:12mm;height:12mm;border-radius:50%;background:#ffc233;color:#2a2350;font-size:19pt;font-weight:800;display:flex;align-items:center;justify-content:center}.s b{display:block;font-size:15.5pt;line-height:1.2}.s span{font-size:12.5pt}' +
    '.f{margin-top:4mm;font-size:13pt;font-weight:700;line-height:1.35}.u{font-size:16pt;font-weight:800;margin-top:2mm}</style></head><body><div class="p"><div class="o" style="width:95mm;height:95mm;right:-32mm;top:-34mm"></div><div class="o" style="width:80mm;height:80mm;left:-38mm;top:120mm"></div><div class="o" style="width:70mm;height:70mm;right:-26mm;bottom:-20mm"></div><div class="in"><div class="brand">' + gift + 'HuKi Joy</div>' +
    (v ? '<h1>Գնեք մեզ մոտ<br>և ստացեք նվերներ</h1><h2>Покупайте у нас и получайте подарки</h2>' : '<h1>Գնեք մեր միջոցով<br>և ստացեք նվերներ</h1><h2>Покупайте через нас и получайте подарки</h2>') +
    '<div class="qr">' + q.createSvgTag({ cellSize: 6, margin: 0, scalable: true }) + '<div class="vn">' + (v ? esc(v.name) : 'hukijoy.com') + '</div></div><div class="st">' +
    steps.map(function (x, i) { return '<div class="s"><div class="n">' + (i + 1) + '</div><div><b>' + x[0] + '</b><span>' + x[1] + '</span></div></div>'; }).join('') + '</div>' +
    (v ? '<div class="f">Յուրաքանչյուր գնման ժամանակ սկանավորեք նորից<br>При каждой покупке сканируйте снова</div><div class="u">hukijoy.com</div>' : '<div class="f">Հավաքեք միավորներ և ընտրեք ձեր նվերը<br>Собирайте баллы и выбирайте свой подарок</div>') + '</div></div></body></html>';
}
function openPoster(v) {
  var w = window.open('', '_blank'); if (!w) return toast(t('failed'), true);
  w.document.write(posterHtml(v)); w.document.close(); setTimeout(function () { try { w.focus(); w.print(); } catch (e) {} }, 500);
}
function printSticker() { var v = curVenue(); if (v && v.public_code) openPoster(v); }
function ownerPoster(id) { openPoster(id ? byId(li('ov').items, id) : null); }
function loadImg(u) { return new Promise(function (res) { var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = u; }); }
function rrPath(x, X, Y, W, H, R) { x.beginPath(); x.moveTo(X + R, Y); x.arcTo(X + W, Y, X + W, Y + H, R); x.arcTo(X + W, Y + H, X, Y + H, R); x.arcTo(X, Y + H, X, Y, R); x.arcTo(X, Y, X + W, Y, R); x.closePath(); }
function wrapLines(x, text, maxW, maxLines) {
  var words = String(text).split(' '), lines = [], cur = '';
  words.forEach(function (w) { var tt = cur ? cur + ' ' + w : w; if (x.measureText(tt).width > maxW && cur) { lines.push(cur); cur = w; } else cur = tt; });
  if (cur) lines.push(cur); return lines.slice(0, maxLines);
}
async function makeShareImage(title, sub, imgUrl) {
  var c = document.createElement('canvas'); c.width = c.height = 1080; var x = c.getContext('2d');
  var g = x.createLinearGradient(0, 0, 1080, 1080); g.addColorStop(0, '#6d5efc'); g.addColorStop(1, '#ff6fa5'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1080);
  x.fillStyle = 'rgba(255,255,255,.16)'; x.beginPath(); x.arc(920, 160, 250, 0, 7); x.fill(); x.beginPath(); x.arc(110, 990, 190, 0, 7); x.fill();
  var im = imgUrl ? await loadImg(imgUrl) : null;
  x.fillStyle = '#fff'; rrPath(x, 190, 90, 700, 480, 56); x.fill();
  if (im) { x.save(); rrPath(x, 190, 90, 700, 480, 56); x.clip(); var sc = Math.max(700 / im.width, 480 / im.height); var w = im.width * sc, h = im.height * sc; x.drawImage(im, 190 + (700 - w) / 2, 90 + (480 - h) / 2, w, h); x.restore(); }
  else { x.font = '260px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#000'; x.fillText('🎁', 540, 335); }
  x.textBaseline = 'alphabetic'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '800 70px sans-serif';
  var lines = wrapLines(x, title, 900, 2), y = 690; lines.forEach(function (l) { x.fillText(l, 540, y); y += 82; });
  x.fillStyle = '#ffe28a'; x.font = '800 60px sans-serif'; x.fillText(sub, 540, y + 20);
  x.fillStyle = 'rgba(255,255,255,.95)'; x.font = '800 56px sans-serif'; x.fillText('HuKi Joy', 540, 1010);
  return new Promise(function (res) { c.toBlob(function (b) { res(b); }, 'image/png'); });
}
async function doShare(text, blob) {
  var url = appBase() + (S.profile && S.profile.qr_code ? '?r=' + encodeURIComponent(S.profile.qr_code) : ''), full = text + '\n' + url;
  var file = null; try { if (blob) file = new File([blob], 'huki.png', { type: 'image/png' }); } catch (e) {}
  try {
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: full }); return; }
    if (navigator.share) { await navigator.share({ text: full }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(full); toast(t('share_copied')); } catch (e) { toast(url); }
}
async function shareGift(id) {
  var g = giftBy(id); if (!g) return;
  var blob = await makeShareImage(g.title, t('share_pts', { n: fmt(g.price_points) }), g.image_url);
  doShare(t('share_text', { g: g.title, n: fmt(g.price_points) }), blob);
}
async function copyPromo() { var c = S.profile && S.profile.qr_code || ''; try { await navigator.clipboard.writeText(c); toast(t('share_copied')); } catch (e) { toast(c); } }
async function shareInvite() {
  var blob = await makeShareImage(t('tagline'), t('invite_btn'), null);
  doShare(t('invite_text'), blob);
}

// ---------- подарить баллы ----------
function pgModal() {
  var av = (S.data.bal && S.data.bal.available) || 0; if (!(av > 0)) return toast(t('pg_none'), true);
  modal('<h3>' + t('pg_btn') + '</h3><p class="mute">' + t('pg_avail', { n: fmt(av) }) + '</p><label>' + t('pg_phone') + '</label><input id="pg_ph" type="tel" placeholder="+374 ...">' +
    '<label>' + t('pg_points') + '</label><input id="pg_n" type="number" inputmode="numeric" min="1">' +
    '<button class="btn" onclick="pgAsk()">' + t('pg_next') + '</button><button class="btn alt" onclick="closeModal()">' + t('cancel') + '</button>');
}
function pgAsk() {
  var d8 = digits(val('pg_ph')); if (d8.length === 9 && d8.charAt(0) === '0') d8 = '374' + d8.slice(1); else if (d8.length === 8) d8 = '374' + d8;
  var ph = '+' + d8, n = parseInt(val('pg_n'), 10), av = (S.data.bal && S.data.bal.available) || 0;
  if (ph.replace(/\D/g, '').length < 8) return toast(t('pg_err_phone'), true);
  if (!(n > 0) || n > av) return toast(t('not_enough'), true);
  S.pg = { ph: ph, n: n }; closeModal();
  modal('<h3>' + t('pg_confirm', { n: fmt(n), ph: esc(ph) }) + '</h3><p class="mute">' + t('pg_final') + '</p><button class="btn" id="pg_go" onclick="pgSend()">' + t('pg_send') + '</button><button class="btn alt" onclick="closeModal()">' + t('cancel') + '</button>');
}
async function pgSend() {
  if (!S.pg || S.pgBusy) return; S.pgBusy = true;
  var r = await sb.rpc('transfer_points', { p_phone: S.pg.ph, p_points: S.pg.n }); S.pgBusy = false;
  if (r.error) { var m = r.error.message || ''; return toast(/recipient/.test(m) ? t('pg_err_who') : /not enough/.test(m) ? t('not_enough') : t('failed'), true); }
  S.pg = null; closeModal(); confetti(); toast(t('pg_done')); S.data = {}; await render();
}
if ('serviceWorker' in navigator) { window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); }); }
init();
