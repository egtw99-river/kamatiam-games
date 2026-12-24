// 連線層：同時連多個公共中繼站（Nostr，wss 443），訊息以房號衍生的金鑰加密。
// 任何一站可用就能玩；同一訊息從多站收到時只處理一次。
import { schnorr } from '../vendor/secp256k1.js';

export const RELAYS = ['wss://relay.primal.net', 'wss://relay.snort.social', 'wss://nos.lol', 'wss://nostr.mom', 'wss://offchain.pub', 'wss://relay.nostr.net'];
const LIVE = 24817, KEEP = 30078;
const enc = new TextEncoder(), dec = new TextDecoder();
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export async function networkOffset(url) {
  try {
    const r = await fetch(url, { method: 'HEAD', cache: 'no-store' }), d = Date.parse(r.headers.get('date'));
    const o = d - Date.now(); return Math.abs(o) > 5000 ? o : 0;
  } catch { return 0; }
}

export class Net {
  constructor({ code, now, onMsg, onStatus = () => {}, relays = RELAYS }) {
    Object.assign(this, { code, now, onMsg, onStatus, relays: relays.map(url => ({ url, ws: null, ok: false, back: 1000, rx: 0 })) });
    this.ids = new Set(); this.stamp = 0; this.ready = false; this.paused = false;
  }
  async start() {
    const base = await crypto.subtle.importKey('raw', enc.encode(this.code), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('kamatiam-games/v1'), iterations: 150000 }, base, 512));
    this.sk = bits.slice(0, 32); this.pk = hex(schnorr.getPublicKey(this.sk));
    this.aes = await crypto.subtle.importKey('raw', bits.slice(32), 'AES-GCM', false, ['encrypt', 'decrypt']);
    this.relays.forEach(r => this.open(r));
  }
  get online() { return this.relays.filter(r => r.ok).length; }
  open(r) {
    clearTimeout(r.timer); if (this.paused) return;
    if (r.ws) { r.ws.onclose = r.ws.onmessage = r.ws.onopen = r.ws.onerror = null; try { r.ws.close(); } catch {} }
    r.ok = false;
    const retry = () => { r.ok = false; this.onStatus(); clearTimeout(r.timer); r.timer = setTimeout(() => this.open(r), r.back); r.back = Math.min(r.back * 2, 30000); };
    let ws; try { ws = r.ws = new WebSocket(r.url); } catch { return retry(); }
    r.timer = setTimeout(() => { if (!r.ok) { ws.onclose = null; try { ws.close(); } catch {} retry(); } }, 10000);
    ws.onopen = () => ws.send(JSON.stringify(['REQ', 'k', { authors: [this.pk], kinds: [LIVE, KEEP] }]));
    ws.onclose = retry; ws.onerror = () => {};
    ws.onmessage = e => {
      r.rx = Date.now(); let d; try { d = JSON.parse(e.data); } catch { return; }
      if (d[0] === 'EOSE') { clearTimeout(r.timer); r.ok = true; r.back = 1000; const first = !this.ready; this.ready = true; this.onStatus(first); }
      else if (d[0] === 'EVENT') this.recv(d[2]);
      else if (d[0] === 'CLOSED') { r.back = 30000; ws.close(); }
    };
  }
  async recv(ev) {
    if (!ev || ev.pubkey !== this.pk || this.ids.has(ev.id)) return;
    this.ids.add(ev.id); if (this.ids.size > 3000) this.ids = new Set([...this.ids].slice(-1000));
    if (ev.kind === KEEP) this.stamp = Math.max(this.stamp, Math.min(ev.created_at, this.now() / 1000 + 600));
    try {
      const b = unb64(ev.content), m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, this.aes, b.subarray(12))));
      this.onMsg(m.c, m.f, m.d);
    } catch {}
  }
  /** keep 有值時為保存型訊息：同名的舊內容會被取代，晚加入的人也收得到。 */
  async send(c, f, d, keep) {
    if (!this.aes) return;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.aes, enc.encode(JSON.stringify({ c, f, d }))));
    const buf = new Uint8Array(12 + ct.length); buf.set(iv); buf.set(ct, 12);
    let at = Math.floor(this.now() / 1000); if (keep) at = this.stamp = Math.max(at, this.stamp + 1);
    const ev = { pubkey: this.pk, created_at: at, kind: keep ? KEEP : LIVE, tags: keep ? [['d', keep]] : [], content: b64(buf) };
    const id = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(JSON.stringify([0, ev.pubkey, ev.created_at, ev.kind, ev.tags, ev.content]))));
    ev.id = hex(id); ev.sig = hex(await schnorr.signAsync(id, this.sk)); this.ids.add(ev.id);
    const s = JSON.stringify(['EVENT', ev]);
    for (const r of this.relays) if (r.ws?.readyState === 1) try { r.ws.send(s); } catch {}
  }
  /** 我們也訂閱自己的訊息，所以久無回音就代表那條連線已死。 */
  check() { for (const r of this.relays) if (r.ok && Date.now() - r.rx > 25000) { r.ok = false; this.open(r); } }
  pause() { this.paused = true; }
  resume(force) { this.paused = false; for (const r of this.relays) if (force || !r.ok) { r.back = 1000; this.open(r); } }
}
