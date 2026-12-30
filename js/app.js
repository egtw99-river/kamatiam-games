import { Net, networkOffset } from './net.js';
import { Room, standings, isBot, BOTS, MAX } from './room.js';
import { LIST, GAMES, CATS } from './games/index.js';
import { LEVELS } from './games/ai.js';
import { esc, pic, hasPic, picFile, setPics } from './games/lib.js';
import qrcode from '../vendor/qrcode.js';

const $ = s => document.querySelector(s), app = $('#app'), ns = new URLSearchParams(location.search).get('u') || '';
const LS = { get: k => { try { return JSON.parse(localStorage.getItem(`km${ns}:${k}`)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(`km${ns}:${k}`, JSON.stringify(v)); } catch {} } };
const AV = ['🐻', '🐱', '🐶', '🐰', '🦊', '🐼', '🐯', '🐸', '🐵', '🐷', '🐧', '🦉', '🐢', '🐙', '🦖', '🦄'], EMO = ['👍', '😂', '😱', '😤', '🙏', '👏', '🤔', '💩'];
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), fmt = c => c.slice(0, 4) + '-' + c.slice(4);
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(8)), x => ABC[x % ABC.length]).join('');

let code = norm(new URLSearchParams(location.hash.slice(1)).get('r')); if (code.length !== 8) code = LS.get('code') || '';
let me = LS.get('me'), room, net, off = 0, ui = {}, uiKey = '', S = { tab: 'games', sheet: null, left: null, g: '', days: 0, arm: '', cat: '' }, last = '', down = false, dirty = false, turnMark = '';
const link = () => `${location.origin}${location.pathname}#r=${code}`;

// ---------- 啟動
let pics = false;
async function boot() {
  if (!pics) { pics = true; try { setPics(await (await fetch('img/list.json', { cache: 'no-cache' })).json()); } catch {} document.body.style.setProperty('--felt', hasPic('bg/table') ? `linear-gradient(#0f4338c7,#0f4338c7),url("${new URL('img/' + picFile('bg/table'), location.href)}")` : 'none'); }
  render(); if (!code || !me) return;
  LS.set('code', code); history.replaceState(null, '', `${location.pathname}${location.search}#r=${code}`);
  off = await networkOffset('./manifest.json'); const now = () => Date.now() + off;
  net = new Net({ code, now, onMsg: (c, f, d) => room.recv(c, f, d), onStatus: first => { if (first) room.connected(); render(); } });
  room = new Room({ think, net, me, now, games: GAMES, store: { get: k => LS.get(code + ':' + k), set: (k, v) => LS.set(code + ':' + k, v) }, onChange: render, onEmote: emote });
  window.__room = room; await net.start(); render();
  setInterval(() => { if (document.hidden) return; net.check(); room.tick(); render(); }, 1000);
}
// 棋類電腦在背景執行緒思考；瀏覽器不支援時由 Room 直接計算
let brain; const jobs = new Map(); let jobId = 0;
function think(g, s, p, lv) {
  if (brain === undefined) try { brain = new Worker(new URL('./brain.js', import.meta.url), { type: 'module' }); brain.onmessage = ({ data }) => { const j = jobs.get(data.id); jobs.delete(data.id); data.a ? j?.[0](data.a) : j?.[1](data.err); }; brain.onerror = () => { brain = null; for (const j of jobs.values()) j[1]('worker'); jobs.clear(); }; } catch { brain = null; }
  return brain ? new Promise((ok, no) => { jobs.set(++jobId, [ok, no]); brain.postMessage({ id: jobId, g, s, p, lv }); }) : Promise.reject('no worker');
}
const LV = () => Math.min(9, Math.max(1, LS.get('lv') || 3)), lvName = n => LEVELS[n - 1][0];
const levelPick = () => { const v = LV(); return `<h3>電腦棋力</h3><div class="lvs" role="group" aria-label="電腦棋力">${LEVELS.map(([t], i) => `<button class="${v === i + 1 ? 'on' : ''}" aria-pressed="${v === i + 1}" data-x='{"lv":${i + 1}}'><b>${i + 1}</b><span>${t}</span></button>`).join('')}</div><p class="note">第 ${v} 級・${lvName(v)}：${LEVELS[v - 1][1]}。</p>`; };
let hidAt = 0;
document.addEventListener('visibilitychange', () => {
  if (!room) return;
  if (document.hidden) { hidAt = Date.now(); room.pause(); net.pause(); }
  else { net.resume(Date.now() - hidAt > 15000); room.resume(); wake(); }
});
addEventListener('pagehide', () => room && !room.paused && room.pause());
addEventListener('online', () => net?.resume(true));
addEventListener('hashchange', () => { const c = norm(new URLSearchParams(location.hash.slice(1)).get('r')); if (c.length === 8 && c !== code) { LS.set('code', c); location.reload(); } });
let lock; async function wake() { try { if (inMatch() && !lock) { lock = await navigator.wakeLock.request('screen'); lock.onrelease = () => lock = null; } } catch {} }

// ---------- 音效與表情
let ac; const mute = () => LS.get('mute');
function beep(...f) { if (mute() || !ac) return; f.forEach((x, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .11; o.type = 'triangle'; o.frequency.value = x; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .22); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .24); }); }
function emote(p, e) { const d = document.createElement('div'); d.className = 'emo'; d.innerHTML = `<b>${esc(e)}</b><small>${esc(room.who(p).n)}</small>`; d.style.left = 12 + Math.random() * 60 + '%'; $('#fx').append(d); setTimeout(() => d.remove(), 2600); }

// ---------- 畫面
const btn = (t, x, cls = '', dis) => `<button class="btn ${cls}" data-x="${esc(JSON.stringify(x))}" ${dis ? 'disabled' : ''}>${t}</button>`;
const PA = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8'], avatar = a => pic('avatar/' + a, PA.includes(a) ? '👤' : esc(a));
const face = (w, on = true) => `<span class="av ${on ? '' : 'off'}">${avatar(w.a)}</span>`;
const inMatch = () => room?.match && S.left !== room.match.id && (room.seat >= 0 || !room.match.s.over || S.watch === room.match.id);
const stamp = g => `<span class="stamp k${g.color} ${hasPic('cover/' + g.id) ? 'art' : ''} ${picFile('cover/' + g.id)?.startsWith('cover/') ? 'full' : ''}">${pic('cover/' + g.id, g.ch)}</span>`;

function landing() {
  return `<main class="door"><div class="sign"><h1>柑仔店桌遊</h1><p>2–4 支手機，點開就玩</p></div><section class="paper"><h2>第一次來？</h2><p>開一間你們專屬的房間，再把連結傳給其他人。</p>${btn('開新房間', { do: 'create' }, 'wide')}<hr><h2>朋友已經開好了</h2><form data-form="join"><label for="rc">輸入 8 碼房號</label><input id="rc" name="c" autocomplete="off" autocapitalize="characters" maxlength="9" placeholder="ABCD-2345" required>${`<button class="btn ghost wide">進房</button>`}</form></section></main>`;
}
const pickAv = a => `<div class="avs">${[...PA.filter(x => hasPic('avatar/' + x)), ...AV].map(x => `<label><input type="radio" name="a" value="${x}" ${x === a ? 'checked' : ''}><span>${avatar(x)}</span></label>`).join('')}</div>`;
function profile() {
  return `<main class="door"><div class="sign"><h1>柑仔店桌遊</h1><p>房號 ${fmt(code)}</p></div><section class="paper"><h2>怎麼稱呼你？</h2><form data-form="me"><label for="nm">暱稱（排行榜會顯示）</label><input id="nm" name="n" maxlength="6" required value="${esc(me?.n || '')}"><p class="lab">選一個頭像</p>${pickAv(me?.a || AV[Math.floor(Math.random() * AV.length)])}<button class="btn wide">進入房間</button></form></section></main>`;
}
const claims = () => { const ids = new Set([...(room.R?.members || []).map(m => m.p), ...Object.keys(room.names)]); ids.delete(room.me.p); return [...ids].filter(p => !room.online(p)); };
const claimList = () => { const c = claims(); return c.length ? `<h3>換手機了？</h3><p>點選你原本的身分，戰績會接續下去。</p><div class="opts">${c.map(p => btn(esc(room.who(p).n), { do: 'claim', p }, S.arm === 'claim' + p ? 'sm' : 'sm ghost')).join('')}</div>${S.arm.startsWith('claim') ? '<p class="warn">再點一次確認改用這個身分</p>' : ''}` : ''; };
const status = () => { const n = net?.online || 0; return `<span class="net ${n ? 'ok' : ''}">${n ? '已連線' : '連線中…'}</span>`; };

function lobby() {
  const R = room.R, m = room.match, live = m && !m.s.over;
  if (!R) return `<main class="door"><div class="sign"><h1>柑仔店桌遊</h1><p>正在找房間…</p></div></main>`;
  if (!room.member() && R.members.length >= MAX) return `<main class="door"><div class="sign"><h1>房間客滿</h1><p>這間房已經有 4 個人</p></div><section class="paper">${claimList() || '<p>請離線的成員把位置讓出來，或另外開一間房。</p>'}${btn('離開這間房', { do: 'leave' }, 'ghost wide')}</section></main>`;
  const seats = [...R.members]; while (seats.length < MAX) seats.push(null);
  return `<header class="top"><h1>柑仔店桌遊</h1>${status()}${btn('設定', { sheet: 'set' }, 'sm ghost lite')}</header>
  <section class="crew">${seats.map(x => x ? `<div class="mate">${face(x, room.online(x.p))}<b>${esc(x.n)}</b><small>${x.p === room.me.p ? '你' : room.online(x.p) ? '在線上' : '離線'}</small></div>` : `<button class="mate add" data-x='{"sheet":"invite"}'><span class="av">＋</span><b>邀請</b><small>空位</small></button>`).join('')}</section>
  ${live ? `<button class="resume" data-x='{"do":"back"}'>${stamp(GAMES[m.g])}<span><b>${GAMES[m.g].name}正在進行</b><small>${room.seat >= 0 ? '點這裡回到牌局' : '點這裡觀戰'}</small></span></button>` : ''}
  <nav class="tabs">${[['games', '選遊戲'], ['rank', '排行榜']].map(([k, t]) => `<button class="${S.tab === k ? 'on' : ''}" data-x='{"tab":"${k}"}'>${t}</button>`).join('')}</nav>
  ${S.tab === 'games' ? board(live) : ranks()}`;
}
const catBar = () => `<nav class="cats" aria-label="遊戲分類">${[['', '全部'], ...CATS].map(([c, t]) => `<button class="${S.cat === c ? 'on' : ''}" data-x='{"cat":"${c}"}'>${t}</button>`).join('')}</nav>`;
function board(live) {
  const n = room.R.members.filter(m => room.online(m.p)).length;
  return `<main class="board">${btn('不知道玩什麼？抽一款', { do: 'draw' }, 'wide gold', live)}${catBar()}${CATS.filter(c => !S.cat || S.cat === c[0]).map(([c, t]) => `<section class="cat"><h2>${t}</h2><div class="grid">${LIST.filter(g => g.cat === c).map(g => `<button class="tile ${n > 1 && n < g.min ? 'few' : ''}" data-x='{"sheet":"game","g":"${g.id}"}'>${stamp(g)}<b>${g.name}</b><small>${g.tag}・${g.mins} 分鐘</small>${g.min > 2 || g.max < 3 ? `<em>${g.min === g.max ? g.max : `${g.min}–${g.max}`} 人</em>` : ''}</button>`).join('')}</div></section>`).join('')}</main>`;
}
function ranks() {
  const recs = room.records(), T = standings(recs, { game: S.g, since: S.days ? room.now() - S.days * 864e5 : 0 }), used = LIST.filter(g => recs.some(r => r.g === g.id));
  if (!recs.length) return `<main class="paper"><h2>還沒有戰績</h2><p>兩位以上真人打完一局，成績就會出現在這裡，而且每支手機都會同步。</p><p class="note">有電腦玩家的局算練習，不列入排行。</p></main>`;
  return `<main class="paper"><div class="opts">${[[0, '全部時間'], [7, '近 7 天'], [30, '近 30 天']].map(([d, t]) => btn(t, { days: d }, 'sm ' + (S.days === d ? '' : 'ghost'))).join('')}</div>
  <label class="sel">遊戲 <select data-sel="g"><option value="">所有遊戲</option>${used.map(g => `<option value="${g.id}" ${S.g === g.id ? 'selected' : ''}>${g.name}</option>`).join('')}</select></label>
  ${T.length ? `<ol class="rank">${T.map((x, i) => `<li class="${i ? '' : 'first'}"><i>${i + 1}</i>${face(room.who(x.p))}<div><b>${esc(room.who(x.p).n)}</b><small>${x.n} 場・${x.w} 勝・勝率 ${Math.round(x.w / x.n * 100)}%${x.best > 1 ? `・最長 ${x.best} 連勝` : ''}</small></div><strong>${x.pts}<small>分</small></strong></li>`).join('')}</ol>` : '<p>這段期間沒有紀錄。</p>'}
  <p class="note">每贏過一位對手得 1 分，第一名再加 1 分。</p>
  ${S.g ? '' : `<h2>各遊戲擂主</h2><ul class="kings">${used.map(g => { const k = standings(recs, { game: g.id })[0]; return `<li>${stamp(g)}<span><b>${esc(room.who(k.p).n)}</b><small>${g.name}・${k.pts} 分</small></span></li>`; }).join('')}</ul>`}
  <h2>最近戰績</h2><ul class="recent">${recs.filter(r => !S.g || r.g === S.g).slice(-12).reverse().map(r => { const d = new Date(r.t); return `<li><b>${GAMES[r.g]?.name || r.g}</b><small>${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}</small><span>${[...r.r].sort((a, b) => a[1] - b[1]).map(x => `${x[1]}. ${esc(room.who(x[0]).n)}`).join('　')}</span></li>`; }).join('')}</ul></main>`;
}
const say = (h, m) => h.replace(/\{(a?)(\d)\}/g, (_, a, i) => { const w = room.who(m.seats[i]); return esc(a ? (PA.includes(w.a) ? w.n[0] : w.a) : w.n); });
const helping = () => { const m = room.match; return room.seat >= 0 && !m.s.over && !(LS.get('seen') || {})[m.g]; };
function table() {
  const m = room.match, G = GAMES[m.g], s = m.s, seat = room.seat, help = helping(), T = s.over || s.wait ? [] : G.turn(s);
  const away = T.map(i => m.seats[i]).filter(p => !isBot(p) && !room.online(p) && !room.R.auto[p]);
  return `<header class="top">${seat >= 0 && !s.over ? btn('離開', { sheet: 'quit' }, 'sm') : btn('大廳', { do: 'exit' }, 'sm ghost lite')}<h1>${G.name}</h1>${net.online ? '' : status()}${btn('表情', { sheet: 'emo' }, 'sm ghost lite')}${btn('規則', { sheet: 'rules' }, 'sm ghost lite')}</header>
  <div class="dash"><section class="seats n${m.seats.length}">${m.seats.map((p, i) => { const w = room.who(p), on = isBot(p) || room.online(p), [v, u, sub] = G.sc(s, i, seat, G); return `<div class="seat s${i} ${T.includes(i) ? 'turn' : ''}"><span class="who2">${face(w, on)}<b>${p === room.me.p ? '你' : esc(w.n)}${isBot(p) && m.lv ? `・${m.lv} ${lvName(m.lv)}` : ''}</b></span><strong>${v}<i>${u}</i></strong><small>${room.R.auto[p] ? '電腦代打' : on ? sub : '離線'}</small></div>`; }).join('')}</section>
  <ul class="piles">${G.piles(s).map(([k, v, deck]) => `<li>${deck ? '<i class="deck"></i>' : ''}<span>${k}</span><b>${v}</b></li>`).join('')}</ul></div>
  ${G.final && !help ? '' : help ? `<section class="paper help"><h2>${G.name}怎麼玩</h2><ul class="rules">${G.rules.map(r => `<li>${r}</li>`).join('')}</ul>${btn('知道了，開始玩', { do: 'got' }, 'wide')}</section>` : `<button class="goal" data-x='{"sheet":"rules"}'><span>${G.goal}</span><b>完整規則</b></button>`}
  ${s.log?.length && !help ? `<p class="log">${say(s.log.slice(-2).map(x => `<span>${x}</span>`).join(''), m)}</p>` : ''}
  ${askWait()}
  ${away.length ? `<div class="away">${away.map(p => `<span>${esc(room.who(p).n)} 離線了</span>${btn('請電腦代打', { do: 'auto', p }, 'sm')}`).join('')}</div>` : ''}
  <main class="play ${room.busy ? 'busy' : ''}">${help ? '' : (s.over ? result(m, G) : '') + (!s.over || G.final ? say(G.view(s, seat, ui, {}), m) : '')}${G.final && !help && !s.over ? `<button class="goal" data-x='{"sheet":"rules"}'><span>${G.goal}</span><b>完整規則</b></button>` : ''}</main>`;
}
function result(m, G) {
  const total = Object.fromEntries(standings(room.records()).map(x => [x.p, x.pts]));
  const o = m.s.over, all = o.rank.every(x => x === 1), ord = m.seats.map((_, i) => i).sort((a, b) => o.rank[a] - o.rank[b]), w = ord.filter(i => o.rank[i] === 1), bots = m.seats.some(isBot);
  const pts = i => o.rank.filter(x => x > o.rank[i]).length + (o.rank[i] === 1 && !all ? 1 : 0);
  return `<section class="paper over"><h2>${all ? '全員平手！' : w.map(i => esc(room.who(m.seats[i]).n)).join('、') + ' 獲勝！'}</h2><ol class="rank">${ord.map(i => `<li class="${o.rank[i] === 1 ? 'first' : ''}"><i>${o.rank[i]}</i>${face(room.who(m.seats[i]))}<div><b>${esc(room.who(m.seats[i]).n)}</b><small>${o.txt ? o.txt[i] : `${o.score[i]} ${o.unit}`}${bots ? '' : `・累計 ${total[m.seats[i]] || 0} 分`}</small></div>${bots ? '' : `<strong>+${pts(i)}<small>分</small></strong>`}</li>`).join('')}</ol>
  ${bots ? '<p class="note">有電腦玩家，這局不列入排行。</p>' : ''}<div class="two">${btn('換遊戲', { do: 'exit' }, 'ghost')}${btn('再來一局', { do: 'again' }, '', room.busy)}</div></section>`;
}
function sheet() {
  const x = S.sheet; if (!x || !room?.R) return ''; let h = '';
  const wrap = (t, b) => `<div class="veil" data-x='{"sheet":null}'></div><section class="sheet-up" role="dialog" aria-label="${t}"><div class="sh"><h2>${t}</h2>${btn('關閉', { sheet: null }, 'sm ghost')}</div>${b}</section>`;
  if (x.sheet === 'emo') return wrap('傳個表情', `<div class="emos">${EMO.map(e => `<button data-x='{"emo":"${e}"}'>${e}</button>`).join('')}</div>`);
  if (x.sheet === 'rules') { const m = room.match; if (!m) return ''; const G = GAMES[m.g]; return wrap(G.name + '規則', `<ul class="rules">${G.rules.map(r => `<li>${r}</li>`).join('')}</ul>`); }
  if (x.sheet === 'quit') {
    const m = room.match; if (!m || m.s.over || room.seat < 0) return ''; const oth = m.seats.filter(p => p !== room.me.p && !isBot(p) && room.online(p)).map(p => esc(room.who(p).n));
    return wrap('離開這局？', `<p>${oth.length ? `要${oth.join('、')}${oth.length > 1 ? '都' : ''}同意，大家才會一起回到大廳。` : '目前沒有其他在線的對手，會直接結束。'}這局不計分。</p>${btn(oth.length ? '徵求同意，一起離開' : '結束這局', { do: 'ask' }, 'wide')}${btn('先回大廳看看，牌局保留', { do: 'exit' }, 'ghost wide')}`);
  }
  if (x.sheet === 'game') {
    const G = GAMES[x.g], mem = room.R.members.filter(m => room.online(m.p)), bots = S.bots || 0, who = [...mem.filter(m => !S.skip?.includes(m.p)).map(m => m.p), ...Object.keys(BOTS).slice(0, bots)], n = who.length, live = room.match && !room.match.s.over, ok = n >= G.min && n <= G.max && !live;
    return wrap(G.name, `<div class="meta">${stamp(G)}<p>${G.min === G.max ? G.max : `${G.min}–${G.max}`} 人・約 ${G.mins} 分鐘${G.best ? `<br>${G.best}最好玩` : ''}</p></div>
    <h3>誰要玩？</h3><div class="opts">${mem.map(m => btn(esc(m.n), { skip: m.p }, 'sm ' + (S.skip?.includes(m.p) ? 'ghost' : ''))).join('')}${Object.keys(BOTS).slice(0, bots).map(b => btn(`${BOTS[b][1]} ${BOTS[b][0]}`, { bots: bots - 1 }, 'sm')).join('')}${bots < 3 && n < G.max ? btn('＋電腦', { bots: bots + 1 }, 'sm ghost') : ''}</div>
    ${G.levels && bots && n > bots - 1 ? levelPick() : ''}
    <p class="note">${live ? '目前有一局正在進行，結束後才能開新局。' : n < G.min ? `還差 ${G.min - n} 位，可以加電腦湊人數。` : n > G.max ? `最多 ${G.max} 人，請取消一位。` : mem.length > n && n === G.max ? '沒選到的人可以在旁邊觀戰。' : bots ? '有電腦玩家的局不列入排行。' : '打完會自動記入排行榜。'}</p>
    ${btn(`開始（${n} 人）`, { do: 'start', g: G.id, seats: who, ...(G.levels && bots ? { lv: LV() } : {}) }, 'wide', !ok || room.busy)}<h3>規則</h3><ul class="rules">${G.rules.map(r => `<li>${r}</li>`).join('')}</ul>`);
  }
  if (x.sheet === 'invite') { const q = qrcode(0, 'M'); q.addData(link()); q.make(); return wrap('邀請朋友', `<div class="qr">${q.createSvgTag({ cellSize: 4, margin: 8, scalable: true })}</div><p class="mid">用手機相機掃描，或傳連結給對方</p><div class="codebox">${fmt(code)}</div><div class="two">${btn(S.copied ? '已複製' : '複製連結', { do: 'copy' }, 'ghost')}${btn('傳送連結', { do: 'share' })}</div><p class="note">知道房號的人就能進房，請只傳給要一起玩的人。</p>`); }
  if (x.sheet === 'set') {
    const gone = room.R.members.filter(m => !room.online(m.p));
    h = `<form data-form="me"><label for="nm">暱稱</label><input id="nm" name="n" maxlength="6" required value="${esc(me.n)}">${pickAv(me.a)}<button class="btn wide">儲存</button></form>
    <div class="two">${btn(mute() ? '音效：關' : '音效：開', { do: 'mute' }, 'ghost')}${btn('邀請朋友', { sheet: 'invite' }, 'ghost')}</div>
    ${claimList()}
    ${gone.length ? `<h3>讓出離線成員的位置</h3><div class="opts">${gone.map(m => btn(`移除 ${esc(m.n)}`, { do: 'kick', p: m.p }, S.arm === 'kick' + m.p ? 'sm' : 'sm ghost')).join('')}</div>${S.arm.startsWith('kick') ? '<p class="warn">再點一次確認。戰績會保留。</p>' : ''}` : ''}
    <h3>其他</h3><div class="two">${btn(S.arm === 'clear' ? '再點一次，全部清除' : '清除排行榜', { do: 'clear' }, S.arm === 'clear' ? '' : 'ghost')}${btn(S.arm === 'leave' ? '再點一次，離開' : '離開這間房', { do: 'leave' }, S.arm === 'leave' ? '' : 'ghost')}</div>${S.arm === 'clear' ? '<p class="warn">所有人的戰績都會清除，無法復原。</p>' : ''}<p class="note">房號 ${fmt(code)}・中繼站 ${net.online} 個連線中</p>`;
    return wrap('設定', h);
  }
  return '';
}
// ---------- 中途離開：徵求對手同意
const asking = () => { const m = room?.match; return m?.ask && !m.s.over && room.seat >= 0 ? m.ask : null; };
const mustAnswer = () => { const a = asking(); return a && !a.ok.includes(room.me.p) && !room.pend.some(x => x.type === 'quit'); };
const askWait = () => { const a = asking(); if (!a?.ok.includes(room.me.p)) return ''; const w = room.waiting().map(p => esc(room.who(p).n)); return `<div class="away"><span>等${w.join('、')}同意離開（${a.ok.length}／${a.ok.length + w.length}）</span>${btn(a.by === room.me.p ? '取消' : '改成繼續玩', { do: 'no', id: a.id }, 'sm ghost')}</div>`; };
const askBox = () => { if (!mustAnswer()) return ''; const a = asking(); return `<div class="veil"></div><section class="askbox" role="alertdialog" aria-label="對手想離開"><span class="mid">${face(room.who(a.by))}</span><h2>${esc(room.who(a.by).n)}想結束這局</h2><p>都同意就一起回大廳，這局不計分。</p><div class="two">${btn('繼續玩', { do: 'no', id: a.id }, 'ghost')}${btn('同意離開', { do: 'yes', id: a.id })}</div></section>`; };
let seenM = null, seenAsk = '';
const toast = t => { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; $('#fx').append(d); setTimeout(() => d.remove(), 3600); };
function notice() {
  const m = room?.match, a = asking(), p = seenM;
  if (p && !m) toast('這局已結束，大家一起回到大廳（不計分）');
  else if (p?.ask && m?.id === p.id && !m.ask && m.no?.id === p.ask.id) toast(m.no.p === p.ask.by ? `${room.who(m.no.p).n}取消了離開` : `${room.who(m.no.p).n}想繼續玩`);
  if (a && a.id !== seenAsk && a.by !== room.me.p) beep(523, 440); if (a) seenAsk = a.id;
  seenM = m && !m.s.over && room.seat >= 0 ? m : null;
}

// ---------- 動作告示：對手動完後，用 1 秒顯示動作與結果
const FX_MS = 1000, fxQ = []; let fxOn = false, fxAt = null;
function announce() {
  const m = room?.match; if (!m) { fxAt = null; return; } const s = m.s, ln = s.ln || 0, old = fxAt;
  if (old?.id === m.id && old.ln === ln) { if (old.no !== room.R.v) fxAt = { id: m.id, ln, s, no: room.R.v }; return; }
  fxAt = { id: m.id, ln, s, no: room.R.v }; if (old?.id !== m.id || ln < old.ln || !inMatch() || document.hidden || helping()) return;
  const G = GAMES[m.g], d = ln - old.ln; let x; try { x = G.fx?.(s, old.s); } catch {}
  if (x === null) return; if (!x) { const L = s.log.slice(-Math.min(d, 2)); x = { p: +(/^\{(\d)\}/.exec(L[0])?.[1] ?? -1), h: L.map(l => `<p class="ln">${l}</p>`).join('') }; }
  if (x.p === room.seat && !x.big) return;
  fxQ.push(say(x.h, m)); if (fxQ.length > 2) fxQ.shift(); if (!fxOn) nextFx();
}
function nextFx() {
  const h = fxQ.shift(); if (!h || !inMatch()) { fxQ.length = 0; fxOn = false; return; } fxOn = true;
  const d = document.createElement('div'); d.className = 'fxcard'; d.setAttribute('role', 'status'); d.innerHTML = h; $('#fx').append(d);
  setTimeout(() => { if (fxQ.length) d.remove(); else { d.classList.add('bye'); setTimeout(() => d.remove(), 180); } nextFx(); }, FX_MS);
}

// ---------- 房間人員：可拖曳的浮動氣泡
const bub = $('#bub'), bp = LS.get('bub') || { r: 1, y: 0 }; let crewOpen = false, bubHtml = '';
function bubble() {
  const R = room?.R, show = !!(code && me && R && !S.sheet && !mustAnswer() && room.member()); bub.hidden = !show; if (!show) { crewOpen = false; return; }
  const m = room.match, live = m && !m.s.over, on = R.members.filter(x => room.online(x.p)).length, free = MAX - R.members.length;
  const st = x => !room.online(x.p) ? '離線' : live && m.seats.includes(x.p) ? '對局中' : '在房間';
  const h = `<button class="bub" data-b="t" aria-expanded="${crewOpen}" aria-label="房間現在 ${on} 人，看名單"><b>${on}</b><small>人在線</small></button>${crewOpen ? `<div class="crewbox"><h3>房間成員 ${R.members.length}／${MAX}</h3><ul>${R.members.map(x => `<li>${face(x, room.online(x.p))}<b>${esc(x.n)}${x.p === room.me.p ? '（你）' : ''}</b><small class="${room.online(x.p) ? 'on' : ''}">${st(x)}</small></li>`).join('')}</ul>${free ? `<button class="btn sm wide" data-b="i">邀請朋友，還有 ${free} 個空位</button>` : ''}</div>` : ''}`;
  bub.className = (bp.r ? 'r' : 'l') + (bp.y > .5 ? ' up' : ''); bub.style.top = bp.y ? `calc(${bp.y * 100}dvh - 28px)` : ''; if (h !== bubHtml) bub.innerHTML = bubHtml = h;
}
{
  let g = null, moved = false;
  bub.addEventListener('pointerdown', e => { const b = e.target.closest('.bub'); moved = false; if (b) { g = { x: e.clientX, y: e.clientY }; b.setPointerCapture(e.pointerId); } });
  bub.addEventListener('pointermove', e => { if (!g || (!moved && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 8)) return; moved = true; bp.r = e.clientX > innerWidth / 2 ? 1 : 0; bp.y = Math.min(.9, Math.max(.12, e.clientY / innerHeight)); bubble(); });
  for (const t of ['pointerup', 'pointercancel']) bub.addEventListener(t, () => { if (g && moved) LS.set('bub', bp); g = null; });
  bub.addEventListener('click', e => { const k = e.target.closest('[data-b]')?.dataset.b; if (!k || moved) return; if (k === 'i') { crewOpen = false; S.sheet = { sheet: 'invite' }; render(); } else { crewOpen = !crewOpen; bubble(); } });
  addEventListener('pointerdown', e => { if (crewOpen && !bub.contains(e.target)) { crewOpen = false; bubble(); } });
}
function render() {
  if (down) { dirty = true; return; } dirty = false;
  if (document.activeElement?.matches?.('#app input:not([type=radio]), #app select') && last) return;
  const m = room?.match, k = m ? m.id + '/' + (GAMES[m.g].uiKey?.(m.s) ?? `${m.s.turn}/${m.s.round ?? ''}`) : ''; if (k !== uiKey) { uiKey = k; ui = {}; timers.forEach(clearTimeout); timers.clear(); }
  if (m && !m.s.over && room.seat >= 0 && S.sheet?.sheet === 'game') S.sheet = null;
  const on = inMatch(), html = !code ? landing() : !me ? profile() : !room ? `<main class="door"><div class="sign"><h1>柑仔店桌遊</h1><p>開門中…</p></div></main>` : (on ? table() : lobby()) + (askBox() || sheet());
  if (html !== last) { const sc = $('.sheet-up')?.scrollTop, r = S.sheet && document.activeElement?.type === 'radio'; if (!r) { last = html; app.innerHTML = html; if (sc) { const e = $('.sheet-up'); if (e) e.scrollTop = sc; } } }
  document.body.className = on ? GAMES[m.g].final ? 'ingame trad' : 'ingame' : ''; bubble(); notice(); announce();
  if (on && !m.s.over) { if (!helping()) GAMES[m.g].mount?.(m.s, room.seat, ui, api); wake(); }
  if (m) { const t = m.s.over ? 'over' : !m.s.wait && room.seat >= 0 && GAMES[m.g].turn(m.s).includes(room.seat) ? 'turn' + uiKey : '', mark = m.id + t; if (t && mark !== turnMark) { if (t === 'over') { if (room.seat >= 0 && room.settled) m.s.over.rank[room.seat] === 1 ? beep(523, 659, 784, 1047) : beep(392, 330); } else { beep(660, 880); if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(40); } } if (t) turnMark = mark; }
}
const timers = new Set(), api = { redraw: render, act: a => { room.send('act', { mid: room.match.id, a }); }, later: (ms, f) => { const t = setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); } };

// ---------- 操作
const CMD = {
  got() { LS.set('seen', { ...LS.get('seen'), [room.match.g]: 1 }); scrollTo(0, 0); },
  create() { code = newCode(); LS.set('code', code); history.replaceState(null, '', `${location.pathname}${location.search}#r=${code}`); boot(); },
  back() { S.left = null; S.watch = room.match.id; }, exit() { S.left = room.match?.id; S.watch = null; S.sheet = null; },
  draw() { const n = room.R.members.filter(m => room.online(m.p)).length, L = LIST.filter(g => n < 2 || (g.min <= n && g.max >= n)); const g = L[Math.floor(Math.random() * L.length)].id; S.bots = solo(g); S.skip = extra(g); S.sheet = { sheet: 'game', g }; },
  start({ g, seats, lv }) { S.left = null; room.send('start', { g, seats, lv }); }, again() { const m = room.match, seats = m.seats.filter(p => isBot(p) || room.online(p)); if (seats.length < GAMES[m.g].min) { S.sheet = { sheet: 'game', g: m.g }; S.left = m.id; } else room.send('start', { g: m.g, seats, lv: m.lv }); },
  auto({ p }) { room.send('auto', { p }); },
  ask() { S.sheet = null; if (room.match) room.send('quit', { mid: room.match.id }); }, yes({ id }) { if (room.match) room.send('quit', { mid: room.match.id, yes: id }); }, no({ id }) { if (room.match) room.send('quit', { mid: room.match.id, no: id }); },
  clear() { if (arm('clear')) { room.send('clear'); S.sheet = null; } }, kick({ p }) { if (arm('kick' + p)) room.send('kick', { p }); },
  leave() { if (room.member() && !arm('leave')) return; room.pause(); LS.set('code', ''); setTimeout(() => { location.hash = ''; location.reload(); }, 300); },
  claim({ p }) { if (arm('claim' + p)) { const w = room.who(p); LS.set('me', { p, n: w.n, a: w.a }); room.pause(); setTimeout(() => location.reload(), 300); } },
  mute() { LS.set('mute', !mute()); },
  async copy() { try { await navigator.clipboard.writeText(link()); S.copied = true; setTimeout(() => { S.copied = false; render(); }, 2000); } catch { prompt('複製這個連結', link()); } render(); },
  share() { navigator.share ? navigator.share({ title: '柑仔店桌遊', text: '一起來玩！', url: link() }).catch(() => {}) : CMD.copy(); },
};
/** 只有自己在線時，棋類直接配一位電腦對手 */
const solo = g => GAMES[g].levels && room.R.members.filter(m => room.online(m.p)).length < 2 ? 1 : 0;
/** 人數超過上限時，先預選自己和前面幾位，其他人觀戰 */
const extra = g => { const on = room.R.members.filter(m => room.online(m.p)).sort((a, b) => (b.p === room.me.p) - (a.p === room.me.p)); return on.slice(GAMES[g].max).map(m => m.p); };
const arm = k => { if (S.arm === k) { S.arm = ''; return true; } S.arm = k; return false; };
app.addEventListener('click', e => {
  if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch {}
  const t = e.target.closest('[data-x],[data-a],[data-u]'); if (!t || t.disabled) return; const J = k => JSON.parse(t.getAttribute(k)), m = room?.match;
  if (t.hasAttribute('data-a')) { if (room.busy) return; room.send('act', { mid: m.id, a: J('data-a') }); if (!GAMES[m.g].keep) ui = {}; }
  else if (t.hasAttribute('data-u')) {
    const u = J('data-u');
    if (u.set) Object.assign(ui, u.set); else if (u.tap !== undefined) GAMES[m.g].local(m.s, room.seat, ui, u.tap, api);
    else if (u.pad !== undefined) { const v = ui.v || ''; ui.v = u.pad === '⌫' ? v.slice(0, -1) : v.length < u.max ? v + u.pad : v; }
    else { const a = ui.sel || [], h = a.includes(u.sel); ui.sel = h ? a.filter(x => x !== u.sel) : u.max === 1 ? [u.sel] : a.length < u.max ? [...a, u.sel] : a; if (u.max === 1) ui = { sel: ui.sel }; }
  } else {
    const x = J('data-x'); if (x.do !== 'clear' && x.do !== 'kick' && x.do !== 'claim' && x.do !== 'leave') S.arm = '';
    if (x.do) CMD[x.do](x); else if ('sheet' in x) { if (x.sheet === 'game') { S.bots = solo(x.g); S.skip = extra(x.g); } S.sheet = x.sheet ? x : null; } else if (x.emo) { room.emote(x.emo); S.sheet = null; }
    else if (x.skip) S.skip = S.skip.includes(x.skip) ? S.skip.filter(p => p !== x.skip) : [...S.skip, x.skip]; else if ('bots' in x) S.bots = x.bots; else if (x.lv) LS.set('lv', x.lv); else Object.assign(S, x);
    if (x.tab || x.do === 'exit' || x.do === 'back') scrollTo(0, 0);
  }
  document.activeElement?.blur?.(); render();
});
app.addEventListener('submit', e => {
  e.preventDefault(); const f = new FormData(e.target); document.activeElement?.blur?.();
  if (e.target.dataset.form === 'join') { const c = norm(f.get('c')); if (c.length !== 8) { e.target.c.setCustomValidity('房號是 8 碼英數字'); e.target.reportValidity(); e.target.c.oninput = () => e.target.c.setCustomValidity(''); return; } code = c; boot(); return; }
  const n = String(f.get('n')).trim(); if (!n) return; const first = !me; me = { p: me?.p || newCode().toLowerCase(), n, a: f.get('a') || AV[0] }; LS.set('me', me);
  if (first) boot(); else { room.me = me; room.tick(); S.sheet = null; render(); }
});
app.addEventListener('change', e => { if (e.target.dataset.sel) { S[e.target.dataset.sel] = e.target.value; e.target.blur(); render(); } });
addEventListener('pointerdown', () => { down = true; }, true);
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => setTimeout(() => { down = false; if (dirty) render(); }, 30), true);
addEventListener('keydown', e => { if (e.key === 'Escape' && S.sheet) { S.sheet = null; render(); } });
if (location.protocol === 'https:') navigator.serviceWorker?.register('./sw.js').catch(() => {});
boot();
