import { rnd, pick, range, shuffle, sum, say, next, finish, finishBy, B, U, act, loc, die, bar, hint, pic, versus } from './lib.js';

// ==================== 吹牛骰子 ====================
const val = f => f === 1 ? 7 : f;
const liar = {
  id: 'liar', name: '吹牛骰子', ch: '吹', color: 0, min: 2, max: 4, mins: 5, tag: '心理戰',
  rules: ['每人 5 顆骰子，只看得到自己的。輪流喊「全場至少有幾個幾點」。', '下一位要喊更大（數量更多，或同數量但點數更大；1 點最大），或是「抓」。', '1 點是萬用，可當任何點數；但只要有人喊過 1，這輪的 1 就不再萬用。', '開盅後數量足夠，抓的人失去一條命；不夠，喊的人失去一條命。', '兩人局每人 3 條命，三、四人局 2 條，撐到最後的人獲勝。'],
  init(n) { const s = { n, life: range(n, () => n === 2 ? 3 : 2), out: range(n, () => 0), k: 0, turn: rnd(n), log: [], round: 0 }; this.roll(s); return s; },
  roll(s) { s.d = range(s.n, i => s.life[i] ? range(5, () => 1 + rnd(6)).sort() : []); s.bid = null; s.wild = true; s.res = null; s.round++; },
  turn: s => s.res ? [] : [s.turn], total: s => sum(s.d.map(x => x.length)), low: s => s.life.filter(x => x).length,
  ok(s, q, f) { const t = this.total(s); return Number.isInteger(q) && Number.isInteger(f) && f >= 1 && f <= 6 && q <= t && (s.bid ? q > s.bid.q || (q === s.bid.q && val(f) > val(s.bid.f)) : q >= this.low(s)); },
  act(s, p, a) {
    if (a.call) {
      if (!s.bid) return false; const { q, f, p: b } = s.bid, c = sum(s.d.map(d => d.filter(x => x === f || (s.wild && x === 1)).length)), lose = c >= q ? p : b;
      s.res = { c, lose, by: p }; s.life[lose]--; say(s, `{${p}} 抓 {${b}}：實際 ${c} 個，{${lose}} 少一條命`); if (!s.life[lose]) { s.out[lose] = ++s.k; say(s, `{${lose}} 出局`); } s.wait = 6500; return;
    }
    if (!this.ok(s, a.q, a.f)) return false; s.bid = { p, q: a.q, f: a.f }; if (a.f === 1) s.wild = false; say(s, `{${p}} 喊 ${a.q} 個 ${a.f}`); s.turn = next(s, p, i => s.life[i]);
  },
  tick(s) { const l = s.res.lose; if (s.life.filter(x => x).length === 1) return finishBy(s, s.life.map((x, i) => x ? 99 : s.out[i]), s.life, '條命'); s.turn = s.life[l] ? l : next(s, l, i => s.life[i]); this.roll(s); },
  bot(s, p) {
    const oth = this.total(s) - 5, own = (f, w) => s.d[p].filter(x => x === f || (w && x === 1)).length, est = f => { const w = s.wild && f !== 1; return own(f, w) + oth * (w ? 1 / 3 : 1 / 6); };
    if (s.bid && s.bid.q > est(s.bid.f) + .9 + Math.random() * .8) return { call: 1 };
    let best = null, bv = -99; for (let f = 1; f <= 6; f++) for (let q = this.low(s); q <= this.total(s); q++) if (this.ok(s, q, f)) { const v = est(f) - q + Math.random() * .8 - (f === 1 ? .5 : 0); if (v > bv) { bv = v; best = { q, f }; } break; }
    return !best || (s.bid && bv < -1.6) ? { call: 1 } : best;
  },
  fx: (s, prev) => { const r = s.res, b = s.bid; if (r && !prev.res) return { p: r.by, big: true, h: versus(`{${b.p}} 喊`, `<b class="num">${b.q}</b>`, r.c >= b.q ? '≦' : '＞', '實際', `<b class="num">${r.c}</b>`) + `<p>{${r.by}} 抓 {${b.p}}：<b>{${r.lose}} 少一條命</b></p>` }; if (b && !r) return { p: b.p, h: `<div class="fxone"><small>{${b.p}} 喊</small><b class="num">${b.q}</b><b>個</b>${die(b.f, { cls: 'sm' })}</div>${prev.bid ? `<p>比上一家的 ${prev.bid.q} 個 ${prev.bid.f} 更大</p>` : ''}` }; },
  uiKey: s => s.round + '/' + (s.bid ? s.bid.q + '-' + s.bid.f : ''),
  view(s, me, ui) {
    const my = !s.res && s.turn === me, b = s.bid, hit = x => b && (x === b.f || (s.wild && x === 1));
    if (s.res) return `<div class="table"><h3>{${b.p}} 喊 ${b.q} 個 ${b.f}，實際 ${s.res.c} 個</h3><p class="mid"><b>{${s.res.lose}}</b> 失去一條命</p></div>${range(s.n).filter(i => s.d[i].length).map(i => `<div class="lot"><small>{${i}}</small><span class="row">${s.d[i].map(x => die(x, { cls: 'sm ' + (hit(x) ? 'glow' : 'dim') })).join('')}</span></div>`).join('')}`;
    let f = ui.f || b?.f || 2, q = ui.q || (b ? b.q + (ui.f && val(ui.f) > val(b.f) ? 0 : 1) : this.low(s)); const T = this.total(s); q = Math.min(q, T); const ok = this.ok(s, q, f);
    return `<div class="table">${b ? `<div class="bid"><b>${b.q}</b><span>個</span>${die(b.f)}</div><small>{${b.p}} 喊的</small>` : hint(`至少從 ${this.low(s)} 個開始喊`)}</div>
    ${hint(my ? '喊更大，或抓他' : `等 {${s.turn}} 決定`)}
    ${me >= 0 && s.d[me].length ? `<div class="lot"><small>我的骰子</small><span class="row">${s.d[me].map(x => die(x)).join('')}</span></div>` : ''}
    ${my ? `<div class="opts">${[2, 3, 4, 5, 6, 1].map(x => die(x, { attr: loc({ set: { f: x, q } }), cls: x === f ? 'on' : 'sm' })).join('')}</div>` : ''}
    ${me < 0 || !s.life[me] ? '' : bar(B('抓！', { call: 1 }, { dis: !my || !b, cls: 'ghost' }) + `<div class="step">${U('−', { set: { q: q - 1, f } }, { dis: !my || q <= 1, cls: 'ghost' })}<b>${q}</b>${U('＋', { set: { q: q + 1, f } }, { dis: !my || q >= T, cls: 'ghost' })}</div>` + B(`喊 ${q} 個 ${f}`, { q, f }, { dis: !my || !ok }))}`;
  },
};

// ==================== 快艇骰子 ====================
const uniq = d => [...new Set(d)].sort().join('');
export const CATS = [['五點', '所有 5 的總和', d => sum(d.filter(x => x === 5))], ['六點', '所有 6 的總和', d => sum(d.filter(x => x === 6))], ['三條', '三顆相同，算總和', d => d.some(x => d.filter(y => y === x).length >= 3) ? sum(d) : 0], ['葫蘆', '三顆＋兩顆，25 分', d => { const c = d.map(x => d.filter(y => y === x).length); return (c.includes(3) && c.includes(2)) || c[0] === 5 ? 25 : 0; }], ['小順', '四連號，30 分', d => /1234|2345|3456/.test(uniq(d)) ? 30 : 0], ['大順', '五連號，40 分', d => /12345|23456/.test(uniq(d)) ? 40 : 0], ['快艇', '五顆相同，50 分', d => new Set(d).size === 1 ? 50 : 0], ['機會', '不限，算總和', d => sum(d)]];
const yacht = {
  id: 'yacht', name: '快艇骰子', ch: '艇', color: 4, min: 2, max: 4, mins: 8, tag: '骰子',
  rules: ['每回合最多擲三次；擲完可點選想保留的骰子再重擲其他顆。', '擲完後選一格計分，每格只能用一次，不符合就記 0 分。', '快節奏版只有 8 格：五點、六點、三條、葫蘆、小順、大順、快艇、機會。', '8 回合後總分最高者勝。'],
  init: n => ({ n, turn: rnd(n), r: 0, d: null, sc: range(n, () => range(8, () => null)), log: [], round: 0 }),
  turn: s => [s.turn],
  act(s, p, a) {
    if (a.roll) { if (s.r >= 3) return false; const k = s.d ? a.roll.filter(i => i >= 0 && i < 5) : []; if (s.d && new Set(k).size === 5) return false; s.d = range(5, i => k.includes(i) ? s.d[i] : 1 + rnd(6)); s.r++; return; }
    if (!s.d || !(a.cat >= 0 && a.cat < 8) || s.sc[p][a.cat] !== null) return false;
    const v = CATS[a.cat][2](s.d); s.sc[p][a.cat] = v; say(s, `{${p}} 在「${CATS[a.cat][0]}」記 ${v} 分`); s.d = null; s.r = 0; s.turn = (p + 1) % s.n; s.round++;
    if (s.sc.every(x => x.every(y => y !== null))) finish(s, s.sc.map(sum));
  },
  bot(s, p) {
    if (!s.d) return { roll: [] }; const free = range(8).filter(i => s.sc[p][i] === null), val = i => CATS[i][2](s.d) - [10, 12, 15, 8, 12, 12, 8, 21][i], b = free.sort((x, y) => val(y) - val(x))[0];
    if (s.r === 3 || (CATS[b][2](s.d) >= 25 && val(b) > 5)) return { cat: b };
    const run = [[1, 2, 3, 4, 5], [2, 3, 4, 5, 6]].map(w => w.filter(x => s.d.includes(x))).sort((x, y) => y.length - x.length)[0];
    if (run.length >= 4 && (free.includes(4) || free.includes(5))) return { roll: run.map(x => s.d.indexOf(x)) };
    const c = x => s.d.filter(y => y === x).length, m = [...s.d].sort((x, y) => c(y) - c(x) || y - x)[0], k = range(5).filter(i => s.d[i] === m); return k.length === 5 ? { cat: b } : { roll: k };
  },
  uiKey: s => s.round, keep: true,
  view(s, me, ui) {
    const my = s.turn === me, hold = s.d ? ui.sel || [] : [];
    return `<div class="table"><small>{${s.turn}} 的回合</small><div class="row dice">${s.d ? s.d.map((x, i) => die(x, { cls: hold.includes(i) ? 'on' : '', attr: my && s.r < 3 ? loc({ sel: i, max: 5 }) : '' })).join('') : range(5, () => '<span class="die blank"></span>').join('')}</div><small>${my && s.d && s.r < 3 ? '點骰子保留，再重擲其他顆' : my && s.d ? '選一格計分' : '&nbsp;'}</small>${my && s.r < 3 ? B(s.d ? `重擲 ${5 - hold.length} 顆` : '擲骰子', { roll: hold }, { dis: hold.length === 5 }) : ''}</div>
    <table class="sheet"><tr><th></th>${range(s.n).map(i => `<th>{${i}}</th>`).join('')}</tr>${CATS.map((c, k) => `<tr><th>${c[0]}<small>${c[1]}</small></th>${range(s.n).map(i => `<td>${s.sc[i][k] !== null ? s.sc[i][k] : i === me && my && s.d ? `<button class="mark" ${act({ cat: k })}>${c[2](s.d)}</button>` : ''}</td>`).join('')}</tr>`).join('')}<tr><th>總分</th>${s.sc.map(x => `<td><b>${sum(x.map(y => y || 0))}</b></td>`).join('')}</tr></table>`;
  },
};

// ==================== 古墓尋寶 ====================
const HP = ['snake', 'rock', 'spider', 'fire', 'mummy'], HZ = ['蛇窟', '落石', '毒蛛', '火焰', '木乃伊'];
const tomb = {
  id: 'tomb', name: '古墓尋寶', ch: '墓', color: 1, min: 2, max: 4, mins: 5, tag: '膽量',
  rules: ['一起走進古墓，每翻一張寶石卡，就由還在裡面的人平分，除不盡的留在路上。', '每一步大家同時秘密決定：繼續前進，或帶著寶石回營地。', '回去的人平分路上剩下的寶石；如果只有一人回去，還能獨得路上的神像（每尊 5 顆）。', '同一種危險出現第二次，還在裡面的人這趟全部落空。', '共 4 趟，帶回最多寶石的人獲勝。'],
  init(n) { const s = { n, bank: range(n, () => 0), round: 0, bad: [], log: [], par: 1 }; this.enter(s); return s; },
  enter(s) { s.round++; s.deck = shuffle([...[1, 2, 3, 4, 5, 5, 7, 7, 9, 11, 11, 13, 14, 15, 17].map(g => ({ g })), ...range(15, i => ({ h: i % 5 })).filter((c, i) => !(i < 5 && s.bad.includes(i))), { a: 5 }]); s.path = []; s.in = range(s.n, () => true); s.bag = range(s.n, () => 0); s.pk = range(s.n, () => null); s.boom = null; s.note = ''; this.flip(s); },
  flip(s) {
    const c = s.deck.pop(), live = range(s.n).filter(i => s.in[i]);
    if (c.g) { c.left = c.g % live.length; live.forEach(i => s.bag[i] += Math.floor(c.g / live.length)); }
    const dup = c.h !== undefined && s.path.some(x => x.h === c.h); s.path.push(c);
    if (dup) { s.boom = c.h; if (!s.bad.includes(c.h)) s.bad.push(c.h); live.forEach(i => s.bag[i] = 0); say(s, `${HZ[c.h]}再度出現！${live.map(i => `{${i}}`).join('、')} 空手逃出`); s.wait = 3800; }
  },
  turn: s => s.wait ? [] : range(s.n).filter(i => s.in[i] && !s.pk[i]),
  act(s, p, a) { if (!['go', 'home'].includes(a.d)) return false; s.pk[p] = a.d; if (range(s.n).every(i => !s.in[i] || s.pk[i])) s.wait = 900; },
  tick(s) {
    if (s.boom !== null || !s.in.some(x => x)) return s.round >= 4 ? finish(s, s.bank, '顆寶石') : this.enter(s);
    const out = range(s.n).filter(i => s.in[i] && s.pk[i] === 'home');
    if (out.length) {
      let g = 0; for (const c of s.path) { if (c.left) { g += Math.floor(c.left / out.length); c.left %= out.length; } if (c.a && !c.got && out.length === 1) { g += 5; c.got = 1; } }
      out.forEach(i => { s.bank[i] += s.bag[i] + g; s.in[i] = false; say(s, `{${i}} 帶 ${s.bag[i] + g} 顆回營地`); s.bag[i] = 0; });
    }
    s.pk = range(s.n, () => null); if (s.in.some(x => x)) this.flip(s); else s.wait = 2000;
  },
  bot(s, p) { const hz = s.path.filter(c => c.h !== undefined).length, r = hz * 2 / Math.max(1, s.deck.length); return { d: r * (s.bag[p] + 4) > 2.2 + Math.random() * 2 || (hz >= 3 && s.bag[p] > 5) ? 'home' : 'go' }; },
  view(s, me) {
    const my = this.turn(s).includes(me);
    return `<div class="path">${s.path.map((c, i) => c.g ? `<span class="tc gem">${pic('tomb/gem')}<b>${c.g}</b><i>寶石</i></span>` : c.a ? `<span class="tc idol ${c.got ? 'dim' : ''}">${pic('tomb/idol')}<b>5</b><i>神像</i></span>` : `<span class="tc haz ${s.boom === c.h ? 'glow' : ''}">${pic('tomb/' + HP[c.h], '<b>危</b>')}<i>${HZ[c.h]}</i></span>`).join('')}</div>
    ${me >= 0 && s.in[me] ? `<div class="bag"><small>袋子裡</small><b>${s.bag[me]}</b><small>顆，還沒入帳</small></div>` : ''}
    ${s.boom !== null ? `<h3 class="mid">${HZ[s.boom]}再度出現，全部落空！</h3>` : hint(me < 0 ? '旁觀中' : !s.in[me] ? '你已回到營地，看他們有多貪心' : my ? '前進還是回家？' : '等其他人決定…')}
    ${me < 0 ? '' : bar(B('回營地', { d: 'home' }, { dis: !my, cls: 'ghost' }) + B('繼續前進', { d: 'go' }, { dis: !my }))}`;
  },
};

// ==================== 圍地格 ====================
const dots = {
  id: 'dots', name: '圍地格', ch: '圍', color: 2, min: 2, max: 4, mins: 5, tag: '棋盤',
  rules: ['輪流在兩點之間畫一條線。', '畫上一個格子的第四邊，就佔領那格，而且必須再畫一條。', '全部畫滿後，佔領最多格的人獲勝。'],
  init: n => { const k = n === 2 ? 4 : 5; return { n, k, e: range(2 * k * (k + 1), () => -1), b: range(k * k, () => -1), last: -1, turn: rnd(n), log: [] }; },
  sides: (k, i) => { const r = Math.floor(i / k), c = i % k, v = k * (k + 1); return [r * k + c, (r + 1) * k + c, v + r * (k + 1) + c, v + r * (k + 1) + c + 1]; },
  turn: s => [s.turn],
  act(s, p, { e }) {
    if (s.e[e] !== -1) return false; s.e[e] = p; s.last = e; let g = 0;
    range(s.k * s.k).forEach(i => { if (s.b[i] < 0 && this.sides(s.k, i).every(x => s.e[x] >= 0)) { s.b[i] = p; g++; } });
    if (g) say(s, `{${p}} 佔領 ${g} 格，再畫一條`); else { s.turn = (p + 1) % s.n; say(s, `{${p}} 畫了一條線`); }
    if (s.e.every(x => x >= 0)) finish(s, range(s.n, i => s.b.filter(x => x === i).length), '格');
  },
  bot(s) {
    const free = range(s.e.length).filter(i => s.e[i] < 0), sq = range(s.k * s.k).map(i => this.sides(s.k, i)), n = (q, e) => q.filter(x => x !== e && s.e[x] >= 0).length;
    const take = free.filter(e => sq.some(q => q.includes(e) && n(q, e) === 3)); if (take.length) return { e: pick(take) };
    const safe = free.filter(e => !sq.some(q => q.includes(e) && n(q, e) === 2)); return { e: pick(safe.length ? safe : free) };
  },
  view(s, me) {
    const k = s.k, my = s.turn === me, G = 60, P = 18, W = k * G + P * 2;
    const line = i => { const h = i < k * (k + 1), j = h ? i : i - k * (k + 1), r = Math.floor(j / (h ? k : k + 1)), c = j % (h ? k : k + 1), x = P + c * G, y = P + r * G; return [x, y, h ? x + G : x, h ? y : y + G]; };
    return `<svg class="dots" viewBox="0 0 ${W} ${W}">${s.b.map((o, i) => o < 0 ? '' : `<rect class="s${o}" x="${P + i % k * G}" y="${P + Math.floor(i / k) * G}" width="${G}" height="${G}"/><text x="${P + (i % k + .5) * G}" y="${P + (Math.floor(i / k) + .62) * G}">{a${o}}</text>`).join('')}
    ${s.e.map((o, i) => { const [a, b, c, d] = line(i), L = `x1="${a}" y1="${b}" x2="${c}" y2="${d}"`; return o >= 0 ? `<line class="ln s${o} ${i === s.last ? 'new' : ''}" ${L}/>` : `<line class="nl" ${L}/>${my ? `<line class="tap" ${L} ${act({ e: i })}/>` : ''}`; }).join('')}
    ${range((k + 1) ** 2, i => `<circle cx="${P + i % (k + 1) * G}" cy="${P + Math.floor(i / (k + 1)) * G}" r="5"/>`).join('')}</svg>${hint(my ? '點兩點之間畫線' : `等 {${s.turn}} 畫線`)}`;
  },
};

// ==================== 記憶翻牌 ====================
const mp = c => pic('memory/' + String(c + 1).padStart(2, '0'), FACE[c]);
const FACE = ['🍍', '🧋', '🍉', '🥟', '🍜', '🍤', '🥭', '🍢', '🍡', '🌽', '🍠', '🧧', '🏮', '🪭', '🛵', '🎏', '🐢', '🦋'];
const memory = {
  id: 'memory', name: '記憶翻牌', ch: '憶', color: 4, min: 2, max: 4, mins: 5, tag: '記憶',
  rules: ['每次翻兩張，圖案相同就收下，並且可以繼續翻。', '不同就蓋回去，換下一位。', '全部翻完後，收最多對的人獲勝。'],
  init: n => ({ n, c: shuffle(shuffle(range(FACE.length)).slice(0, 15).flatMap(x => [x, x])), own: range(30, () => -1), up: [], turn: rnd(n), log: [] }),
  turn: s => s.wait ? [] : [s.turn],
  act(s, p, { i }) {
    if (!(i >= 0 && i < 30) || s.own[i] >= 0 || s.up.includes(i)) return false; s.up.push(i); if (s.up.length < 2) return;
    const [a, b] = s.up; if (s.c[a] === s.c[b]) { s.own[a] = s.own[b] = p; s.up = []; say(s, `{${p}} 找到一對，繼續翻`); if (s.own.every(x => x >= 0)) finish(s, range(s.n, q => s.own.filter(x => x === q).length / 2), '對'); }
    else { s.wait = 1500; say(s, `{${p}} 翻的兩張不一樣`); }
  },
  tick(s) { s.up = []; s.turn = (s.turn + 1) % s.n; },
  bot(s) { const free = range(30).filter(i => s.own[i] < 0 && !s.up.includes(i)); if (s.up.length && Math.random() < .35) return { i: free.find(i => s.c[i] === s.c[s.up[0]]) }; return { i: pick(free) }; },
  view(s, me) {
    const my = !s.wait && s.turn === me;
    return `<div class="mem">${s.c.map((c, i) => s.own[i] >= 0 ? `<span class="mc done s${s.own[i]}">${mp(c)}</span>` : s.up.includes(i) ? `<span class="mc up">${mp(c)}</span>` : `<button class="mc" ${my ? act({ i }) : 'disabled'} aria-label="第 ${i + 1} 張">${pic('back/memory')}</button>`).join('')}</div>${hint(s.wait ? '不一樣，記住位置！' : my ? '翻兩張找相同圖案' : `等 {${s.turn}} 翻牌`)}`;
  },
};

export default [liar, yacht, tomb, dots, memory];
