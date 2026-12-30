// 用假的網路（延遲＋15% 掉包＋亂序）驗證連線邏輯。
import assert from 'node:assert/strict'; import { mock } from 'node:test';
import { Room, standings } from '../js/room.js'; import { GAMES } from '../js/games/index.js'; import { AI } from '../js/games/trad.js'; AI.deep = 1;
mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1.8e12 });
const flush = () => new Promise(r => setImmediate(r));
async function run(ms) { for (let i = 0; i < ms; i += 50) { mock.timers.tick(50); if (Date.now() % 1000 === 0) devs.forEach(d => d.room.tick()); } await flush(); }
let devs = [], kept = {}, loss = .15;
function device(p, store = {}) {
  const d = { p, on: true, store }; const J = x => JSON.parse(JSON.stringify(x));
  const net = { get online() { return d.on ? 6 : 0; }, send(c, f, x, keep) { if (!d.on) return; const m = J(x); if (keep) kept[keep] = [c, f, m]; for (const o of devs) if (o !== d && o.on && Math.random() > loss) setTimeout(() => o.on && o.room.recv(c, f, J(m)), 100 + Math.random() * 500); } };
  d.room = new Room({ net, me: { p, n: '玩家' + p, a: '🐻' }, store: { get: k => store[k] && J(store[k]), set: (k, v) => store[k] = J(v) }, games: GAMES });
  devs.push(d); d.up = () => { for (const k in kept) d.room.recv(...J(kept[k])); d.room.connected(); }; d.up(); return d;
}
const same = () => { const L = devs.filter(d => d.on).map(d => JSON.stringify(d.room.R)); return L.every(x => x === L[0]); };
const until = async (f, max = 120000, what = '') => { for (let i = 0; i < max; i += 1000) { if (f()) return; await run(1000); } assert.fail('逾時：' + what); };

// 四台同時開啟（最糟情況：大家都以為自己是第一個）
const [a, b, c, d] = ['a', 'b', 'c', 'd'].map(p => device(p));
await until(() => same() && a.room.R?.members.length === 4, 120000, '四人會合'); console.log('ok 四台同時開啟 → 同一房間');
const e = device('e'); await run(15000); assert.equal(a.room.R.members.length, 4); assert(!e.room.member()); devs.pop(); console.log('ok 第五台被擋在門外');

const NG = Object.keys(GAMES).length;
const play = async (g, seats, hook) => {
  b.room.send('start', { g, seats }); await until(() => devs.filter(x => x.on).every(x => x.room.match?.g === g && !x.room.match.s.over), 60000, g + ' 開局'); let k = 0;
  await until(() => { const live = devs.filter(x => x.on); if (live.every(x => x.room.match?.s.over)) return true; k++; hook?.(k); for (const x of devs) { const m = x.room.match, i = x.room.seat; if (x.on && i >= 0 && !x.room.busy && !m.s.over && !m.s.wait && GAMES[g].turn(m.s).includes(i)) x.room.send('act', { mid: m.id, a: GAMES[g].bot(m.s, i) }); } }, 4e6, g + ' 打完');
};
for (const g of Object.keys(GAMES)) await play(g, ['a', 'b', 'c', 'd'].slice(0, GAMES[g].max));
await until(() => same() && devs.every(x => x.room.records().length === NG), 90000, '戰績一致'); console.log(`ok ${NG} 款四機連線打完（15% 掉包），四台戰績一致`);

// 主機在牌局中消失 → 他人接手；離線者可請電腦代打，回來後恢復
let gone, h0; await play('bigtwo', ['a', 'b', 'c', 'd'], k => {
  if (k === 5) { gone = devs.find(x => x.room.host); h0 = gone.p; gone.on = false; }
  const v = devs.find(x => x.on); if (k > 40 && gone && !v.room.R.auto[h0] && !v.room.online(h0) && !v.room.busy) v.room.send('auto', { p: h0 });
});
assert(devs.filter(x => x.on).every(x => x.room.R.host !== h0)); console.log('ok 主機斷線 → 自動接手並由電腦代打到結束');
devs = devs.filter(x => x !== gone); const back = device(h0, gone.store); await until(() => same() && back.room.records().length === NG + 1, 90000, '回歸補戰績'); console.log('ok 斷線者回來，自動補齊狀態與戰績');

// 中途離開：要對手同意；拒絕就繼續；都同意才同時離開、不計分
{
  const L = devs, all = f => () => L.every(x => f(x.room)); L[0].room.send('start', { g: 'siege', seats: ['a', 'b', 'c', 'd'] }); await until(all(r => r.match?.g === 'siege' && !r.match.s.over), 6e4, '開局');
  const [p, q, r, t] = L, mid = p.room.match.id; p.room.send('quit', { mid }); await until(all(x => x.match?.ask), 6e4, '收到請求'); const id = p.room.match.ask.id;
  q.room.send('quit', { mid, yes: id }); await until(all(x => x.match?.ask?.ok.length === 2), 6e4, '一人同意'); await run(8000); assert(L.every(x => x.room.match), '未全數同意不能結束');
  r.room.send('quit', { mid, no: id }); await until(all(x => x.match && !x.match.ask), 6e4, '拒絕'); t.room.send('quit', { mid, yes: id }); await run(8000); assert(L.every(x => x.room.match && !x.room.match.ask), '過期的同意無效');
  p.room.send('quit', { mid }); await until(all(x => x.match?.ask), 6e4, '再次請求'); for (const x of [q, r, t]) x.room.send('quit', { mid, yes: p.room.match.ask.id }); await until(all(x => x.R.m === null), 6e4, '一起離開');
  p.room.send('start', { g: 'siege', seats: ['a', 'b', 'c', 'd'] }); await until(all(x => x.match), 6e4, '開局'); p.room.send('quit', { mid: p.room.match.id }); await until(all(x => x.match?.ask), 6e4, '請求'); for (const x of [q, r]) x.room.send('quit', { mid: p.room.match.id, yes: p.room.match.ask.id }); await run(5000); assert(p.room.match);
  t.on = false; await until(() => !p.room.match, 9e4, '離線者不擋'); t.on = true; await until(same, 9e4, '回來'); await run(30000); assert(same() && !p.room.match, '斷網者回來不能讓舊局復活'); assert(p.room.records().length === NG + 1); console.log('ok 中途離開：拒絕則繼續、全數同意才一起離開、離線者不擋、不計分');
}
// 全員關閉後重開；其中一台資料全失
const S = Object.fromEntries(devs.map(x => [x.p, x.store])); devs.forEach(x => { x.room.pause(); x.on = false; }); await run(60000); devs = []; device('a', S.a); device('b', {}); await until(() => same() && devs.every(x => x.room.records().length === NG + 1), 90000, '重開'); console.log('ok 全員重開、一台清空資料 → 戰績還原');
// 有電腦玩家的局不列入
devs[0].room.send('start', { g: 'bomb', seats: ['a', 'bot1', 'bot2'] }); await until(() => devs[0].room.match?.g === 'bomb'); devs[0].room.pause; for (let i = 0; i < 400 && !devs[0].room.match.s.over; i++) { const x = devs[0], m = x.room.match; if (!m.s.wait && GAMES.bomb.turn(m.s).includes(x.room.seat) && !x.room.busy) x.room.send('act', { mid: m.id, a: GAMES.bomb.bot(m.s) }); await run(1000); }
assert(devs[0].room.match.s.over); await run(5000); assert.equal(devs[0].room.records().length, NG + 1); console.log('ok 含電腦的局不列入排行');
devs[1].room.send('clear'); await until(() => devs.every(x => x.room.records().length === 0)); console.log('ok 清除戰績同步');
const st = standings([{ t: 1, g: 'x', r: [['a', 1, 9], ['b', 2, 5], ['c', 2, 5], ['d', 4, 0]] }, { t: 2, g: 'x', r: [['a', 1, 1], ['b', 1, 1]] }]);
assert.deepEqual(st.map(x => [x.p, x.pts, x.w, x.n]), [['a', 4, 1, 2], ['c', 1, 0, 1], ['b', 1, 0, 2], ['d', 0, 0, 1]]); console.log('ok 積分計算'); process.exit(0);
