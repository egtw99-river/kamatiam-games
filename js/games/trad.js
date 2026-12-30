// 傳統棋類：象棋、暗棋、五子棋、圍棋、黑白棋、鬥獸棋、跳棋
import { rnd, pick, range, shuffle, sum, say, finishBy, B, U, act, loc, status, glide, versus } from './lib.js';

/** 電腦思考深度；測試時調低以加快速度 */
export const AI = { deep: 3 };
const at = ([x, y]) => `transform:translate(${x}px,${y}px)`, key = () => 1 + rnd(1e9);
const CN = '一二三四五六七八九', FW = '１２３４５６７８９';
/** 兩人對局結束。w 為贏家座位，-1 是和局 */
const end = (s, w, why, lose = '落敗') => { s.over = { rank: [0, 1].map(i => w < 0 || w === i ? 1 : 2), score: [0, 1].map(i => w === i ? 1 : 0), unit: '', txt: [0, 1].map(i => w < 0 ? '和局：' + why : w === i ? why : lose) }; };
/** 兩人棋共用：認輸、結束後保留棋盤、棋子滑動 */
const duel = G => {
  const f = G.act; Object.assign(G, { min: 2, max: 2, final: true, tag: '棋類', uiKey: s => s.no });
  G.act = function (s, p, a) { if (a.resign) { say(s, `{${p}} 認輸`); s.fx = null; end(s, 1 - p, '對手認輸', '認輸'); return; } const r = f.call(this, s, p, a); if (r === false) return false; s.no++; };
  return G;
};
const foot = (s, me, ui, more = '') => s.over || me < 0 ? '' : `<div class="opts">${more}${ui.rs ? B('確定認輸', { resign: 1 }, { cls: 'sm', dis: s.turn !== me }) + U('繼續下', { set: { rs: 0 } }, { cls: 'sm ghost' }) : U('認輸', { set: { rs: 1 } }, { cls: 'sm ghost lite', dis: s.turn !== me })}</div>`;
const head = (s, me, mine, other) => s.over ? '' : status(s.turn === me ? mine : `等 {${s.turn}} ${other}`);
const slide = (s, xy, d = 380) => { const m = s.mv; if (m) glide(m.k, '[data-t="mv"]', (m.w || [m.f, m.t]).map(i => { const [x, y] = xy(i); return { transform: `translate(${x}px,${y}px)` }; }), m.w ? 0 : d); };
const mark = (xy, r, c) => `<circle class="${c}" cx="${xy[0]}" cy="${xy[1]}" r="${r}"/>`;
const chip = (t, c) => `<i class="pc ${c}">${t}</i>`;
const hashOf = (b, t) => { let h = t + 7; for (const x of b) h = (h * 31 + x + 9) | 0; return h; };

// ---------- 走子棋共用的電腦：往前看幾步，最後把連續吃子算完
function think(K, b, sd, deep, hs = []) {
  const ord = L => L.sort((x, y) => K.val(b[y[1]]) - K.val(b[x[1]]));
  const neg = (sd, d, al, be, q) => {
    let L = K.gen(b, sd); if (d <= 0) { const st = sd * K.ev(b); if (q <= 0 || st >= be) return st; if (st > al) al = st; L = L.filter(m => b[m[1]]); } else if (!L.length) return -8000;
    for (const [f, t] of ord(L)) { if (K.win(b, f, t)) return 9000 + d; const x = b[t]; b[t] = b[f]; b[f] = 0; const v = -neg(-sd, d - 1, -be, -al, d <= 0 ? q - 1 : q); b[f] = b[t]; b[t] = x; if (v > al) al = v; if (al >= be) break; }
    return al;
  };
  let best = null, bv = -1e9;
  for (const [f, t] of ord(K.legal(b, sd, hs))) { if (K.win(b, f, t)) return [f, t]; const x = b[t]; b[t] = b[f]; b[f] = 0; const rep = hs.filter(h => h === hashOf(b, -sd)).length; const v = -neg(-sd, deep - 1, -1e9, -bv + 6, 4) - rep * 40 + Math.random() * 6; b[f] = b[t]; b[t] = x; if (v > bv) { bv = v; best = [f, t]; } }
  return best;
}

// ==================== 象棋 ====================
// 棋盤 90 格，由上往下；正數紅方、負數黑方；1 帥 2 仕 3 相 4 俥 5 傌 6 炮 7 兵
const XR = '　帥仕相俥傌炮兵', XB = '　將士象車馬砲卒', xn = v => v > 0 ? XR[v] : XB[-v], xc = v => v > 0 ? 'r' : 'b', ORT = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const XV = [0, 10000, 20, 20, 90, 40, 45, 10];
export const XQ = {
  val: v => XV[Math.abs(v)], win: (b, f, t) => Math.abs(b[t]) === 1,
  gen(b, sd) {
    const L = [], ok = (f, r, c) => { if (r < 0 || r > 9 || c < 0 || c > 8) return; const t = r * 9 + c; if (b[t] * sd <= 0) L.push([f, t]); };
    for (let i = 0; i < 90; i++) {
      if (b[i] * sd <= 0) continue; const k = Math.abs(b[i]), r = Math.floor(i / 9), c = i % 9, pal = (y, x) => x >= 3 && x <= 5 && (sd > 0 ? y >= 7 : y <= 2), own = y => sd > 0 ? y >= 5 : y <= 4;
      if (k === 1) { for (const [y, x] of ORT) if (pal(r + y, c + x)) ok(i, r + y, c + x); for (let y = r - sd; y >= 0 && y <= 9; y -= sd) { const v = b[y * 9 + c]; if (v) { if (v === -sd) L.push([i, y * 9 + c]); break; } } }
      else if (k === 2) { for (const y of [-1, 1]) for (const x of [-1, 1]) if (pal(r + y, c + x)) ok(i, r + y, c + x); }
      else if (k === 3) { for (const y of [-1, 1]) for (const x of [-1, 1]) { const R = r + 2 * y, C = c + 2 * x; if (C >= 0 && C < 9 && R >= 0 && R < 10 && own(R) && !b[(r + y) * 9 + c + x]) ok(i, R, C); } }
      else if (k === 5) { for (const [y, x] of ORT) { const R = r + y, C = c + x; if (R < 0 || R > 9 || C < 0 || C > 8 || b[R * 9 + C]) continue; for (const z of [-1, 1]) ok(i, r + 2 * y + (y ? 0 : z), c + 2 * x + (x ? 0 : z)); } }
      else if (k === 7) { ok(i, r - sd, c); if (!own(r)) { ok(i, r, c - 1); ok(i, r, c + 1); } }
      else for (const [y, x] of ORT) { let n = 0; for (let R = r + y, C = c + x; R >= 0 && R < 10 && C >= 0 && C < 9; R += y, C += x) { const t = R * 9 + C, v = b[t]; if (!v) { if (!n) L.push([i, t]); } else if (k === 4) { if (v * sd < 0) L.push([i, t]); break; } else if (n++) { if (v * sd < 0) L.push([i, t]); break; } } }
    }
    return L;
  },
  check(b, sd) { const k = b.indexOf(sd); return this.gen(b, -sd).some(m => m[1] === k); },
  legal(b, sd, hs = []) {
    return this.gen(b, sd).filter(([f, t]) => { const x = b[t]; b[t] = b[f]; b[f] = 0; const bad = this.check(b, sd) || (hs.length > 3 && hs.filter(h => h === hashOf(b, -sd)).length >= 2 && this.check(b, -sd)); b[f] = b[t]; b[t] = x; return !bad; });
  },
  ev(b) { let v = 0; for (let i = 0; i < 90; i++) { const x = b[i]; if (!x) continue; const k = Math.abs(x), r = Math.floor(i / 9), c = i % 9, g = x > 0 ? 9 - r : r, m = 4 - Math.abs(4 - c); v += (x > 0 ? 1 : -1) * (XV[k] + (k === 7 ? (g >= 5 ? 8 + m : 0) + (g === 9 ? -6 : 0) : k === 5 ? m + Math.min(g, 6) : k === 4 ? Math.min(g, 5) + m / 2 : k === 6 ? m : 0)); } return v; },
};
const xside = p => p ? -1 : 1;
/** 傳統記譜，例如「炮二平五」 */
export function notation(b, f, t) {
  const v = b[f], red = v > 0, D = red ? CN : FW, k = Math.abs(v), r = Math.floor(f / 9), c = f % 9, R = Math.floor(t / 9), C = t % 9, col = x => D[red ? 8 - x : x], go = red ? r - R : R - r;
  const mate = range(10).filter(y => y !== r && b[y * 9 + c] === v), n = xn(v), name = mate.length && k !== 2 && k !== 3 ? (mate.some(y => red ? y < r : y > r) ? '後' : '前') + n : n + col(c);
  return name + (go === 0 ? '平' + col(C) : (go > 0 ? '進' : '退') + (k === 2 || k === 3 || k === 5 ? col(C) : D[Math.abs(go) - 1]));
}
const xiangqi = duel({
  id: 'xiangqi', name: '象棋', ch: '帥', color: 0, mins: 15, cat: 'trad',
  rules: ['紅方先走，輪流移動一顆棋，把對方的將（帥）將死就獲勝。無路可走也算輸。', '俥走直線不限距離；炮走法相同，但吃子時中間要剛好隔一顆棋。', '傌走日字，旁邊有棋擋住就不能往那邊跳。相走田字，中間有棋不能走，也不能過河。', '仕走斜線、帥走一格，都不能離開九宮。兵只能前進，過河後可以左右走。', '雙方的將帥不能在同一直線上直接相對。', '不能連續將軍讓同樣局面出現第三次；其他同樣局面出現三次，或 40 回合沒吃子，算和局。'],
  init: () => { const top = [-4, -5, -3, -2, -1, -2, -3, -5, -4], b = Array(90).fill(0); top.forEach((v, i) => { b[i] = v; b[81 + i] = -v; }); [19, 25].forEach(i => { b[i] = -6; b[i + 45] = 6; }); [27, 29, 31, 33, 35].forEach(i => { b[i] = -7; b[i + 27] = 7; }); return { n: 2, b, turn: 0, no: 0, idle: 0, hs: [], dead: [], mv: null, ck: 0, log: [] }; },
  turn: s => [s.turn],
  act(s, p, { f, t }) {
    const sd = xside(p); if (!XQ.legal(s.b, sd, s.hs).some(m => m[0] === f && m[1] === t)) return false;
    const v = s.b[f], x = s.b[t], nt = notation(s.b, f, t); s.b[t] = v; s.b[f] = 0; s.mv = { k: key(), f, t }; if (x) { s.dead.push(x); s.idle = 0; s.hs = []; } else s.idle++;
    s.ck = XQ.check(s.b, -sd) ? 1 : 0; s.hs.push(hashOf(s.b, -sd)); s.turn = 1 - p; const stuck = !XQ.legal(s.b, -sd, s.hs).length;
    s.fx = { p, v, x, nt, m: stuck ? (s.ck ? '將死！' : '無路可走！') : s.ck ? '將軍！' : '' }; say(s, `{${p}} ${nt}${x ? '，吃' + xn(x) : ''}${s.fx.m ? '，' + s.fx.m : ''}`);
    if (stuck) end(s, p, s.ck ? '將死對手' : '困死對手', s.ck ? '被將死' : '無路可走'); else if (s.idle >= 80) end(s, -1, '40 回合沒有吃子'); else if (s.hs.filter(h => h === s.hs.at(-1)).length >= 3) end(s, -1, '同樣局面出現三次');
  },
  bot(s, p) { const m = think(XQ, [...s.b], xside(p), AI.deep, s.hs); return { f: m[0], t: m[1] }; },
  fx: s => s.fx && { p: s.fx.p, big: !!(s.fx.x || s.fx.m), h: `${s.fx.x ? versus(`{${s.fx.p}}`, chip(xn(s.fx.v), xc(s.fx.v)), '吃', `{${1 - s.fx.p}}`, chip(xn(s.fx.x), xc(s.fx.x) + ' lost')) : `<div class="fxone"><small>{${s.fx.p}}</small>${chip(xn(s.fx.v), xc(s.fx.v))}</div>`}<p>${s.fx.nt}${s.fx.m ? `　<b>${s.fx.m}</b>` : ''}</p>` },
  xy: (me, i) => { const k = me === 1 ? 89 - i : i; return [20 + k % 9 * 40, 20 + Math.floor(k / 9) * 40]; },
  mount(s, me) { slide(s, i => this.xy(me, i)); },
  view(s, me, ui) {
    const my = !s.over && s.turn === me, sd = xside(me), P = i => this.xy(me, i), L = my ? XQ.legal([...s.b], sd, s.hs) : [], f = (ui.sel || []).find(i => my && s.b[i] * sd > 0), T = L.filter(m => m[0] === f).map(m => m[1]), kg = s.ck ? s.b.indexOf(xside(s.turn)) : -1;
    const lines = range(10, r => `M20 ${20 + r * 40}H340`).join('') + range(9, c => c % 8 ? `M${20 + c * 40} 20V180M${20 + c * 40} 220V380` : `M${20 + c * 40} 20V380`).join('') + 'M140 20L220 100M220 20L140 100M140 300L220 380M220 300L140 380';
    return `${head(s, me, s.ck ? '你被將軍了，快解圍！' : f === undefined ? '選一顆棋' : '點亮起的位置', s.ck ? '解圍' : '走棋')}<svg class="map brd wood" viewBox="0 0 360 400"><path class="grid1" d="${lines}"/><text class="river" x="100" y="208">楚河</text><text class="river" x="260" y="208">漢界</text>
    ${s.mv ? mark(P(s.mv.f), 7, 'from') : ''}${s.b.map((v, i) => v ? `<g class="chs ${xc(v)} ${i === f ? 'pickd' : ''} ${i === kg ? 'warned' : ''} ${s.mv?.t === i ? 'last' : ''}" ${s.mv?.t === i ? 'data-t="mv"' : ''} style="${at(P(i))}" ${my && v * sd > 0 ? loc({ sel: i, max: 1 }) : ''}><circle r="18.5"/><circle class="in" r="15"/><text y="7.5">${xn(v)}</text></g>` : '').join('')}
    ${T.map(t => `<g class="goto ${s.b[t] ? 'eat' : ''}" style="${at(P(t))}" ${act({ f, t })}><circle class="tapc" r="20"/><circle class="dot" r="${s.b[t] ? 19 : 8}"/></g>`).join('')}</svg>${foot(s, me, ui)}`;
  },
});

// ==================== 暗棋 ====================
const BV = [0, 60, 30, 18, 12, 8, 20, 4];
const near = i => { const r = i >> 3, c = i & 7, L = []; if (r) L.push(i - 8); if (r < 3) L.push(i + 8); if (c) L.push(i - 1); if (c < 7) L.push(i + 1); return L; };
/** 能不能吃：k 吃 t（炮另外處理） */
export const outranks = (k, t) => k === 7 ? t === 1 || t === 7 : k !== 6 && k <= t && !(k === 1 && t === 7);
export function darkMoves(b, up, sg) {
  const L = [];
  for (let i = 0; i < 32; i++) {
    if (!up[i] || b[i] * sg <= 0) continue; const k = Math.abs(b[i]);
    for (const j of near(i)) if (!b[j]) L.push([i, j]); else if (up[j] && b[j] * sg < 0 && outranks(k, Math.abs(b[j]))) L.push([i, j]);
    if (k === 6) for (const d of [-8, 8, -1, 1]) { let n = 0; for (let a = i, j = i + d; near(a).includes(j); a = j, j += d) if (b[j]) { if (n++) { if (up[j] && b[j] * sg < 0) L.push([i, j]); break; } } }
  }
  return L;
}
const banqi = duel({
  id: 'banqi', name: '暗棋', ch: '暗', color: 3, mins: 10, cat: 'trad',
  rules: ['32 顆棋蓋著打散。輪流翻一顆棋，或移動自己翻開的棋一格。先翻的人翻到什麼顏色，就是那一方。', '大小：帥（將）＞仕＞相＞俥＞傌＞炮＞兵。可以吃相鄰、同級或較小的棋。', '兵（卒）可以吃帥（將），帥（將）不能吃兵（卒）。', '炮要隔剛好一顆棋跳過去吃，距離不限，任何大小都能吃，蓋著的棋也能當跳板；炮不能吃相鄰的棋。', '吃光對方，或讓對方無棋可動就獲勝。連續 50 步沒翻棋也沒吃子，算和局。'],
  init: () => ({ n: 2, b: shuffle([1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 7, 7, 7].flatMap(x => [x, -x])), up: range(32, () => 0), col: [0, 0], turn: 0, no: 0, idle: 0, dead: [], mv: null, log: [] }),
  turn: s => [s.turn],
  act(s, p, { u, f, t }) {
    if (u !== undefined) {
      if (!Number.isInteger(u) || !s.b[u] || s.up[u]) return false; s.up[u] = 1; const v = s.b[u]; if (!s.col[p]) { s.col[p] = Math.sign(v); s.col[1 - p] = -s.col[p]; }
      s.idle = 0; s.mv = { k: key(), f: u, t: u }; s.fx = { p, v }; say(s, `{${p}} 翻出${v > 0 ? '紅' : '黑'}${xn(v)}${s.no ? '' : `，當${v > 0 ? '紅' : '黑'}方`}`);
    } else {
      if (!darkMoves(s.b, s.up, s.col[p]).some(m => m[0] === f && m[1] === t)) return false; const v = s.b[f], x = s.b[t];
      s.b[t] = v; s.b[f] = 0; s.up[t] = 1; s.up[f] = 0; s.mv = { k: key(), f, t }; s.fx = { p, v, x, go: 1 }; if (x) { s.dead.push(x); s.idle = 0; } else s.idle++; say(s, `{${p}} ${xn(v)}${x ? '吃' + xn(x) : '走一格'}`);
    }
    const q = 1 - p; s.turn = q; if (s.col[q] && !s.b.some(v => v * s.col[q] > 0)) return end(s, p, '吃光對方的棋', '棋被吃光');
    if (!s.b.some((v, i) => v && !s.up[i]) && !darkMoves(s.b, s.up, s.col[q]).length) return end(s, p, '對手無棋可動', '無棋可動'); if (s.idle >= 50) end(s, -1, '50 步沒有翻棋或吃子');
  },
  bot(s, p) {
    const sg = s.col[p], hid = range(32).filter(i => s.b[i] && !s.up[i]); if (!sg) return { u: pick(hid) };
    const V = v => BV[Math.abs(v)], risk = (b, up) => { let m = 0; for (const [, t] of darkMoves(b, up, -sg)) if (b[t]) m = Math.max(m, V(b[t])); return m; }, now = risk(s.b, s.up); let best = hid.length ? { u: pick(hid) } : null, bv = hid.length ? -now * .9 + 1.5 : -1e9;
    for (const [f, t] of darkMoves(s.b, s.up, sg)) { const b = [...s.b], up = [...s.up], x = b[t]; b[t] = b[f]; b[f] = 0; up[t] = 1; up[f] = 0; const hit = darkMoves(b, up, sg).filter(m => b[m[1]]); let v = (x ? V(x) + 2 : 0) - risk(b, up) * .9 + Math.max(0, ...hit.map(m => V(b[m[1]]))) * .12 + Math.random(); if (!x) { const d = Math.min(9, ...range(32).filter(j => up[j] && b[j] * sg < 0 && outranks(Math.abs(b[t]), Math.abs(b[j]))).map(j => Math.abs((j >> 3) - (t >> 3)) + Math.abs((j & 7) - (t & 7)))); v -= d * .35; } if (v > bv) { bv = v; best = { f, t }; } }
    return best;
  },
  fx: s => s.fx && { p: s.fx.p, big: !!s.fx.x, h: s.fx.x ? versus(`{${s.fx.p}}`, chip(xn(s.fx.v), xc(s.fx.v)), '吃', `{${1 - s.fx.p}}`, chip(xn(s.fx.x), xc(s.fx.x) + ' lost')) : `<div class="fxone"><small>{${s.fx.p}}</small>${chip(xn(s.fx.v), xc(s.fx.v))}<b>${s.fx.go ? '走一格' : '翻棋'}</b></div>` },
  xy: i => [22.5 + (i & 7) * 45, 22.5 + (i >> 3) * 45], mount(s) { if (s.mv && s.mv.f !== s.mv.t) slide(s, this.xy); },
  view(s, me, ui) {
    const my = !s.over && s.turn === me, sg = s.col[me] || 0, f = (ui.sel || []).find(i => my && s.up[i] && s.b[i] * sg > 0), T = f === undefined ? [] : darkMoves(s.b, s.up, sg).filter(m => m[0] === f).map(m => m[1]), row = g => s.dead.filter(v => v * g > 0).sort((a, b) => Math.abs(a) - Math.abs(b)).map(v => chip(xn(v), xc(v) + ' tiny')).join('') || '<small>還沒有</small>';
    return `${head(s, me, f === undefined ? sg ? '翻一顆棋，或選自己的棋' : '翻一顆棋決定顏色' : '點亮起的位置', '翻棋或走棋')}<svg class="map brd wood" viewBox="0 0 360 180"><path class="grid1" d="${range(5, r => `M1 ${r * 45 + (r === 4 ? -1 : r ? 0 : 1)}H359`).join('')}${range(9, c => `M${c * 45 + (c === 8 ? -1 : c ? 0 : 1)} 1V179`).join('')}"/>
    ${s.mv && s.mv.f !== s.mv.t ? mark(this.xy(s.mv.f), 7, 'from') : ''}${s.b.map((v, i) => v ? `<g class="chs ${s.up[i] ? xc(v) : 'hid'} ${i === f ? 'pickd' : ''} ${s.mv?.t === i ? 'last' : ''}" ${s.mv?.t === i ? 'data-t="mv"' : ''} style="${at(this.xy(i))}" ${!my ? '' : !s.up[i] ? act({ u: i }) : v * sg > 0 ? loc({ sel: i, max: 1 }) : ''}><circle r="20"/><circle class="in" r="16"/>${s.up[i] ? `<text y="8">${xn(v)}</text>` : ''}</g>` : '').join('')}
    ${T.map(t => `<g class="goto ${s.b[t] ? 'eat' : ''}" style="${at(this.xy(t))}" ${act({ f, t })}><circle class="tapc" r="22"/><circle class="dot" r="${s.b[t] ? 20.5 : 9}"/></g>`).join('')}</svg>
    <div class="lots"><div class="lot"><small>紅方損失</small><span class="row">${row(1)}</span></div><div class="lot"><small>黑方損失</small><span class="row">${row(-1)}</span></div></div>${foot(s, me, ui)}`;
  },
});

// ---------- 黑白子棋盤（五子棋、圍棋、黑白棋）：1 黑 2 白
const BW = ['黑', '白'], SC = ['　', '黑子', '白子'];
const stone = (v, xy, r, c = '', t = '') => `<g class="stn ${v === 1 ? 'k' : 'w'} ${c}" style="${at(xy)}" ${t}><circle r="${r}"/></g>`;
const place = i => n => `直 ${i % n + 1}・橫 ${Math.floor(i / n) + 1}`;
const stoneFx = (s, txt) => s.fx && { p: s.fx.p, big: !!s.fx.x, h: s.fx.x ? versus(`{${s.fx.p}}`, chip('', s.fx.p ? 'w' : 'k'), txt, `{${1 - s.fx.p}}`, `<b class="num">${s.fx.x}</b>`) + `<p>${s.fx.at}</p>` : `<div class="fxone"><small>{${s.fx.p}}</small>${s.fx.pass ? '' : chip('', s.fx.p ? 'w' : 'k')}<b>${s.fx.at}</b></div>` };
/** 交叉點棋盤：先點位置，再按確認，避免手指點錯 */
function crossBoard(s, N, me, ui, { ok, stars, extra = '' }) {
  const g = 360 / N, P = i => [(i % N + .5) * g, (Math.floor(i / N) + .5) * g], my = !s.over && s.turn === me, c = (ui.sel || []).find(i => my && !s.b[i] && ok(i));
  return [c, `<svg class="map brd wood" viewBox="0 0 360 360"><path class="grid1" d="${range(N, i => `M${g / 2} ${(i + .5) * g}H${360 - g / 2}M${(i + .5) * g} ${g / 2}V${360 - g / 2}`).join('')}"/>${stars.map(i => mark(P(i), 3, 'star')).join('')}
  ${s.b.map((v, i) => v ? stone(v, P(i), g * .46, `${i === s.mv?.t ? 'last' : ''} ${s.line?.includes(i) ? 'won' : ''}`) : '').join('')}${extra}${c === undefined ? '' : stone(me + 1, P(c), g * .46, 'ghost')}
  ${my ? s.b.map((v, i) => v ? '' : `<rect class="tapc" x="${P(i)[0] - g / 2}" y="${P(i)[1] - g / 2}" width="${g}" height="${g}" ${loc({ sel: i, max: 1 })}/>`).join('') : ''}</svg>`];
}
const DR = [[0, 1], [1, 0], [1, 1], [1, -1]];

// ==================== 五子棋 ====================
const GN = 13, gi = (r, c) => r < 0 || c < 0 || r >= GN || c >= GN ? -1 : r * GN + c;
const runOf = (b, i, [y, x], v) => { const L = [i], r = Math.floor(i / GN), c = i % GN, op = []; for (const d of [1, -1]) { let k = 1, j; while ((j = gi(r + y * k * d, c + x * k * d)) >= 0 && b[j] === v) { L.push(j); k++; } op.push(j >= 0 && !b[j]); } return [L, op.filter(x => x).length]; };
const gomoku = duel({
  id: 'gomoku', name: '五子棋', ch: '五', color: 4, mins: 6, cat: 'trad',
  rules: ['黑子先下，輪流在空的交叉點放一顆棋。', '橫、直、斜任一方向，最先連成五顆以上的人獲勝。', '手機版用 13×13 棋盤，沒有禁手限制。', '先點位置，再按「下這裡」確認。棋盤下滿算和局。'],
  init: () => ({ n: 2, b: Array(GN * GN).fill(0), turn: 0, no: 0, mv: null, log: [] }), turn: s => [s.turn],
  act(s, p, { i }) {
    if (!Number.isInteger(i) || s.b[i] !== 0) return false; s.b[i] = p + 1; s.mv = { t: i }; const w = DR.map(d => runOf(s.b, i, d, p + 1)[0]).find(l => l.length >= 5), m = Math.max(...DR.map(d => { const [l, o] = runOf(s.b, i, d, p + 1); return o === 2 && l.length === 3 ? 3 : l.length === 4 && o ? 4 : 0; }));
    const T = w ? '連成五子！' : m === 4 ? '四子連線！' : m === 3 ? '活三！' : ''; s.fx = { p, at: place(i)(GN) + (T ? '　' + T : '') }; say(s, `{${p}} 下在${s.fx.at}`); s.turn = 1 - p; if (w) { s.line = w; end(s, p, '五子連線'); } else if (s.b.every(x => x)) end(s, -1, '棋盤下滿');
  },
  bot(s, p) {
    if (!s.no) return { i: 84 }; let best = -1, bv = -1; const W = (l, o) => l >= 5 ? 1e6 : l === 4 ? (o === 2 ? 5e4 : o ? 6e3 : 0) : l === 3 ? (o === 2 ? 5e3 : o ? 300 : 0) : l === 2 ? (o === 2 ? 250 : o ? 30 : 0) : o;
    s.b.forEach((v, i) => { if (v) return; const r = Math.floor(i / GN), c = i % GN; if (!range(25).some(k => s.b[gi(r + Math.floor(k / 5) - 2, c + k % 5 - 2)] > 0)) return; let t = Math.random() * 20 - Math.hypot(r - 6, c - 6); for (const d of DR) { const [a, o] = runOf(s.b, i, d, p + 1), [e, q] = runOf(s.b, i, d, 2 - p); t += W(a.length, o) * 1.15 + W(e.length, q); } if (t > bv || best < 0) { bv = t; best = i; } });
    return { i: best };
  },
  fx: s => stoneFx(s, ''),
  view(s, me, ui) { const [c, h] = crossBoard(s, GN, me, ui, { ok: () => true, stars: [42, 48, 84, 120, 126] }); return `${head(s, me, `你是${BW[me]}子，${c === undefined ? '點一個交叉點' : '確認後就下這裡'}`, '下棋')}${h}${foot(s, me, ui, me < 0 ? '' : B('下這裡', { i: c }, { dis: c === undefined, cls: 'grow' }))}`; },
});

// ==================== 圍棋 ====================
const WN = 9, KOMI = 5.5, wn = i => { const r = Math.floor(i / WN), c = i % WN, L = []; if (r) L.push(i - WN); if (r < WN - 1) L.push(i + WN); if (c) L.push(i - 1); if (c < WN - 1) L.push(i + 1); return L; }, WNB = range(81, wn);
const group = (b, i) => { const v = b[i], G = new Set([i]), lib = new Set(), q = [i]; for (const x of q) for (const y of WNB[x]) if (!b[y]) lib.add(y); else if (b[y] === v && !G.has(y)) { G.add(y); q.push(y); } return [[...G], lib]; };
export function goPlay(b, i, v, ko) { // 回傳 [新棋盤, 提掉的子]；不合法回傳 null
  if (b[i] !== 0 || i === ko) return null; b = [...b]; b[i] = v; const x = []; for (const j of WNB[i]) if (b[j] === 3 - v) { const [g, l] = group(b, j); if (!l.size) for (const k of g) { b[k] = 0; x.push(k); } } return group(b, i)[1].size ? [b, x] : null;
}
export function goArea(b) { const own = [...b], seen = new Set(); b.forEach((v, i) => { if (v || seen.has(i)) return; const q = [i], e = new Set(); seen.add(i); for (const x of q) for (const y of WNB[x]) if (b[y]) e.add(b[y]); else if (!seen.has(y)) { seen.add(y); q.push(y); } const o = e.size === 1 ? [...e][0] : 0; q.forEach(x => own[x] = o); }); return own; }
const weiqi = duel({
  id: 'weiqi', name: '圍棋', ch: '圍', color: 2, mins: 12, cat: 'trad',
  rules: ['9×9 小棋盤，黑子先下。輪流在交叉點放一顆棋，也可以「虛手」不下。', '一塊棋的上下左右都被對方堵住，就會整塊被提走。', '不能下在自己馬上會被提走的地方；剛被提一子的位置，下一手不能立刻提回去（打劫）。', '雙方接連虛手就結束。棋盤上的子加上圍住的空地，較多者獲勝，白方加 5.5 目。', '計分時，留在棋盤上的棋都算活棋，要吃的死子請先提掉。'],
  init: () => ({ n: 2, b: Array(81).fill(0), turn: 0, no: 0, ko: -1, ps: 0, cap: [0, 0], mv: null, log: [] }), turn: s => [s.turn],
  act(s, p, { i, pass }) {
    if (pass) { s.ps++; s.ko = -1; s.mv = null; s.fx = { p, pass: 1, at: '虛手，不下' }; say(s, `{${p}} 虛手`); }
    else { const r = Number.isInteger(i) ? goPlay(s.b, i, p + 1, s.ko) : null; if (!r) return false; const [b, x] = r, [g, l] = group(b, i); s.b = b; s.ko = x.length === 1 && g.length === 1 && l.size === 1 ? x[0] : -1; s.cap[p] += x.length; s.ps = 0; s.mv = { t: i }; s.fx = { p, x: x.length, at: place(i)(WN) }; say(s, `{${p}} 下在${s.fx.at}${x.length ? `，提 ${x.length} 子` : ''}`); }
    s.turn = 1 - p; if (s.ps >= 2 || s.no >= 180) { const o = goArea(s.b), A = [1, 2].map(v => o.filter(x => x === v).length), T = [A[0], A[1] + KOMI], w = T[0] > T[1] ? 0 : 1; s.own = o; end(s, w, ''); s.over.score = T; s.over.txt = T.map((x, k) => k ? `${x} 目（含貼 5.5）` : `${x} 目`); }
  },
  bot(s, p) {
    const v = p + 1, own = goArea(s.b), full = s.no > 8; let best = null, bv = full ? .4 : -99;
    for (let i = 0; i < 81; i++) {
      const r = goPlay(s.b, i, v, s.ko); if (!r) continue; const [b, x] = r, [g, l] = group(b, i), nb = WNB[i], y = Math.floor(i / 9), c = i % 9; if (full && nb.every(j => s.b[j] === v)) continue; let t = x.length * 9 + Math.random() * 1.6;
      if (l.size === 1) t -= g.length * 8; else if (l.size === 2) t -= 1; for (const j of new Set(nb)) { if (s.b[j] === v) { const [h, q] = group(s.b, j); if (q.size === 1 && l.size > 1) t += h.length * 8; else if (q.size === 2 && l.size > 2) t += 2; } else if (b[j] === 3 - v) { const [h, q] = group(b, j); t += q.size === 1 ? 2 + h.length * 2 : q.size === 2 ? 1.5 : .8; } }
      if (full && own[i] === v && !x.length) t -= 6; if (full && own[i] === 3 - v) t -= 3; const e = Math.min(y, c, 8 - y, 8 - c); t += [-2, .3, 1.6, 1.4, 1.2][e] * (s.no < 30 ? 1 : .4); let far = 9; s.b.forEach((z, j) => { if (z) far = Math.min(far, Math.abs(Math.floor(j / 9) - y) + Math.abs(j % 9 - c)); }); t += far === 1 ? .2 : far <= 3 ? 1.2 : .6; if (t > bv) { bv = t; best = { i }; }
    }
    return best || { pass: 1 };
  },
  fx: s => stoneFx(s, '提'),
  view(s, me, ui) {
    const [c, h] = crossBoard(s, WN, me, ui, { ok: i => goPlay(s.b, i, me + 1, s.ko), stars: [20, 24, 40, 56, 60], extra: s.own ? s.own.map((v, i) => v && !s.b[i] ? `<rect class="${v === 1 ? 'k' : 'w'} terr" x="${(i % 9 + .5) * 40 - 6}" y="${(Math.floor(i / 9) + .5) * 40 - 6}" width="12" height="12"/>` : '').join('') : '' }), bad = c === undefined && ui.sel?.length;
    return `${head(s, me, bad ? '這裡不能下，換一個位置' : s.ps ? '對手虛手了，你也虛手就結束' : `你是${BW[me]}子，${c === undefined ? '點一個交叉點' : '確認後就下這裡'}`, '下棋')}${h}${foot(s, me, ui, me < 0 ? '' : B('虛手', { pass: 1 }, { dis: s.turn !== me, cls: 'sm ghost' }) + B('下這裡', { i: c }, { dis: c === undefined, cls: 'grow' }))}`;
  },
});

// ==================== 黑白棋 ====================
const D8 = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];
export const flips = (b, i, v) => { if (b[i] !== 0) return []; const out = [], r = i >> 3, c = i & 7; for (const [y, x] of D8) { const L = []; let R = r + y, C = c + x; while (R >= 0 && R < 8 && C >= 0 && C < 8 && b[R * 8 + C] === 3 - v) { L.push(R * 8 + C); R += y; C += x; } if (L.length && R >= 0 && R < 8 && C >= 0 && C < 8 && b[R * 8 + C] === v) out.push(...L); } return out; };
const canPut = (b, v) => range(64).filter(i => flips(b, i, v).length);
const OW = [90, -25, 10, 6, -25, -45, 1, 1, 10, 1, 3, 2, 6, 1, 2, 1], ow = i => { const r = i >> 3, c = i & 7, y = Math.min(r, 7 - r), x = Math.min(c, 7 - c); return OW[y * 4 + x]; };
const othello = duel({
  id: 'othello', name: '黑白棋', ch: '翻', color: 1, mins: 6, cat: 'trad',
  rules: ['黑子先下。新下的棋要能和自己的另一顆棋，在直線或斜線上夾住對方的棋。', '被夾住的棋全部翻成自己的顏色。', '沒有地方可以下時自動跳過；雙方都不能下就結束。', '棋子較多的人獲勝。四個角落不會被翻，很重要。'],
  init: () => { const b = Array(64).fill(0); b[27] = b[36] = 2; b[28] = b[35] = 1; return { n: 2, b, turn: 0, no: 0, mv: null, log: [] }; }, turn: s => [s.turn],
  act(s, p, { i }) {
    const F = Number.isInteger(i) && i >= 0 && i < 64 ? flips(s.b, i, p + 1) : []; if (!F.length) return false; [i, ...F].forEach(j => s.b[j] = p + 1); s.mv = { t: i, F }; s.fx = { p, x: F.length, at: place(i)(8) }; say(s, `{${p}} 下在${s.fx.at}，翻 ${F.length} 子`);
    s.turn = 1 - p; if (!canPut(s.b, 2 - p).length) { if (canPut(s.b, p + 1).length) { s.turn = p; say(s, `{${1 - p}} 沒地方下，跳過`); s.fx.at += '，對手跳過'; } else { const n = [1, 2].map(v => s.b.filter(x => x === v).length); end(s, n[0] === n[1] ? -1 : n[0] > n[1] ? 0 : 1, ''); s.over.score = n; s.over.unit = '子'; delete s.over.txt; } }
  },
  bot(s, p) { let best = null, bv = -1e9; for (const i of canPut(s.b, p + 1)) { const b = [...s.b], F = flips(b, i, p + 1); [i, ...F].forEach(j => b[j] = p + 1); const o = canPut(b, 2 - p), v = ow(i) + (s.no > 48 ? F.length * 6 : -F.length) - o.length * 4 - (o.length ? Math.max(...o.map(ow)) * .8 : -40) + Math.random() * 5; if (v > bv) { bv = v; best = i; } } return { i: best }; },
  fx: s => stoneFx(s, '翻'),
  view(s, me, ui) {
    const my = !s.over && s.turn === me, L = my ? canPut(s.b, me + 1) : [], P = i => [(i & 7) * 45 + 22.5, (i >> 3) * 45 + 22.5];
    return `${head(s, me, `你是${BW[me]}子，點有圓點的格子`, '下棋')}<svg class="map brd felt" viewBox="0 0 360 360"><path class="grid1" d="${range(9, i => { const k = i === 8 ? 359 : i ? i * 45 : 1; return `M0 ${k}H360M${k} 0V360`; }).join('')}"/>${s.b.map((v, i) => v ? stone(v, P(i), 19, `${s.mv?.t === i ? 'last' : ''} ${s.mv?.F?.includes(i) ? 'turned' : ''}`) : '').join('')}${L.map(i => `<g class="goto" style="${at(P(i))}" ${act({ i })}><rect class="tapc" x="-22" y="-22" width="44" height="44"/><circle class="dot" r="7"/></g>`).join('')}</svg>${foot(s, me, ui)}`;
  },
});

// ==================== 鬥獸棋 ====================
// 63 格（7×9）；正數是座位 0（下方）、負數是座位 1（上方）；1 鼠 … 8 象
const JN = '　鼠貓狗狼豹虎獅象', JE = ['', '🐭', '🐱', '🐶', '🐺', '🐆', '🐯', '🦁', '🐘'], JV = [0, 35, 20, 30, 40, 50, 80, 90, 70];
const jr = i => Math.floor(i / 7), jc = i => i % 7, wet = i => jr(i) >= 3 && jr(i) <= 5 && [1, 2, 4, 5].includes(jc(i)), DEN = { 1: 59, [-1]: 3 }, TRAP = { 1: [58, 60, 52], [-1]: [2, 4, 10] };
export const JG = {
  val: v => JV[Math.abs(v)], win: (b, f, t) => t === DEN[-Math.sign(b[f])],
  gen(b, sd) {
    const L = [];
    for (let i = 0; i < 63; i++) {
      if (b[i] * sd <= 0) continue; const k = Math.abs(b[i]);
      for (const [y, x] of ORT) {
        let r = jr(i) + y, c = jc(i) + x; if (r < 0 || r > 8 || c < 0 || c > 6) continue; let t = r * 7 + c; if (t === DEN[sd]) continue;
        if (wet(t) && k !== 1) { if (k !== 6 && k !== 7) continue; let rat = false; while (wet(t)) { if (b[t]) rat = true; r += y; c += x; t = r * 7 + c; } if (rat) continue; }
        const v = b[t]; if (!v) { L.push([i, t]); continue; } if (v * sd > 0) continue; const e = Math.abs(v);
        if (k === 1 && wet(i) !== wet(t)) continue; if (wet(t) && k !== 1) continue; if (TRAP[sd].includes(t) || (k === 1 && e === 8) || (k >= e && !(k === 8 && e === 1))) L.push([i, t]);
      }
    }
    return L;
  },
  legal(b, sd) { return this.gen(b, sd); },
  ev(b) { let v = 0; for (let i = 0; i < 63; i++) if (b[i]) { const sd = Math.sign(b[i]), d = Math.abs(jr(i) - jr(DEN[-sd])) + Math.abs(jc(i) - 3); v += sd * (JV[Math.abs(b[i])] + (12 - d) * 1.2 + (d <= 2 ? 6 : 0)); } return v; },
};
const jungle = duel({
  id: 'jungle', name: '鬥獸棋', ch: '獸', color: 2, mins: 8, cat: 'trad',
  rules: ['輪流移動一隻動物，每次上下左右走一格。走進對方的獸穴，或吃光對方就獲勝。', '大小：象＞獅＞虎＞豹＞狼＞狗＞貓＞鼠，大的吃同級或較小的；鼠可以吃象，象不能吃鼠。', '只有鼠能下水。水裡的鼠和岸上的動物不能互吃。', '獅和虎可以直線跳過河，但河中有鼠擋著就不能跳。', '踏進對方獸穴旁的陷阱時，任何動物都能吃牠。不能走進自己的獸穴。', '同樣局面出現三次，或 30 回合沒吃子，算和局。'],
  init: () => { const b = Array(63).fill(0); for (const [i, v] of [[0, 7], [6, 6], [8, 3], [12, 2], [14, 1], [16, 5], [18, 4], [20, 8]]) { b[i] = -v; b[62 - i] = v; } return { n: 2, b, turn: 0, no: 0, idle: 0, hs: [], dead: [], mv: null, log: [] }; }, turn: s => [s.turn],
  act(s, p, { f, t }) {
    const sd = xside(p); if (!JG.gen(s.b, sd).some(m => m[0] === f && m[1] === t)) return false; const v = s.b[f], x = s.b[t], jump = Math.abs(jr(f) - jr(t)) + Math.abs(jc(f) - jc(t)) > 1, home = JG.win(s.b, f, t), trap = TRAP[sd].includes(t);
    s.b[t] = v; s.b[f] = 0; s.mv = { k: key(), f, t }; if (x) { s.dead.push(x); s.idle = 0; s.hs = []; } else s.idle++; const m = home ? '攻進獸穴！' : jump ? '跳過河' : x && trap ? '掉進陷阱' : wet(t) && !wet(f) ? '下水' : TRAP[-sd].includes(t) ? '踏進陷阱' : '走一格'; s.fx = { p, v, x, m };
    say(s, `{${p}} 的${JN[Math.abs(v)]}${m === '走一格' && x ? '' : x && trap ? '' : m}${x ? `吃掉${JN[Math.abs(x)]}` : ''}`); s.turn = 1 - p; s.hs.push(hashOf(s.b, -sd));
    if (home) end(s, p, '攻進獸穴', '獸穴失守'); else if (!s.b.some(z => z * sd < 0)) end(s, p, '吃光對方', '動物被吃光'); else if (!JG.gen(s.b, -sd).length) end(s, p, '對手無路可走', '無路可走'); else if (s.idle >= 60) end(s, -1, '30 回合沒有吃子'); else if (s.hs.filter(h => h === s.hs.at(-1)).length >= 3) end(s, -1, '同樣局面出現三次');
  },
  bot(s, p) { const m = think(JG, [...s.b], xside(p), AI.deep, s.hs); return { f: m[0], t: m[1] }; },
  fx: s => { const x = s.fx, P = (v, c = '') => `<i class="pc beast s${v > 0 ? 0 : 1} ${c}">${JE[Math.abs(v)]}</i>`; return x && { p: x.p, big: !!x.x || x.m === '攻進獸穴！', h: x.x ? versus(`{${x.p}}`, P(x.v), '吃', `{${1 - x.p}}`, P(x.x, 'lost')) + `<p>${JN[Math.abs(x.v)]}吃${JN[Math.abs(x.x)]}${x.m === '走一格' ? '' : '・' + x.m}</p>` : `<div class="fxone"><small>{${x.p}}</small>${P(x.v)}<b>${JN[Math.abs(x.v)]}${x.m}</b></div>` }; },
  xy: (me, i) => { const k = me === 1 ? 62 - i : i; return [25 + jc(k) * 50, 23 + jr(k) * 46]; }, mount(s, me) { slide(s, i => this.xy(me, i)); },
  view(s, me, ui) {
    const my = !s.over && s.turn === me, sd = xside(me), P = i => this.xy(me, i), f = (ui.sel || []).find(i => my && s.b[i] * sd > 0), T = f === undefined ? [] : JG.gen(s.b, sd).filter(m => m[0] === f).map(m => m[1]);
    return `${head(s, me, f === undefined ? '選一隻動物' : '點亮起的位置', '走棋')}<svg class="map brd grass" viewBox="0 0 350 414">${range(63, i => { const [x, y] = P(i), trap = [...TRAP[1], ...TRAP[-1]].includes(i), den = i === 3 || i === 59; return `<rect class="${wet(i) ? 'water' : trap ? 'trap' : den ? 'den' : ''}" x="${x - 24}" y="${y - 22}" width="48" height="44" rx="5"/>${trap || den ? `<text class="lbl" x="${x}" y="${y + 5}">${den ? '獸穴' : '陷阱'}</text>` : ''}`; }).join('')}
    ${s.mv ? mark(P(s.mv.f), 7, 'from') : ''}${s.b.map((v, i) => v ? `<g class="ani s${v > 0 ? 0 : 1} ${i === f ? 'pickd' : ''} ${s.mv?.t === i ? 'last' : ''}" ${s.mv?.t === i ? 'data-t="mv"' : ''} style="${at(P(i))}" ${my && v * sd > 0 ? loc({ sel: i, max: 1 }) : ''}><rect x="-22" y="-20" width="44" height="40" rx="11"/><text class="em" x="-6" y="8">${JE[Math.abs(v)]}</text><text x="12" y="13">${JN[Math.abs(v)]}</text></g>` : '').join('')}
    ${T.map(t => `<g class="goto ${s.b[t] ? 'eat' : ''}" style="${at(P(t))}" ${act({ f, t })}><rect class="tapc" x="-25" y="-23" width="50" height="46"/><circle class="dot" r="${s.b[t] ? 21 : 9}"/></g>`).join('')}</svg>${foot(s, me, ui)}`;
  },
});

// ==================== 跳棋 ====================
const STAR = []; for (let z = -6; z <= 6; z++) for (let x = -6; x <= 6; x++) { const y = -x - z; if ((x <= 3 && y <= 3 && z <= 3) || (x >= -3 && y >= -3 && z >= -3)) if (Math.abs(y) <= 6) STAR.push([x, y, z]); }
const SI = new Map(STAR.map((c, i) => [c.join(), i])), H6 = [[1, -1, 0], [-1, 1, 0], [1, 0, -1], [-1, 0, 1], [0, 1, -1], [0, -1, 1]], hop = (i, d, k) => SI.get([0, 1, 2].map(a => STAR[i][a] + d[a] * k).join());
// 六個角：[軸, 方向]
const ARM = { S: [2, 1], N: [2, -1], E: [0, 1], W: [0, -1], P: [1, 1], Q: [1, -1] }, OPP = { S: 'N', N: 'S', E: 'W', W: 'E', P: 'Q', Q: 'P' }, SEAT = { 2: ['S', 'N'], 3: ['S', 'E', 'P'], 4: ['S', 'W', 'N', 'E'] };
const camp = k => range(STAR.length).filter(i => STAR[i][ARM[k][0]] * ARM[k][1] > 3), CAMP = Object.fromEntries(Object.keys(ARM).map(k => [k, camp(k)]));
const togo = (k, i) => 6 - STAR[i][ARM[k][0]] * ARM[k][1];
export function hops(b, f, home) { // 可以到的位置 → 路徑
  const R = new Map(), goal = OPP[home], stop = i => !Object.keys(CAMP).some(k => k !== home && k !== goal && CAMP[k].includes(i)); for (const d of H6) { const t = hop(f, d, 1); if (t !== undefined && b[t] < 0) R.set(t, [f, t]); }
  const seen = new Map([[f, [f]]]), q = [f]; for (const i of q) for (const d of H6) { const m = hop(i, d, 1), t = hop(i, d, 2); if (t === undefined || m === f || b[m] < 0 || (b[t] >= 0 && t !== f) || seen.has(t)) continue; seen.set(t, [...seen.get(i), t]); q.push(t); if (!R.has(t)) R.set(t, seen.get(t)); }
  R.delete(f); for (const t of R.keys()) if (!stop(t)) R.delete(t); return R;
}
const checkers = {
  id: 'checkers', name: '跳棋', ch: '跳', color: 4, min: 2, max: 4, mins: 9, tag: '棋類', cat: 'trad', final: true,
  rules: ['每人 6 顆棋，從自己的角落走到正對面的角落，最先全部到達的人獲勝。', '每次移動一顆棋：走到相鄰的空格，或跳過旁邊一顆棋到它後面的空格。', '跳躍可以連續，跳過誰的棋都可以，不會吃子。', '不能停在別人的角落，但可以經過。', '終點有別人的棋佔著時，把其餘空格填滿，而且自己至少有 4 顆到達也算完成。', '走滿 60 回合還沒分出勝負，就比誰離終點近。'],
  init: n => { const b = STAR.map(() => -1); SEAT[n].forEach((k, p) => CAMP[k].forEach(i => b[i] = p)); return { n, b, turn: rnd(n), no: 0, mv: null, log: [] }; }, turn: s => [s.turn], uiKey: s => s.no,
  in: (s, p) => CAMP[OPP[SEAT[s.n][p]]].filter(i => s.b[i] === p).length, left: (s, p) => sum(s.b.map((x, i) => x === p ? Math.max(0, togo(OPP[SEAT[s.n][p]], i)) : 0)) - 4 * 1,
  act(s, p, { f, t }) {
    if (!Number.isInteger(f) || s.b[f] !== p) return false; const home = SEAT[s.n][p], w = hops(s.b, f, home).get(t); if (!w) return false; s.b[f] = -1; s.b[t] = p; s.mv = { k: key(), f, t, w }; s.no++;
    const goal = CAMP[OPP[home]], got = this.in(s, p), jump = hop(f, H6.find(d => hop(f, d, 1) === t) || [9, 9, 9], 1) !== t, k = w.length - 1; s.fx = { p, k: jump ? k : 0, got }; say(s, `{${p}} ${jump ? `連跳 ${k} 次` : '走一格'}，${got}／6 到達`);
    const won = got === 6 || (got >= 4 && goal.every(i => s.b[i] >= 0)); if (won || s.no >= 60 * s.n) { finishBy(s, range(s.n, i => won && i === p ? 999 : -this.left(s, i)), range(s.n, i => this.in(s, i)), '顆到達'); return; }
    for (let i = 1; i <= s.n; i++) { const q = (p + i) % s.n; if (s.b.some((x, j) => x === q && hops(s.b, j, SEAT[s.n][q]).size)) { s.turn = q; return; } say(s, `{${q}} 沒有路可走，跳過`); } s.turn = p;
  },
  bot(s, p) { // 看自己接下來兩步，讓全部棋子離終點空位的總距離最小
    const home = SEAT[s.n][p], g = OPP[home], b = [...s.b], hx = (i, j) => Math.max(...STAR[i].map((v, k) => Math.abs(v - STAR[j][k])));
    const cost = () => { const fr = CAMP[g].filter(i => b[i] !== p); let v = 0; for (let i = 0; i < b.length; i++) if (b[i] === p) v += CAMP[g].includes(i) ? togo(g, i) * .35 : 3 + (Math.min(...fr.map(j => hx(i, j))) + togo(g, i) * .2) ** 1.25; return v; };
    const moves = () => b.flatMap((x, f) => x === p ? [...hops(b, f, home).keys()].map(t => [f, t]) : []), go = (f, t) => { b[f] = -1; b[t] = p; }; let best = null, bv = 1e9;
    for (const [f, t] of moves()) { go(f, t); let v = cost(), w = v; for (const [x, y] of moves()) { go(x, y); w = Math.min(w, cost()); go(y, x); } go(t, f); v = v * .5 + w + Math.random() * .4; if (v < bv) { bv = v; best = { f, t }; } } return best;
  },
  fx: s => s.fx && { p: s.fx.p, big: false, h: `<div class="fxone"><small>{${s.fx.p}}</small><i class="pc ball s${s.fx.p}"></i><b>${s.fx.k ? `連跳 ${s.fx.k} 次` : '走一格'}</b></div><p>${s.fx.got}／6 顆到達</p>` },
  xy: (s, me, i) => { const [x, y, z] = STAR[i], g = me >= 0 && SEAT[s.n][me] === 'N' ? -1 : 1; return [180 + g * (x - y) / 2 * 36, 206 + g * z * 31.2]; }, mount(s, me) { slide(s, i => this.xy(s, me, i)); },
  view(s, me, ui) {
    const my = !s.over && s.turn === me, P = i => this.xy(s, me, i), f = (ui.sel || []).find(i => my && s.b[i] === me), T = f === undefined ? [] : [...hops(s.b, f, SEAT[s.n][me]).keys()], own = {}; SEAT[s.n].forEach((k, p) => CAMP[OPP[k]].forEach(i => own[i] = p));
    return `${head(s, me, f === undefined ? '選一顆自己的棋' : '點亮起的位置', '走棋')}<svg class="map brd star6" viewBox="0 0 360 412">${STAR.map((_, i) => `<circle class="hole ${own[i] !== undefined ? 's' + own[i] + ' goal' : ''}" cx="${P(i)[0]}" cy="${P(i)[1]}" r="13"/>`).join('')}${s.mv ? `<polyline class="trail" points="${s.mv.w.map(i => P(i).join()).join(' ')}"/>` : ''}
    ${s.b.map((p, i) => p < 0 ? '' : `<g class="ball2 s${p} ${i === f ? 'pickd' : ''} ${s.mv?.t === i ? 'last' : ''}" ${s.mv?.t === i ? 'data-t="mv"' : ''} style="${at(P(i))}" ${my && p === me ? loc({ sel: i, max: 1 }) : ''}><circle class="tapc" r="17"/><circle class="bd" r="13.5"/><circle class="sh" cx="-4" cy="-4" r="4"/></g>`).join('')}${T.map(t => `<g class="goto" style="${at(P(t))}" ${act({ f, t })}><circle class="tapc" r="17"/><circle class="dot" r="8"/></g>`).join('')}</svg><p class="note lite2">${me >= 0 && !s.over ? '走到顏色和你相同的圓圈' : '彩色圓圈是同色棋子的終點'}</p>`;
  },
};

export default [xiangqi, banqi, gomoku, weiqi, othello, jungle, checkers];
