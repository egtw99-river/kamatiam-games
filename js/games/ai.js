// 棋類電腦：九個棋力等級。每款棋用各自的搜尋法，等級決定「看多深、算多少、漏看多少」。
// 計算量用節點數限制（不是時間），所以同一等級在不同手機上棋力相同，只是快慢不同。
export const LEVELS = [
  ['初學', '剛會走棋，常常亂下'], ['入門', '懂基本吃子，常漏看'], ['初階', '會吃也會躲，偶爾失誤'],
  ['進階', '少犯明顯的錯'], ['中階', '會看對手的下一步'], ['中高階', '能連續算幾步'],
  ['高階', '攻守兼顧，不太送子'], ['專家', '算得深，會抓你的失誤'], ['大師', '全力思考，最強'],
];
const range = n => Array.from({ length: n }, (_, i) => i), rnd = n => Math.floor(Math.random() * n), STOP = Symbol('stop');
/** 各等級參數：d 深度、n 節點上限、z 隨機誤差、s 亂下機率 */
const opt = (T, lv) => T[Math.min(9, Math.max(1, lv | 0)) - 1];

// ---------- 走子棋（象棋、鬥獸棋）：疊代加深 alpha-beta ＋ 換位表 ＋ 吃子延伸
const Z = range(17).map(() => range(90).map(() => [rnd(2 ** 31), rnd(2 ** 20)]));
export function chessMove(K, b, sd, o, legal, rep) {
  let L = legal; if (!L.length) return null; const w = L.find(([f, t]) => K.win(b, f, t)); if (w && o.s < .3) return w; if (Math.random() < o.s) return L[rnd(L.length)];
  let nodes = 0, ha = 0, hb = 0; const TT = new Map(), hist = new Int32Array(8100), xo = (v, i) => { const z = Z[v + 8][i]; ha ^= z[0]; hb ^= z[1]; }; b.forEach((v, i) => v && xo(v, i));
  const put = (f, t) => { const v = b[f], x = b[t]; xo(v, f); if (x) xo(x, t); xo(v, t); b[t] = v; b[f] = 0; return x; }, undo = (f, t, x) => { const v = b[t]; xo(v, t); if (x) xo(x, t); xo(v, f); b[f] = v; b[t] = x; };
  const neg = (s, d, al, be, q, ply) => {
    if (++nodes > o.n) throw STOP; let best = -1e9, key, tm = -1; const a0 = al;
    if (d <= 0) { best = s * K.ev(b); if (q <= 0 || best >= be) return best; if (best > al) al = best; }
    else { key = (ha >>> 0) * 2097152 + hb * 2 + (s > 0 ? 1 : 0); const e = TT.get(key); if (e) { tm = e[2]; if (e[0] >= d) { if (e[3] === 0) return e[1]; if (e[3] > 0 && e[1] >= be) return e[1]; if (e[3] < 0 && e[1] <= al) return e[1]; } } }
    let M = K.gen(b, s); if (d > 0 && !M.length) return -8000 + ply; if (d <= 0) M = M.filter(m => b[m[1]]);
    const sc = M.map(([f, t]) => { const x = b[t], c = f * 90 + t; return c === tm ? 1e9 : x ? 1e6 + K.val(x) * 100 - K.val(b[f]) : hist[c]; }); let bm = -1;
    for (let k = 0; k < M.length; k++) {
      let j = k; for (let i = k + 1; i < M.length; i++) if (sc[i] > sc[j]) j = i; if (j !== k) { [M[k], M[j]] = [M[j], M[k]];[sc[k], sc[j]] = [sc[j], sc[k]]; } const [f, t] = M[k];
      if (K.win(b, f, t)) return 9000 - ply; const x = put(f, t); let v;
      try { v = -neg(-s, d - 1, -be, -al, d <= 0 ? q - 1 : q, ply + 1); } finally { undo(f, t, x); }
      if (v > best) { best = v; bm = f * 90 + t; } if (v > al) al = v; if (al >= be) { if (!x && d > 0) hist[f * 90 + t] += d * d; break; }
    }
    if (d > 0) TT.set(key, [d, best, bm, best >= be ? 1 : best <= a0 ? -1 : 0]); return best;
  };
  const bias = L.map(([f, t]) => { const x = put(f, t), r = rep(b); undo(f, t, x); return Math.random() * o.z - r * 40; }); let ans = L[0], ord = L.map((m, i) => [m, i, b[m[1]] ? K.val(b[m[1]]) : 0]).sort((x, y) => y[2] - x[2]);
  for (let d = 1; d <= o.d; d++) {
    let bv = -1e9, bm = null; const R = [];
    try { for (const [m, i] of ord) { const x = put(...m); let v; try { v = -neg(-sd, d - 1, -1e9, o.z > 9 ? 1e9 : -(bv - bias[i]) + 1, o.q, 1); } finally { undo(...m, x); } v += bias[i]; R.push([m, i, v]); if (v > bv) { bv = v; bm = m; } } } catch (e) { if (e !== STOP) throw e; if (bm && R[0][2] < bv) ans = bm; return ans; }
    ans = bm; ord = R.sort((x, y) => y[2] - x[2]); if (bv > 8000) break;
  }
  return ans;
}
export const CHESS = [{ d: 1, q: 0, n: 1e6, z: 90, s: .4 }, { d: 1, q: 0, n: 1e6, z: 45, s: .2 }, { d: 1, q: 2, n: 1e6, z: 26, s: .1 }, { d: 2, q: 2, n: 1e6, z: 22, s: .05 }, { d: 2, q: 4, n: 1e6, z: 8, s: 0 }, { d: 3, q: 4, n: 3e5, z: 5, s: 0 }, { d: 4, q: 5, n: 4e4, z: 3, s: 0 }, { d: 6, q: 6, n: 1e5, z: 2, s: 0 }, { d: 9, q: 6, n: 3e5, z: 2, s: 0 }];
const BEAST = { 3: { z: 34, s: .13 }, 4: { z: 14, s: .03 }, 5: { z: 5 } };
export const chessLv = (lv, beast) => ({ ...opt(CHESS, lv), ...(beast && BEAST[lv]) });

// ---------- 五子棋：棋形評分 ＋ 只看好點的 alpha-beta
const GN = 13, GR = range(169).map(i => [[0, 1], [1, 0], [1, 1], [1, -1]].map(([y, x]) => { const L = [], r = Math.floor(i / GN), c = i % GN; for (let k = -4; k <= 0; k++) { const w = []; for (let j = 0; j < 5; j++) { const R = r + (k + j) * y, C = c + (k + j) * x; if (R < 0 || C < 0 || R >= GN || C >= GN) break; w.push(R * GN + C); } if (w.length === 5) L.push(w); } return L; }));
const NB2 = range(169).map(i => range(169).filter(j => j !== i && Math.max(Math.abs(Math.floor(i / GN) - Math.floor(j / GN)), Math.abs(i % GN - j % GN)) <= 2));
/** 在 i 放 v 之後的棋形分數：1e6 成五、5e4 活四、3500 衝四、4000 活三 */
function shape(b, i, v) {
  let S = 0; const o = 3 - v;
  for (const D of GR[i]) { let mx = 0, k = 0; for (const w of D) { let c = 1; for (let j = 0; j < 5; j++) { const z = b[w[j]]; if (z === o) { c = 0; break; } if (z === v) c++; } if (c > mx) { mx = c; k = 1; } else if (c === mx && c) k++; } S += mx >= 5 ? 1e6 : mx === 4 ? (k > 1 ? 5e4 : 3500) : mx === 3 ? (k > 2 ? 4000 : k > 1 ? 700 : 150) : mx === 2 ? k * 22 : k; }
  return S;
}
const GOMOKU = [{ d: 0, w: 8, df: .05, z: 900, s: .3 }, { d: 0, w: 8, df: .3, z: 1100, s: .14 }, { d: 0, w: 8, df: .6, z: 900, s: .07 }, { d: 0, w: 8, df: .85, z: 330, s: .03 }, { d: 1, w: 8, df: .9, z: 20, s: 0 }, { d: 2, w: 8, df: .9, z: 10, s: 0 }, { d: 4, w: 8, df: .9, z: 12, s: 0 }, { d: 6, w: 9, df: .9, z: 10, s: 0 }, { d: 10, w: 11, df: .9, z: 6, s: 0 }];
const GNODE = [1e9, 1e9, 1e9, 1e9, 1e9, 1e9, 2500, 8e3, 5e4];
export function gomokuMove(b, v, lv) {
  const o = opt(GOMOKU, lv), lim = opt(GNODE, lv); if (!b.some(x => x)) return 84; b = [...b]; let nodes = 0;
  const near = () => { const s = new Uint8Array(169), L = []; for (let i = 0; i < 169; i++) if (b[i]) for (const j of NB2[i]) if (!b[j] && !s[j]) { s[j] = 1; L.push(j); } return L; };
  const cand = v => near().map(i => { const a = shape(b, i, v), e = shape(b, i, 3 - v); return [i, a, e, a * 1.15 + e]; });
  const neg = (v, d, al, be, ply) => {
    if (++nodes > lim) throw STOP; const C = cand(v); if (!C.length) return 0; let A = 0, E = 0, sa = 0; for (const c of C) { if (c[1] > A) A = c[1]; if (c[2] > E) E = c[2]; sa += Math.min(c[1], 4000) - Math.min(c[2], 4000); }
    if (A >= 1e6) return 1e6 - ply; let M = C; if (E >= 1e6) { M = C.filter(c => c[2] >= 1e6); if (M.length > 1) return -1e6 + ply + 1; if (d <= 0 && ply < 24) d = 1; } else if (A >= 5e4) return 9e5 - ply; if (d <= 0) return Math.min(A, 9000) - Math.min(E, 9000) * .7 + sa * .02;
    M.sort((x, y) => y[3] - x[3]); if (M.length > o.w) M.length = o.w; let bv = -1e9; for (const [i] of M) { b[i] = v; let x; try { x = -neg(3 - v, d - 1, -be, -al, ply + 1); } finally { b[i] = 0; } if (x > bv) bv = x; if (x > al) al = x; if (al >= be) break; } return bv;
  };
  let C = cand(v); if (!C.length) C = range(169).filter(i => !b[i]).map(i => [i, 0, 0, 0]); if (Math.random() < o.s) return C[rnd(C.length)][0];
  C.forEach(c => c[3] = c[1] * 1.15 + c[2] * o.df + Math.random() * o.z - Math.hypot(Math.floor(c[0] / GN) - 6, c[0] % GN - 6)); C.sort((x, y) => y[3] - x[3]); if (!o.d || C[0][1] >= 1e6) return C[0][0];
  const must = C.filter(c => c[2] >= 1e6); let R = (must.length ? must : C.slice(0, o.w + 4)).map(c => [c[0], c[3]]), ans = R[0][0]; if (R.length < 2) return ans;
  for (let d = 1; d <= o.d; d++) { let bv = -1e9, bi = R[0][0]; const N = []; try { for (const [i] of R) { b[i] = v; let x; try { x = -neg(3 - v, d - 1, -1e9, -bv + o.z, 1); } finally { b[i] = 0; } x += Math.random() * o.z; N.push([i, x]); if (x > bv) { bv = x; bi = i; } } } catch (e) { if (e !== STOP) throw e; return N.length > 1 ? bi : ans; } ans = bi; R = N.sort((x, y) => y[1] - x[1]); if (Math.abs(bv) > 8e5) break; }
  return ans;
}

// ---------- 黑白棋：10×10 帶邊界的棋盤，尾盤算到底
const OD = [1, -1, 10, -10, 11, -11, 9, -9], OI = range(64).map(i => 11 + (i >> 3) * 10 + (i & 7)), OP = [100, -28, 12, 7, -28, -48, -2, -1, 12, -2, 3, 2, 7, -1, 2, 1], OV = new Int16Array(100); OI.forEach((p, i) => { const r = i >> 3, c = i & 7; OV[p] = OP[Math.min(r, 7 - r) * 4 + Math.min(c, 7 - c)]; });
const OTH = [{ d: 0, e: 0, z: 200, s: .5 }, { d: 0, e: 0, z: 90, s: .25 }, { d: 0, e: 0, z: 45, s: .1 }, { d: 1, e: 0, z: 26, s: 0 }, { d: 2, e: 4, z: 12, s: 0 }, { d: 3, e: 6, z: 7, s: 0 }, { d: 4, e: 8, z: 5, s: 0 }, { d: 6, e: 10, z: 3, s: 0 }, { d: 9, e: 13, z: 2, s: 0 }], OLIM = [1e9, 1e9, 1e9, 1e9, 1e9, 1e9, 5e4, 1.2e5, 4.5e5];
export function othelloMove(b0, v, lv) {
  const o = opt(OTH, lv), lim = opt(OLIM, lv), b = new Int8Array(100).fill(9); b0.forEach((x, i) => b[OI[i]] = x); let nodes = 0, end = false; const st = [];
  const can = (p, v) => { const e = 3 - v; for (const d of OD) { let q = p + d; if (b[q] !== e) continue; do q += d; while (b[q] === e); if (b[q] === v) return true; } return false; };
  const put = (p, v) => { const e = 3 - v, n = st.length; for (const d of OD) { let q = p + d; if (b[q] !== e) continue; do q += d; while (b[q] === e); if (b[q] !== v) continue; for (q -= d; q !== p; q -= d) { b[q] = v; st.push(q); } } b[p] = v; return n; }, undo = (p, v, n) => { while (st.length > n) b[st.pop()] = 3 - v; b[p] = 0; };
  const list = v => { const L = []; for (const p of OI) if (!b[p] && can(p, v)) L.push(p); return L.sort((x, y) => OV[y] - OV[x]); }, diff = v => { let n = 0; for (const p of OI) if (b[p]) n += b[p] === v ? 1 : -1; return n; };
  const ev = v => { let s = 0, m = 0, fr = 0; const e = 3 - v; for (const p of OI) { const x = b[p]; if (!x) { if (can(p, v)) m++; if (can(p, e)) m--; continue; } const g = x === v ? 1 : -1; let w = OV[p]; if (w < -20) { const c = (p % 10 < 5 ? 1 : 8) + (p < 50 ? 10 : 80); if (b[c]) w = b[c] === x ? 12 : -2; } s += g * w; for (const d of OD) if (b[p + d] === 0) { fr -= g; break; } } return s + m * 9 + fr * 4; };
  const neg = (v, d, al, be, ps) => { if (++nodes > lim) throw STOP; if (d <= 0 && !end) return ev(v); const L = list(v); if (!L.length) { if (ps) return diff(v) * 1000; return -neg(3 - v, d, -be, -al, true); } let bv = -1e9; for (const p of L) { const n = put(p, v); let x; try { x = -neg(3 - v, d - 1, -be, -al, false); } finally { undo(p, v, n); } if (x > bv) bv = x; if (x > al) al = x; if (al >= be) break; } return bv; };
  const L = list(v), back = p => (Math.floor(p / 10) - 1) * 8 + p % 10 - 1; if (Math.random() < o.s) return back(L[rnd(L.length)]); if (L.length === 1) return back(L[0]); const emp = OI.filter(p => !b[p]).length;
  const root = d => { let bv = -1e9, bp = L[0]; const N = []; for (const p of L) { const n = put(p, v); let x; try { x = -neg(3 - v, d, -1e9, o.z > 20 ? 1e9 : -bv + o.z, false); } finally { undo(p, v, n); } x += Math.random() * o.z; N.push([p, x]); if (x > bv) { bv = x; bp = p; } } N.sort((x, y) => y[1] - x[1]).forEach((x, i) => L[i] = x[0]); return bp; };
  let ans = L[0]; try { for (let d = emp <= o.e ? 2 : Math.min(o.d, 1); d <= Math.min(o.d, emp <= o.e ? 3 : 99); d++) ans = root(d); if (emp <= o.e) { end = true; nodes = 0; ans = root(emp); } } catch (e) { if (e !== STOP) throw e; } return back(ans);
}

// ---------- 圍棋：低段用棋形直覺，高段用蒙地卡羅樹搜尋（AMAF）
const W = 11, WI = range(81).map(i => 12 + Math.floor(i / 9) * W + i % 9), WD = [1, -1, W, -W], WX = [W + 1, W - 1, -W + 1, -W - 1], KOMI = 5.5;
const WLV = [{ z: 26, s: .45 }, { z: 13, s: .22 }, { z: 6, s: .08 }, { z: 1.6, s: 0 }, { m: 150 }, { m: 450 }, { m: 1300 }, { m: 3500 }, { m: 9000 }];
export function goMove(s, p, lv, H) { // H(i) 傳回 [位置, 直覺分數] 的清單
  const o = opt(WLV, lv), v = p + 1; if (!o.m) { const L = H(o.z).sort((a, b) => b[1] - a[1]), ok = L.filter(x => x[1] > (s.no > 8 ? .4 : -99)); return !ok.length ? -1 : Math.random() < o.s ? ok[rnd(ok.length)][0] : ok[0][0]; }
  const b = new Int8Array(121).fill(3), mk = new Int32Array(121), Q = new Int32Array(121); let gen = 0, ko = -1;
  const alive = i => { const c = b[i]; gen++; mk[i] = gen; let n = 1; Q[0] = i; for (let k = 0; k < n; k++) for (const d of WD) { const j = Q[k] + d; if (!b[j]) return true; if (b[j] === c && mk[j] !== gen) { mk[j] = gen; Q[n++] = j; } } return false; };
  const kill = i => { const c = b[i], L = [i]; b[i] = 0; for (const x of L) for (const d of WD) if (b[x + d] === c) { b[x + d] = 0; L.push(x + d); } return L; };
  const play = (i, c) => { if (b[i] || i === ko) return false; b[i] = c; let x = 0, one = -1, fr = false; for (const d of WD) { const j = i + d; if (!b[j]) fr = true; else if (b[j] === 3 - c && !alive(j)) { const L = kill(j); x += L.length; one = L[0]; } } if (!x && !fr && !alive(i)) { b[i] = 0; return false; } ko = -1; if (x === 1) { let lone = true, lib = 0; for (const d of WD) { if (b[i + d] === c) lone = false; else if (!b[i + d]) lib++; } if (lone && lib === 1) ko = one; } return true; };
  const eye = (i, c) => { for (const d of WD) if (b[i + d] !== c && b[i + d] !== 3) return false; let bad = 0, edge = 0; for (const d of WX) { if (b[i + d] === 3) edge = 1; else if (b[i + d] === 3 - c) bad++; } return bad + edge < 2; };
  const score = () => { let n = -KOMI; for (const i of WI) { const c = b[i]; if (c) n += c === 1 ? 1 : -1; else { let k = 0, w = 0; for (const d of WD) { if (b[i + d] === 1) k = 1; else if (b[i + d] === 2) w = 1; } n += k - w; } } return n; };
  const b1 = new Int8Array(121).fill(3); s.b.forEach((x, i) => b1[WI[i]] = x); const ko1 = s.ko >= 0 ? WI[s.ko] : -1, E = new Int32Array(81), am = [0, new Int32Array(121), new Int32Array(121)]; let stamp = 0;
  const node = () => ({ n: 0, c: null }); const root = node();
  const open = (nd, c, prior) => { nd.c = []; for (const i of WI) if (!b[i] && i !== ko && !eye(i, c)) { let q = 3, w = 1.5; if (prior) { const h = prior.get(i); if (h === undefined) continue; q = 8; w = 4 + Math.max(-3.5, Math.min(3.5, h * .5)); } else { let nearby = 0; for (const d of WD) if (b[i + d] === 1 || b[i + d] === 2) nearby = 1; const r = Math.floor(i / W), k = i % W, e = Math.min(r, k, 10 - r, 10 - k); w = 1.5 + (nearby ? .25 : 0) - (e === 1 ? .5 : 0); } nd.c.push({ i, n: 0, w: 0, an: q, aw: w, c: null }); } };
  const pr = new Map(H(.3).map(([i, h]) => [WI[i], h])), path = [];
  for (let m = 0; m < o.m; m++) {
    b.set(b1); ko = ko1; let nd = root, c = v, ps = 0; path.length = 0; stamp += 1; const T = [[], [], []];
    while (true) {
      if (!nd.c) { if (nd !== root && nd.n < 4) break; open(nd, c, nd === root ? pr : null); } let bs = null, bv = -1; const lg = Math.log(nd.n + 1);
      for (let k = 0; k < nd.c.length; k++) { const x = nd.c[k]; const be = Math.sqrt(300 / (3 * x.n + 300)), u = (1 - be) * (x.n ? x.w / x.n : .5) + be * x.aw / x.an + .12 * Math.sqrt(lg / (x.n + 1)); if (u > bv) { bv = u; bs = x; } }
      if (!bs) { path.push([nd, null, c]); break; } if (!play(bs.i, c)) { nd.c.splice(nd.c.indexOf(bs), 1); continue; } path.push([nd, bs, c]); T[c].push(bs.i); if (am[1][bs.i] !== stamp && am[2][bs.i] !== stamp) am[c][bs.i] = stamp; c = 3 - c; nd = bs; if (path.length > 60) break;
    }
    for (let k = 0; k < 130 && ps < 2; k++) { let n = 0; for (const i of WI) if (!b[i]) E[n++] = i; let ok = false; while (n) { const r = rnd(n), i = E[r]; E[r] = E[--n]; if (i === ko || eye(i, c) || !play(i, c)) continue; if (am[1][i] !== stamp && am[2][i] !== stamp) am[c][i] = stamp; ok = true; break; } if (ok) ps = 0; else { ps++; ko = -1; } c = 3 - c; }
    const bw = score() > 0; for (const [nd, x, c] of path) { nd.n === undefined || nd === root && nd.n++; const w = (c === 1) === bw ? 1 : 0; if (x) { x.n++; x.w += w; } for (const y of nd.c) if (am[c][y.i] === stamp) { y.an++; y.aw += w; } }
  }
  const best = (root.c || []).filter(x => x.n).sort((x, y) => y.n - x.n)[0]; return best ? (Math.floor(best.i / W) - 1) * 9 + best.i % W - 1 : -1;
}

// ---------- 暗棋：明棋用 alpha-beta；翻棋用還沒出現的棋子算期望值，不偷看
const BV = [0, 60, 32, 18, 12, 9, 22, 5];
const DARK = [{ d: 0, z: 60, s: .45, f: 0 }, { d: 0, z: 28, s: .22, f: 0 }, { d: 1, z: 16, s: .1, f: 0 }, { d: 1, z: 5, s: .03, f: 0 }, { d: 2, z: 2, s: 0, f: 0 }, { d: 3, z: 1, s: 0, f: 1 }, { d: 4, z: .7, s: 0, f: 1 }, { d: 6, z: .5, s: 0, f: 2 }, { d: 9, z: .4, s: 0, f: 3 }], DLIM = [1e9, 1e9, 1e9, 1e9, 1e9, 5e4, 3e4, 8e4, 2.2e5];
export function darkMove(s, p, lv, gen, outranks) {
  const o = opt(DARK, lv), lim = opt(DLIM, lv), sg = s.col[p], b = [...s.b], up = [...s.up], hid = range(32).filter(i => b[i] && !up[i]); if (!sg) return { u: hid[rnd(hid.length)] };
  const left = {}; hid.forEach(i => left[b[i]] = (left[b[i]] || 0) + 1); hid.forEach(i => b[i] = 99); // 蓋著的棋只當障礙，不看內容
  const kinds = Object.entries(left).map(([v, n]) => [+v, n / hid.length]), G = (sg) => gen(b, up, sg); let nodes = 0;
  const own = g => kinds.reduce((t, [v, q]) => t + (v * g > 0 ? 1 : 0), 0);
  const ev = g => { let t = 0; const A = [], B = []; for (let i = 0; i < 32; i++) if (up[i] && b[i]) { const k = Math.abs(b[i]); if (b[i] * g > 0) { t += BV[k]; A.push([i, k]); } else { t -= BV[k]; B.push([i, k]); } } const dist = (X, Y) => { let z = 0; for (const [i, k] of X) { if (k === 6) continue; let m = 9; for (const [j, e] of Y) if (outranks(k, e)) m = Math.min(m, Math.abs((i >> 3) - (j >> 3)) + Math.abs((i & 7) - (j & 7)) - BV[e] * .02); z += m < 9 ? (9 - m) * .12 : 0; } return z; }; return t + dist(A, B) - dist(B, A); };
  const neg = (g, d, al, be, q, ply) => {
    if (++nodes > lim) throw STOP; let bv = -1e9, M; if (d <= 0) { bv = ev(g); if (q <= 0 || bv >= be) return bv; if (bv > al) al = bv; M = G(g).filter(m => b[m[1]]); } else { M = G(g); if (!M.length && !hid.length) return -900 + ply; }
    M.sort((x, y) => (b[y[1]] ? BV[Math.abs(b[y[1]])] : 0) - (b[x[1]] ? BV[Math.abs(b[x[1]])] : 0));
    for (const [f, t] of M) { const x = b[t], v = b[f]; b[t] = v; b[f] = 0; up[t] = 1; up[f] = 0; let r; try { r = !hid.length && x && !own(-g) && !b.some(z => z && z !== 99 && z * g < 0) ? 900 - ply : -neg(-g, d - 1, -be, -al, d <= 0 ? q - 1 : q, ply + 1); } finally { b[f] = v; b[t] = x; up[f] = 1; up[t] = x ? 1 : 0; } if (r > bv) bv = r; if (r > al) al = r; if (al >= be) return bv; }
    if (d > 0 && hid.length) { const r = -neg(-g, d - 1, -be, -al, q, ply + 1) - .5; if (r > bv) bv = r; } return bv;
  };
  const M = G(sg).map(([f, t]) => ({ f, t })), all = [...M, ...hid.map(u => ({ u }))]; if (Math.random() < o.s) return all[rnd(all.length)]; const seen = s.fx2 || [];
  // 翻棋：平均每種可能
  const flip = u => { let t = 0; up[u] = 1; const h = hid.indexOf(u); hid.splice(h, 1); try { for (const [v, q] of kinds) { b[u] = v; t += q * -neg(-sg, o.f, -1e9, 1e9, 3, 1); } } finally { b[u] = 99; up[u] = 0; hid.splice(h, 0, u); } return t; };
  let F = []; if (hid.length) { if (o.d < 1) F = [[{ u: hid[rnd(hid.length)] }, ev(sg) + 2]]; else { const L = [...hid].sort(() => Math.random() - .5).slice(0, o.f ? 14 : 4); try { F = L.map(u => [{ u }, flip(u)]); } catch (e) { if (e !== STOP) throw e; F = [[{ u: L[0] }, ev(sg)]]; } } F.forEach(x => x[1] += Math.random() * o.z); F.sort((x, y) => y[1] - x[1]); }
  nodes = 0; const bias = M.map(m => Math.random() * o.z - (s.mv && s.bk?.includes(m.f * 32 + m.t) ? 1.5 : 0)); let ord = M.map((m, i) => [m, i, b[m.t] ? 1 : 0]).sort((x, y) => y[2] - x[2]), ans = null, val = -1e9;
  for (let d = 0; d <= o.d && M.length; d++) { let bv = -1e9, bm = null; const R = []; try { for (const [m, i] of ord) { const { f, t } = m, x = b[t], v = b[f]; b[t] = v; b[f] = 0; up[t] = 1; up[f] = 0; let r; try { r = -neg(-sg, d - 1, -1e9, o.z > 4 ? 1e9 : -bv + o.z + 1.5, lv < 3 ? 0 : 4, 1); } finally { b[f] = v; b[t] = x; up[f] = 1; up[t] = x ? 1 : 0; } r += bias[i]; R.push([m, i, r]); if (r > bv) { bv = r; bm = m; } } } catch (e) { if (e !== STOP) throw e; break; } ans = bm; val = bv; ord = R.sort((x, y) => y[2] - x[2]); }
  return F.length && (!ans || F[0][1] >= val) ? F[0][0] : ans;
}

// ---------- 跳棋：兩人對弈看雙方，三、四人只規劃自己的路
const HOPS = [{ d: 1, z: 14, s: .45, w: 99 }, { d: 1, z: 8, s: .25, w: 99 }, { d: 1, z: 4.5, s: .12, w: 99 }, { d: 1, z: 2.2, s: .04, w: 99 }, { d: 1, z: .4, s: 0, w: 99 }, { d: 2, z: 1.3, s: 0, w: 8 }, { d: 3, z: .1, s: 0, w: 12 }, { d: 3, z: .1, s: 0, w: 10 }, { d: 4, z: .05, s: 0, w: 14 }];
export function hopMove(b, p, lv, moves, cost, foe) {
  const o = opt(HOPS, lv); b = [...b]; const go = ([f, t], q) => { b[f] = -1; b[t] = q; }, L = moves(b, p); if (Math.random() < o.s) return L[rnd(L.length)]; const two = foe >= 0 && lv >= 8;
  // 全部到家時 cost 剛好是 2.8；給大獎勵，避免一直拖著不走最後一步
  const val = () => { const c = cost(b, p), e = two ? cost(b, foe) : 0; return c < 2.9 ? -1000 : two && e < 2.9 ? 1000 : c - e; }, top = (q, w) => { const g = q === p ? 1 : -1; return moves(b, q).map(m => { go(m, q); const c = val() * g; go([m[1], m[0]], q); return [m, c]; }).sort((x, y) => x[1] - y[1]).slice(0, w); };
  const plan = (d, q, al, be) => { // 值越小對自己越好
    const now = val(); if (d <= 0 || Math.abs(now) > 900) return now; const T = top(q, o.w); if (!T.length) return now; if (d === 1) return q === p ? T[0][1] : -T[0][1];
    if (!two) { let v = 1e9; for (const [m, c] of T) { go(m, p); v = Math.min(v, c * .3 + Math.min(c, plan(d - 1, p)) * .7); go([m[1], m[0]], p); } return v; }
    if (q === p) { let v = 1e9; for (const [m] of T) { go(m, q); v = Math.min(v, plan(d - 1, foe, al, Math.min(be, v))); go([m[1], m[0]], q); if (v <= al) break; } return v; }
    let v = -1e9; for (const [m] of T) { go(m, q); v = Math.max(v, plan(d - 1, p, Math.max(al, v), be)); go([m[1], m[0]], q); if (v >= be) break; } return v;
  };
  let best = L[0], bv = 1e9; for (const [m, c] of top(p, o.d > 1 ? Math.max(o.w, 20) : 99)) { go(m, p); const v = (o.d > 1 ? two ? plan(o.d - 1, foe, -1e9, 1e9) + c * .15 : c * .5 + Math.min(c, plan(o.d - 1, p)) : c) + Math.random() * o.z; go([m[1], m[0]], p); if (v < bv) { bv = v; best = m; } } return best;
}
