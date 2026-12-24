// 每款遊戲 × 每種人數，用電腦玩家跑完整局；每一步都渲染所有座位與旁觀者的畫面。
import assert from 'node:assert/strict';
import { LIST } from '../js/games/index.js'; import { applyAct } from '../js/room.js';
import { evalPlay, beats, redPts, bull, chain } from '../js/games/cards.js'; import { CATS } from '../js/games/table.js'; import { ab } from '../js/games/party.js';
const C = s => { const [u, r] = [s[0], s.slice(1)]; return ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'].indexOf(r) * 4 + '♣♦♥♠'.indexOf(u); };
const P = s => evalPlay(s.split(' ').map(C));
assert.equal(P('♣3 ♣4'), null); assert.equal(P('♣J ♦Q ♣K ♣A ♣2'), null, 'JQKA2 不是順子'); assert.equal(P('♣Q ♦K ♣A ♣2 ♣3'), null);
assert(beats(P('♣2 ♦3 ♣4 ♣5 ♣6'), P('♣10 ♦J ♣Q ♣K ♠A')), '23456 最大'); assert(beats(P('♣3 ♦4 ♣5 ♣6 ♣7'), P('♣A ♦2 ♣3 ♣4 ♠5')), 'A2345 最小');
assert(beats(P('♣3 ♦3 ♥3 ♠3 ♣4'), P('♠2')), '鐵支壓單張'); assert(beats(P('♣3 ♣4 ♣5 ♣6 ♣7'), P('♣2 ♦2 ♥2 ♠2 ♣4'))); assert(!beats(P('♣4 ♦4 ♥4 ♣5 ♦5'), P('♣3 ♦4 ♣5 ♣6 ♣7')), '葫蘆不壓順子');
assert(beats(P('♠3'), P('♥3')) && !beats(P('♠A'), P('♣2')));
const all = [...Array(52).keys()], pts = n => all.reduce((t, c) => t + redPts(c, n), 0); assert.deepEqual([pts(2), pts(3), pts(4)], [210, 240, 280]);
assert.equal(all.length && [...Array(104).keys()].reduce((t, c) => t + bull(c + 1), 0), 171); assert.equal(chain([3, 4, 5, 9, 11, 12]), 23);
assert.deepEqual(ab('1234', '1243'), [2, 2]); assert.deepEqual(CATS.map(c => c[2]([5, 5, 5, 6, 6])), [15, 12, 27, 25, 0, 0, 0, 27]); assert.equal(CATS[4][2]([1, 2, 3, 4, 4]), 30);

const N = +process.argv[2] || 150; let games = 0;
for (const G of LIST) for (let n = G.min; n <= G.max; n++) {
  let steps = 0, mx = 0, size = 0; const wins = Array(n).fill(0);
  for (let k = 0; k < N; k++) {
    let s = JSON.parse(JSON.stringify(G.init(n))), i = 0;
    while (!s.over) {
      if (++i > 3000) assert.fail(`${G.id} ${n} 人沒有結束`);
      if (k < 12) for (let me = -1; me < n; me++) { const h = G.view(s, me, { ph: ['ready', 'hold', 'live'][i % 3], sel: s.h?.[me]?.slice(0, 1) }, {}); assert(!/undefined|NaN|\[object|null/.test(h.replace(/data-[au]="[^"]*"/g, '')), `${G.id} 畫面有錯 me=${me}\n${h}`); }
      for (let p = 0; p < n; p++) { const t = [G.goal, ...G.sc(s, p, p, G), ...G.piles(s).flatMap(x => x.slice(0, 2))].join('|'); assert(!/undefined|NaN|Infinity|null/.test(t), `${G.id} 上方資訊有錯 ${t}`); }
      if (s.wait) { delete s.wait; G.tick(s); s = JSON.parse(JSON.stringify(s)); continue; }
      const T = G.turn(s); assert(T.length, `${G.id} 沒有人能行動 ${JSON.stringify(s)}`); const off = [...Array(n).keys()].find(x => !T.includes(x)); if (off !== undefined) assert.equal(applyAct(G, s, off, G.id === 'x' ? {} : { pass: 1 }), null);
      const p = T[Math.floor(Math.random() * T.length)], a = JSON.parse(JSON.stringify(G.bot(s, p))), r = applyAct(G, s, p, a); assert(r, `${G.id} 電腦走了不合法的步 ${JSON.stringify(a)} ${JSON.stringify(s)}`); s = r;
    }
    if (k < 12) for (const bad of [{}, { play: [99] }, { c: 999 }, { i: -1 }, { bid: 99 }, { v: 'x' }, { q: 1.5, f: 9 }]) { const s0 = JSON.parse(JSON.stringify(G.init(n))); if (s0.wait) continue; const r = applyAct(G, s0, G.turn(s0)[0], bad); assert(!r || G.id === 'potato', `${G.id} 接受了亂填的 ${JSON.stringify(bad)}`); }
    assert(s.over.rank.length === n && s.over.rank.includes(1) && s.over.score.every(Number.isFinite), G.id); s.over.rank.forEach((x, j) => x === 1 && wins[j]++); steps += i; mx = Math.max(mx, i); size = Math.max(size, JSON.stringify(s).length); games++;
  }
  console.log(G.name.padEnd(7, '　'), n + '人', '平均步數', Math.round(steps / N), '最多', mx, '狀態', size, 'B');
}
console.log('OK', LIST.length, '款', games, '局');
