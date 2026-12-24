// 共用工具。遊戲介面：
//   init(n)→狀態 s；turn(s)→現在該行動的座位；act(s,p,a) 直接修改 s，不合法回傳 false；
//   tick(s)：s.wait 毫秒後自動執行；bot(s,p)→a；view(s,me,ui,h)→HTML（me=-1 為旁觀）
//   固定顯示的目標、分數、牌堆寫在 meta.js
//   結束時設定 s.over={rank,score,unit}
export const rnd = n => Math.floor(Math.random() * n);
export const pick = a => a[rnd(a.length)];
export const range = (n, f = i => i) => Array.from({ length: n }, (_, i) => f(i));
export const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const sum = a => a.reduce((x, y) => x + y, 0);
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const say = (s, m) => { (s.log ||= []).push(m); if (s.log.length > 6) s.log.shift(); };
/** 找下一位符合條件的座位 */
export const next = (s, p, ok = () => true) => { for (let i = 1; i <= s.n; i++) { const q = (p + i) % s.n; if (ok(q)) return q; } return -1; };
export const finish = (s, score, unit = '分', low = false) => { s.over = { rank: score.map(x => 1 + score.filter(y => low ? y < x : y > x).length), score, unit }; };
/** 淘汰／完賽順序：key 越大名次越前 */
export const finishBy = (s, key, score, unit) => { s.over = { rank: key.map(x => 1 + key.filter(y => y > x).length), score, unit }; };

// ---- 撲克牌：0–51，點數由小到大 3…K A 2，花色 ♣♦♥♠
export const SUIT = ['♣', '♦', '♥', '♠'], RANK = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
export const rk = c => c >> 2, st = c => c & 3, cname = c => SUIT[st(c)] + RANK[rk(c)];
export const red = c => st(c) === 1 || st(c) === 2;

// ---- 圖庫：img/list.json 有列出的圖就用圖，沒有就用原本的文字或符號
let PICS = {};
export const setPics = o => { PICS = o || {}; };
export const hasPic = k => !!PICS[k], picFile = k => PICS[k];
export const pic = (k, fallback = '') => PICS[k] ? `<img class="pic" src="img/${esc(PICS[k])}" alt="" draggable="false">` : fallback;

// ---- 畫面元件：data-a 送出動作；data-u 只改本機選取
const at = o => esc(JSON.stringify(o));
export const B = (label, a, { cls = '', dis = false } = {}) => `<button class="btn ${cls}" data-a="${at(a)}" ${dis ? 'disabled' : ''}>${label}</button>`;
export const U = (label, u, { cls = '', dis = false } = {}) => `<button class="btn ${cls}" data-u="${at(u)}" ${dis ? 'disabled' : ''}>${label}</button>`;
export const act = a => `data-a="${at(a)}"`, loc = u => `data-u="${at(u)}"`;
export const poker = (c, { on, attr, cls = '' } = {}) => `<${attr ? 'button' : 'span'} class="pk ${red(c) ? 'red' : ''} ${on ? 'on' : ''} ${cls}" ${attr || ''}><b>${RANK[rk(c)]}</b><i>${SUIT[st(c)]}</i></${attr ? 'button' : 'span'}>`;
export const back = (n = 1, cls = '') => `<span class="pk back ${cls}">${pic('back/poker')}</span>`.repeat(n);
export const bar = x => `<div class="bar">${x}</div>`;
export const hint = x => `<p class="hint">${x}</p>`;
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
export const die = (v, { attr, cls = '' } = {}) => `<${attr ? 'button' : 'span'} class="die ${v === 1 ? 'one' : ''} ${cls}" ${attr || ''} aria-label="${v} 點">${range(9, i => `<i ${PIPS[v]?.includes(i) ? 'class="p"' : ''}></i>`).join('')}</${attr ? 'button' : 'span'}>`;
