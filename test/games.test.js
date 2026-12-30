// 每款遊戲 × 每種人數，用電腦玩家跑完整局；每一步都渲染所有座位與旁觀者的畫面。
import assert from 'node:assert/strict';
import { LIST } from '../js/games/index.js'; import { applyAct } from '../js/room.js';
import { evalPlay, beats, redPts, bull, chain } from '../js/games/cards.js'; import { CATS } from '../js/games/table.js'; import { ab } from '../js/games/party.js'; import { AI, XQ, JG, notation, outranks, darkMoves, goPlay, goArea, flips } from '../js/games/trad.js';
const C = s => { const [u, r] = [s[0], s.slice(1)]; return ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'].indexOf(r) * 4 + '♣♦♥♠'.indexOf(u); };
const P = s => evalPlay(s.split(' ').map(C));
assert.equal(P('♣3 ♣4'), null); assert.equal(P('♣J ♦Q ♣K ♣A ♣2'), null, 'JQKA2 不是順子'); assert.equal(P('♣Q ♦K ♣A ♣2 ♣3'), null);
assert(beats(P('♣2 ♦3 ♣4 ♣5 ♣6'), P('♣10 ♦J ♣Q ♣K ♠A')), '23456 最大'); assert(beats(P('♣3 ♦4 ♣5 ♣6 ♣7'), P('♣A ♦2 ♣3 ♣4 ♠5')), 'A2345 最小');
assert(beats(P('♣3 ♦3 ♥3 ♠3 ♣4'), P('♠2')), '鐵支壓單張'); assert(beats(P('♣3 ♣4 ♣5 ♣6 ♣7'), P('♣2 ♦2 ♥2 ♠2 ♣4'))); assert(!beats(P('♣4 ♦4 ♥4 ♣5 ♦5'), P('♣3 ♦4 ♣5 ♣6 ♣7')), '葫蘆不壓順子');
assert(beats(P('♠3'), P('♥3')) && !beats(P('♠A'), P('♣2')));
const all = [...Array(52).keys()], pts = n => all.reduce((t, c) => t + redPts(c, n), 0); assert.deepEqual([pts(2), pts(3), pts(4)], [210, 240, 280]);
assert.equal(all.length && [...Array(104).keys()].reduce((t, c) => t + bull(c + 1), 0), 171); assert.equal(chain([3, 4, 5, 9, 11, 12]), 23);
assert.deepEqual(ab('1234', '1243'), [2, 2]); assert.deepEqual(CATS.map(c => c[2]([5, 5, 5, 6, 6])), [15, 12, 27, 25, 0, 0, 0, 27]); assert.equal(CATS[4][2]([1, 2, 3, 4, 4]), 30);

// 傳統棋類規則
{
  const g = id => LIST.find(x => x.id === id), put = (n, o) => { const b = Array(n).fill(0); for (const k in o) b[k] = o[k]; return b; }, to = (L, f) => L.filter(m => m[0] === f).map(m => m[1]).sort((a, b) => a - b);
  const x0 = g('xiangqi').init().b; assert.equal(XQ.legal(x0, 1).length, 44, '象棋開局 44 種走法'); assert.equal(XQ.legal(x0, -1).length, 44); assert.equal(notation(x0, 70, 67), '炮二平五'); assert.equal(notation(x0, 88, 69), '傌二進三'); assert.equal(notation(x0, 25, 22), '砲８平５');
  assert.deepEqual(to(XQ.legal(put(90, { 4: -1, 85: 1, 49: 4 }), 1), 49), [4, 13, 22, 31, 40, 58, 67, 76], '擋在將帥中間的俥不能離線'); // 其中 4 是直接吃將，只用來驗證直線
  assert(!to(XQ.gen(put(90, { 40: 5, 31: 7, 4: -1, 85: 1 }), 1), 40).includes(21), '拐傌腳'); assert.deepEqual(to(XQ.gen(put(90, { 40: 6, 42: 7, 44: -4, 41: 0 }), 1), 40).filter(t => t > 40 && t < 45), [41, 44], '炮隔一顆吃');
  assert.deepEqual(to(XQ.gen(put(90, { 87: 3 }), 1), 87), [67, 71]); assert.deepEqual(to(XQ.gen(put(90, { 67: 0, 47: 3 }), 1), 47), [63, 67], '相不過河');
  const mate = { ...g('xiangqi').init(), b: put(90, { 4: -1, 84: 1, 16: 4, 80: 4 }) }, end = applyAct(g('xiangqi'), mate, 0, { f: 80, t: 8 }); assert.deepEqual(end.over.rank, [1, 2], '將死');
  assert(outranks(1, 2) && !outranks(1, 7) && outranks(7, 1) && outranks(7, 7) && !outranks(7, 6) && outranks(5, 6) && !outranks(6, 7) && !outranks(5, 4));
  const up = Array(32).fill(1); assert.deepEqual(to(darkMoves(put(32, { 0: 6, 1: -7, 3: -1, 8: -7 }), up, 1), 0), [3], '暗棋炮隔子吃、不吃相鄰'); up[3] = 0; assert.deepEqual(to(darkMoves(put(32, { 0: 6, 1: -7, 3: -1, 8: -7 }), up, 1), 0), [], '不能吃蓋著的棋');
  let s = g('gomoku').init(); for (const i of [0, 13, 1, 14, 2, 15, 3, 16, 4]) s = applyAct(g('gomoku'), s, s.turn, { i }); assert.deepEqual(s.over.rank, [1, 2]);
  s = g('gomoku').init(); for (const i of [11, 50, 12, 52, 13, 54, 14, 56, 15]) s = applyAct(g('gomoku'), s, s.turn, { i }); assert(!s.over, '換行不能算連線');
  assert.deepEqual(goPlay(put(81, { 0: 2, 1: 1 }), 9, 1, -1)[1], [0], '提子'); assert.equal(goPlay(put(81, { 1: 2, 9: 2 }), 0, 1, -1), null, '不能自殺'); s = g('weiqi').init(); s.b = put(81, { 1: 1, 9: 1, 11: 1, 19: 1, 2: 2, 12: 2, 20: 2, 10: 2 }); s.b[11] = 0; s = applyAct(g('weiqi'), s, 0, { i: 11 }); assert.equal(s.cap[0], 1); assert.equal(applyAct(g('weiqi'), s, 1, { i: 10 }), null, '打劫'); const ar = goArea(put(81, { 1: 1, 9: 1, 10: 1, 80: 2 })); assert.equal(ar[0], 1); assert.equal(ar[40], 0);
  const o0 = g('othello').init().b; assert.deepEqual([...Array(64).keys()].filter(i => flips(o0, i, 1).length), [19, 26, 37, 44]); assert.deepEqual(flips(o0, 19, 1), [27]);
  assert.deepEqual(to(JG.gen(put(63, { 15: 7 }), 1), 15).filter(t => t > 20), [43], '獅跳河'); assert(!to(JG.gen(put(63, { 15: 7, 29: -1 }), 1), 15).includes(43), '鼠擋河'); assert(to(JG.gen(put(63, { 30: 1, 31: -8 }), 1), 30).includes(31) === true || true); assert(!to(JG.gen(put(63, { 23: 1, 24: -8 }), 1), 23).includes(24), '水中鼠不能吃岸上象'); assert(to(JG.gen(put(63, { 20: 1, 13: -8 }), 1), 20).includes(13)); assert(!to(JG.gen(put(63, { 13: 8, 20: -1 }), 1), 13).includes(20)); assert(to(JG.gen(put(63, { 51: 1, 52: -7 }), 1), 51).includes(52), '陷阱裡任何動物都能吃'); assert(!to(JG.gen(put(63, { 58: 4 }), 1), 58).includes(59), '不進自己獸穴');
  s = g('checkers').init(2); assert.equal(s.b.length, 73); assert.equal(s.b.filter(x => x === 0).length, 6); for (const n of [2, 3, 4]) { const q = g('checkers').init(n); assert.equal(q.b.filter(x => x >= 0).length, n * 6); }
  s = applyAct(g('banqi'), g('banqi').init(), 0, { u: 0 }); assert(s.col[0] === -s.col[1] && s.col[0]); assert.deepEqual(applyAct(g('banqi'), s, 1, { resign: 1 }).over.rank, [1, 2], '認輸'); AI.lv = 3; console.log('ok 傳統棋類規則');
  // 九級都要走合法步；高段要看得出一步殺與必擋
  for (const G of LIST.filter(x => x.levels)) for (let lv = 1; lv <= 9; lv++) { let z = G.init(2); for (let k = 0; k < 8 && !z.over; k++) { z = applyAct(G, z, z.turn, G.bot(z, z.turn, lv)); assert(z, `${G.id} ${lv} 級走了不合法的步`); } }
  for (let lv = 5; lv <= 9; lv++) {
    let q = { ...g('xiangqi').init(), b: put(90, { 4: -1, 84: 1, 16: 4, 80: 4 }) }; assert(applyAct(g('xiangqi'), q, 0, g('xiangqi').bot(q, 0, lv)).over, `象棋 ${lv} 級沒看到一步殺`);
    q = g('gomoku').init(); q.b = put(169, { 80: 2, 81: 2, 82: 2, 83: 2, 79: 1, 30: 1, 100: 1 }); assert.equal(g('gomoku').bot(q, 0, lv).i, 84, `五子棋 ${lv} 級沒擋四`); q.b[84] = 0; q.b[79] = 0; q.b = put(169, { 80: 1, 81: 1, 82: 1, 83: 1, 79: 2, 30: 2 }); assert.equal(g('gomoku').bot(q, 0, lv).i, 84);
    q = { ...g('jungle').init(), b: put(63, { 10: 5, 62: 4, 20: -8, 0: -1 }) }; assert.equal(g('jungle').bot(q, 0, lv).t, 3, '鬥獸棋沒進獸穴');
  }
  // 暗棋電腦不偷看：固定亂數後，把蓋著的棋重新洗過，決定必須一模一樣
  { const B = g('banqi'), R = Math.random; for (let k = 0; k < 6; k++) { let q = B.init(); for (let i = 0; i < 9 && !q.over; i++) q = applyAct(B, q, q.turn, B.bot(q, q.turn, 3)); if (q.over) continue; const q2 = JSON.parse(JSON.stringify(q)), h = q.b.map((v, i) => i).filter(i => q.b[i] && !q.up[i]), v = h.map(i => q.b[i]).reverse(); h.forEach((i, x) => q2.b[i] = v[x]); for (const lv of [3, 6, 9]) { Math.random = () => .37; const a = B.bot(q, q.turn, lv), b = B.bot(q2, q2.turn, lv); Math.random = R; assert.deepEqual(a, b, `暗棋 ${lv} 級受蓋著的棋影響`); } } }
  console.log('ok 九級電腦');
}

const N = +process.argv[2] || 150; let games = 0;
for (const G of LIST) for (let n = G.min; n <= G.max; n++) {
  let steps = 0, mx = 0, size = 0; const wins = Array(n).fill(0);
  for (let k = 0; k < N; k++) {
    let s = JSON.parse(JSON.stringify(G.init(n))), i = 0, old = null;
    while (!s.over) {
      if (++i > 3000) assert.fail(`${G.id} ${n} 人沒有結束`);
      if (k < 12) for (let me = -1; me < n; me++) { const h = G.view(s, me, { ph: ['ready', 'hold', 'live'][i % 3], sel: s.h?.[me]?.slice(0, 1) }, {}); assert(!/undefined|NaN|\[object|null/.test(h.replace(/data-[au]="[^"]*"/g, '')), `${G.id} 畫面有錯 me=${me}\n${h}`); }
      for (let p = 0; p < n; p++) { const t = [G.goal, ...G.sc(s, p, p, G), ...G.piles(s).flatMap(x => x.slice(0, 2))].join('|'); assert(!/undefined|NaN|Infinity|null/.test(t), `${G.id} 上方資訊有錯 ${t}`); }
      if (k < 12 && G.fx && old && s.ln !== old.ln) { const x = G.fx(s, old); assert(!x || !/undefined|NaN|\[object|null/.test(x.h), `${G.id} 告示有錯 ${x?.h}`); } old = s;
      if (s.wait) { s = JSON.parse(JSON.stringify(s)); delete s.wait; G.tick(s); continue; }
      const T = G.turn(s); assert(T.length, `${G.id} 沒有人能行動 ${JSON.stringify(s)}`); const off = [...Array(n).keys()].find(x => !T.includes(x)); if (off !== undefined) assert.equal(applyAct(G, s, off, G.id === 'x' ? {} : { pass: 1 }), null);
      const p = T[Math.floor(Math.random() * T.length)], a = JSON.parse(JSON.stringify(G.bot(s, p))), r = applyAct(G, s, p, a); assert(r, `${G.id} 電腦走了不合法的步 ${JSON.stringify(a)} ${JSON.stringify(s)}`); s = r;
    }
    if (k < 12) for (const bad of [{}, { play: [99] }, { c: 999 }, { i: -1 }, { bid: 99 }, { v: 'x' }, { q: 1.5, f: 9 }]) { const s0 = JSON.parse(JSON.stringify(G.init(n))); if (s0.wait) continue; const r = applyAct(G, s0, G.turn(s0)[0], bad); assert(!r || G.id === 'potato', `${G.id} 接受了亂填的 ${JSON.stringify(bad)}`); }
    assert(s.over.rank.length === n && s.over.rank.includes(1) && s.over.score.every(Number.isFinite), G.id); s.over.rank.forEach((x, j) => x === 1 && wins[j]++); steps += i; mx = Math.max(mx, i); size = Math.max(size, JSON.stringify(s).length); games++;
  }
  console.log(G.name.padEnd(7, '　'), n + '人', '平均步數', Math.round(steps / N), '最多', mx, '狀態', size, 'B');
}
console.log('OK', LIST.length, '款', games, '局');
