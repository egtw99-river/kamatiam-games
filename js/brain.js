// 背景執行緒：高等級電腦在這裡思考，畫面不會卡住。
import { GAMES } from './games/index.js';
onmessage = ({ data: { id, g, s, p, lv } }) => { try { postMessage({ id, a: GAMES[g].bot(s, p, lv) }); } catch (e) { postMessage({ id, err: String(e) }); } };
