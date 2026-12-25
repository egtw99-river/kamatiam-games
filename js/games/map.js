// 地圖骰子遊戲：山路蛇梯、飛行棋、環島置產、骰子攻城
import { rnd, pick, range, shuffle, sum, say, next, finish, finishBy, B, act, loc, die, bar, hint } from './lib.js';

/** 棋子沿路徑滑動。畫面重繪時會從原本的進度接續，不會重頭播放。 */
let run = null;
const glide = (key, sel, frames) => {
  if (!frames || frames.length < 2 || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  if (run?.key !== key) run = { key, at: performance.now() };
  const el = document.querySelector(sel), dur = Math.min(1100, 170 * (frames.length - 1)), t = performance.now() - run.at;
  if (!el || t >= dur || el.dataset.g === String(key)) return; el.dataset.g = key; el.animate(frames, { duration: dur }).currentTime = t;
};
const at = ([x, y]) => `transform:translate(${x}px,${y}px)`, key = () => 1 + rnd(1e9);
const status = (h, d = []) => `<div class="stat">${hint(h)}${d.map(v => die(v, { cls: 'sm' })).join('')}</div>`;
const token = (p, xy, r, id, cls = '') => `<g class="tok s${p} ${cls}" data-t="${id}" style="${at(xy)}"><circle r="${r}"/><text y="${r * .38}" style="font-size:${r * 1.1}px">{a${p}}</text></g>`;

// ==================== 山路蛇梯 ====================
const TOP = 49, LADDER = { 4: 18, 8: 22, 24: 38, 28: 42 }, SNAKE = { 20: 6, 26: 13, 41: 27, 45: 31, 47: 35 };
const spot = c => { const r = Math.floor((c - 1) / 7), k = (c - 1) % 7; return [(r % 2 ? 6 - k : k) * 52 + 26, (6 - r) * 52 + 26]; };
const climb = {
  id: 'climb', name: '山路蛇梯', ch: '梯', color: 2, min: 2, max: 4, mins: 5, tag: '地圖骰子',
  rules: ['每次擲兩顆骰子，選其中一顆的點數前進。', '停在梯子底部就爬上去，停在蛇頭就滑下來。', '停在別人的格子上，對方退後 3 格（起點除外）。', '兩顆點數相同，走完可以再擲一次。', '最先走到或超過 49 格山頂的人獲勝。'],
  init: n => ({ n, pos: range(n, () => 1), d: null, turn: rnd(n), log: [], mv: null }),
  turn: s => [s.turn],
  goal2(c) { const t = Math.min(TOP, c); return LADDER[t] || SNAKE[t] || t; },
  act(s, p, a) {
    if (a.roll) { if (s.d) return false; s.d = [1 + rnd(6), 1 + rnd(6)]; return; }
    if (!s.d || !(a.k === 0 || a.k === 1)) return false;
    const v = s.d[a.k], from = s.pos[p], step = Math.min(TOP, from + v), to = this.goal2(step), twin = s.d[0] === s.d[1];
    s.mv = { k: key(), p, w: [...range(step - from + 1, i => from + i), ...(to !== step ? [to] : [])] }; s.pos[p] = to; s.d = null;
    say(s, `{${p}} 走 ${v} 步${to > step ? `，爬梯子到 ${to}` : to < step ? `，被蛇帶回 ${to}` : `到 ${to}`}`);
    if (to === TOP) return finish(s, s.pos, '格');
    if (to > 1) range(s.n).forEach(q => { if (q !== p && s.pos[q] === to) { s.pos[q] = Math.max(1, to - 3); say(s, `{${p}} 把 {${q}} 撞退到 ${s.pos[q]}`); } });
    if (!twin) s.turn = (p + 1) % s.n;
  },
  bot(s, p) { if (!s.d) return { roll: 1 }; const w = s.d.map(v => { const t = this.goal2(s.pos[p] + v); return t + (t > 1 && s.pos.some((x, q) => q !== p && x === t) ? 3 : 0); }); return { k: w[1] > w[0] ? 1 : 0 }; },
  xy(s, p, c) { const [x, y] = spot(c), g = range(s.n).filter(q => s.pos[q] === s.pos[p]); if (g.length < 2) return [x, y]; const i = g.indexOf(p); return [x + (i % 2 ? 11 : -11), y + (g.length < 3 ? 0 : i < 2 ? -10 : 10)]; },
  mount(s) { if (s.mv) glide(s.mv.k, `[data-t="c${s.mv.p}"]`, s.mv.w.map(c => { const [x, y] = this.xy(s, s.mv.p, c); return { transform: `translate(${x}px,${y}px)` }; })); },
  view(s, me) {
    const my = s.turn === me, opt = s.d ? s.d.map(v => Math.min(TOP, s.pos[s.turn] + v)) : [];
    const ladder = (a, b) => { const [x1, y1] = spot(a), [x2, y2] = spot(b), L = Math.hypot(x2 - x1, y2 - y1), n = Math.round(L / 15); return `<g class="ladder" transform="translate(${x1} ${y1}) rotate(${Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI})"><path d="M0 -7H${L}M0 7H${L}${range(n, i => `M${(i + .5) * L / n} -7v14`).join('')}"/></g>`; };
    const snake = (a, b) => { const [x1, y1] = spot(a), [x2, y2] = spot(b), dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = -dy / L * 22, ny = dx / L * 22, q = t => [x1 + dx * t, y1 + dy * t], [ax, ay] = q(.25), [mx, my] = q(.5); return `<g class="snake"><path d="M${x1} ${y1}Q${ax + nx} ${ay + ny} ${mx} ${my}T${x2} ${y2}"/><circle cx="${x1}" cy="${y1}" r="10"/><circle class="eye" cx="${x1 - 4}" cy="${y1 - 2}" r="2.6"/><circle class="eye" cx="${x1 + 4}" cy="${y1 - 2}" r="2.6"/></g>`; };
    return `${status(my ? s.d ? '選一顆骰子前進' : '輪到你擲骰子' : `等 {${s.turn}} ${s.d ? '選骰子' : '擲骰子'}`, s.d || [])}<svg class="map" viewBox="0 0 364 364">${range(TOP, i => { const [x, y] = spot(i + 1); return `<rect class="${(i + 1) === TOP ? 'top' : i % 2 ? 'odd' : ''} ${opt.includes(i + 1) ? 'aim' : ''}" x="${x - 25}" y="${y - 25}" width="50" height="50" rx="7"/><text class="no" x="${x - 21}" y="${y - 12}">${i + 1}</text>`; }).join('')}<text class="peak" x="${spot(TOP)[0]}" y="${spot(TOP)[1] + 8}">山頂</text>
    ${Object.entries(LADDER).map(([a, b]) => ladder(+a, b)).join('')}${Object.entries(SNAKE).map(([a, b]) => snake(+a, b)).join('')}${s.pos.map((c, p) => token(p, this.xy(s, p, c), 14, 'c' + p)).join('')}</svg>
    ${me < 0 ? '' : bar(my && s.d ? (s.d[0] === s.d[1] ? [0] : [0, 1]).map(k => { const c = opt[k], t = this.goal2(c); return B(`走 ${s.d[k]}${t > c ? `・爬到 ${t}` : t < c ? `・滑到 ${t}` : `・到 ${t}`}`, { k }, { cls: t < c ? 'ghost' : '' }); }).join('') : B('擲兩顆骰子', { roll: 1 }, { dis: !my }))}`;
  },
};

// ==================== 飛行棋 ====================
// 進度 -1 停機坪、0–39 外圈、40–43 回家跑道、44 到家
const HOME = 44, SIDE = n => n === 2 ? [0, 2] : range(n), TINT = [0, 2, 1, 3], CELL = 33, mid = v => (v + .5) * CELL;
const ring = i => i < 10 ? [i, 0] : i < 20 ? [10, i - 10] : i < 30 ? [30 - i, 10] : [0, 40 - i];
const lane = (k, j) => [[5, j], [10 - j, 5], [5, 10 - j], [j, 5]][k];
const PAD = [[7.5, 2.5], [7.5, 7.5], [2.5, 7.5], [2.5, 2.5]];
const abs = (k, r) => (10 * k + 6 + r) % 40;
const plane = {
  id: 'plane', name: '飛行棋', ch: '飛', color: 1, min: 2, max: 4, mins: 9, tag: '地圖骰子',
  rules: ['每人兩架飛機，一架已在起點，另一架要擲到 5 或 6 才能起飛。', '停在自己顏色的格子，再往前跳 4 格。', '停在別人的飛機上，就把它撞回停機坪。', '擲到 6 可以再擲一次。只有一種走法時會自動走。', '繞一圈後進入自己顏色的跑道，超過終點也算到家。兩架都先到家的人獲勝。'],
  init: n => ({ n, pc: range(n, () => [0, -1]), d: 0, turn: rnd(n), log: [], mv: null }),
  turn: s => s.wait ? [] : [s.turn],
  tint(s, a) { return SIDE(s.n).indexOf(TINT.indexOf([0, 1, 2, 3][a % 4])); },
  opts(s, p) { const x = s.pc[p], o = [0, 1].filter(j => x[j] < 0 ? s.d >= 5 : x[j] < HOME); return o.length === 2 && x[0] === x[1] ? [0] : o; },
  act(s, p, a) {
    if (a.roll) { if (s.d) return false; s.d = 1 + rnd(6); const o = this.opts(s, p); if (!o.length) { s.none = 1; s.wait = 1300; say(s, `{${p}} 擲出 ${s.d}，沒有飛機能動`); } else if (o.length === 1) s.wait = 800; return; }
    if (!s.d || !this.opts(s, p).includes(a.j)) return false; this.fly(s, p, a.j);
  },
  tick(s) { if (s.none) { delete s.none; return this.pass(s); } this.fly(s, s.turn, this.opts(s, s.turn)[0]); },
  pass(s) { const again = s.d === 6; s.last = s.d; s.d = 0; if (!again) s.turn = (s.turn + 1) % s.n; },
  dest(s, p, j) { const r = s.pc[p][j]; if (r < 0) return [0]; const t = Math.min(HOME, r + s.d); return t + 4 < 40 && this.tint(s, abs(SIDE(s.n)[p], t)) === p ? [t, t + 4] : [t]; },
  hit(s, p, t) { const k = SIDE(s.n), o = []; if (t < 40) range(s.n).forEach(q => { if (q !== p) [0, 1].forEach(j => { const r = s.pc[q][j]; if (r >= 0 && r < 40 && abs(k[q], r) === abs(k[p], t)) o.push([q, j]); }); }); return o; },
  fly(s, p, j) {
    const r = s.pc[p][j], w = this.dest(s, p, j), t = w.at(-1), bump = this.hit(s, p, t); s.pc[p][j] = t;
    s.mv = { k: key(), p, j, w: r < 0 ? [-1, 0] : [...range(w[0] - r + 1, i => r + i), ...w.slice(1)] }; bump.forEach(([q, i]) => s.pc[q][i] = -1);
    say(s, r < 0 ? `{${p}} 擲出 ${s.d}，起飛！` : `{${p}} 飛 ${s.d} 格${w[1] ? '，同色再跳 4 格' : ''}${t === HOME ? '，到家！' : ''}`);
    if (bump.length) say(s, `{${p}} 把 ${[...new Set(bump.map(x => x[0]))].map(q => `{${q}}`).join('、')} 的飛機撞回停機坪`);
    if (s.pc[p].every(x => x === HOME)) return finish(s, s.pc.map(x => sum(x.map(y => Math.max(0, y)))), '格'); this.pass(s);
  },
  bot(s, p) { if (!s.d) return { roll: 1 }; const v = j => { const t = this.dest(s, p, j).at(-1); return this.hit(s, p, t).length * 30 + (t === HOME ? 25 : 0) + (s.pc[p][j] < 0 ? 12 : 0) + t - s.pc[p][j] + Math.random(); }; return { j: this.opts(s, p).sort((x, y) => v(y) - v(x))[0] }; },
  xy(s, p, j, r) { const k = SIDE(s.n)[p]; if (r < 0) return [mid(PAD[k][0] + (j ? .75 : -.75)), mid(PAD[k][1])]; const [x, y] = r < 40 ? ring(abs(k, r)) : r < HOME ? lane(k, r - 39) : lane(k, 4.75), o = s.pc[p][0] === s.pc[p][1] && r < HOME ? (j ? 4 : -4) : 0; return [mid(x) + o, mid(y)]; },
  mount(s) { const m = s.mv; if (m) glide(m.k, `[data-t="f${m.p}${m.j}"]`, m.w.map(r => { const [x, y] = this.xy(s, m.p, m.j, r); return { transform: `translate(${x}px,${y}px)` }; })); },
  view(s, me) {
    const my = !s.wait && s.turn === me, k = SIDE(s.n), can = my && s.d ? this.opts(s, me) : [], box = ([x, y], o, c = '') => `<rect class="${o >= 0 ? 's' + o + ' own' : ''} ${c}" x="${x * CELL + 1.5}" y="${y * CELL + 1.5}" width="30" height="30" rx="7"/>`;
    return `${status(s.wait ? s.none ? '沒有飛機能動，換人' : `{${s.turn}} 擲出 ${s.d}` : my ? s.d ? '點一架發亮的飛機' : '輪到你擲骰子' : `等 {${s.turn}} ${s.d ? '選飛機' : '擲骰子'}`, s.d ? [s.d] : [])}<svg class="map" viewBox="0 0 363 363">${range(40, a => box(ring(a), this.tint(s, a))).join('')}${k.map((q, p) => { const [x, y] = ring(abs(q, 0)), [u, v] = PAD[q]; return `${range(4, j => box(lane(q, j + 1), p, 'lane')).join('')}<circle class="s${p} start" cx="${mid(x)}" cy="${mid(y)}" r="11"/><rect class="s${p} pad" x="${mid(u) - 52}" y="${mid(v) - 30}" width="104" height="60" rx="14"/><text class="own2 s${p}" x="${mid(u)}" y="${mid(v) + 47}">{${p}}</text>`; }).join('')}<rect class="top" x="${5 * CELL - 4}" y="${5 * CELL - 4}" width="41" height="41" rx="9"/><text class="peak" x="${mid(5)}" y="${mid(5) + 6}">家</text>
    ${s.pc.flatMap((x, p) => x.map((r, j) => token(p, this.xy(s, p, j, r), r === HOME ? 9 : 14, `f${p}${j}`, p === me && can.includes(j) ? 'can' : ''))).join('')}${can.map(j => { const [x, y] = this.xy(s, me, j, s.pc[me][j]); return `<circle class="tapc" cx="${x}" cy="${y}" r="19" ${act({ j })}/>`; }).join('')}</svg>
    ${me < 0 ? '' : bar(B('擲骰子', { roll: 1 }, { dis: !my || !!s.d }))}`;
  },
};

// ==================== 環島置產 ====================
const LAND = { 1: ['淡水', 4], 2: ['基隆', 4], 4: ['九份', 5], 6: ['宜蘭', 5], 7: ['花蓮', 6], 9: ['台東', 6], 11: ['墾丁', 8], 12: ['高雄', 8], 14: ['台南', 9], 16: ['嘉義', 7], 17: ['台中', 10], 19: ['台北', 12] };
const SPOT = { 0: '起點', 5: '溫泉', 10: '夜市', 15: '塞車' }, TURNS = 12, half = c => Math.ceil(LAND[c][1] / 2);
const sq = c => c < 5 ? [c, 0] : c < 10 ? [5, c - 5] : c < 15 ? [15 - c, 5] : [0, 20 - c];
const estate = {
  id: 'estate', name: '環島置產', ch: '島', color: 0, min: 2, max: 4, mins: 9, tag: '地圖骰子',
  rules: ['每人有 30 元，順位每晚一位多 3 元。擲兩顆骰子順時針環島，經過或停在起點領 5 元。', '停在沒人的地可以買下；停在自己的地可以花半價蓋房，最多 2 間。', '停在別人的地要付過路費：地價一半，每間房再加一半。', '夜市擺攤賺 4 元，塞車停一次，溫泉休息沒事，機會抽一張卡。', '錢不夠時會依原價自動賣地，還是付不出來就破產出局。', '每人 12 回合後，現金加地產總值最高的人獲勝。'],
  init: (n, f = rnd(n)) => ({ n, m: range(n, i => 30 + 3 * ((i - f + n) % n)), pos: range(n, () => 0), own: range(20, () => -1), lv: range(20, () => 0), skip: range(n, () => 0), out: range(n, () => 0), left: range(n, () => TURNS), k: 0, d: null, ask: '', ev: '擲骰子出發', turn: f, log: [], mv: null }),
  turn: s => [s.turn],
  worth: (s, c) => LAND[c][1] + s.lv[c] * half(c), rent: (s, c) => half(c) * (1 + s.lv[c]),
  lands: (s, p) => range(20).filter(c => s.own[c] === p), total(s, p) { return s.m[p] + sum(this.lands(s, p).map(c => this.worth(s, c))); },
  act(s, p, a) {
    if (s.ask) {
      if (a.yes !== 0 && a.yes !== 1) return false; const c = s.pos[p], up = s.ask === 'up', cost = up ? half(c) : LAND[c][1];
      if (a.yes) { s.m[p] -= cost; if (up) s.lv[c]++; else s.own[c] = p; s.ev = `{${p}} 花 ${cost} 元${up ? '在' + LAND[c][0] + '蓋房' : '買下' + LAND[c][0]}`; } else s.ev = `{${p}} 沒有${up ? '蓋房' : '買' + LAND[c][0]}`;
      say(s, s.ev); s.ask = ''; return this.done(s, p);
    }
    if (!a.roll) return false; s.d = [1 + rnd(6), 1 + rnd(6)]; const v = s.d[0] + s.d[1], from = s.pos[p]; s.mv = { k: key(), p, w: range(v + 1, i => (from + i) % 20) }; s.pos[p] = (from + v) % 20;
    s.ev = ''; if (from + v >= 20) { s.m[p] += 5; s.ev = '領起點 5 元。'; } this.land(s, p);
  },
  land(s, p) {
    const c = s.pos[p], L = LAND[c]; let more = false;
    if (L) {
      const o = s.own[c]; if (o < 0) { if (s.m[p] >= L[1]) { s.ask = 'buy'; s.ev += `{${p}} 到了${L[0]}，可以買`; return; } s.ev += `{${p}} 到了${L[0]}，錢不夠買`; }
      else if (o === p) { if (s.lv[c] < 2 && s.m[p] >= half(c)) { s.ask = 'up'; s.ev += `{${p}} 回到自己的${L[0]}`; return; } s.ev += `{${p}} 在自己的${L[0]}休息`; }
      else { const r = this.rent(s, c); s.ev += `{${p}} 到${L[0]}，付 {${o}} ${r} 元`; this.pay(s, p, r, o); }
    } else if (c === 0) s.ev += `{${p}} 停在起點`; else if (c === 5) s.ev += `{${p}} 泡溫泉休息`;
    else if (c === 10) { s.m[p] += 4; s.ev += `{${p}} 夜市擺攤賺 4 元`; } else if (c === 15) { s.skip[p] = 1; s.ev += `{${p}} 塞車，下次停一次`; }
    else more = this.card(s, p); if (s.ask) return; say(s, s.ev); this.done(s, p, more);
  },
  card(s, p) {
    const up = this.lands(s, p).filter(c => s.lv[c] < 2), k = rnd(7), T = `{${p}} 抽到機會：`;
    if (k === 0) { s.m[p] += 6; s.ev += T + '發票中獎，得 6 元'; } else if (k === 1) { s.ev += T + '違規停車，罰 3 元'; this.pay(s, p, 3, -1); }
    else if (k === 2) { s.pos[p] = 0; s.mv.w.push(0); s.m[p] += 5; s.ev += T + '直達起點，領 5 元'; }
    else if (k === 3) { s.ev += T + '生日，每人送 2 元'; range(s.n).forEach(q => { if (q !== p && !s.out[q]) this.pay(s, q, 2, p); }); }
    else if (k === 4 && up.length) { const c = pick(up); s.lv[c]++; s.ev += T + `${LAND[c][0]}免費加蓋一間`; } else if (k === 5) { s.ev += T + '搭上高鐵，再擲一次'; return true; }
    else { s.m[p] += 3; s.ev += T + '打工賺 3 元'; }
  },
  pay(s, p, n, to) {
    s.m[p] -= n; while (s.m[p] < 0) { const c = this.lands(s, p).sort((a, b) => this.worth(s, a) - this.worth(s, b))[0]; if (c === undefined) break; s.m[p] += this.worth(s, c); s.own[c] = -1; s.lv[c] = 0; s.ev += `，賣掉${LAND[c][0]}`; }
    const paid = n + Math.min(0, s.m[p]); if (s.m[p] < 0) { s.m[p] = 0; s.out[p] = ++s.k; s.ev += `，{${p}} 破產了`; } if (to >= 0) s.m[to] += paid;
  },
  done(s, p, more) {
    const live = range(s.n).filter(i => !s.out[i]), end = () => finishBy(s, range(s.n, i => s.out[i] ? s.out[i] - 99 : this.total(s, i)), range(s.n, i => s.out[i] ? 0 : this.total(s, i)), '元身價');
    if (live.length < 2) return end(); if (more && !s.out[p]) return; s.left[p]--;
    for (let q = p; ;) { q = next(s, q, i => !s.out[i] && s.left[i] > 0); if (q < 0) return end(); if (!s.skip[q]) { s.turn = q; return; } s.skip[q] = 0; s.left[q]--; say(s, `{${q}} 還在塞車，停一次`); }
  },
  bot(s, p) { if (!s.ask) return { roll: 1 }; const c = s.pos[p], cost = s.ask === 'up' ? half(c) : LAND[c][1]; return { yes: s.m[p] - cost >= 4 || Math.random() < .25 ? 1 : 0 }; },
  xy(s, p, c) { const [x, y] = sq(c), g = range(s.n).filter(q => !s.out[q] && s.pos[q] === s.pos[p]), i = g.indexOf(p), o = g.length < 2 ? [0, 0] : [i % 2 ? 4 : -4, g.length < 3 ? 0 : i < 2 ? -3 : 3]; return { left: `${(x + .5) / 6 * 100 + o[0]}%`, top: `${(y + .52) / 6 * 100 + o[1]}%` }; },
  mount(s) { if (s.mv && !s.out[s.mv.p]) glide(s.mv.k, `[data-t="e${s.mv.p}"]`, s.mv.w.map(c => this.xy(s, s.mv.p, c))); },
  view(s, me) {
    const my = s.turn === me, c0 = s.pos[s.turn];
    return `<div class="isle">${range(20, c => { const [x, y] = sq(c), L = LAND[c], o = s.own[c]; return `<div class="plot ${L ? o >= 0 ? 's' + o + ' own' : '' : SPOT[c] ? 'corner' : 'luck'} ${s.ask && c === c0 ? 'aim' : ''}" style="grid-area:${y + 1}/${x + 1}"><b>${L ? L[0] : SPOT[c] || '機會'}</b><i>${L ? o < 0 ? L[1] + ' 元' : `付 ${this.rent(s, c)}` : c === 0 ? '領 5 元' : c === 10 ? '賺 4 元' : c === 15 ? '停一次' : c === 5 ? '休息' : '抽卡'}</i>${s.lv[c] ? `<u>${'<s></s>'.repeat(s.lv[c])}</u>` : ''}</div>`; }).join('')}
    <div class="sea"><div class="row">${s.d ? s.d.map(v => die(v, { cls: 'sm' })).join('') : ''}</div><p>${s.ev}</p>${hint(my ? s.ask ? '要' + (s.ask === 'up' ? '蓋房' : '買') + '嗎？' : '輪到你擲骰子' : `等 {${s.turn}} ${s.ask ? '決定' : '擲骰子'}`)}</div>
    ${range(s.n).filter(p => !s.out[p]).map(p => { const q = this.xy(s, p, s.pos[p]); return `<span class="pawn s${p}" data-t="e${p}" style="left:${q.left};top:${q.top}">{a${p}}</span>`; }).join('')}</div>
    ${me < 0 ? '' : s.out[me] ? hint('你破產了，看他們分出勝負') : bar(my && s.ask ? B('不要', { yes: 0 }, { cls: 'ghost' }) + B(s.ask === 'up' ? `蓋房，花 ${half(c0)} 元` : `買下，花 ${LAND[c0][1]} 元`, { yes: 1 }) : B('擲骰子', { roll: 1 }, { dis: !my }))}`;
  },
};

// ==================== 骰子攻城 ====================
const HEX = [3, 4, 5, 4, 3].flatMap((k, r) => range(k, i => [180 + (i - (k - 1) / 2) * 71, 44 + r * 61.5])), NEAR = HEX.map(([x, y]) => range(19).filter(j => { const d = Math.hypot(HEX[j][0] - x, HEX[j][1] - y); return d > 1 && d < 80; })), ROUNDS = 8, FULL = 6;
const HP = range(6, i => { const t = (i * 60 - 90) * Math.PI / 180; return `${(39 * Math.cos(t)).toFixed(1)},${(39 * Math.sin(t)).toFixed(1)}`; }).join(' ');
// 後手多幾顆骰子，抵銷先攻的優勢
const BONUS = { 2: [0, 5], 3: [0, 2, 2], 4: [0, 1, 1, 1] };
const siege = {
  id: 'siege', name: '骰子攻城', ch: '攻', color: 3, min: 2, max: 4, mins: 8, tag: '地圖骰子',
  rules: ['地圖上的數字是那塊地駐守的骰子數，灰色是中立地。後手開局會多幾顆骰子。', '輪到你時，點自己 2 顆以上的地，再點相鄰的敵方或中立地進攻，可以連續攻打。', '雙方把骰子全部擲出比總和。攻方較大就佔領，留 1 顆在原地，其餘搬過去；平手或較小，攻方只剩 1 顆。', '結束回合時，自己相連最大的一片地有幾塊，就隨機補幾顆骰子，每塊地最多 6 顆。', '共 8 回合，地最多的人獲勝；一樣多就比骰子總數。'],
  init(n) {
    const t = n === 2 ? 9 : n === 3 ? 6 : 4, o = shuffle(range(19)), s = { n, own: range(19, () => -1), dc: range(19, () => 2), turn: 0, round: 1, out: range(n, () => 0), k: 0, res: null, log: [] };
    range(n, p => { const L = o.splice(0, t); L.forEach(i => { s.own[i] = p; s.dc[i] = 1; }); this.add(s, p, t + BONUS[n][p]); }); return s;
  },
  turn: s => [s.turn],
  mine: (s, p) => range(19).filter(i => s.own[i] === p), troops: (s, p) => sum(s.dc.filter((_, i) => s.own[i] === p)),
  add(s, p, k) { let g = 0; while (g < k) { const L = this.mine(s, p).filter(i => s.dc[i] < FULL); if (!L.length) break; s.dc[pick(L)]++; g++; } return g; },
  block(s, p) { const L = new Set(this.mine(s, p)); let best = 0; while (L.size) { const q = [[...L][0]]; L.delete(q[0]); for (let i = 0; i < q.length; i++) for (const j of NEAR[q[i]]) if (L.delete(j)) q.push(j); best = Math.max(best, q.length); } return best; },
  act(s, p, a) {
    if (a.end) {
      const g = this.add(s, p, this.block(s, p)); s.res = null; say(s, `{${p}} 補了 ${g} 顆骰子`); const q = next(s, p, i => !s.out[i]); if (q <= p) s.round++; if (s.round > ROUNDS) return this.close(s); s.turn = q; return;
    }
    const { f, t } = a; if (!Number.isInteger(f) || !Number.isInteger(t) || s.own[f] !== p || s.own[t] === p || s.dc[f] < 2 || !NEAR[f]?.includes(t)) return false;
    const A = range(s.dc[f], () => 1 + rnd(6)), D = range(s.dc[t], () => 1 + rnd(6)), o = s.own[t], win = sum(A) > sum(D); s.res = { p, o, f, t, A, D, win };
    if (win) { s.own[t] = p; s.dc[t] = s.dc[f] - 1; } s.dc[f] = 1; say(s, `{${p}} ${sum(A)} 比 ${sum(D)}，${win ? '攻下' : '沒攻下'}${o < 0 ? '中立地' : `{${o}} 的地`}`);
    if (win && o >= 0 && !this.mine(s, o).length) { s.out[o] = ++s.k; say(s, `{${o}} 的地全被攻下，出局`); if (s.out.filter(x => !x).length === 1) this.close(s); }
  },
  close(s) { const L = range(s.n, i => this.mine(s, i).length); finishBy(s, L.map((x, i) => s.out[i] ? s.out[i] - 99 : x + this.troops(s, i) / 1000), L, '塊地'); },
  bot(s, p) { let b = null, v = 0; for (const f of this.mine(s, p)) if (s.dc[f] > 1) for (const t of NEAR[f]) if (s.own[t] !== p) { const w = s.dc[f] - s.dc[t] + (s.dc[f] === FULL ? 1 : 0) + Math.random() * .5; if (w > v + (b ? 0 : .3)) { v = w; b = { f, t }; } } return b || { end: 1 }; },
  view(s, me, ui) {
    const my = s.turn === me, f = my ? ui.sel?.[0] : undefined, ok = f !== undefined && s.own[f] === me && s.dc[f] > 1, r = s.res, who = o => o < 0 ? '中立' : `{${o}}`;
    return `${status(my ? ok ? '點發亮的鄰地進攻' : '點自己 2 顆以上的地' : `{${s.turn}} 進攻中`)}<svg class="map hexes" viewBox="0 0 360 334">${HEX.map(([x, y], i) => { const o = s.own[i], hit = ok && o !== me && NEAR[f].includes(i), sel = my && o === me && s.dc[i] > 1 && NEAR[i].some(j => s.own[j] !== me); return `<g transform="translate(${x} ${y})" class="hex ${o < 0 ? '' : 's' + o} ${ok && i === f ? 'pickd' : hit ? 'hit' : ''} ${r && (i === r.t || i === r.f) ? 'news' : ''} ${ok && !hit && i !== f ? 'far' : ''}" ${hit ? act({ f, t: i }) : sel ? loc({ sel: i, max: 1 }) : ''}><polygon points="${HP}"/><rect x="-16" y="-17" width="32" height="32" rx="8"/><text y="8">${s.dc[i]}</text></g>`; }).join('')}</svg>
    ${r ? `<div class="duel ${r.win ? 'won' : ''}"><span><small>${who(r.p)}</small><b>${sum(r.A)}</b></span><em>${r.win ? '攻下' : '守住'}</em><span><small>${who(r.o)}</small><b>${sum(r.D)}</b></span></div>` : ''}
    ${me < 0 ? '' : s.out[me] ? hint('你出局了，看他們分出勝負') : bar(B(`結束回合，補 ${this.block(s, me)} 顆`, { end: 1 }, { dis: !my }))}`;
  },
};

export default [climb, plane, estate, siege];
