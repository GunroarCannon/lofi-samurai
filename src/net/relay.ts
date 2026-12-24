// The long way round: public MQTT brokers pass small messages on between strangers. Everything goes to all of them at once
// and the quickest wins; one that breaks off is called again. They see a room code and button presses, nothing about who plays.
const BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
const enc = new TextEncoder(), dec = new TextDecoder(), word = (s: string) => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const pack = (head: number, body: number[]) => { const len: number[] = []; let n = body.length; do { let d = n % 128; n = Math.floor(n / 128); if (n) d |= 128; len.push(d); } while (n); return Uint8Array.from([head, ...len, ...body]); };

export class Relay {
  /** Has any of them ever answered? */
  reached = false; private lines: (WebSocket | null)[] = BROKERS.map(() => null); private ready = BROKERS.map(() => false); private topics: string[] = [];
  private done = false; private timer: ReturnType<typeof setInterval>;
  constructor(private got: (topic: string, d: unknown) => void) { BROKERS.forEach((_, i) => this.call(i)); this.timer = setInterval(() => { this.ready.forEach((r, i) => { if (r) this.lines[i]!.send(pack(0xc0, [])); }); }, 25000); }
  private call(i: number) {
    if (this.done) return; let ws: WebSocket; try { ws = new WebSocket(BROKERS[i]!, 'mqtt'); } catch { return; } this.lines[i] = ws; ws.binaryType = 'arraybuffer';
    let rest = new Uint8Array(0);
    ws.onopen = () => ws.send(pack(0x10, [...word('MQTT'), 4, 2, 0, 60, ...word(`c${crypto.getRandomValues(new Uint32Array(2)).join('')}`.slice(0, 22))]));
    ws.onclose = () => { if (this.lines[i] === ws) { this.ready[i] = false; this.lines[i] = null; if (!this.done) setTimeout(() => { if (!this.lines[i]) this.call(i); }, 1500); } };
    ws.onmessage = (e: MessageEvent<ArrayBuffer>) => {
      const b = new Uint8Array(rest.length + e.data.byteLength); b.set(rest); b.set(new Uint8Array(e.data), rest.length); let at = 0;
      while (at + 1 < b.length) {
        let i2 = at + 1, len = 0, k = 1, c = 128; while (c & 128 && i2 < b.length && k <= 2097152) { c = b[i2++]!; len += (c & 127) * k; k *= 128; }
        if (c & 128 || i2 + len > b.length) break; const type = b[at]! >> 4, p = b.subarray(i2, i2 + len); at = i2 + len;
        if (this.lines[i] !== ws) return;
        if (type === 2) { if (p[1]) { ws.close(); return; } this.ready[i] = this.reached = true; for (const t of this.topics) this.ask(i, t); }
        else if (type === 3 && len > 2) { const n = (p[0]! << 8) | p[1]!; let d: unknown; try { d = JSON.parse(dec.decode(p.subarray(2 + n))); } catch { continue; } this.got(dec.decode(p.subarray(2, 2 + n)), d); }
      }
      rest = b.slice(at);
    };
  }
  private ask(i: number, t: string) { this.lines[i]!.send(pack(0x82, [0, 1, ...word(t), 0])); }
  listen(t: string) { this.topics.push(t); this.ready.forEach((r, i) => { if (r) this.ask(i, t); }); }
  say(t: string, d: unknown) { const p = pack(0x30, [...word(t), ...enc.encode(JSON.stringify(d))]); this.ready.forEach((r, i) => { const w = this.lines[i]; if (r && w?.readyState === 1 && w.bufferedAmount < 60000) w.send(p); }); }
  /** Back from another app: the lines may look open and be long dead. */
  wake() { this.lines.forEach((w, i) => { this.lines[i] = null; this.ready[i] = false; w?.close(); this.call(i); }); }
  close() { if (this.done) return; this.done = true; clearInterval(this.timer); for (const w of this.lines) w?.close(); }
}
