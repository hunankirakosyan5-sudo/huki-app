// HuKi Joy: сервер на Cloudflare Workers. База Neon, один запрос = одно действие.
import { neon, neonConfig } from '@neondatabase/serverless';

const enc = new TextEncoder();
const J = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...h } });
const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

// ---------- база ----------
let sqlc = null, sqlUrl = '';
function db(env) {
  if (!sqlc || sqlUrl !== env.DATABASE_URL) { sqlUrl = env.DATABASE_URL; if (env.DB_PROXY) neonConfig.fetchEndpoint = () => env.DB_PROXY; sqlc = neon(sqlUrl); }
  return sqlc;
}
async function callApi(env, sess, fn, args) { const r = await db(env).query('select api($1::uuid,$2::int,$3,$4::jsonb) r', [sess ? sess.uid : null, sess ? sess.ver : null, fn, JSON.stringify(args || {})]); return r[0].r; }
async function svc(env, fn, args) { const r = await db(env).query('select svc($1,$2::jsonb) r', [fn, JSON.stringify(args || {})]); return r[0].r; }

let sec = null, secAt = 0;
async function secrets(env, fresh) {
  if (!sec || fresh || Date.now() - secAt > 300000) { sec = (await svc(env, 'svc_secrets')).d || {}; secAt = Date.now(); hkey = null; if (sec.auth_key && !sec.vapid_private) await makeVapid(env); }
  return sec;
}

async function makeVapid(env) { // ключи для уведомлений создаются один раз и остаются в базе
  const k = await crypto.subtle.exportKey('jwk', (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign'])).privateKey);
  const pub = b64u(new Uint8Array([4, ...unb64u(k.x), ...unb64u(k.y)]));
  sec = (await svc(env, 'svc_first_vapid', { p_pub: pub, p_priv: k.d })).d;
}
// ---------- вход: подписанный пропуск ----------
let hkey = null;
async function mac(env, s) {
  const S = await secrets(env); if (!S.auth_key) throw new Error('no auth_key');
  if (!hkey) hkey = await crypto.subtle.importKey('raw', enc.encode(S.auth_key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
  return hkey;
}
async function makeToken(env, u) { const p = `${u.uid}.${u.ver}.${Math.floor(Date.now() / 1000) + 180 * 86400}`; return p + '.' + b64u(await crypto.subtle.sign('HMAC', await mac(env), enc.encode(p))); }
async function readToken(env, req) {
  const t = (req.headers.get('authorization') || '').replace(/^Bearer /, ''), a = t.split('.');
  if (a.length !== 4 || !/^[0-9a-f-]{36}$/.test(a[0]) || !(Number(a[2]) > Date.now() / 1000)) return null;
  let ok = false; try { ok = await crypto.subtle.verify('HMAC', await mac(env), unb64u(a[3]), enc.encode(a.slice(0, 3).join('.'))); } catch (e) { if (/auth_key/.test(e.message)) throw e; }
  return ok ? { uid: a[0], ver: Number(a[1]), exp: Number(a[2]) } : null;
}

// ---------- сигналы на телефон (Web Push без текста, текст берёт приложение) ----------
let vapid = null;
async function vapidAuth(S, endpoint) {
  const aud = new URL(endpoint).origin;
  if (!vapid || vapid.k !== S.vapid_private) vapid = { k: S.vapid_private, m: {} };
  const c = vapid.m[aud]; if (c && c.exp > Date.now() / 1000 + 600) return c.v;
  const pub = unb64u(S.vapid_public);
  const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: S.vapid_private, x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)) }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const body = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))) + '.' + b64u(enc.encode(JSON.stringify({ aud, exp, sub: 'mailto:hunankirakosyan5@gmail.com' })));
  const v = `vapid t=${body}.${b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(body)))}, k=${S.vapid_public}`;
  vapid.m[aud] = { exp, v }; return v;
}
async function push(env, users) {
  try {
    const S = await secrets(env); if (!S.vapid_private) return;
    const subs = (await svc(env, 'svc_push_subs', { p_users: [...new Set(users)] })).d || [], gone = [];
    await Promise.all(subs.slice(0, 40).map(async (s) => {
      try { const r = await fetch(s.endpoint, { method: 'POST', headers: { TTL: '86400', Urgency: 'high', 'Content-Length': '0', Authorization: await vapidAuth(S, s.endpoint) } }); if (r.status === 404 || r.status === 410) gone.push(s.id); if (!r.ok) console.log('push', r.status, new URL(s.endpoint).host, (await r.text()).slice(0, 200)); } catch (e) { console.log('push net', e.message); }
    }));
    if (gone.length) await svc(env, 'svc_push_gone', { p_ids: gone });
  } catch (e) { console.log('push', e.message); }
}

// ---------- Telegram ----------
async function tg(S, method, body) { try { const r = await fetch(`https://api.telegram.org/bot${S.bot_token}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return await r.json(); } catch (e) { return { ok: false }; } }
const KB = { keyboard: [[{ text: '📱 Հաստատել համարը / Подтвердить номер', request_contact: true }]], resize_keyboard: true, one_time_keyboard: true };
const codeText = (c) => c.code ? `${c.phone}\n\nՁեր կոդը / Ваш код:\n${c.code}\n\nԳրեք այն HuKi Joy-ում։ Գործում է 10 րոպե։ Ոչ մեկին մի ասեք։\nВпишите его в HuKi Joy. Действует 10 минут. Никому не сообщайте.`
  : c.error === 'wait' ? 'Կոդն արդեն ուղարկված է վերևում։ Նորը՝ մեկ րոպեից։\n\nКод уже отправлен выше. Новый можно через минуту.' : 'Չափազանց շատ փորձեր։ Փորձեք մեկ ժամից։\n\nСлишком много попыток. Попробуйте через час.';
async function telegram(env, req) {
  const S = await secrets(env);
  if (!S.bot_token || !S.bot_webhook_secret || req.headers.get('x-telegram-bot-api-secret-token') !== S.bot_webhook_secret) return new Response('forbidden', { status: 403 });
  let u = {}; try { u = await req.json(); } catch (e) {}
  const m = u.message; if (!m || !m.chat) return;
  const chat = m.chat.id, text = String(m.text || '').trim(), say = (t, x) => tg(S, 'sendMessage', { chat_id: chat, text: t, ...(x || {}) });
  if (m.chat.type !== 'private') {
    const con = text.match(/^\/connect(@\w+)?\s+(\w+)$/);
    if (con && S.support_connect && con[2] === S.support_connect) {
      await svc(env, 'svc_set_secret', { p_key: 'support_chat_id', p_value: String(chat) });
      await svc(env, 'svc_set_secret', { p_key: 'support_connect', p_value: crypto.randomUUID().replace(/-/g, '').slice(0, 12) }); await secrets(env, true);
      return say('✅ Эта группа подключена к поддержке HuKi Joy. Чтобы ответить человеку, нажмите «Ответить» на его сообщение.');
    }
    if (m.migrate_to_chat_id && String(chat) === S.support_chat_id) { await svc(env, 'svc_set_secret', { p_key: 'support_chat_id', p_value: String(m.migrate_to_chat_id) }); await secrets(env, true); return; }
    if (String(chat) !== S.support_chat_id || !m.reply_to_message || text.startsWith('/')) return;
    const to = (await svc(env, 'svc_tg_find', { p_msg: m.reply_to_message.message_id })).d; if (!to) return;
    const r = await tg(S, 'copyMessage', { chat_id: to, from_chat_id: chat, message_id: m.message_id });
    if (!r.ok) await say('⚠️ Ответ не доставлен: человек заблокировал бота или удалил чат.', { reply_to_message_id: m.message_id });
    return;
  }
  if (m.contact) {
    if (!m.from || m.contact.user_id !== m.from.id) return say('Ուղարկեք հենց ձեր կոնտակտը ներքևի կոճակով։ / Отправьте именно свой контакт кнопкой ниже.');
    const c = (await svc(env, 'svc_tg_contact', { p_phone: m.contact.phone_number, p_chat: chat })).d || {}, rm = { reply_markup: { remove_keyboard: true } };
    if (c.r === 'code') return say(codeText(c), rm);
    if (c.r === 'ok') return say(`✅ ${c.phone}\n\nՀամարը հաստատված է։ Վերադարձեք HuKi Joy։\n\nНомер подтверждён. Вернитесь в HuKi Joy.`, rm);
    if (c.r === 'fixed') return say(`✅ ${c.phone}\n\nՀամարը հաստատված է։ Հավելվածում գրված էր ${c.old}, ուղղեցինք։\n\nНомер подтверждён. В приложении был записан ${c.old}, мы исправили.`, rm);
    if (c.r === 'taken') return say(`⚠️ ${c.phone}\n\nԱյս համարով արդեն կա մեկ այլ հաշիվ։ Գրեք մեզ այստեղ, կօգնենք։\n\nНа этот номер уже есть другой счёт. Напишите нам здесь, поможем.`, rm);
    if (c.r === 'other') return say(`ℹ️ Հաշիվն արդեն հաստատված է ${c.phone} համարով։\n\nСчёт уже подтверждён номером ${c.phone}.`, rm);
    return say('Այս համարը գրանցված չէ HuKi Joy-ում։ Սկզբում գրանցվեք՝ hukijoy.com\n\nЭтот номер не зарегистрирован в HuKi Joy. Сначала зарегистрируйтесь: hukijoy.com', rm);
  }
  if (text.startsWith('/start')) {
    if (/^\/start (reset|login)$/.test(text)) {
      const f = (await svc(env, 'svc_tg_forgot', { p_chat: chat })).d || {};
      if (f.ask) return say('Մոռացե՞լ եք գաղտնաբառը։ Սեղմեք ներքևի կոճակը, և կոդն անմիջապես կգա այստեղ։\n\nЗабыли пароль? Нажмите кнопку ниже, и код сразу придёт сюда.', KB);
      return say(codeText(f));
    }
    const help = text.includes('help'), lc = text.match(/^\/start c([0-9a-f]{24})$/); if (lc) await svc(env, 'svc_tg_start', { p_code: lc[1], p_chat: chat });
    return say(help ? 'HuKi Joy. Գրեք ձեր հարցը մեկ հաղորդագրությամբ, կպատասխանենք այստեղ։\n\nНапишите ваш вопрос одним сообщением, мы ответим здесь.' : 'HuKi Joy. Սեղմեք կոճակը՝ համարը հաստատելու և մուտքի կոդեր ստանալու համար, կամ պարզապես գրեք ձեր հարցը։\n\nНажмите кнопку, чтобы подтвердить номер и получать коды входа. Или просто напишите вопрос.', { reply_markup: help ? { remove_keyboard: true } : KB });
  }
  if (!S.support_chat_id) return say('Աջակցությունը դեռ միացվում է։ Գրեք ավելի ուշ։ / Поддержка пока подключается. Напишите позже.');
  const w = (await svc(env, 'svc_tg_who', { p_chat: chat })).d;
  if (w.n >= 30) return say('Չափազանց շատ հաղորդագրություններ։ Սպասեք մեկ ժամ։ / Слишком много сообщений. Подождите час.');
  const p = w.p, f = m.from || {};
  const who = p ? `${p.name || ''} ${p.phone || ''} (${p.role === 'client' ? 'клиент' : 'заведение'})` : `${[f.first_name, f.last_name].filter(Boolean).join(' ')}${f.username ? ' @' + f.username : ''} (номер не подтверждён)`;
  const ids = [], head = await tg(S, 'sendMessage', { chat_id: S.support_chat_id, text: `❓ ${who}` + (m.text ? `\n\n${text.slice(0, 3500)}` : '') });
  if (head.ok) ids.push(head.result.message_id);
  if (head.ok && !m.text) { const c = await tg(S, 'copyMessage', { chat_id: S.support_chat_id, from_chat_id: chat, message_id: m.message_id }); if (c.ok) ids.push(c.result.message_id); }
  if (ids.length) await svc(env, 'svc_tg_map', { p_ids: ids, p_chat: chat });
  return say(ids.length ? '✅ Ուղարկված է։ Կպատասխանենք այստեղ։ / Отправлено. Ответим здесь.' : 'Չհաջողվեց ուղարկել։ / Не удалось отправить. Попробуйте позже.');
}

// ---------- запросы приложения ----------
const LOGIN = { auth_register: 1, auth_password: 1, auth_link: 1, drop_phones: 1, auth_code_verify: 1, auth_reset: 1, change_password: 1 };
let pins = null, pinsAt = 0;
async function rpc(env, ctx, req, fn) {
  if (Number(req.headers.get('content-length') || 0) > 900000) return J({ error: 'too big' }, 413);
  let args = {}; try { args = await req.json(); } catch (e) {}
  if (/^auth_/.test(fn) && env.LIMIT) { const r = await env.LIMIT.limit({ key: (req.headers.get('cf-connecting-ip') || '-') }); if (!r.success) return J({ error: 'too_many' }, 429); }
  try {
    if (fn === 'venue_pins') { // метки карты одни для всех: из памяти, база не трогается
      if (!pins || Date.now() - pinsAt > 120000) { pins = JSON.stringify({ d: (await callApi(env, null, fn, {})).d }); pinsAt = Date.now(); }
      return new Response(pins, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=120' } });
    }
    if (fn === 'auth_code_send') {
      const S = await secrets(env), r = (await svc(env, 'auth_code_make', { p_phone: args.p_phone })).d; if (r.error) return J({ d: r });
      const t = await tg(S, 'sendMessage', { chat_id: r.chat, text: `HuKi Joy: ${r.code}\n\nՄուտքի կոդ։ Ոչ մեկին մի ասեք։ / Код для входа. Никому не сообщайте.` });
      return J({ d: t.ok ? { ok: true } : { error: 'send_failed' } });
    }
    const who = await readToken(env, req), r = await callApi(env, who, fn, args);
    if (r.p) ctx.waitUntil(push(env, r.p));
    if (LOGIN[fn] && r.d && r.d.uid) return J({ d: { token: await makeToken(env, r.d) } });
    // вход продлевается сам: кто пользуется, тот не выходит
    if (fn === 'me' && who && r.d && r.d.profile && who.exp - Date.now() / 1000 < 150 * 86400) return J({ d: r.d, t: await makeToken(env, who) });
    return J({ d: r.d === undefined ? null : r.d });
  } catch (e) {
    const m = String(e.message || e);
    if (e.code === 'P0001') return J({ error: m }, m === 'session' ? 401 : 400);
    console.log('rpc', fn, e.code || '', m); return J({ error: 'failed' }, /^2[23]/.test(e.code || '') ? 400 : 500);
  }
}

export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url), p = u.pathname;
    if (p.startsWith('/api/')) {
      if (req.method !== 'POST') return J({ error: 'method' }, 405);
      const fn = p.slice(5); if (!/^[a-z_]{2,40}$/.test(fn)) return J({ error: 'unknown' }, 404);
      return rpc(env, ctx, req, fn);
    }
    if (p.startsWith('/img/')) {
      const id = p.slice(5).replace(/\.\w+$/, ''); if (!/^[0-9a-f-]{36}$/.test(id)) return new Response('', { status: 404 });
      const c = typeof caches !== 'undefined' ? caches.default : null, k = new Request(u.origin + '/img/' + id); const hit = c && await c.match(k); if (hit) return hit;
      const r = (await svc(env, 'svc_image', { p_id: id })).d; if (!r) return new Response('', { status: 404 });
      const res = new Response(Uint8Array.from(atob(r.d.replace(/\s/g, '')), (x) => x.charCodeAt(0)), { headers: { 'Content-Type': r.m, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
      if (c) ctx.waitUntil(c.put(k, res.clone())); return res;
    }
    if (p === '/import' && req.method === 'POST') { // разовый перенос настроек бота из старой базы
      const S = await secrets(env, true), code = req.headers.get('x-code'); if (!S.import_code || S.import_code.length < 20 || code !== S.import_code) return new Response('', { status: 404 });
      const b = await req.json(); for (const k of ['bot_token', 'bot_username', 'support_chat_id', 'support_connect']) if (b[k]) await svc(env, 'svc_set_secret', { p_key: k, p_value: String(b[k]) });
      await svc(env, 'svc_import_done', { p_phone: String(b.help_phone || '') }); const N = await secrets(env, true);
      const r = await tg(N, 'setWebhook', { url: u.origin + '/tg', secret_token: N.bot_webhook_secret, allowed_updates: ['message'] }); return J({ ok: r.ok === true });
    }
    if (p === '/tg' && req.method === 'POST') { const r = await telegram(env, req); return r instanceof Response ? r : new Response('ok'); }
    return env.ASSETS ? env.ASSETS.fetch(req) : new Response('', { status: 404 });
  },
  async scheduled(ev, env, ctx) { const daily = new Date(ev.scheduledTime).getUTCHours() < 8 && new Date(ev.scheduledTime).getUTCHours() >= 5; const r = await svc(env, 'svc_cron', { p_daily: daily }); if (r.p) ctx.waitUntil(push(env, r.p));
    const S = await secrets(env, true); if (S.bot_token && S.bot_title !== 'HuKi Joy') { const n = await tg(S, 'setMyName', { name: 'HuKi Joy' }); if (n.ok) await svc(env, 'svc_set_secret', { p_key: 'bot_title', p_value: 'HuKi Joy' }); } }
};
