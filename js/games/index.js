import cards from './cards.js'; import table from './table.js'; import party from './party.js'; import map from './map.js';
import { META } from './meta.js';
export const LIST = [...map, ...cards, ...table, ...party].map(g => Object.assign(g, META[g.id]));
export const GAMES = Object.fromEntries(LIST.map(g => [g.id, g]));
