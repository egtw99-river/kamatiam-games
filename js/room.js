// 房間邏輯：每台裝置都有完整狀態，其中一台負責排序（host）；host 離線時由其他人自動接手。
export const HB = 8000, AWAY = 21000, SETTLE = 2500, MAX = 4;
const clone = o => JSON.parse(JSON.stringify(o));
const rid = () => Math.random().toString(36).slice(2, 10);
export const newer = (a, b) => !b || a.t > b.t || (a.t === b.t && (a.v > b.v || (a.v === b.v && a.host < b.host)));
export const isBot = p => p.startsWith('bot');
export const BOTS = { bot1: ['阿電', '🤖'], bot2: ['小腦', '👾'], bot3: ['鐵齒', '🦾'] };

/** 套用一步；不合法回傳 null。 */
export function applyAct(G, s, seat, a) {
  if (s.over || s.wait || !G.turn(s).includes(seat)) return null;
  const c = clone(s); let r; try { r = G.act(c, seat, a); } catch { return null; }
  return r === false ? null : c;
}

export class Room {
  constructor({ net, me, store, games, now = Date.now, onChange = () => {}, onEmote = () => {}, think = null }) {
    Object.assign(this, { net, me, store, games, now, onChange, onEmote, think });
    this.R = store.get('R') || null; this.recs = new Map((store.get('recs') || []).map(r => [r.i, r])); this.names = store.get('names') || {};
    this.seen = new Map(); this.pend = []; this.settle = Infinity; this.paused = false; this.netIds = new Set(); this.hb = 0; this.aid = 0; this.keepAt = 0; this.pubAt = 0;
  }
  // ---- 狀態查詢
  get settled() { return this.now() >= this.settle; }
  get host() { return this.R?.host === this.me.p; }
  get busy() { return this.pend.some(x => x.type === 'act' || x.type === 'start'); }
  member(p = this.me.p) { return this.R?.members.find(m => m.p === p); }
  online(p) { return p === this.me.p || this.now() - (this.seen.get(p) ?? -1e15) < AWAY; }
  who(p) { if (BOTS[p]) return { n: BOTS[p][0], a: BOTS[p][1] }; const m = this.member(p); if (m) return m; const x = this.names[p]; return x ? { n: x[0], a: x[1] } : { n: '？', a: '👤' }; }
  get match() { return this.R?.m; }
  get seat() { return this.match ? this.match.seats.indexOf(this.me.p) : -1; }
  records() { const c = this.R?.clr || 0; return [...this.recs.values()].filter(r => r.t > c).sort((a, b) => a.t - b.t); }

  // ---- 生命週期
  connected() { this.settle = Math.min(this.settle, this.now() + SETTLE); this.beat({ hi: 1 }); this.onChange(); }
  pause() { this.beat({ off: 1 }); if (this.host) this.keep(true); this.paused = true; clearTimeout(this.timer); this.timer = null; }
  resume() { this.paused = false; this.settle = this.now() + SETTLE; this.hb = 0; this.beat({ hi: 1 }); this.onChange(); }
  beat(x = {}) { this.hb = this.now(); this.net.send('p', this.me.p, { ...x, v: this.R ? [this.R.t, this.R.v] : [0, 0] }); }

  tick() {
    if (this.paused) return;
    // 自己斷網時不搶主機；連回來先聽別人的最新狀態，避免用舊牌局蓋掉大家
    if (this.net.online === 0) { this.lost = true; return; }
    if (this.lost) { this.lost = false; if (this.settle < Infinity) return this.resume(); }
    if (this.now() - this.hb > HB) this.beat();
    if (!this.settled) return;
    // 主機安靜太久先連續點名，真的沒回應才接手，避免漏收訊息就誤判離線
    if (this.R && !this.host && this.now() - (this.seen.get(this.R.host) ?? 0) > 13000 && this.member(this.R.host)) this.beat({ hi: 1 });
    if (!this.R) { this.R = { t: 1, v: 0, host: this.me.p, members: [{ p: this.me.p, n: this.me.n, a: this.me.a }], m: null, acks: {}, auto: {}, clr: 0 }; this.commit(); }
    else if (!this.host && !this.online(this.R.host) && this.now() >= this.settle + 4000) {
      const on = this.R.members.filter(m => this.online(m.p));
      if (!on.length || on[0].p === this.me.p) { this.R = clone(this.R); this.R.t++; this.R.host = this.me.p; this.commit(); }
    }
    const m = this.member();
    if (!this.pend.some(x => x.type === 'join') && (m ? m.n !== this.me.n || m.a !== this.me.a : this.R.members.length < MAX)) this.send('join', { n: this.me.n, a: this.me.a });
    if (this.host && this.match?.ask && !this.match.s.over && !this.waiting().length) { this.R = clone(this.R); this.R.m = null; this.commit(); }
    if (this.host) { this.drain(); if (!this.timer) this.schedule(); }
    else if (this.pend.length && this.now() - this.pend[0].at > 2500) this.flush();
    this.syncRecs();
  }

  // ---- 送出要求
  send(type, d = {}) {
    this.aid = Math.max(this.aid + 1, this.now(), (this.R?.acks[this.me.p] || 0) + 1);
    this.pend.push({ aid: this.aid, type, d, at: 0 }); if (this.host && this.settled) this.drain(); else if (this.pend.length === 1) this.flush(); this.onChange();
  }
  flush() { const x = this.pend[0]; if (!x) return; x.at = this.now(); this.net.send('a', this.me.p, { aid: x.aid, type: x.type, d: x.d }); }
  drain() { while (this.pend.length && this.host) { const x = this.pend.shift(); this.handle(this.me.p, x); } }
  emote(e) { this.net.send('e', this.me.p, e); this.onEmote(this.me.p, e); }

  // ---- 收訊
  recv(c, f, d) {
    if (c === 's') { if (this.settled && f !== this.me.p && f === d?.host && newer(d, this.R)) this.seen.set(f, this.now()); this.adopt(d); }
    else if (c === 'h') this.mergeRecs(d);
    else if (f === this.me.p) return;
    else if (c === 'e') this.onEmote(f, String(d).slice(0, 8));
    else if (c === 'p') {
      const was = this.online(f); this.seen.set(f, d.off ? -1e15 : this.now());
      if (d.hi && !this.paused) this.beat();
      if (this.host && !d.off && this.R && (d.v[0] < this.R.t || (d.v[0] === this.R.t && d.v[1] < this.R.v)) && this.now() - this.pubAt > 1200) this.publish();
      if (!d.off && this.host && this.R.auto[f]) { this.R = clone(this.R); delete this.R.auto[f]; this.commit(); }
      if (was !== this.online(f)) this.onChange();
    } else if (c === 'a') {
      this.seen.set(f, this.now());
      if (!this.host || !this.settled || this.paused) return;
      if (d.aid <= (this.R.acks[f] || 0)) return this.publish();
      this.handle(f, d);
    }
  }
  adopt(R) {
    if (!R?.members || !newer(R, this.R)) { if (this.host && R?.host !== this.me.p && this.now() - this.pubAt > 1200) this.publish(); return; }
    this.R = R; this.store.set('R', R); clearTimeout(this.timer); this.timer = null;
    const ack = R.acks[this.me.p] || 0, n = this.pend.length; this.pend = this.pend.filter(x => x.aid > ack);
    if (this.pend.length && this.pend.length < n) this.flush();
    this.record(); this.onChange();
  }

  // ---- host 專用
  handle(f, { aid, type, d }) {
    this.R = clone(this.R); const R = this.R, m = R.m, mem = R.members.find(x => x.p === f);
    R.acks[f] = Math.max(aid, R.acks[f] || 0);
    if (type === 'join') { if (mem) { mem.n = String(d.n).slice(0, 8); mem.a = String(d.a).slice(0, 8); } else if (R.members.length < MAX) R.members.push({ p: f, n: String(d.n).slice(0, 8), a: String(d.a).slice(0, 8) }); }
    else if (!mem) { /* 不是房內成員 */ }
    else if (type === 'kick') { if (!this.online(d.p) && !(m && !m.s.over && m.seats.includes(d.p))) { R.members = R.members.filter(x => x.p !== d.p); delete R.acks[d.p]; } }
    else if (type === 'start') this.begin(d);
    else if (type === 'quit') { if (m && m.id === d.mid && !m.s.over && m.seats.includes(f)) this.quit(m, f, d); }
    else if (type === 'auto') { if (m && !this.online(d.p)) R.auto[d.p] = 1; }
    else if (type === 'clear') R.clr = this.now();
    else if (type === 'act' && m && m.id === d.mid) { const s = applyAct(this.games[m.g], m.s, m.seats.indexOf(f), d.a); if (s) m.s = s; }
    this.commit();
  }
  /** 中途離開：其他在線的真人都同意才結束，不計分。電腦和離線的人不用等。 */
  quit(m, f, d) {
    if (d.no) { if (m.ask?.id === d.no) { m.no = { id: d.no, p: f }; m.ask = null; } return; }
    if (d.yes) { if (m.ask?.id === d.yes && !m.ask.ok.includes(f)) m.ask.ok.push(f); }
    else if (!m.ask) m.ask = { id: rid(), by: f, ok: [f] }; else if (!m.ask.ok.includes(f)) m.ask.ok.push(f);
    if (m.ask && !this.waiting(m).length) this.R.m = null;
  }
  waiting(m = this.match) { return m?.ask ? m.seats.filter(p => !isBot(p) && !m.ask.ok.includes(p) && this.online(p)) : []; }
  begin({ g, seats, lv }) {
    const R = this.R, G = this.games[g]; if (!G || (R.m && !R.m.s.over)) return;
    seats = [...new Set(seats)].filter(p => BOTS[p] || R.members.some(m => m.p === p));
    if (seats.length < G.min || seats.length > G.max) return;
    for (let i = seats.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [seats[i], seats[j]] = [seats[j], seats[i]]; }
    R.auto = {}; R.m = { id: rid(), g, seats, s: G.init(seats.length) };
    if (G.levels && seats.some(isBot)) R.m.lv = Math.min(9, Math.max(1, Math.round(+lv) || 5)); // 電腦棋力 1–9
  }
  commit() { this.R.v++; this.record(); this.store.set('R', this.R); this.publish(); this.schedule(); this.onChange(); }
  publish() { this.pubAt = this.now(); this.net.send('s', this.me.p, this.R); this.keep(); }
  keep(force) {
    if (force) { clearTimeout(this.kt); this.kt = null; return this.net.send('s', this.me.p, this.R, 's'); }
    if (!this.kt) this.kt = setTimeout(() => { this.kt = null; if (this.host) this.net.send('s', this.me.p, this.R, 's'); }, 1200); // 保存兼補送：漏掉即時訊息的人最慢 1.2 秒補上
  }
  schedule() {
    clearTimeout(this.timer); this.timer = null;
    const m = this.match; if (!this.host || this.paused || !m || m.s.over) return;
    const G = this.games[m.g], s = m.s, go = (ms, fn) => { const v = this.R.v; this.timer = setTimeout(() => { this.timer = null; if (!this.host || this.paused || this.R.v !== v) return; this.R = clone(this.R); fn(this.R.m); this.commit(); }, ms); };
    if (s.wait) return go(s.wait, m => { delete m.s.wait; G.tick(m.s); });
    const b = G.turn(s).find(i => isBot(m.seats[i]) || this.R.auto[m.seats[i]]);
    if (b === undefined) return;
    const move = m => { const x = applyAct(G, m.s, b, G.bot(m.s, b, m.lv)); if (x) m.s = x; };
    if (!this.think || !G.levels) return go(s.par ? 350 : 1100, move);
    // 棋類在背景思考；太久沒回應就改在這裡直接算
    const v = this.R.v, t0 = this.now(), ok = () => this.host && !this.paused && this.R.v === v; go(25000, move);
    this.think(m.g, s, b, m.lv).then(a => setTimeout(() => { if (!ok()) return; clearTimeout(this.timer); this.timer = null; this.R = clone(this.R); const x = applyAct(G, this.R.m.s, b, a); if (x) this.R.m.s = x; else move(this.R.m); this.commit(); }, Math.max(0, 1100 - (this.now() - t0))), () => { if (ok()) go(300, move); });
  }

  // ---- 戰績：各裝置各存一份，聯集合併，不會互相覆蓋
  record() {
    const m = this.match, o = m?.s.over; if (!o || this.recs.has(m.id)) return;
    if (m.seats.some(isBot)) return;
    const r = { i: m.id, t: m.t || this.now(), g: m.g, r: m.seats.map((p, i) => [p, o.rank[i], o.score[i]]) };
    if (this.host) { m.t = r.t; } else if (!m.t) return;
    this.recs.set(r.i, r); this.saveRecs(); if (this.host) this.syncRecs(true);
  }
  saveRecs() { for (const m of this.R?.members || []) this.names[m.p] = [m.n, m.a]; this.store.set('recs', [...this.recs.values()]); this.store.set('names', this.names); }
  mergeRecs({ recs = [], nm = {} }) {
    let n = 0; for (const p in nm) if (!this.names[p]) this.names[p] = nm[p];
    for (const r of recs) { this.netIds.add(r.i); if (!this.recs.has(r.i) && Array.isArray(r.r)) { this.recs.set(r.i, r); n++; } }
    if (n) { this.saveRecs(); this.onChange(); }
  }
  syncRecs(force) {
    if (!force && this.now() - this.keepAt < 20000) return; this.keepAt = this.now();
    const bucket = r => Math.floor(r.t / 12096e5), miss = new Set(); // 兩週一包
    for (const r of this.recs.values()) if (!this.netIds.has(r.i)) miss.add(bucket(r));
    for (const b of miss) { const recs = [...this.recs.values()].filter(r => bucket(r) === b); recs.forEach(r => this.netIds.add(r.i)); this.net.send('h', this.me.p, { recs, nm: this.names }, `h/${this.me.p}/${b}`); }
  }
}

/** 排行榜：每贏過一位對手 1 分，單獨或並列第一再加 1 分。 */
export function standings(recs, { game, since = 0 } = {}) {
  const T = {};
  for (const r of recs) {
    if (r.t < since || (game && r.g !== game)) continue;
    const allTie = r.r.every(x => x[1] === 1);
    for (const [p, rank] of r.r) {
      const x = T[p] ||= { p, pts: 0, n: 0, w: 0, streak: 0, best: 0 };
      const win = rank === 1 && !allTie; x.n++; x.pts += r.r.filter(y => y[1] > rank).length + (win ? 1 : 0);
      if (win) { x.w++; x.best = Math.max(x.best, ++x.streak); } else x.streak = 0;
    }
  }
  return Object.values(T).sort((a, b) => b.pts - a.pts || b.w - a.w || a.n - b.n);
}
