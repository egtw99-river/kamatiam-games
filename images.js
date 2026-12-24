// npm run images：檢查 img/ 裡的圖，產生 img/list.json，並列出還缺哪些。
import fs from 'node:fs'; import path from 'node:path'; import { LIST } from './js/games/index.js';
const nn = n => Array.from({ length: n }, (_, i) => String(i + 1).padStart(2, '0'));
export const SLOTS = { cover: LIST.map(g => g.id), avatar: nn(8).map(x => 'p' + +x), memory: nn(18), role: nn(8).map(x => String(+x)), tomb: ['gem', 'idol', 'snake', 'rock', 'spider', 'fire', 'mummy'], skull: ['rose', 'skull', 'back'], back: ['poker', 'memory'], poker: ['joker'], potato: ['hot'], bomb: ['boom'], bg: ['table'] };
// 還沒有專屬封面時，先借用主題相符的圖
const BORROW = { potato: 'potato/hot', skull: 'skull/skull', oldmaid: 'poker/joker', tomb: 'tomb/idol', bomb: 'bomb/boom', letter: 'role/8', memory: 'memory/04' };
const root = path.join(import.meta.dirname, 'img'), list = {}, all = Object.entries(SLOTS).flatMap(([d, a]) => a.map(x => `${d}/${x}`));
for (const d of fs.readdirSync(root, { withFileTypes: true }).filter(x => x.isDirectory())) for (const f of fs.readdirSync(path.join(root, d.name))) {
  const { name, ext } = path.parse(f), k = `${d.name}/${name.toLowerCase()}`, kb = Math.round(fs.statSync(path.join(root, d.name, f)).size / 1024);
  if (!['.png', '.jpg', '.jpeg', '.webp'].includes(ext.toLowerCase())) console.log(`略過 ${d.name}/${f}：只支援 png、jpg、webp`);
  else if (!all.includes(k)) console.log(`略過 ${d.name}/${f}：檔名不在清單上`);
  else { list[k] = `${d.name}/${f}`; if (kb > 300) console.log(`提醒 ${d.name}/${f} 有 ${kb} KB，手機載入會慢，建議縮小`); }
}
const miss = all.filter(k => !list[k]);
for (const g in BORROW) if (!list['cover/' + g] && list[BORROW[g]]) list['cover/' + g] = list[BORROW[g]];
fs.writeFileSync(path.join(root, 'list.json'), JSON.stringify(list, null, 1) + '\n');
console.log(`已套用 ${all.length - miss.length}／${all.length} 張`); if (miss.length) console.log('尚缺：' + miss.join('、'));
