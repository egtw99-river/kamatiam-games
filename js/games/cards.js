import { rnd, pick, range, shuffle, sum, say, next, finish, finishBy, rk, st, cname, red, SUIT, RANK, B, U, act, loc, poker, back, bar, hint, esc, pic, versus } from './lib.js';

// ==================== 大老二 ====================
const KIND = ['', '順子', '葫蘆', '鐵支', '同花順'];
export function evalPlay(cs) {
  cs = [...cs].sort((a, b) => a - b); const n = cs.length, r = cs.map(rk);
  if (n === 1) return { n, lv: 0, v: cs[0] };
  if (n === 2) return r[0] === r[1] ? { n, lv: 0, v: cs[1] } : null;
  if (n !== 5) return null;
  const cnt = {}; r.forEach(x => cnt[x] = (cnt[x] || 0) + 1); const e = Object.entries(cnt).sort((a, b) => b[1] - a[1]);
  if (e[0][1] === 4) return { n, lv: 3, v: +e[0][0] * 4 };
  if (e[0][1] === 3 && e[1][1] === 2) return { n, lv: 2, v: +e[0][0] * 4 };
  if (e.length < 5) return null;
  const k = r.join(); let v = -1;
  if (k === '0,1,2,11,12') v = cs[2]; else if (k === '0,1,2,3,12') v = 100 + cs[4]; else if (r[4] - r[0] === 4 && r[4] <= 11) v = cs[4];
  if (v < 0) return null;
  return { n, lv: cs.every(c => st(c) === st(cs[0])) ? 4 : 1, v };
}
export const beats = (a, b) => a.lv >= 3 ? a.lv > b.lv || (a.lv === b.lv && a.v > b.v) : a.n === b.n && a.lv === b.lv && a.v > b.v;
export function plays(h) {
  h = [...h].sort((a, b) => a - b); const by = range(13, i => h.filter(c => rk(c) === i)), out = h.map(c => [c]);
  for (const g of by) for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) out.push([g[i], g[j]]);
  const W = [[11, 12, 0, 1, 2], ...range(8, i => range(5, j => i + j)), [12, 0, 1, 2, 3]];
  for (const w of W) {
    if (w.every(i => by[i].length)) { out.push(w.map(i => by[i][0])); const top = w.map(i => by[i][0]), k = w[0] >= 11 ? (w[0] === 12 ? 0 : 4) : 4; top[k] = by[w[k]].at(-1); out.push(top); }
    for (let s = 0; s < 4; s++) { const f = w.map(i => by[i].find(c => st(c) === s)); if (f.every(c => c !== undefined)) out.push(f); }
  }
  for (const g of by) if (g.length >= 3) for (const q of by) if (q !== g && q.length >= 2) out.push([...g.slice(0, 3), ...q.slice(0, 2)]);
  for (const g of by) if (g.length === 4) { const o = h.find(c => rk(c) !== rk(g[0])); if (o !== undefined) out.push([...g, o]); }
  return out;
}
const legal2 = (s, p) => plays(s.h[p]).filter(c => (s.first === null || c.includes(s.first)) && (!s.last || beats(evalPlay(c), evalPlay(s.last.c))));
const bigtwo = {
  id: 'bigtwo', name: '大老二', ch: '二', color: 1, min: 2, max: 4, mins: 5, tag: '撲克',
  rules: ['最先把手牌出完的人獲勝，其餘依剩牌張數排名。', '點數 3 最小、2 最大；花色 ♣<♦<♥<♠。持有最小牌的人先出，且第一手必須包含那張牌。', '可出單張、對子、順子、葫蘆；要用同樣牌型壓過上一手。', '鐵支、同花順是怪物，任何牌都能壓；同花順大於鐵支。', '順子最小 A2345、最大 23456。過牌後，要等這一輪結束才能再出。', '四人每人 13 張、三人 17 張（多的一張給持最小牌者）、兩人 13 張。'],
  init(n) {
    const d = shuffle(range(52)), k = n === 3 ? 17 : 13, h = range(n, i => d.slice(i * k, i * k + k));
    const low = Math.min(...h.flat()), p = h.findIndex(x => x.includes(low)); let first = low;
    if (n === 3) { h[p].push(d[51]); first = Math.min(low, d[51]); }
    h.forEach(x => x.sort((a, b) => a - b)); return { n, h, turn: p, last: null, out: [], first, log: [] };
  },
  turn: s => [s.turn],
  act(s, p, a) {
    if (a.pass) { if (!s.last) return false; s.out.push(p); say(s, `{${p}} 過牌`); }
    else {
      const c = a.play; if (!Array.isArray(c) || new Set(c).size !== c.length || !c.every(x => s.h[p].includes(x))) return false;
      const e = evalPlay(c); if (!e || (s.last && !beats(e, evalPlay(s.last.c))) || (s.first !== null && !c.includes(s.first))) return false;
      s.h[p] = s.h[p].filter(x => !c.includes(x)); s.last = { p, c: [...c].sort((x, y) => x - y) }; s.first = null;
      say(s, `{${p}} 出 ${KIND[e.lv] ? KIND[e.lv] + ' ' : ''}${s.last.c.map(cname).join(' ')}`);
      if (!s.h[p].length) return finish(s, s.h.map(x => x.length), '張剩牌', true);
    }
    const q = next(s, p, i => !s.out.includes(i));
    if (q === s.last.p) { s.last = null; s.out = []; }
    s.turn = q;
  },
  bot(s, p) {
    const m = legal2(s, p); if (!m.length) return { pass: 1 };
    const danger = s.h.some((x, i) => i !== p && x.length <= 2);
    const cost = c => { const e = evalPlay(c); return (e.lv >= 3 ? 500 : 0) + Math.max(...c) - (s.last ? 0 : c.length * 14); };
    m.sort((a, b) => cost(a) - cost(b)); const c = danger && s.last ? m.at(-1) : m[0];
    if (s.last && !danger && cost(c) > 500 && s.h[p].length > 6) return { pass: 1 };
    return { play: c };
  },
  fx: (s, prev) => { const l = s.last, o = prev.last, mini = c => c.map(x => poker(x, { cls: 'mn' })).join(''), nm = c => `${KIND[evalPlay(c).lv] || (c.length === 2 ? '一對' : '單張')}`; if (!l || (o && o.p === l.p && o.c.join() === l.c.join())) return; return { p: l.p, h: `<div class="fxone"><small>{${l.p}} 出${nm(l.c)}</small><span class="row">${mini(l.c)}</span></div>${o ? `<p>壓過 {${o.p}} 的${nm(o.c)} ${o.c.map(cname).join(' ')}</p>` : ''}` }; },
  uiKey: s => s.turn + '/' + s.log.at(-1),
  view(s, me, ui) {
    const mine = s.h[me] || [], my = s.turn === me, sel = (ui.sel || []).filter(c => mine.includes(c)), e = evalPlay(sel);
    const ok = my && e && (!s.last || beats(e, evalPlay(s.last.c))) && (s.first === null || sel.includes(s.first)), tip = my ? legal2(s, me) : [];
    return `<div class="table">${s.last ? `<small>{${s.last.p}} 出的牌</small><div class="row">${s.last.c.map(c => poker(c)).join('')}</div>` : hint(my ? '輪到你先出，任何牌型都可以' : `等 {${s.turn}} 出牌`)}</div>
    ${s.first !== null && my ? hint(`第一手必須包含 ${cname(s.first)}`) : ''}
    <div class="hand">${mine.map(c => poker(c, { on: sel.includes(c), attr: loc({ sel: c, max: 5 }) })).join('')}</div>
    ${me < 0 ? '' : bar(B('過牌', { pass: 1 }, { dis: !my || !s.last, cls: 'ghost' }) + U('提示', { set: { sel: tip.length ? this.bot(s, me).play || tip[0] : [] } }, { dis: !tip.length, cls: 'ghost' }) + B(my && !tip.length ? '沒牌可壓' : '出牌', { play: sel }, { dis: !ok }))}`;
  },
};

// ==================== 撿紅點 ====================
const num = c => rk(c) === 11 ? 1 : rk(c) === 12 ? 2 : rk(c) + 3;
const mate = (a, b) => num(a) + num(b) === 10 || (num(a) >= 10 && num(a) === num(b));
export const redPts = (c, n) => red(c) ? (num(c) === 1 ? 20 : num(c) >= 9 ? 10 : num(c)) : num(c) === 1 ? (st(c) === 3 && n >= 3 ? 30 : st(c) === 0 && n === 4 ? 40 : 0) : 0;
const redpoint = {
  id: 'redpoint', name: '撿紅點', ch: '紅', color: 1, min: 2, max: 4, mins: 5, tag: '撲克',
  rules: ['每回合出一張手牌，和桌上的牌湊成 10 就能一起收走（A+9、2+8、5+5…）；10、J、Q、K 要配同點數。', '配不到就留在桌上。接著翻一張牌堆的牌，同樣自動配對。', '只有紅牌算分：紅 A 20 分，紅 9–K 各 10 分，紅 2–8 照點數。', '三人以上 ♠A 算 30 分；四人時 ♣A 再算 40 分。總分最高者勝。'],
  init(n) { const d = shuffle(range(52)), k = { 2: 12, 3: 8, 4: 6 }[n]; const h = range(n, () => d.splice(0, k).sort((a, b) => num(a) - num(b))); return { n, h, tb: d.splice(0, 4), d, got: range(n, () => []), turn: rnd(n), last: null, log: [] }; },
  turn: s => [s.turn],
  act(s, p, a) {
    if (!s.h[p].includes(a.c)) return false; const m = s.tb.filter(x => mate(a.c, x));
    if (m.length ? !m.includes(a.t) : a.t !== undefined && a.t !== null) return false;
    s.h[p] = s.h[p].filter(x => x !== a.c);
    const put = (c, t) => { if (t !== undefined && t !== null) { s.tb = s.tb.filter(x => x !== t); s.got[p].push(c, t); } else s.tb.push(c); };
    put(a.c, m.length ? a.t : null);
    const f = s.d.shift(), g = s.tb.filter(x => mate(f, x)).sort((x, y) => redPts(y, s.n) - redPts(x, s.n))[0]; put(f, g);
    s.last = { p, c: a.c, t: m.length ? a.t : null, f, g: g ?? null };
    say(s, `{${p}} 出 ${cname(a.c)}${m.length ? '，收 ' + cname(a.t) : ''}；翻 ${cname(f)}${g !== undefined ? '，收 ' + cname(g) : ''}`);
    s.turn = (p + 1) % s.n; if (s.h.every(x => !x.length)) finish(s, s.got.map(x => sum(x.map(c => redPts(c, s.n)))));
  },
  bot(s, p) {
    let best = null, bv = -1e9;
    for (const c of s.h[p]) { const m = s.tb.filter(x => mate(c, x)); if (!m.length) { const v = -redPts(c, s.n) - 1; if (v > bv) { bv = v; best = { c }; } } for (const t of m) { const v = redPts(c, s.n) + redPts(t, s.n); if (v > bv) { bv = v; best = { c, t }; } } }
    return best;
  },
  fx: s => { const l = s.last, P = c => poker(c, { cls: 'mn' }); return l && { p: l.p, h: `<div class="fxone"><small>{${l.p}} 出</small>${P(l.c)}${l.t !== null ? '<b>收</b>' + P(l.t) : '<b>留桌上</b>'}</div><div class="fxone"><small>翻牌</small>${P(l.f)}${l.g !== null ? '<b>收</b>' + P(l.g) : '<b>留桌上</b>'}</div>` }; },
  view(s, me, ui) {
    const mine = s.h[me] || [], my = s.turn === me, c = (ui.sel || []).find(x => mine.includes(x)), m = c === undefined ? [] : s.tb.filter(x => mate(c, x)), l = s.last;
    return `${l ? `<div class="replay"><small>{${l.p}}</small>${poker(l.c)}${l.t !== null ? '＋' + poker(l.t) : '<small>留桌上</small>'}<small>翻</small>${poker(l.f)}${l.g !== null ? '＋' + poker(l.g) : '<small>留桌上</small>'}</div>` : ''}
    <div class="table"><small>桌面的牌</small><div class="row">${s.tb.map(x => poker(x, my && m.includes(x) ? { attr: act({ c, t: x }), cls: 'glow' } : { cls: my && c !== undefined ? 'dim' : '' })).join('') || hint('桌上沒有牌')}</div></div>
    ${hint(!my ? `等 {${s.turn}} 出牌` : c === undefined ? '選一張手牌；有圓點的可以配對' : m.length ? '點桌上發亮的牌收走' : '配不到，只能留在桌上')}
    <div class="hand">${mine.map(x => poker(x, { on: x === c, attr: loc({ sel: x, max: 1 }), cls: s.tb.some(t => mate(x, t)) ? 'can' : '' })).join('')}</div>
    ${me >= 0 && s.got[me].some(x => redPts(x, s.n)) ? `<div class="lot"><small>我的得分牌</small><span>${s.got[me].filter(x => redPts(x, s.n)).map(x => `<u>${cname(x)}＝${redPts(x, s.n)}</u>`).join('')}</span></div>` : ''}
    ${me < 0 ? '' : bar(B('放到桌上', { c }, { dis: !my || c === undefined || m.length > 0 }))}`;
  },
};

// ==================== 抽鬼牌 ====================
const pairOff = h => { const m = {}; for (const c of h) { const k = c === 52 ? 'j' : rk(c); if (m[k] !== undefined) delete m[k]; else m[k] = c; } return shuffle(Object.values(m)); };
const oldmaid = {
  id: 'oldmaid', name: '抽鬼牌', ch: '鬼', color: 3, min: 2, max: 4, mins: 4, tag: '撲克',
  rules: ['開局自動丟掉成對的牌，全場只有一張鬼牌。', '輪到你時，從下一位玩家手中盲抽一張；湊成對就自動丟掉。', '手牌先清空的人名次在前，最後拿著鬼牌的人墊底。'],
  init(n) { const d = shuffle(range(53)), h = range(n, i => pairOff(d.filter((_, j) => j % n === i))); const s = { n, h, turn: rnd(n), fin: range(n, () => 0), k: n, last: null, log: [] }; h.forEach((x, i) => { if (!x.length) s.fin[i] = s.k--; }); if (s.fin[s.turn]) s.turn = next(s, s.turn, i => !s.fin[i]); return s; },
  from: s => next(s, s.turn, i => !s.fin[i] && i !== s.turn),
  turn: s => [s.turn],
  act(s, p, a) {
    const q = this.from(s); if (!(a.i >= 0 && a.i < s.h[q].length)) return false;
    const c = s.h[q].splice(a.i, 1)[0], n = s.h[p].length; s.h[p] = pairOff([...s.h[p], c]); shuffle(s.h[q]);
    s.last = { p, q, c, pair: s.h[p].length < n }; say(s, `{${p}} 抽了 {${q}} 一張${s.last.pair ? `，湊成一對 ${RANK[rk(c)]}` : '，沒湊成對'}`);
    for (const x of [p, q]) if (!s.h[x].length && !s.fin[x]) { s.fin[x] = s.k--; say(s, `{${x}} 清空手牌！`); }
    const left = range(s.n).filter(i => !s.fin[i]);
    if (left.length <= 1) { if (left.length) say(s, `鬼牌在 {${left[0]}} 手上`); return finishBy(s, s.fin, s.fin.map(x => x ? 0 : 1), '張鬼牌'); }
    s.turn = next(s, p, i => !s.fin[i]);
  },
  bot(s) { return { i: rnd(s.h[this.from(s)].length) }; },
  view(s, me) {
    const q = this.from(s), my = s.turn === me, l = s.last, J = `<span class="pk joker">${pic('poker/joker', '<b>鬼</b>')}</span>`, mine = [...(s.h[me] || [])].sort((a, b) => a - b);
    return `<div class="table"><small>{${q}} 的手牌</small><div class="row">${s.h[q].map((_, i) => my ? `<button class="pk back glow" ${act({ i })} aria-label="第 ${i + 1} 張">${pic('back/poker')}</button>` : back()).join('')}</div></div>
    ${hint(my ? `抽 {${q}} 一張牌` : `{${s.turn}} 正在抽 {${q}} 的牌`)}
    ${l && l.p === me ? `<div class="replay"><small>你剛抽到</small>${l.c === 52 ? J : poker(l.c)}<small>${l.pair ? '湊成一對' : '留在手上'}</small></div>` : l && l.q === me ? `<div class="replay"><small>{${l.p}} 抽走你的</small>${l.c === 52 ? J : poker(l.c)}</div>` : ''}
    <div class="hand">${mine.map(c => c === 52 ? J : poker(c)).join('')}</div>`;
  },
};

// ==================== 變色接龍 ====================
const CN = ['紅', '黃', '綠', '藍'], VN = { s: '跳', r: '轉', p: '+2', w: '變色', q: '+4' };
const cc = c => c[0], cv = c => c[1], vpt = c => /\d/.test(cv(c)) ? +cv(c) : cc(c) === 'x' ? 50 : 20;
const ctext = (c, col) => (cc(c) === 'x' ? '' : CN[cc(c)]) + (VN[cv(c)] || cv(c)) + (col !== undefined ? '→' + CN[col] : '');
const col = (c, attr, on, over) => `<${attr ? 'button' : 'span'} class="uc c${over ?? cc(c)} ${on ? 'on' : ''}" ${attr || ''}><b>${VN[cv(c)] || cv(c)}</b><i>${cc(c) === 'x' && over === undefined ? '任' : CN[over ?? cc(c)]}</i></${attr ? 'button' : 'span'}>`;
const colors = {
  id: 'colors', name: '變色接龍', ch: '變', color: 2, min: 2, max: 4, mins: 6, tag: '紙牌',
  rules: ['每人 7 張。出一張和檯面同顏色或同符號的牌，最先出完者勝。', '跳：下一位停一次。轉：改變方向（兩人時等於跳）。+2／+4：下一位抽牌並停一次。', '變色、+4 隨時可出，並指定接下來的顏色。', '沒牌可出就抽一張，抽到能出的可以馬上出。', '其他人依剩牌點數排名：數字照點數、功能牌 20、萬用牌 50，越少越好。'],
  init(n) {
    const d = []; for (let c = 0; c < 4; c++) for (const v of '0123456789srp') { d.push(c + v); if (v !== '0') d.push(c + v); } for (let i = 0; i < 4; i++) d.push('xw', 'xq');
    shuffle(d); const h = range(n, () => d.splice(0, 7)), i = d.findIndex(c => /\d\d/.test(c)), top = d.splice(i, 1)[0];
    return { n, h, d, pile: [], top, col: +cc(top), dir: 1, turn: rnd(n), drew: null, t: 0, log: [] };
  },
  can: (s, c) => cc(c) === 'x' || +cc(c) === s.col || cv(c) === cv(s.top),
  draw(s, p, k) { let g = 0; while (k--) { if (!s.d.length) s.d = shuffle(s.pile.splice(0)); if (!s.d.length) break; s.h[p].push(s.d.pop()); g++; } return g; },
  step: (s, k = 1) => ((s.turn + s.dir * k) % s.n + s.n) % s.n,
  turn: s => [s.turn],
  act(s, p, a) {
    if (++s.t > 600) return finish(s, s.h.map(h => sum(h.map(vpt))), '點剩牌', true);
    if (a.draw) { if (s.drew !== null) return false; const g = this.draw(s, p, 1); say(s, `{${p}} 抽一張`); const c = s.h[p].at(-1); if (g && this.can(s, c)) s.drew = c; else s.turn = this.step(s); return; }
    if (a.pass) { if (s.drew === null) return false; s.drew = null; s.turn = this.step(s); return; }
    const i = s.h[p].indexOf(a.c); if (i < 0 || !this.can(s, a.c) || (s.drew !== null && a.c !== s.drew)) return false;
    if (cc(a.c) === 'x' && ![0, 1, 2, 3].includes(a.k)) return false;
    s.h[p].splice(i, 1); s.pile.push(s.top); s.top = a.c; s.col = cc(a.c) === 'x' ? a.k : +cc(a.c); s.drew = null;
    say(s, `{${p}} 出 ${ctext(a.c, cc(a.c) === 'x' ? a.k : undefined)}`);
    const v = cv(a.c), q = v === 'r' && s.n > 2 ? (s.dir *= -1, 0) : 0; let k = 1 + q;
    if (v === 's' || (v === 'r' && s.n === 2)) k = 2;
    if (v === 'p' || v === 'q') { const t = this.step(s), g = this.draw(s, t, v === 'p' ? 2 : 4); say(s, `{${t}} 抽 ${g} 張`); k = 2; }
    if (!s.h[p].length) return finish(s, s.h.map(h => sum(h.map(vpt))), '點剩牌', true);
    s.turn = this.step(s, k);
  },
  bot(s, p) {
    const m = (s.drew !== null ? [s.drew] : s.h[p].filter(c => this.can(s, c))); if (!m.length) return { draw: 1 };
    m.sort((a, b) => (cc(a) === 'x') - (cc(b) === 'x') || vpt(b) - vpt(a)); const n = range(4, k => s.h[p].filter(c => cc(c) === String(k)).length);
    return { c: m[0], k: n.indexOf(Math.max(...n)) };
  },
  view(s, me, ui) {
    const mine = [...(s.h[me] || [])].sort(), my = s.turn === me, c = my && (ui.sel || [])[0], w = c && cc(c) === 'x' && mine.includes(c), any = mine.some(x => this.can(s, x));
    return `<div class="table"><small>現在是 <b class="t${s.col}">${CN[s.col]}色</b></small><div class="row">${col(s.top, '', false, s.col)}</div></div>
    ${hint(!my ? `等 {${s.turn}} 出牌` : w ? '選一個顏色' : s.drew !== null ? '抽到能出的牌，要出嗎？' : any ? '點一張亮起的牌出牌' : '沒牌可出，抽一張')}
    ${w ? `<div class="row">${CN.map((x, k) => `<button class="uc c${k}" ${act({ c, k })}><b>${x}</b></button>`).join('')}</div>` : ''}
    <div class="hand">${mine.map(x => { const ok = my && this.can(s, x) && (s.drew === null || x === s.drew); return ok ? col(x, cc(x) === 'x' ? loc({ sel: x, max: 1 }) : act({ c: x }), x === c) : my ? col(x).replace('uc ', 'uc dim ') : col(x); }).join('')}</div>
    ${me < 0 ? '' : bar(s.drew !== null && my ? B('不出，換下一位', { pass: 1 }, { cls: 'ghost' }) : B('抽一張', { draw: 1 }, { dis: !my, cls: any ? 'ghost' : '' }))}`;
  },
};

// ==================== 牛頭排排站 ====================
export const bull = c => c === 55 ? 7 : c % 11 === 0 ? 5 : c % 10 === 0 ? 3 : c % 5 === 0 ? 2 : 1;
const nc = (c, attr, cls = '') => `<${attr ? 'button' : 'span'} class="nc b${bull(c)} ${cls}" ${attr || ''}><b>${c}</b><i>${bull(c)} 頭</i></${attr ? 'button' : 'span'}>`;
const bulls = {
  id: 'bulls', name: '牛頭排排站', ch: '牛', color: 4, min: 2, max: 4, mins: 6, tag: '紙牌', best: '3–4 人',
  rules: ['每人 10 張，所有人同時蓋一張，再由小到大依序放進四排。', '牌接在「比它小、且最接近」的那排後面。', '放到某排第 6 張時，要收走前 5 張，牌上的牛頭都算扣分。', '比四排尾巴都小時，自選一排收走，由你的牌重新開頭。', '10 回合後，牛頭最少的人獲勝。', '只用 1 到「人數×10＋4」的牌，所以可以推算別人手上有什麼。'],
  init(n) { const d = shuffle(range(n * 10 + 4, i => i + 1)); const h = range(n, () => d.splice(0, 10).sort((a, b) => a - b)); return { n, h, rows: d.sort((a, b) => a - b).map(c => [c]), pts: range(n, () => 0), pk: range(n, () => null), q: [], take: null, par: 1, round: 1, log: [] }; },
  turn: s => s.take ? [s.take.p] : s.wait ? [] : range(s.n).filter(i => s.pk[i] === null),
  act(s, p, a) {
    if (s.take) { const r = s.rows[a.row]; if (!r) return false; const k = sum(r.map(bull)); s.pts[p] += k; say(s, `{${p}} 收走第 ${a.row + 1} 排，${k} 頭`); s.rows[a.row] = [s.take.c]; s.q.shift(); s.take = null; s.wait = 900; return; }
    if (!s.h[p].includes(a.c)) return false; s.pk[p] = a.c; s.h[p] = s.h[p].filter(x => x !== a.c);
    if (s.pk.every(x => x !== null)) { s.q = s.pk.map((c, i) => ({ p: i, c })).sort((x, y) => x.c - y.c); s.wait = 1400; }
  },
  tick(s) {
    if (!s.q.length) { s.pk = s.pk.map(() => null); s.round++; if (s.h.every(h => !h.length)) finish(s, s.pts, '頭', true); return; }
    const { p, c } = s.q[0]; let b = -1; s.rows.forEach((r, i) => { if (r.at(-1) < c && (b < 0 || r.at(-1) > s.rows[b].at(-1))) b = i; });
    if (b < 0) { s.take = { p, c }; return; }
    if (s.rows[b].length === 5) { const k = sum(s.rows[b].map(bull)); s.pts[p] += k; say(s, `{${p}} 的 ${c} 是第 6 張，收 ${k} 頭`); s.rows[b] = [c]; } else { s.rows[b].push(c); say(s, `{${p}} 的 ${c} 放到第 ${b + 1} 排`); }
    s.q.shift(); s.wait = s.q.length ? 1000 : 1300;
  },
  bot(s, p) {
    if (s.take) { const v = s.rows.map(r => sum(r.map(bull))); return { row: v.indexOf(Math.min(...v)) }; }
    const sc = c => { let b = null; for (const r of s.rows) if (r.at(-1) < c && (!b || r.at(-1) > b.at(-1))) b = r; return !b ? 6 : b.length === 5 ? 12 : (c - b.at(-1)) * b.length / 6 + Math.random(); };
    return { c: [...s.h[p]].sort((a, b) => sc(a) - sc(b))[0] };
  },
  uiKey: s => s.round,
  view(s, me, ui) {
    const mine = s.h[me] || [], c = (ui.sel || []).find(x => mine.includes(x)), my = s.take?.p === me, wait = me < 0 || s.pk[me] !== null;
    return `<div class="rows">${s.rows.map((r, i) => `<${my ? 'button' : 'div'} class="line ${my ? 'glow' : ''}" ${my ? act({ row: i }) : ''}>${r.map(x => nc(x)).join('')}<em>${sum(r.map(bull))}</em></${my ? 'button' : 'div'}>`).join('')}</div>
    ${s.q.length ? `<div class="replay">${s.q.map(x => `<span class="who"><small>{${x.p}}</small>${nc(x.c)}</span>`).join('')}</div>` : ''}
    ${hint(my ? `你的 ${s.take.c} 太小了，選一排收走` : s.take ? `等 {${s.take.p}} 選一排收走` : s.wait ? '依序放牌中…' : wait ? '等其他人蓋牌…' : `第 ${s.round}／10 回合，選一張蓋牌`)}
    <div class="hand">${mine.map(x => nc(x, loc({ sel: x, max: 1 }), x === c ? 'on' : '')).join('')}</div>
    ${me < 0 ? '' : bar(B('蓋牌', { c }, { dis: wait || c === undefined || !!s.wait || !!s.take }))}`;
  },
};

// ==================== 燙手山芋 ====================
export const chain = cs => { const a = [...cs].sort((x, y) => x - y); return sum(a.filter((c, i) => a[i - 1] !== c - 1)); };
const potato = {
  id: 'potato', name: '燙手山芋', ch: '燙', color: 0, min: 2, max: 4, mins: 6, tag: '紙牌', best: '3–4 人',
  rules: ['翻出一張數字牌，沒有人想要它：牌面數字就是扣分。', '輪到你時，付 1 枚籌碼傳給下一位，或收下這張牌和上面所有籌碼。', '收牌的人繼續面對下一張。連號的牌只算最小那張。', '總扣分＝牌的點數－剩餘籌碼，最低者勝。', '數字 3–35，開局秘密抽掉 9 張；別人的籌碼數看不到。'],
  init(n) { const d = shuffle(range(33, i => i + 3)).slice(9); return { n, c: d.pop(), d, pot: 0, chip: range(n, () => 11), got: range(n, () => []), turn: rnd(n), log: [] }; },
  turn: s => [s.turn],
  act(s, p, a) {
    if (a.take) { s.got[p].push(s.c); s.got[p].sort((x, y) => x - y); s.chip[p] += s.pot; say(s, `{${p}} 收下 ${s.c}，拿到 ${s.pot} 枚籌碼`); s.pot = 0; if (!s.d.length) return finish(s, s.got.map((g, i) => chain(g) - s.chip[i]), '分', true); s.c = s.d.pop(); }
    else { if (!s.chip[p]) return false; s.chip[p]--; s.pot++; say(s, `{${p}} 付 1 枚傳走`); s.turn = (p + 1) % s.n; }
  },
  bot(s, p) { const d = chain([...s.got[p], s.c]) - chain(s.got[p]) - s.pot; return !s.chip[p] || d <= 2 + rnd(5) || (s.chip[p] < 3 && d < 14) ? { take: 1 } : { pass: 1 }; },
  view(s, me) {
    const my = s.turn === me, runs = g => { const o = []; g.forEach(c => { const l = o.at(-1); if (l && l.at(-1) === c - 1) l.push(c); else o.push([c]); }); return o; };
    return `<div class="table"><div class="hot">${pic('potato/hot')}<b>${s.c}</b></div><div class="chips">${'<i></i>'.repeat(Math.min(s.pot, 24))}</div><small>上面有 ${s.pot} 枚籌碼</small></div>
    ${hint(my ? '要收下，還是付籌碼傳走？' : `等 {${s.turn}} 決定`)}
    <div class="lots">${range(s.n).map(i => `<div class="lot"><small>{${i}}</small><span>${runs(s.got[i]).map(r => `<u>${r.join('·')}</u>`).join('') || '—'}</span></div>`).join('')}</div>
    ${me < 0 ? '' : bar(B(`付 1 枚傳走（剩 ${s.chip[me]}）`, { pass: 1 }, { dis: !my || !s.chip[me], cls: 'ghost' }) + B(`收下 ${s.c}`, { take: 1 }, { dis: !my }))}`;
  },
};

// ==================== 宮廷密函 ====================
export const ROLE = [null, ['捕快', '猜一位對手的牌，猜中他就出局（不能猜捕快）'], ['密探', '偷看一位對手的手牌'], ['武將', '和一位對手比大小，小的出局'], ['宮女', '到你下回合前，別人無法指定你'], ['太監', '指定一人（可以是自己）棄牌重抽'], ['王爺', '和一位對手交換手牌'], ['貴妃', '手上同時有太監或王爺時，必須打出貴妃'], ['皇帝', '打出或被棄掉就出局']];
const role = (c, attr, cls = '') => `<${attr ? 'button' : 'span'} class="role ${cls}" ${attr || ''}>${pic('role/' + c)}<em>${c}</em><b>${ROLE[c][0]}</b><i>${ROLE[c][1]}</i></${attr ? 'button' : 'span'}>`;
const letter = {
  id: 'letter', name: '宮廷密函', ch: '密', color: 3, min: 2, max: 4, mins: 8, tag: '推理',
  rules: ['手上永遠只有一張牌。輪到你時抽一張，再從兩張中打出一張並執行效果。', '目標是讓別人出局，或在牌堆抽完時手牌最大。', '每贏一輪得 1 枚令牌，先拿到 2 枚者獲勝。', '共 16 張：1 捕快×5、2 密探×2、3 武將×2、4 宮女×2、5 太監×2、6 王爺、7 貴妃、8 皇帝。', '每輪會秘密移除一張牌；兩人對戰時另外公開移除三張。'],
  init(n) { const s = { n, tok: range(n, () => 0), round: 0, log: [] }; this.deal(s, rnd(n)); return s; },
  deal(s, p) {
    const d = shuffle([1, 1, 1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 7, 8]); s.round++; s.aside = d.pop(); s.open = s.n === 2 ? d.splice(0, 3) : []; s.h = range(s.n, () => [d.pop()]); s.d = d;
    s.out = range(s.n, () => false); s.prot = range(s.n, () => false); s.disc = range(s.n, () => []); s.priv = range(s.n, () => null); s.end = null; s.turn = p; s.h[p].push(s.d.pop());
  },
  turn: s => s.end ? [] : [s.turn],
  tgt: (s, p, c) => range(s.n).filter(i => !s.out[i] && !s.prot[i] && (i !== p || c === 5)),
  forced: h => h.includes(7) && (h.includes(5) || h.includes(6)),
  kill(s, x, why) { s.out[x] = true; s.disc[x].push(...s.h[x]); s.h[x] = []; say(s, `{${x}} 出局${why ? '：' + why : ''}`); },
  act(s, p, { c, t, g }) {
    const h = s.h[p]; if (!h.includes(c) || (this.forced(h) && c !== 7)) return false;
    const need = [1, 2, 3, 5, 6].includes(c), T = need ? this.tgt(s, p, c) : [];
    if (T.length ? !T.includes(t) : t !== undefined && t !== null) return false;
    if (c === 1 && T.length && !(g >= 2 && g <= 8)) return false;
    h.splice(h.indexOf(c), 1); s.disc[p].push(c); s.priv[p] = null; s.prot[p] = false;
    say(s, `{${p}} 打出「${ROLE[c][0]}」${T.length ? `→ {${t}}` : need ? '，沒有對象' : ''}${c === 1 && T.length ? `，猜「${ROLE[g][0]}」` : ''}`);
    if (c === 4) s.prot[p] = true;
    if (c === 8) this.kill(s, p, '打出皇帝');
    if (T.length) {
      if (c === 1) { if (s.h[t][0] === g) this.kill(s, t, '被猜中了'); else say(s, '沒猜中'); }
      if (c === 2) s.priv[p] = { t, c: s.h[t][0] };
      if (c === 3) { const a = h[0], b = s.h[t][0]; if (a === b) say(s, '比大小平手'); else this.kill(s, a < b ? p : t, '比大小輸了'); }
      if (c === 5) { const x = s.h[t].pop(); s.disc[t].push(x); if (x === 8) this.kill(s, t, '棄掉皇帝'); else { s.h[t] = [s.d.length ? s.d.pop() : s.aside]; say(s, `{${t}} 棄掉「${ROLE[x][0]}」重抽`); } }
      if (c === 6) { [s.h[p], s.h[t]] = [s.h[t], s.h[p]]; s.priv[p] = { t, c: s.h[t][0] }; s.priv[t] = { t: p, c: s.h[p][0] }; }
    }
    const live = range(s.n).filter(i => !s.out[i]);
    if (live.length === 1 || !s.d.length) {
      const key = i => s.h[i][0] * 100 + sum(s.disc[i]), m = Math.max(...live.map(key)), w = live.filter(i => key(i) === m); w.forEach(i => s.tok[i]++);
      s.end = { w, h: s.h.map(x => x[0] ?? null) }; say(s, `${w.map(i => `{${i}}`).join('、')} 贏得這一輪`); s.wait = 5000; return;
    }
    s.turn = next(s, p, i => !s.out[i]); s.prot[s.turn] = false; s.h[s.turn].push(s.d.pop());
  },
  tick(s) { if (Math.max(...s.tok) >= 2) return finish(s, s.tok, '枚令牌'); this.deal(s, s.end.w[0]); },
  bot(s, p) {
    const h = s.h[p], o = this.forced(h) ? [7] : h.filter(c => c !== 8), k = s.priv[p]; o.sort((a, b) => a - b); let c = o[0]; if (o.includes(4) && Math.random() < .5) c = 4;
    const keep = h.find((x, i) => i !== h.indexOf(c)); if (c === 3 && keep < 5 && o[1]) c = o[1];
    let T = this.tgt(s, p, c); if (c === 5) { const e = T.filter(i => i !== p); if (e.length) T = e; }
    const t = [1, 2, 3, 5, 6].includes(c) && T.length ? (k && T.includes(k.t) ? k.t : pick(T)) : undefined, seen = [...s.disc.flat(), ...s.open, ...h], N = [0, 5, 2, 2, 2, 2, 1, 1, 1], pool = [2, 3, 4, 5, 6, 7, 8].flatMap(x => Array(Math.max(0, N[x] - seen.filter(y => y === x).length)).fill(x));
    return { c, t, g: c === 1 ? (k && k.t === t && k.c > 1 ? k.c : pool.length ? pick(pool) : 8) : undefined };
  },
  uiKey: s => s.round + '/' + s.turn + '/' + s.d.length,
  view(s, me, ui) {
    const my = !s.end && s.turn === me, h = s.h[me] || [], c = my ? (ui.sel || []).find(x => h.includes(x)) : undefined, T = c && [1, 2, 3, 5, 6].includes(c) ? this.tgt(s, me, c) : [], t = ui.t, g = ui.g, k = s.priv[me];
    if (s.end) return `<div class="table"><h3>${s.end.w.map(i => `{${i}}`).join('、')} 贏得第 ${s.round} 輪</h3><div class="row">${range(s.n).map(i => `<span class="who"><small>{${i}}</small>${s.end.h[i] ? role(s.end.h[i], '', 'mini') : '<small>出局</small>'}</span>`).join('')}</div>${hint('稍後自動開始下一輪')}</div>`;
    const ready = c && (!T.length || (T.includes(t) && (c !== 1 || g)));
    return `<div class="lots">${range(s.n).map(i => `<div class="lot ${s.out[i] ? 'dim' : ''}"><small>{${i}}</small><span>${s.disc[i].map(x => `<u>${x} ${ROLE[x][0]}</u>`).join('') || '—'}</span></div>`).join('')}</div>
    ${s.open.length ? `<small class="mid">公開移除：${s.open.map(x => ROLE[x][0]).join('、')}</small>` : ''}
    ${k ? `<div class="replay"><small>只有你知道：{${k.t}} 當時拿著</small><u>${k.c} ${ROLE[k.c][0]}</u></div>` : ''}
    ${hint(me >= 0 && s.out[me] ? '你這輪出局了，看好戲吧' : my ? (this.forced(h) ? '必須打出貴妃' : '選一張打出') : `等 {${s.turn}} 出牌`)}
    <div class="hand">${h.map(x => role(x, loc({ sel: x, max: 1 }), x === c ? 'on' : '')).join('')}</div>
    ${T.length ? `<div class="opts"><small>對象</small>${T.map(i => U(`{${i}}`, { set: { t: i } }, { cls: 'sm ' + (t === i ? '' : 'ghost') })).join('')}</div>` : c && [1, 2, 3, 5, 6].includes(c) ? hint('沒有可指定的對象，會直接打出') : ''}
    ${c === 1 && T.length ? `<div class="opts"><small>猜牌</small>${[2, 3, 4, 5, 6, 7, 8].map(i => U(`${i} ${ROLE[i][0]}`, { set: { g: i } }, { cls: 'sm ' + (g === i ? '' : 'ghost') })).join('')}</div>` : ''}
    ${me < 0 ? '' : bar(B('打出', { c, t: T.length ? t : undefined, g: c === 1 && T.length ? g : undefined }, { dis: !my || !ready || (this.forced(h) && c !== 7) }))}`;
  },
};

// ==================== 玫瑰與骷髏 ====================
const disc = (x, cls = '', attr = '') => `<${attr ? 'button' : 'span'} class="disc ${x === null ? 'hid' : x ? 'skull' : 'rose'} ${cls}" ${attr}>${x === null ? pic('skull/back') : x ? pic('skull/skull', '骷髏') : pic('skull/rose', '玫瑰')}</${attr ? 'button' : 'span'}>`;
const skull = {
  id: 'skull', name: '玫瑰與骷髏', ch: '骷', color: 3, min: 3, max: 4, mins: 9, tag: '心理戰',
  rules: ['每人有 3 張玫瑰、1 張骷髏。先各蓋一張，再輪流選擇：加蓋一張，或喊「我能翻開 N 張玫瑰」。', '有人喊了之後，其他人只能喊更多或放棄；喊最多的人開始翻牌。', '必須先翻完自己的牌，再翻別人的（從最上面開始）。', '全是玫瑰就得 1 分，得 2 分獲勝；翻到骷髏則隨機失去一張牌，牌沒了就出局。'],
  init(n) { const s = { n, own: range(n, () => [0, 0, 0, 1]), pts: range(n, () => 0), first: rnd(n), log: [], round: 0 }; this.fresh(s); return s; },
  fresh(s) { s.st = range(s.n, () => []); s.rev = range(s.n, () => 0); s.bid = null; s.out = []; s.ph = 'put'; s.par = 1; s.turn = s.first; s.res = null; s.round++; },
  live: s => range(s.n).filter(i => s.own[i].length),
  hand(s, p) { const h = [...s.own[p]]; s.st[p].forEach(x => h.splice(h.indexOf(x), 1)); return h; },
  turn(s) { return s.ph === 'put' ? this.live(s).filter(i => !s.st[i].length) : s.ph === 'show' ? [] : [s.turn]; },
  act(s, p, a) {
    const tot = sum(s.st.map(x => x.length)), nx = q => next(s, q, i => s.own[i].length && !s.out.includes(i));
    if (a.put !== undefined) { if (s.bid || !['put', 'play'].includes(s.ph) || !this.hand(s, p).includes(a.put)) return false; s.st[p].push(a.put); if (s.ph === 'put') { if (this.live(s).every(i => s.st[i].length)) { s.ph = 'play'; s.par = 0; } } else { say(s, `{${p}} 加蓋一張`); s.turn = nx(p); } return; }
    if (a.bid) { if (!['play', 'bid'].includes(s.ph) || !Number.isInteger(a.bid) || a.bid <= (s.bid?.k || 0) || a.bid > tot) return false; s.bid = { p, k: a.bid }; s.ph = 'bid'; say(s, `{${p}} 喊 ${a.bid} 張`); if (a.bid === tot) return this.open(s); s.turn = nx(p); if (s.turn === p) this.open(s); return; }
    if (a.pass) { if (s.ph !== 'bid') return false; s.out.push(p); say(s, `{${p}} 放棄`); const q = nx(p); if (q === s.bid.p) return this.open(s); s.turn = q; return; }
    if (a.flip !== undefined) { if (s.ph !== 'flip' || a.flip === p || !s.st[a.flip] || s.rev[a.flip] >= s.st[a.flip].length) return false; this.turnUp(s, a.flip); return; }
    return false;
  },
  open(s) { const p = s.bid.p; s.ph = 'flip'; s.turn = p; while (s.ph === 'flip' && s.rev[p] < s.st[p].length) this.turnUp(s, p); },
  turnUp(s, q) {
    const p = s.bid.p, x = s.st[q].at(-1 - s.rev[q]); s.rev[q]++;
    if (x) { s.res = { ok: 0, q }; say(s, `翻到 {${q}} 的骷髏！{${p}} 失去一張牌`); s.own[p].splice(rnd(s.own[p].length), 1); if (!s.own[p].length) { say(s, `{${p}} 出局`); s.dead = (s.dead || 0) + 1; (s.dl ||= {})[p] = s.dead; } s.ph = 'show'; s.wait = 4000; }
    else if (sum(s.rev) === s.bid.k) { s.res = { ok: 1 }; s.pts[p]++; say(s, `{${p}} 成功翻開 ${s.bid.k} 張玫瑰，得 1 分`); s.ph = 'show'; s.wait = 4000; }
  },
  tick(s) {
    const L = this.live(s), p = s.bid.p;
    if (s.pts[p] >= 2 || L.length === 1) { const w = s.pts[p] >= 2 ? p : L[0]; return finishBy(s, range(s.n, i => (i === w ? 1e4 : 0) + s.pts[i] * 100 + (s.own[i].length ? 50 + s.own[i].length : (s.dl?.[i] || 0))), s.pts); }
    s.first = s.own[p].length ? p : next(s, p, i => s.own[i].length); this.fresh(s);
  },
  bot(s, p) {
    const h = this.hand(s, p), tot = sum(s.st.map(x => x.length)), mineBad = s.st[p].includes(1);
    if (s.ph === 'flip') return { flip: pick(range(s.n).filter(i => i !== p && s.rev[i] < s.st[i].length)) };
    if (s.ph === 'put') return { put: pick(h) };
    const lim = mineBad ? 1 + rnd(2) : s.st[p].length + rnd(2), k = (s.bid?.k || 0) + 1;
    if (s.ph === 'bid') return k <= Math.min(lim, tot) ? { bid: k } : { pass: 1 };
    return h.length && Math.random() < .55 ? { put: pick(h) } : { bid: Math.min(tot, Math.max(1, rnd(lim) + 1)) };
  },
  view(s, me, ui) {
    const tot = sum(s.st.map(x => x.length)), acts = s.wait ? [] : this.turn(s), my = acts.includes(me), h = me >= 0 ? this.hand(s, me) : [], k = Math.max((s.bid?.k || 0) + 1, Math.min(ui.k || 0, tot)), fl = s.ph === 'flip' || s.ph === 'show';
    return `<div class="mats">${range(s.n).map(i => `<div class="mat ${s.own[i].length ? '' : 'dim'} ${s.bid?.p === i ? 'lead' : ''}"><small>{${i}}${s.out.includes(i) ? '・放棄' : s.bid?.p === i ? `・喊 ${s.bid.k}` : ''}</small><div class="row">${s.st[i].map((x, j) => { const up = j >= s.st[i].length - s.rev[i], can = my && s.ph === 'flip' && i !== me && j === s.st[i].length - 1 - s.rev[i]; return disc(up || (i === me && !fl) ? x : null, can ? 'glow' : up ? 'up' : '', can ? act({ flip: i }) : ''); }).join('') || '<small>—</small>'}</div></div>`).join('')}</div>
    ${s.res ? `<h3 class="mid">${s.res.ok ? `{${s.bid.p}} 成功！` : '翻到骷髏！'}</h3>` : hint(s.ph === 'put' ? (my ? '先蓋一張（只有你看得到）' : '等其他人蓋第一張…') : s.ph === 'flip' ? (my ? `還要翻 ${s.bid.k - sum(s.rev)} 張，點一疊發亮的牌` : `{${s.turn}} 正在翻牌`) : my ? (s.bid ? `目前 ${s.bid.k} 張，要喊更多嗎？` : '加蓋一張，或開始喊') : `等 {${s.turn}} 決定`)}
    ${me < 0 || fl ? '' : `<div class="hand">${h.map(x => disc(x, '', my && !s.bid ? act({ put: x }) : '')).join('')}</div>`}
    ${me < 0 || fl || s.ph === 'put' ? '' : bar(`${s.bid ? B('放棄', { pass: 1 }, { dis: !my, cls: 'ghost' }) : ''}<div class="step">${U('−', { set: { k: k - 1 } }, { dis: !my || k <= (s.bid?.k || 0) + 1, cls: 'ghost' })}<b>${Math.min(k, tot)}</b>${U('＋', { set: { k: k + 1 } }, { dis: !my || k >= tot, cls: 'ghost' })}</div>${B(`喊 ${Math.min(k, tot)} 張`, { bid: Math.min(k, tot) }, { dis: !my })}`)}`;
  },
};

export default [bigtwo, colors, redpoint, bulls, potato, letter, skull, oldmaid];
