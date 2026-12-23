// Which thing is in his hands: the keyboard, an Xbox-style pad, a PlayStation pad or a piece of glass. Every key drawn on screen follows it.
export type Device = 'keys' | 'xbox' | 'ps' | 'touch';
let device: Device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
export const currentDevice = () => device;
/** A DualShock or DualSense says so in its name; anything else is labelled as an Xbox pad. */
export const padStyle = (id: string): 'xbox' | 'ps' => (/054c|sony|playstation|dualshock|dualsense/i.test(id) ? 'ps' : 'xbox');

/** What each key of the keyboard is on a pad: [Xbox, PlayStation, which button of the four (its colour)]. */
const ON_PAD: Record<string, [string, string, string?]> = {
  J: ['X', '□', 'x'], K: ['Y', '△', 'y'], SPACE: ['A', '✕', 'a'], ESC: ['B', '○', 'b'], DASH: ['B', '○', 'b'], SHIFT: ['B', '○', 'b'], I: ['RT', 'R2'],
  W: ['↑', '↑'], S: ['↓', '↓'], A: ['←', '←'], D: ['→', '→'],
};
/** And on glass: two buttons, and a thumb that moves. */
const ON_GLASS: Record<string, string> = { J: 'A1', K: 'A2', SPACE: 'A1', ESC: 'II', DASH: '→→', SHIFT: '→→', I: 'A1+A2', W: '↑', S: '↓', A: '←', D: '→' };
export function label(k: string, on: Device = device): string { if (on === 'touch') return ON_GLASS[k] ?? k; const p = ON_PAD[k]; return on === 'keys' || !p ? (k === 'DASH' ? '→→' : k) : p[on === 'ps' ? 1 : 0]; }
const tint = (k: string, on: Device = device) => (on === 'touch' ? (k === 'J' || k === 'K' ? 'btn-touch' : '') : on === 'keys' ? '' : ON_PAD[k]?.[2] ? `btn-${on}-${ON_PAD[k]![2]}` : '');
/** A key that turns into the pad's button when a pad is picked up. */
export const cap = (k: string, cls = '') => `<b class="k ${cls} ${tint(k)}" data-k="${k}" data-c="${cls}">${label(k)}</b>`;
/** Words that are different on glass: they change by themselves when the thing in his hands does. */
const kept = new Map<string, [string, string]>(); let count = 0;
export function both(keys: string, touch: string): string { const id = `w${count++ % 400}`; kept.set(id, [keys, touch]); return `<span data-both="${id}">${device === 'touch' ? touch : keys}</span>`; }
document.documentElement.dataset.device = device;
/** Called with every key press, every pad press and every finger. */
export function using(d: Device) {
  if (d === device) return; device = d; document.documentElement.dataset.device = d;
  for (const e of document.querySelectorAll<HTMLElement>('[data-both]')) { const w = kept.get(e.dataset.both!); if (w) e.innerHTML = w[d === 'touch' ? 1 : 0]; }
  for (const e of document.querySelectorAll<HTMLElement>('[data-k]')) { const k = e.dataset.k!; e.textContent = label(k); if (e.dataset.c !== undefined) e.className = `k ${e.dataset.c} ${tint(k)}`; }
}

/** Where each button is on the drawing (512 x 361) and what it does in a fight. */
const BUTTONS: [x: number, y: number, r: number, xbox: string, ps: string, colour: string, what: string][] = [
  [348, 113, 15, 'X', '□', 'x', 'Light'], [382, 80, 15, 'Y', '△', 'y', 'Heavy'], [382, 148, 15, 'A', '✕', 'a', 'Jump'], [418, 113, 15, 'B', '○', 'b', 'Dash'],
  [400, 24, 13, 'RB', 'R1', '', 'Dash'], [112, 24, 13, 'LB', 'L1', '', 'Dash'], [293, 115, 11, '≡', '≡', '', 'Pause'],
];
const XBOX: Record<string, string> = { a: '#3fae49', b: '#d8323c', x: '#2f6fd8', y: '#e8b020' }, PS: Record<string, string> = { a: '#8fb6ff', b: '#ff6f7a', x: '#f49ad8', y: '#5fe0c0' };
/** The pad itself, every button marked, and lines from the sticks and shoulders to what they do. */
export function padPicture(base: string): string {
  const ps = device === 'ps', dot = BUTTONS.map(([x, y, r, xb, p, c]) => `<circle cx="${x}" cy="${y}" r="${r * 1.35}" fill="${!ps && c ? XBOX[c] : '#16273f'}" stroke="#eef8fd" stroke-width="2"/><text x="${x}" y="${y + 1}" fill="${ps && c ? PS[c] : c === 'y' ? '#0a1424' : '#fff'}" font-size="${r > 14 ? 21 : 14}">${ps ? p : xb}</text>`).join('');
  const word = (x: number, y: number, t: string, end = 'start') => `<text class="w" x="${x}" y="${y}" text-anchor="${end}">${t}</text>`, line = (d: string) => `<path d="${d}"/>`;
  return `<svg class="padpic" viewBox="-190 -62 892 470"><image href="${base}ui/controller.png" width="512" height="361"/>
    <g class="lead">${line('M108 104 L-16 104')}${line('M182 204 L-16 252')}${line('M96 18 L40 -16 L-16 -16')}${line('M416 18 L470 -16 L528 -16')}${line('M400 72 L528 48')}${line('M438 113 L528 113')}${line('M396 162 L528 178')}${line('M340 130 L372 262 L528 262')}${line('M293 128 L293 372')}</g>${dot}
    ${word(-24, 98, 'Move, crouch', 'end')}${word(-24, 126, 'Away: block', 'end')}${word(-24, 154, 'Double tap: dash', 'end')}${word(-24, 258, 'Move', 'end')}${word(-24, -10, `Dash ${ps ? 'L1' : 'LB'}`, 'end')}${word(-24, -40, `Super ${ps ? 'L2' : 'LT'}`, 'end')}
    ${word(536, -10, `${ps ? 'R1' : 'RB'} Dash`)}${word(536, -40, `${ps ? 'R2' : 'RT'} Super`)}${word(536, 54, 'Heavy')}${word(536, 119, 'Dash')}${word(536, 184, 'Jump')}${word(536, 268, 'Light')}${word(293, 396, 'Pause', 'middle')}</svg>`;
}
