import cards from './cards.js'; import table from './table.js'; import party from './party.js'; import map from './map.js'; import trad from './trad.js';
import { META } from './meta.js';
/** 大廳分類，同性質的遊戲放在同一區 */
export const CATS = [['trad', '傳統棋類'], ['map', '地圖骰子'], ['poker', '撲克牌'], ['card', '趣味紙牌'], ['dice', '骰子與膽量'], ['party', '動腦派對']];
const IN = { map: 'climb plane estate siege', poker: 'bigtwo redpoint oldmaid', card: 'colors bulls potato letter', dice: 'liar yacht skull tomb', party: 'dots memory bingo bomb code reflex' };
for (const c in IN) IN[c] = IN[c].split(' '); const catOf = g => g.cat || Object.keys(IN).find(c => IN[c].includes(g.id));
export const LIST = [...trad, ...map, ...cards, ...table, ...party].map(g => Object.assign(g, META[g.id], { cat: catOf(g) }));
export const GAMES = Object.fromEntries(LIST.map(g => [g.id, g]));
