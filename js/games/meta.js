// 每款遊戲固定顯示在牌局上方的資訊：goal 一句話目標、sc 即時分數 [數字, 單位, 小字]、piles 牌堆與進度 [名稱, 數值, 是否畫成牌堆]
import { sum } from './lib.js'; import { redPts, chain } from './cards.js';
const cnt = a => sum(a.map(x => x.length)), alive = (s, a) => a.filter(x => x).length;
export const META = {
  climb: { goal: '兩顆骰子選一顆走，最先到 49 格山頂者勝。', sc: (s, p) => [s.pos[p], '格', `還差 ${49 - s.pos[p]}`], piles: s => [['山頂', '49 格'], ['領先', Math.max(...s.pos) + ' 格']] },
  plane: { goal: '兩架飛機繞一圈，都先到家者勝。', sc: (s, p) => [s.pc[p].filter(x => x === 44).length, '／2 到家', s.pc[p].includes(-1) ? '有飛機待命' : '全部起飛'], piles: s => [['起飛', '擲 5 或 6'], ['再擲一次', '擲 6'], ['同色格', '跳 4 格']] },
  estate: { goal: '買地、蓋房、收過路費，最後身價最高者勝。', sc: (s, p, me, G) => [s.m[p], '元', s.out[p] ? '破產' : `身價 ${G.total(s, p)}`], piles: s => [['剩餘回合', Math.max(...s.left)], ['無主地', 12 - s.own.filter(x => x >= 0).length], ['過起點', '＋5 元']] },
  siege: { goal: '用骰子攻打鄰地，8 回合後地最多者勝。', sc: (s, p, me, G) => [G.mine(s, p).length, '塊', s.out[p] ? '出局' : `骰子 ${G.troops(s, p)} 顆`], piles: s => [['回合', `${Math.min(8, s.round)}／8`], ['中立地', s.own.filter(x => x < 0).length], ['每塊上限', '6 顆']] },
  bigtwo: { goal: '最先把手牌出完。用同牌型、更大的牌壓過上一手。', sc: (s, p) => [s.h[p].length, '張', s.out.includes(p) ? '這輪已過' : '剩牌'], piles: s => [['已出', (s.n === 2 ? 26 : 52) - cnt(s.h), 1], ['場上最大', s.last ? s.last.c.length + ' 張' : '無']] },
  colors: { goal: '最先出完手牌。出同顏色或同符號的牌。', sc: (s, p) => [s.h[p].length, '張', '剩牌'], piles: s => [['牌堆', s.d.length, 1], ['棄牌', s.pile.length + 1, 1], ['方向', s.dir > 0 ? '往右 →' : '← 往左']] },
  redpoint: { goal: '兩張湊成 10 就收走，紅牌才算分，總分最高者勝。', sc: (s, p) => [sum(s.got[p].map(c => redPts(c, s.n))), '分', `收 ${s.got[p].length} 張`], piles: s => [['牌堆', s.d.length, 1], ['桌面', s.tb.length + ' 張'], ['剩餘回合', s.d.length]] },
  bulls: { goal: '牛頭是扣分，10 回合後最少的人勝。別放到第 6 張。', sc: (s, p) => [s.pts[p], '頭', s.wait || s.take || s.over ? '扣分' : s.pk[p] !== null ? '已蓋牌' : '選牌中'], piles: s => [['回合', `${Math.min(s.round, 10)}／10`], ['每人剩牌', Math.max(...s.h.map(x => x.length)), 1]] },
  potato: { goal: '扣分越低越好。付籌碼傳走，或收下牌和籌碼。', sc: (s, p, me) => [chain(s.got[p]), '扣分', p === me || s.over ? `籌碼 ${s.chip[p]}` : `收 ${s.got[p].length} 張`], piles: s => [['牌堆', s.d.length, 1], ['牌上籌碼', s.pot], ['每枚籌碼', '抵 1 分']] },
  letter: { goal: '讓別人出局，或牌堆抽完時手牌最大。先得 2 枚令牌者勝。', sc: (s, p) => [s.tok[p], '令牌', s.out[p] ? '本輪出局' : s.prot[p] ? '受保護' : '進行中'], piles: s => [['牌堆', s.d.length, 1], ['第幾輪', s.round], ['獲勝', '2 令牌']] },
  skull: { goal: '喊出能翻幾張玫瑰並成功翻開，先得 2 分者勝。', sc: (s, p) => [s.pts[p], '分', s.own[p].length ? `剩 ${s.own[p].length} 張牌` : '出局'], piles: s => [['場上蓋牌', cnt(s.st), 1], ['已翻開', sum(s.rev)], ['目前喊', s.bid ? s.bid.k + ' 張' : '無']] },
  oldmaid: { goal: '湊對丟牌、盡快清空。最後拿著鬼牌的人墊底。', sc: (s, p) => [s.h[p].length, '張', s.fin[p] ? '已脫手' : '剩牌'], piles: s => [['已丟棄', 53 - cnt(s.h), 1], ['場上剩牌', cnt(s.h), 1], ['鬼牌', '1 張']] },
  liar: { goal: '喊全場至少有幾個幾點，或抓對方吹牛。命沒了就出局。', sc: (s, p) => [s.life[p], '條命', s.life[p] ? '5 顆骰子' : '出局'], piles: s => [['全場骰子', cnt(s.d) + ' 顆'], ['1 點', s.wild ? '萬用' : '不萬用'], ['第幾輪', s.round]] },
  yacht: { goal: '每回合擲三次，選一格計分，8 格總分最高者勝。', sc: (s, p) => [sum(s.sc[p].map(x => x || 0)), '分', `已填 ${s.sc[p].filter(x => x !== null).length}／8`], piles: s => [['回合', `${Math.min(8, Math.floor(s.round / s.n) + 1)}／8`], ['已擲', `${s.r}／3 次`]] },
  tomb: { goal: '寶石帶回營地才算數。同一種危險出現兩次就全部落空。', sc: (s, p) => [s.bank[p], '顆', s.in[p] ? s.pk[p] ? `袋 ${s.bag[p]}・好了` : `袋中 ${s.bag[p]}` : '在營地'], piles: s => [['牌堆', s.deck.length, 1], ['第幾趟', `${s.round}／4`], ['路上寶石', sum(s.path.map(c => c.left || 0))], ['危險', new Set(s.path.filter(c => c.h !== undefined).map(c => c.h)).size + '／5']] },
  dots: { goal: '畫上格子的第四邊就佔領它，佔最多格者勝。', sc: (s, p) => [s.b.filter(x => x === p).length, '格', '已佔領'], piles: s => [['剩餘線段', s.e.filter(x => x < 0).length], ['空格', s.b.filter(x => x < 0).length]] },
  memory: { goal: '翻出兩張相同圖案就收下，收最多對者勝。', sc: (s, p) => [s.own.filter(x => x === p).length / 2, '對', '已收集'], piles: s => [['剩餘', s.own.filter(x => x < 0).length / 2 + ' 對', 1]] },
  bingo: { goal: '輪流喊號碼，最先連滿 5 條線者勝。', sc: (s, p, me, G) => [Math.min(5, G.lines(s, p)), '／5 線', s.rdy.every(x => x) ? '連線' : s.rdy[p] ? '排好了' : '排盤中'], piles: s => [['已喊', `${s.hit.length}／25`], ['剩餘號碼', 25 - s.hit.length]] },
  bomb: { goal: '輪流猜數字縮小範圍，猜中炸彈的人失去一條命。', sc: (s, p) => [s.life[p], '條命', s.life[p] ? '存活' : '出局'], piles: s => [['安全範圍', `${s.lo + 1}～${s.hi - 1}`], ['剩餘數字', s.hi - s.lo - 1], ['存活', alive(s, s.life) + ' 人']] },
  code: { goal: '破解四位數密碼。A 是位置也對，B 是只有數字對。', sc: (s, p) => { const b = Math.max(0, ...s.g.map(r => r[p][1] * 10 + r[p][2])); return [`${Math.floor(b / 10)}A${b % 10}B`, '', s.over ? '最佳' : s.pk[p] === null ? '思考中' : '已送出']; }, piles: s => [['回合', `${Math.min(10, s.g.length + (s.over ? 0 : 1))}／10`], ['線索', s.g.length * s.n + ' 組']] },
  reflex: { goal: '五個小關卡，總秒數最少者勝。答錯罰 2 秒。', sc: (s, p) => [(sum(s.t[p]) / 1000).toFixed(1), '秒', s.t[p].length > s.r ? `這關 ${(s.t[p][s.r] / 1000).toFixed(2)}` : '作答中'], piles: s => [['關卡', `${Math.min(5, s.r + 1)}／5`], ['已完成', s.t.filter(x => x.length > s.r).length + ' 人']] },
};
