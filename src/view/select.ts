// The page where both fighters are chosen. Everyone stands along the bottom; the two who will fight stand large in the
// middle (drawn by the stage), and what they are is written on the outside of each.
import gsap from 'gsap';
import { ROSTER } from '../sim/moves';
import { LOOKS } from './fighter';
import { twinTone } from './fx';
import { Hud, LOCK, TRAITS, TWIN, letters } from './hud';
import { both, cap, currentDevice } from './pads';
import { crackle } from './crackle';

const reach = (id: string) => { const b = ROSTER[id]!.moves['5J']!.box; return b.x + b.w; };
/** 0..1 against everyone who can be picked, never quite empty. */
function stats(id: string, all: string[]): [string, number][] {
  const of: [string, (q: string) => number][] = [
    ['SPEED', (q) => ROSTER[q]!.walk * 3 + ROSTER[q]!.dash],
    ['POWER', (q) => ROSTER[q]!.moves['5JJJ']!.damage],
    ['REACH', reach],
    ['HEALTH', (q) => ROSTER[q]!.hp],
  ];
  return of.map(([name, f]) => { const v = all.map(f), lo = Math.min(...v), hi = Math.max(...v); return [name, 0.28 + 0.72 * ((f(id) - lo) / Math.max(1, hi - lo))]; });
}

export class Select {
  private root: HTMLElement; private cards: HTMLElement[]; private tiles: HTMLElement[]; private at = -1; private picked = [-1, -1];
  /** The second player on the same fighter as the first: the other colours. */
  private twin(side: number) { return side === 1 && this.picked[0] === this.picked[1]; }
  private tone(side: number, i: number) { const c = LOOKS[this.cast[i]!]!.trail; return this.twin(side) ? twinTone(c) : c; }
  constructor(private hud: Hud, private cast: readonly string[], private on: { focus: (i: number) => void; choose: () => void }, private words: { ask: [string, string]; stamp: [string, string] }, private glow: { on: boolean; flip: (on: boolean) => void; /** Not before the story is over. */ locked?: boolean; refuse?: () => void } | null = null, /** The other one chooses at the same time, on another screen. */ private apart = false) {
    const card = (c: string) => `<div class="card ${c}"><div class="nm worn"></div><ul class="traits"></ul><div class="stats4"></div><div class="getting">LOADING</div><div class="chosen">${apart ? 'READY' : words.stamp[c === 'a' ? 0 : 1]}</div></div>`;
    const k = (t: string) => cap(t);
    this.root = hud.open('pickp', `${card('a')}${card('b')}<div class="turn"></div>${glow ? `<button class="glow${glow.locked ? ' shut' : ''}"><i></i>${glow.locked ? LOCK : ''}<span>FULL AURA</span><b></b></button>` : ''}<div class="strip">${cast.map((c) => `<button class="tile"><img alt=""><span class="tag">${words.stamp[0]}</span><span class="tag two">${words.stamp[1]}</span><b>${ROSTER[c]!.name}</b></button>`).join('')}</div><button class="take">${apart ? 'READY' : 'CHOOSE'}</button>
      <div class="help">${both(`${k('A')}${k('D')} choose ${glow && !glow.locked ? `${k('W')} full aura ` : ''}${k('SPACE')} ${apart ? 'ready' : 'take'} ${k('ESC')} ${apart ? 'leave' : 'back'}`, '')}</div>`);
    this.root.classList.toggle('apart', apart); this.root.querySelector('.take')!.addEventListener('click', (e) => { e.stopPropagation(); this.on.choose(); });
    this.cards = [...this.root.querySelectorAll<HTMLElement>('.card')]; this.tiles = [...this.root.querySelectorAll<HTMLElement>('.tile')];
    this.tiles.forEach((t, i) => {
      t.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') on.focus(i); });
      // a finger first looks, then takes
      t.addEventListener('click', (e) => { e.stopPropagation(); if ((apart || currentDevice() === 'touch') && this.at !== i) on.focus(i); else if (!apart) on.choose(); });
    });
    const g = this.root.querySelector<HTMLElement>('.glow'); if (g) crackle(g, () => !!this.glow?.on);
    this.root.querySelector('.glow')?.addEventListener('click', (e) => { e.stopPropagation(); this.flip(); }); this.mark();
    this.faces();
    gsap.timeline()
      .fromTo(this.tiles, { y: 460, rotation: (i: number) => (i % 2 ? 24 : -20) }, { y: 0, rotation: 0, duration: 0.44, stagger: 0.05, ease: 'back.out(1.35)' }, 0.1)
      .fromTo(this.root.querySelector('.turn'), { yPercent: -260, rotation: -9 }, { yPercent: 0, rotation: 0, duration: 0.34, ease: 'back.out(1.7)' }, 0.2)
      .fromTo(this.root.querySelector('.help'), { yPercent: 300 }, { yPercent: 0, duration: 0.3, ease: 'power3.out' }, 0.5);
  }

  /** Full aura on or off. */
  flip() { const g = this.glow; if (!g) return; if (g.locked) { g.refuse?.(); gsap.fromTo(this.root.querySelector('.glow'), { x: -16 }, { x: 0, duration: 0.45, ease: 'elastic.out(1.4, 0.25)' }); return; } g.on = !g.on; this.mark(); g.flip(g.on); gsap.fromTo(this.root.querySelector('.glow'), { scale: 1.3, rotation: g.on ? -7 : 5 }, { scale: 1, rotation: -2, duration: 0.34, ease: 'back.out(3)' }); }
  private mark() { const e = this.root.querySelector('.glow'); if (!e) return; e.classList.toggle('on', this.glow!.on); e.querySelector('b')!.textContent = this.glow!.locked ? 'FINISH THE STORY' : this.glow!.on ? 'ON' : 'OFF'; }

  /** Put in whatever portraits are ready; the rest follow as their fighters arrive. */
  faces() { this.tiles.forEach((t, i) => { const img = t.querySelector('img')!, id = this.cast[i]!, src = (!this.apart && this.at === i && this.twin(1) && this.hud.faces[id + TWIN]) || this.hud.faces[id]; img.style.visibility = src ? '' : 'hidden'; if (src && img.src !== src) img.src = src; }); }

  show(side: 0 | 1, i: number) {
    this.picked[side] = i; const id = this.cast[i]!, d = side ? 1 : -1, tone = this.tone(side, i);
    this.fill(side, i); if (this.apart && !side && this.picked[1]! >= 0) this.cards[1]!.style.setProperty('--tone', this.tone(1, this.picked[1]!));
    // over the network the right side is somebody else's: their mark moves along the tiles, the big one stays yours
    if (this.apart && side) this.tiles.forEach((t, k) => t.classList.toggle('theirs', k === i));
    else {
      if (!this.apart) this.says(this.words.ask[side]); this.at = i;
      this.tiles.forEach((t, k) => { t.classList.toggle('on', k === i); t.style.setProperty('--tone', tone); }); this.faces();
    }
    gsap.fromTo(this.tiles[i]!, { y: -26 }, { y: 0, duration: 0.34, ease: 'back.out(2.6)' });
    const q = gsap.utils.selector(this.cards[side]!), v = stats(id, [...this.cast]);
    gsap.fromTo(q('.nm .l u'), { x: d * 420, skewX: d * -40, opacity: 0 }, { x: 0, skewX: 0, opacity: 1, duration: 0.3, stagger: 0.022, ease: 'expo.out' });
    gsap.fromTo(q('.traits li'), { x: d * 420, rotation: d * 10 }, { x: 0, rotation: 0, duration: 0.32, stagger: 0.05, delay: 0.06, ease: 'back.out(1.4)' });
    gsap.fromTo(q('.stat span'), { opacity: 0, x: d * 60 }, { opacity: 1, x: 0, duration: 0.2, stagger: 0.04, delay: 0.12 });
    gsap.fromTo(q('.stat i'), { scaleX: 0 }, { scaleX: (k: number) => v[k]![1], duration: 0.42, stagger: 0.05, delay: 0.14, ease: 'expo.out' });
  }
  /** The line on top. */
  says(text: string) { const turn = this.root.querySelector('.turn')!; if (turn.textContent !== text) { turn.textContent = text; gsap.fromTo(turn, { scaleX: 0 }, { scaleX: 1, duration: 0.3, ease: 'back.out(1.8)' }); } }
  private fill(side: 0 | 1, i: number) {
    const id = this.cast[i]!, card = this.cards[side]!, name = ROSTER[id]!.name;
    card.classList.add('live'); card.style.setProperty('--tone', this.tone(side, i));
    const nm = card.querySelector<HTMLElement>('.nm')!; nm.style.setProperty('--fit', String(Math.min(1, 5.6 / name.length))); nm.innerHTML = letters(name, 0.7);
    card.querySelector('.traits')!.innerHTML = TRAITS[id]!.map((t) => `<li>${t}</li>`).join('');
    card.querySelector('.stats4')!.innerHTML = stats(id, [...this.cast]).map(([t, v]) => `<div class="stat"><span>${t}</span><i style="transform:scaleX(${v})"></i></div>`).join('');
  }

  /** Is this side's fighter still on its way? */
  getting(side: 0 | 1, yes: boolean) { this.cards[side]!.classList.toggle('waits', yes); }
  /** Over the network a choice can be taken back until both have made it. */
  ready(side: 0 | 1, yes: boolean, i: number) {
    if (yes === this.cards[side]!.classList.contains('locked')) return;
    if (yes) this.lock(side, i); else { this.cards[side]!.classList.remove('locked'); if (!side) this.tiles.forEach((t) => t.classList.remove('mine')); }
    if (!side) { const b = this.root.querySelector('.take')!; b.textContent = yes ? 'CHANGE' : 'READY'; b.classList.toggle('done', yes); }
  }
  /** Taken: a stamp on the card and on the tile. */
  lock(side: 0 | 1, i: number) {
    this.picked[side] = i; const card = this.cards[side]!; if (!card.classList.contains('live')) this.fill(side, i);
    card.classList.add('locked'); if (side === 0) this.tiles.forEach((t, k) => t.classList.toggle('mine', k === i));
    gsap.fromTo(card.querySelector('.chosen'), { scale: 4.5, opacity: 0, rotation: 30 }, { scale: 1, opacity: 1, rotation: 0, duration: 0.18, ease: 'power4.in' });
  }
}
