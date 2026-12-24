import cards from './cards.js'; import table from './table.js'; import party from './party.js';
import { META } from './meta.js';
export const LIST = [...cards, ...table, ...party].map(g => Object.assign(g, META[g.id]));
export const GAMES = Object.fromEntries(LIST.map(g => [g.id, g]));
