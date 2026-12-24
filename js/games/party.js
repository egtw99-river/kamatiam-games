import { rnd, pick, range, shuffle, sum, say, next, finish, finishBy, B, U, act, loc, bar, hint, pic } from './lib.js';

const LINES = [...range(5, r => range(5, c => r * 5 + c)), ...range(5, c => range(5, r => r * 5 + c)), [0, 6, 12, 18, 24], [4, 8, 12, 16, 20]];
const pad = (ui, max) => `<div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0].map(k => `<button class="btn ghost" ${loc({ pad: k, max })}>${k}</button>`).join('')}`;

// ==================== 賓果 ====================
const bingo = {
  id: 'bingo', name: '賓果連線', ch: '賓', color: 0, min: 2, max: 4, mins: 4, tag: '懷舊',
  rules: ['每人有一張 5×5 的賓果盤，填著 1–25。開始前可以重排到滿意為止。', '輪流喊一個數字，大家同時劃掉。', '橫、直、斜連成一線算一條，最先連滿 5 條的人獲勝，可以同時達成。'],
  init: n => ({ n, b: range(n, () => shuffle(range(25, i => i + 1))), rdy: range(n, () => false), hit: [], turn: rnd(n), par: 1, log: [] }),
  lines: (s, p) => LINES.filter(l => l.every(i => s.hit.includes(s.b[p][i]))).length,
  turn: s => s.rdy.every(x => x) ? [s.turn] : range(s.n).filter(i => !s.rdy[i]),
  act(s, p, a) {
    if (!s.rdy.every(x => x)) { if (a.mix) shuffle(s.b[p]); else if (a.rdy) { s.rdy[p] = true; if (s.rdy.every(x => x)) s.par = 0; } else return false; return; }
    if (!(a.x >= 1 && a.x <= 25) || s.hit.includes(a.x)) return false; s.hit.push(a.x); say(s, `{${p}} 喊 ${a.x}`);
    const L = range(s.n, i => this.lines(s, i)); if (L.some(x => x >= 5)) return finish(s, L.map(x => Math.min(x, 5)), '條線'); s.turn = (p + 1) % s.n;
  },
  bot(s, p) { if (!s.rdy[p]) return { rdy: 1 }; const v = i => sum(LINES.filter(l => l.includes(i)).map(l => 3 ** l.filter(j => s.hit.includes(s.b[p][j])).length)); return { x: s.b[p][range(25).filter(i => !s.hit.includes(s.b[p][i])).sort((a, b) => v(b) - v(a))[0]] }; },
  view(s, me) {
    const go = s.rdy.every(x => x), my = go && s.turn === me, b = s.b[Math.max(me, 0)], on = LINES.filter(l => l.every(i => s.hit.includes(b[i]))).flat(), last = s.hit.at(-1);
    return `${go ? `<div class="replay"><small>${last ? '剛喊的是' : '準備喊第一個數字'}</small><b class="big">${last || ''}</b></div>` : ''}<div class="bingo">${b.map((x, i) => `<button class="${s.hit.includes(x) ? 'hit' : ''} ${on.includes(i) ? 'line' : ''} ${x === last ? 'last' : ''}" ${my && !s.hit.includes(x) ? act({ x }) : 'disabled'}>${x}</button>`).join('')}</div>
    ${hint(!go ? (me >= 0 && s.rdy[me] ? '等其他人排好…' : '不喜歡這個排法就重排') : my ? '輪到你喊，點一個數字' : `等 {${s.turn}} 喊數字`)}${go || me < 0 ? '' : bar(B('重排', { mix: 1 }, { dis: s.rdy[me], cls: 'ghost' }) + B('就用這張', { rdy: 1 }, { dis: s.rdy[me] }))}`;
  },
};

// ==================== 終極密碼 ====================
const bomb = {
  id: 'bomb', name: '終極密碼', ch: '爆', color: 0, min: 2, max: 4, mins: 2, tag: '派對',
  rules: ['炸彈藏在 1–100 之間的某個數字。', '輪流猜一個範圍內的數字，沒猜中就縮小範圍。', '猜中炸彈的人失去一條命，沒命就出局，最後存活者獲勝。', '兩人局每人 2 條命，三、四人局 1 條。'],
  init(n) { const s = { n, life: range(n, () => n === 2 ? 2 : 1), out: range(n, () => 0), k: 0, turn: rnd(n), log: [], round: 0 }; this.arm(s); return s; },
  arm(s) { s.x = 1 + rnd(100); s.lo = 0; s.hi = 101; s.boom = null; s.round++; },
  turn: s => s.boom ? [] : [s.turn],
  act(s, p, { v }) {
    if (!Number.isInteger(v) || v <= s.lo || v >= s.hi) return false;
    if (v === s.x) { s.life[p]--; s.boom = { p, v }; say(s, `{${p}} 猜 ${v}，爆炸！`); if (!s.life[p]) s.out[p] = ++s.k; s.wait = 3200; return; }
    if (v < s.x) s.lo = v; else s.hi = v; say(s, `{${p}} 猜 ${v}`); s.turn = next(s, p, i => s.life[i]);
  },
  tick(s) { if (s.life.filter(x => x).length === 1) return finishBy(s, s.life.map((x, i) => x ? 99 : s.out[i]), s.life, '條命'); s.turn = next(s, s.boom.p, i => s.life[i]); this.arm(s); },
  bot: s => ({ v: Math.random() < .5 ? s.lo + 1 : s.lo + 1 + rnd(s.hi - s.lo - 1) }),
  uiKey: s => s.round + '/' + s.lo + '/' + s.hi,
  view(s, me, ui) {
    const my = !s.boom && s.turn === me, v = +(ui.v || 0), ok = v > s.lo && v < s.hi;
    return `<div class="table bomb ${s.boom ? 'boom' : ''}">${s.boom ? `${pic('bomb/boom')}<div class="big2">${s.boom.v}</div><h3>{${s.boom.p}} 踩到炸彈！</h3>` : `<small>安全範圍</small><div class="big2">${s.lo + 1}<span>～</span>${s.hi - 1}</div><div class="gauge"><i style="left:${s.lo}%;right:${101 - s.hi}%"></i></div>`}</div>
    ${s.boom ? '' : hint(my ? '猜一個範圍內的數字' : `等 {${s.turn}} 猜數字`)}
    ${my ? pad(ui, 3) + B(ui.v ? `猜 ${v}` : '猜', { v }, { dis: !ok }) + '</div>' : ''}`;
  },
};

// ==================== 幾A幾B ====================
export const ab = (x, g) => { let A = 0, b = 0; for (let i = 0; i < 4; i++) if (g[i] === x[i]) A++; else if (x.includes(g[i])) b++; return [A, b]; };
let ALL; const all = () => ALL ||= range(10000, i => String(i).padStart(4, '0')).filter(x => new Set(x).size === 4);
const code = {
  id: 'code', name: '幾A幾B', ch: '碼', color: 2, min: 2, max: 4, mins: 5, tag: '推理',
  rules: ['大家一起破解同一組四位數密碼，四個數字都不重複，0 可以在開頭。', '每回合同時送出猜測，然後公開所有人的結果，別人的線索也能用。', 'A＝數字和位置都對，B＝數字對但位置不對。', '最先猜中的人獲勝；同一回合猜中算平手。最多 10 回合，沒猜中就比最接近的一次。'],
  init: n => ({ n, x: pick(all()), g: [], pk: range(n, () => null), par: 1, log: [] }),
  turn: s => range(s.n).filter(i => s.pk[i] === null),
  act(s, p, { v }) {
    if (!/^\d{4}$/.test(v) || new Set(v).size !== 4) return false; s.pk[p] = v; if (s.pk.some(x => x === null)) return;
    s.g.push(s.pk.map(g => [g, ...ab(s.x, g)])); s.pk = s.pk.map(() => null);
    if (s.g.at(-1).some(x => x[1] === 4) || s.g.length >= 10) { say(s, `密碼是 ${s.x}`); finish(s, range(s.n, i => Math.max(...s.g.map(r => r[i][1] * 10 + r[i][2]))), '', false); s.over.txt = s.over.score.map(x => `最佳 ${Math.floor(x / 10)}A${x % 10}B`); }
  },
  bot(s) { const c = all().filter(x => s.g.every(r => r.every(([g, A, b]) => { const y = ab(x, g); return y[0] === A && y[1] === b; }))); return { v: Math.random() < .3 ? pick(all()) : pick(c) }; },
  uiKey: s => s.g.length,
  view(s, me, ui) {
    const v = ui.v || '', my = me >= 0 && s.pk[me] === null, ok = v.length === 4 && new Set(v).size === 4;
    return `<table class="sheet codes"><tr><th></th>${range(s.n).map(i => `<th>{${i}}</th>`).join('')}</tr>${s.g.map((r, i) => `<tr><th>${i + 1}</th>${r.map(x => `<td>${x[0]}<small class="${x[1] === 4 ? 'win' : ''}">${x[1]}A${x[2]}B</small></td>`).join('')}</tr>`).join('') || `<tr><td colspan="${s.n + 1}">還沒有線索，先猜一組吧</td></tr>`}</table>
    ${me < 0 ? '' : my ? `<div class="slots">${range(4, i => `<b>${v[i] ?? ''}</b>`).join('')}</div>${v.length === 4 && !ok ? hint('四個數字不能重複') : hint(`第 ${s.g.length + 1}／10 回合`)}${pad(ui, 4) + B('送出', { v }, { dis: !ok })}</div>` : hint(`你猜 ${s.pk[me]}，等其他人送出…`)}`;
  },
};

// ==================== 反應快手 ====================
const HUE = ['紅', '黃', '綠', '藍'];
const task = k => k === 'go' ? { k, d: 1500 + rnd(3000) } : k === 'find' ? (() => { const g = shuffle(range(25, i => i + 1)); return { k, g, x: pick(g), d: 700 }; })() : k === 'ink' ? (() => { const w = rnd(4); return { k, w, x: (w + 1 + rnd(3)) % 4, d: 700 }; })() : (() => { const f = shuffle(['🐶', '🐱', '🐭', '🐰']), c = shuffle([3, 4, 5, 7]); return { k: 'most', o: f, x: c.indexOf(7), g: shuffle(f.flatMap((e, i) => Array(c[i]).fill(e))), d: 700 }; })();
const TN = { go: '變綠就按', find: '找出數字', ink: '字的顏色', most: '哪個最多' }, TD = { go: '畫面變綠的瞬間按下去，太早按罰 2 秒', find: '在方陣中點出指定的數字', ink: '看「顏色」，不要看字的意思', most: '點出數量最多的動物' };
const reflex = {
  id: 'reflex', name: '反應快手', ch: '快', color: 1, min: 2, max: 4, mins: 2, tag: '派對',
  rules: ['五個小關卡，大家同時作答：變綠就按、找數字、看顏色、數動物。', '時間在各自的手機上計算，網路快慢不影響公平。', '答錯或太早按罰 2 秒，可以繼續作答。每關上限 9 秒。', '五關總時間最短的人獲勝。'],
  init: n => ({ n, r: 0, T: shuffle(['go', 'find', 'ink', 'most', pick(['find', 'ink', 'go'])]).map(task), t: range(n, () => []), par: 1, log: [] }),
  turn: s => s.wait ? [] : range(s.n).filter(i => s.t[i].length === s.r),
  act(s, p, { ms }) {
    if (!(ms > 0)) return false; s.t[p].push(Math.min(9000, Math.round(ms))); if (this.turn(s).length) return; const f = s.t.map(x => x[s.r]), m = Math.min(...f); say(s, `第 ${s.r + 1} 關 {${f.indexOf(m)}} 最快：${(m / 1000).toFixed(2)} 秒`); s.wait = 3000;
  },
  tick(s) { if (++s.r >= 5) { finish(s, s.t.map(sum), '秒', true); s.over.txt = s.over.score.map(x => (x / 1000).toFixed(2) + ' 秒'); } },
  bot: () => ({ ms: 900 + rnd(1800) }),
  uiKey: s => s.r, keep: true,
  /** 只在本機執行：計時與作答 */
  mount(s, me, ui, api) {
    if (me < 0 || s.wait || s.t[me].length > s.r || ui.ph) return;
    ui.ph = 'ready'; ui.pen = 0; api.later(2200, () => { ui.ph = 'hold'; api.redraw(); api.later(s.T[s.r].d, () => { ui.ph = 'live'; api.redraw(); ui.t0 = performance.now(); api.later(9000, () => { if (ui.ph === 'live') { ui.ph = 'sent'; api.act({ ms: 9000 }); } }); }); });
  },
  local(s, me, ui, v, api) {
    const T = s.T[s.r]; if (T.k === 'go' && ui.ph === 'hold') { ui.pen += 2000; ui.msg = '太早了！+2 秒'; return api.redraw(); }
    if (ui.ph !== 'live') return; if (T.k !== 'go' && v !== T.x) { ui.pen += 2000; ui.msg = '不對！+2 秒'; return api.redraw(); }
    ui.ph = 'sent'; api.act({ ms: performance.now() - ui.t0 + ui.pen });
  },
  view(s, me, ui) {
    const T = s.T[s.r], done = me < 0 || s.wait || s.t[me].length > s.r, tap = v => loc({ tap: v });
    if (done) return `<div class="table"><h3>第 ${s.r + 1}／5 關・${TN[T.k]}</h3>${range(s.n).map(i => `<div class="lot"><small>{${i}}</small><b>${s.t[i].length > s.r ? (s.t[i][s.r] / 1000).toFixed(2) + ' 秒' : '…'}</b></div>`).join('')}</div>${hint(s.wait ? (s.r < 4 ? '準備下一關' : '結算中') : '等其他人…')}`;
    const head = `<h3 class="mid">第 ${s.r + 1}／5 關・${TN[T.k]}</h3>${hint(ui.msg || TD[T.k])}`;
    if (T.k === 'go' && ui.ph !== 'ready') return head + `<button class="signal ${ui.ph === 'live' ? 'go' : ''}" ${tap(1)}>${ui.ph === 'live' ? '按！' : '等…'}</button>`;
    if (ui.ph !== 'live') return head + `<div class="signal idle">${ui.ph === 'hold' ? '來了' : '預備'}</div>`;
    if (T.k === 'find') return head + `<div class="big2">${T.x}</div><div class="bingo">${T.g.map(x => `<button ${tap(x)}>${x}</button>`).join('')}</div>`;
    if (T.k === 'ink') return head + `<div class="ink t${T.x}">${HUE[T.w]}</div><div class="opts four">${HUE.map((x, i) => `<button class="uc c${i}" ${tap(i)}><b>${x}</b></button>`).join('')}</div>`;
    return head + `<div class="crowd">${T.g.map(x => `<span>${x}</span>`).join('')}</div><div class="opts four">${T.o.map((x, i) => `<button class="btn ghost face" ${tap(i)}>${x}</button>`).join('')}</div>`;
  },
};

export default [bingo, bomb, code, reflex];
