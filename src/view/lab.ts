// The lab: /dev (or ?dev). Every move, scene, dance, clip, effect, screen, transition and sound of the game, one click each, at any speed.
import * as THREE from 'three';
import { cpuInput, newBrain, presses } from '../sim/cpu';
import { Game, MAX_METER, createGame, hitbox, hurtbox, moveOf, step, world } from '../sim/game';
import { ATK, DOWN, LEFT, RIGHT, SPC } from '../sim/input';
import { ROSTER, moveLength } from '../sim/moves';
import { SONG_NAMES, TUNES, type TuneName } from './audio';
import { BLOW_SHOTS, KO_SHOTS, PARRY_SHOT, SUPER_SHOTS, WIN_SHOTS } from './camera';
import type { Lab } from './main';
import type { WipeKind } from './wipe';
import { STORY } from '../story';
import { LOOKS } from './fighter';
import type { Act } from './scenes';

const css = `
.lab { position: fixed; left: 0; top: 0; bottom: 0; width: 322px; z-index: 80; background: #040a18f2; color: #dff3ff; font: 13px/1.35 system-ui, sans-serif; display: flex; flex-direction: column; }
.lab header { padding: 10px 12px 6px; display: flex; justify-content: space-between; align-items: baseline; } .lab header b { font: 24px/1 'Anton'; } .lab a { color: #8fd8ff; }
.lab .tabs { display: flex; flex-wrap: wrap; gap: 4px; padding: 4px 12px 8px; } .lab button { font: 600 12px/1 system-ui, sans-serif; color: #dff3ff; background: #10305a; border: 0; padding: 7px 9px; cursor: pointer; border-radius: 3px; text-align: left; } .lab button:hover { background: #1c5a9c; } .lab button.on { background: #a9e2ff; color: #040a18; }
.lab .list { flex: 1; overflow: auto; padding: 0 12px 12px; } .lab h5 { margin: 12px 0 5px; font: 700 11px/1 system-ui; letter-spacing: .08em; color: #7fc6f2; } .lab .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; } .lab .grid.one { grid-template-columns: 1fr; } .lab .grid small { display: block; font-weight: 400; opacity: .75; margin-top: 3px; }
.lab .bar { border-top: 1px solid #16406f; padding: 8px 12px 10px; display: grid; gap: 7px; } .lab .row { display: flex; gap: 5px; align-items: center; flex-wrap: wrap; } .lab input[type=range] { flex: 1; min-width: 60px; accent-color: #58bdf2; } .lab .info { font: 12px/1.4 ui-monospace, Consolas, monospace; white-space: pre; min-height: 50px; color: #a9d8f5; }
.lab.hide { width: 0; overflow: visible; } .lab.hide > *:not(.toggle) { display: none; } .lab .toggle { position: absolute; left: 100%; top: 40vh; writing-mode: vertical-rl; }
.labgap .hud { left: 322px; }`;

export function startLab(l: Lab) {
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
  l.hud.close(); l.mode = 'lab'; l.stage.group.visible = true;
  let who = 0, act: (() => void) | null = null, loop = false, queue: number[] = [], dummy = 'stand', boxes = false, wait = 0, scene = 'shrine', tab = 'Moves', far = 1100;
  const brain = newBrain(6);
  let training: Game;
  /** Everyone, second forms too. */
  const ALL = [...l.CAST, ...Object.values(l.FORMS)];

  const stageUp = () => { const a = ALL[who]!, b = l.CAST[who === 1 ? 0 : 1]!; void Promise.all([l.ensure(a), l.ensure(b)]).then(ready); };
  const ready = () => {
    training = createGame(ALL[who]!, l.CAST[who === 1 ? 0 : 1]!, 5, true);
    training.phase = 'fight'; training.f[0].x = -far / 2; training.f[1].x = far / 2;
    for (const f of training.f) { f.meter = MAX_METER; f.style = 1000; }
    l.blank(); l.stage.go(scene); l.game = training; l.mode = 'lab';
    l.hud.poster(false); l.setPaper(false); l.showOnly([0, 1]);
    l.hud.setup(training, 0); l.hud.showFight(true);
    for (const v of l.views.values()) v.preview = null;
    queue = [];
  };
  training = createGame('lofi', 'fud', 5, true); ready();

  // ---- the panel
  const root = document.createElement('div'); root.className = 'lab';
  root.innerHTML = `<header><b>LAB</b><span><a href="./">game</a></span></header><div class="tabs"></div><div class="list"></div>
    <div class="bar"><div class="row"><button data-a="pause">Pause</button><button data-a="step">Step 1 frame</button><button data-a="loop">Loop</button><button data-a="reset">Reset</button></div>
    <div class="row"><span class="sp">1.00x</span><input type="range" min="0.05" max="1.5" step="0.05" value="1"></div>
    <div class="row"><button data-a="boxes">Hit boxes</button><button data-a="near">Distance: near</button><select></select></div><div class="info"></div></div><button class="toggle">panel</button>`;
  document.body.append(root); document.body.classList.add('labgap');
  const list = root.querySelector('.list') as HTMLElement, tabs = root.querySelector('.tabs') as HTMLElement, info = root.querySelector('.info') as HTMLElement;
  root.addEventListener('pointerdown', () => l.sound.unlock());
  root.querySelector('.toggle')!.addEventListener('click', () => { root.classList.toggle('hide'); document.body.classList.toggle('labgap'); });
  const btn = (a: string) => root.querySelector(`[data-a=${a}]`) as HTMLButtonElement;
  btn('pause').onclick = () => { l.held = !l.held; btn('pause').classList.toggle('on', l.held); };
  btn('step').onclick = () => { l.held = l.once = true; btn('pause').classList.add('on'); one(); };
  btn('loop').onclick = () => { loop = !loop; btn('loop').classList.toggle('on', loop); };
  btn('reset').onclick = () => { l.wish = null; stageUp(); };
  btn('boxes').onclick = () => { boxes = !boxes; btn('boxes').classList.toggle('on', boxes); };
  btn('near').onclick = () => { far = far === 1100 ? 3600 : 1100; btn('near').textContent = `Distance: ${far === 1100 ? 'near' : 'far'}`; stageUp(); };
  const sel = root.querySelector('select')!; sel.innerHTML = ['stand', 'block', 'parry', 'attack', 'fight back'].map((d) => `<option>${d}</option>`).join(''); sel.onchange = () => { dummy = sel.value; };
  const range = root.querySelector('input')!; range.oninput = () => { l.speed = Number(range.value); root.querySelector('.sp')!.textContent = `${l.speed.toFixed(2)}x`; };

  const play = (f: () => void) => () => { act = f; f(); };
  const place = () => { const [a, b] = training.f; if (l.mode !== 'lab' || l.game !== training) stageUp(); else { if (['idle', 'walkF', 'walkB', 'crouch'].includes(a.state)) { a.x = -far / 2; a.y = 0; b.x = far / 2; } a.meter = MAX_METER; a.style = 1000; for (const v of l.views.values()) v.preview = null; } };
  const doMove = (id: string) => play(() => {
    place();
    // the reply only comes out of a parry: the dummy throws a cut and we catch it
    if (id === 'REPLY') { training.f[0].taps = 'p'; training.f[0].tapsAge = 0; queue = [ATK, 0]; return; }
    queue = id.startsWith('j') && id !== 'jK' ? [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...presses(training.f[0].char, id[1]! + 'J', 1)] : presses(training.f[0].char, id, 1);
  });
  type Entry = [string, () => void, string?];
  const TABS: Record<string, () => [string, Entry[], boolean?][]> = {
    Moves: () => {
      const d = ROSTER[ALL[who]!]!;
      return [
        ['TAP STRINGS', d.strings.map((s): Entry => [s.name, doMove(s.move), `${[...s.keys].map((k) => ({ a: 'J', k: 'K', _: '..', j: 'W', d: 'S', b: 'away', x: 'dash', p: 'parry' })[k]).join(' ')}`])],
        ['HEAVY', (['5K', '6K', '4K', '2K', '8K', ...(d.names.POP ? ['POP'] : []), 'jK']).map((m): Entry => [d.names[m]!, doMove(m), ({ '5K': 'K', '6K': 'toward + K', '4K': 'away + K', '2K': 'S + K', '8K': d.names.POP ? 'W + K, from far' : 'W + K', POP: 'W + K, up close', jK: 'K in the air' } as Record<string, string>)[m]])],
        ['SUPERS', (['L6', 'L', 'L2'] as const).map((m): Entry => [d.names[m]!, doMove(m), ({ L6: 'toward + J+K, 1 bar', L: 'J+K, 2 bars', L2: 'S + J+K, 3 bars' })[m]])],
        ['CUTS', ['5J', '6J', '4J', '8J', '2J'].map((m): Entry => [m, doMove(m)])],
        ['IN THE AIR', ['j5J', 'j6J', 'j8J', 'j2J', 'j4J'].map((m): Entry => [m, doMove(m)])],
        ['MOVEMENT', [['Dash', doMove('dash')], ['Back dash', doMove('backdash')], ['Jump', play(() => { place(); queue = [1, 1, 0]; })], ['Air dash', play(() => { place(); queue = [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 128, 0]; })], ['Walk forward', play(() => { place(); queue = Array<number>(50).fill(RIGHT); })], ['Walk back', play(() => { place(); queue = Array<number>(50).fill(LEFT); })], ['Crouch', play(() => { place(); queue = Array<number>(50).fill(DOWN); })]]],
        ['SITUATIONS', [
          ['Block', play(() => { place(); queue = Array<number>(40).fill(LEFT); dq = [ATK, 0]; })],
          ['Parry a cut', play(() => { place(); queue = [0, 0, ATK, 0]; dq = [ATK, 0]; })],
          ['Clash', play(() => { place(); queue = [SPC, 0]; dq = [SPC, 0]; })],
          ['Wall bounce', play(() => { place(); training.f[0].x = 3300; training.f[1].x = 4300; queue = presses(training.f[0].char, '5JJJ', 1); })],
          ['Knock out', play(() => { place(); training.f[1].hp = 1; queue = [ATK, 0]; })], ['Lose the hat', play(() => { l.showOnly([0, 1]); l.loseHat(0, -1); })], ['Catch fire (Try-Hard) or wake up (Lofi)', play(() => { l.showOnly([0, 1]); l.kindle(0); })],
        ]],
      ];
    },
    Scenes: () => {
      const back = () => l.go('cut', stageUp), film = (acts: Act[] | null, foe: string, at?: string, lines: (typeof STORY)[number]['before'] = [], sides = [0, 1], then = back, mood?: TuneName) => () => l.talk(foe, lines, acts, then, at, sides, mood);
      const of = (id: string) => STORY.findIndex((c) => c.foe === id), first = of('tryhard'), last = of('harder'), name = (id: string) => ROSTER[id]!.name, words = (c: (typeof STORY)[number]) => (l.aura && c.lit ? c.lit : c.before);
      return [
        ['TRY-HARD, TWICE', [
          ['First win to last fight', () => l.talk('tryhard', STORY[first]!.after, null, () => l.startChapter(last), 'gate'), 'AGAIN, the leap, the words, the fire'],
          ['He leaps over Lofi', film(l.scenes.OPENING.harder!, 'tryhard', 'gate', [], [0, 1], back, 'doom')],
          ['Both power up', film(l.scenes.IGNITE, 'tryhard', 'gate', [], [0, 1], back, 'doom')],
          ['After the last fight', film(null, 'harder', 'gate', STORY[last]!.after, [0, 1], () => l.toEnd())],
          ['The ending', () => l.toEnd()],
          [`Full aura words: ${l.aura ? 'on' : 'off'}`, () => { l.aura = !l.aura; if (l.aura) l.keep.set('hard', '4'); else if (l.keep.get('hard') === '4') l.keep.set('hard', '1'); draw(); }, 'as if the story were finished'],
        ]],
        ['WALKING IN', [['The legend, before it all', () => l.startChapter(0)], ...STORY.filter((c) => c.foe && c.foe !== 'harder').map((c): Entry => [name(c.foe!), film(l.scenes.OPENING[c.open ?? c.foe!] ?? null, c.meets ?? c.foe!, c.place)]), ['The market', film(l.scenes.MARKET, 'fud', 'market', [], [0])], ['Through the ice', film(l.scenes.SINKING, 'fud', 'lake', [], [0])], ['Lofi walks off', film(null, 'fud', 'shrine', [], [0, 1], () => l.act(l.scenes.LEAVING, back))]]],
        ['WHOLE CHAPTERS', STORY.map((c, i): Entry => [`${i + 1}. ${c.foe ? name(c.foe) : 'The market'}`, () => l.startChapter(i)])],
        ['ONLY THE WORDS', STORY.filter((c) => c.foe).flatMap((c): Entry[] => [[`${name(c.foe!)}, before`, film(null, c.meets ?? c.foe!, c.place, words(c))], [`${name(c.foe!)}, after`, film(null, c.foe!, c.place, c.after)]])],
        ['', [['Back to the lab', stageUp]]],
      ];
    },
    Dances: () => {
      // whoever it is about comes on by themselves: nobody has to be picked first
      const with_ = (id: string, f: () => void) => () => { act = null; l.wish = null; who = ALL.indexOf(id); void l.ensure(id).then(() => { stageUp(); setTimeout(() => { place(); f(); }, 60); draw(); }); };
      const steps = [['Sassy', 0], ['9mm', 1]] as const, clip = (id: string, n: string) => with_(id, () => { l.viewOf(0).preview = n; });
      return [
        ...ALL.filter((c) => LOOKS[c]!.dances).map((c): [string, Entry[]] => [ROSTER[c]!.name.toUpperCase(), [...steps.map(([n, k]): Entry => [`Dance: ${n.toLowerCase()}`, with_(c, () => { l.wish = k; })]), ['After a win, all of it', with_(c, () => { training.f[0].state = 'win'; training.f[0].frame = 0; })]]]),
        ['EVERYBODY WHEN THEY WIN', l.CAST.filter((c) => !LOOKS[c]!.dances).flatMap((c): Entry[] => [[`${ROSTER[c]!.name}: win`, clip(c, 'win')], [`${ROSTER[c]!.name}: taunt`, clip(c, 'taunt')]])],
        ['', [['Stop', () => { l.wish = null; stageUp(); }]]],
      ];
    },
    Clips: () => {
      const v = l.viewOf(0) as typeof l.views extends Map<string, infer A> ? A : never, names = [...new Set(v.clipNames().filter((n) => n.includes('~')))];
      const slots = [...new Set(names.map((n) => n.split('~')[0]!))];
      return slots.map((s) => [s, names.filter((n) => n.startsWith(s + '~')).map((n): Entry => [n.split('~')[1]!.replaceAll('-', ' '), play(() => { place(); l.viewOf(0).preview = n; })]), true]);
    },
    Effects: () => {
      const at = () => new THREE.Vector3(0.3, 1.1, 0.25), mid = new THREE.Vector2(0.55, 0.5), t = () => (who ? '#ffb52e' : '#4fb9ff'), ink = (s: Parameters<Lab['fx']['ink']>[0], a: number, b: number): Entry => [`Ink: ${s}`, play(() => l.fx.ink(s, at(), a, b, 0.2, 0.6, t()))];
      return [
        ['IMPACTS', [['Hit, light', play(() => l.fx.hit(at(), t(), false, 1))], ['Hit, heavy', play(() => l.fx.hit(at(), t(), true, 1, 'slam'))], ['Block', play(() => l.fx.block(at(), 1, false))], ['Block, big', play(() => l.fx.block(at(), 1, true))], ['Hit, blunt', play(() => l.fx.hit(at(), t(), true, 1, 'h', true))], ['Water', play(() => l.fx.columns('water', -1, 1, 7, 2.6, 2.2, 0.8))], ['Fire', play(() => l.fx.columns('fire', -1, 1, 7, 2.6, 2.2, 0.8))], ['Clash', play(() => l.fx.clash(at(), t()))], ['Parry', play(() => l.fx.parry(at(), t()))], ['Dust', play(() => l.fx.dust(at().setY(0), 20, 1))], ink('splash', 3, 2), ink('ring', 3, 3), ink('slash', 7, 1.5), ink('puff', 2, 1.4), ink('crescent', 2.6, 3)]],
        ['STAGE', [['Ice wall', play(() => l.fx.spikes(-0.8, 1, 15, 2.6, 2, 0.6))], ['Ice pillar', play(() => l.fx.spikes(0, 1, 7, 1.2, 2.6, 0.4, 0.02))], ['Ice both ways', play(() => { l.fx.spikes(0.4, 1, 10, 2.6, 2.7, 0.7, 0.03); l.fx.spikes(-0.4, -1, 10, 2.6, 2.7, 0.7, 0.03); })], ['Cracks', play(() => l.fx.cracks(0, 7))], ['Light pillar', play(() => l.fx.beam(0.4, 2.8, 1.2, t()))], ['Lightning storm', play(() => l.fx.storm(at(), 11, 3.2, t(), 0.8))], ['Darkness', play(() => l.fx.darken(2, t()))], ['Lightning', play(() => { for (let k = 0; k < 4; k++) l.fx.bolt(new THREE.Vector3(k - 1.5, 7, -1), new THREE.Vector3((k - 1.5) * 0.4, 0, 0), 0.2, 0.5); l.stage.flash = 1; })],
          ['Spirit katana falls', play(() => l.fx.spirit('katana', { from: [-2.4, 11, -0.7], to: [0.2, 5.2, -0.35], spin: [Math.PI - 0.75, Math.PI - 0.07], size: 5.6, life: 1.5, hit: 0.15 }, () => l.fx.cracks(0.2, 9)))], ['Spirit cane falls', play(() => l.fx.spirit('cane', { from: [-2.4, 10, -0.7], to: [0.2, 4.1, -0.35], spin: [Math.PI - 0.75, Math.PI - 0.07], size: 4.4, life: 1.5, hit: 0.15 }, () => l.fx.cracks(0.2, 9)))], ['After-image', play(() => l.viewOf(0).ghosts.stamp(0.8))], ['Squash', play(() => l.viewOf(0).bend(0.6))], ['Stretch', play(() => l.viewOf(0).bend(1.4))], ['Combo number', play(() => l.words[0]!.show(String(2 + Math.floor(Math.random() * 30)), new THREE.Vector3(0, 1.75, -1.5), 3.4, 1.2))]]],
        ['PICTURE SHADERS', [['Shock ring', play(() => l.post.blow(mid, 1))], ['Colour split', play(() => l.post.split(1, 1.6))], ['Rush lines', play(() => l.post.lines(1, 1.2))], ['Frost', play(() => l.post.frost(1, 0.6))], ['Cut the picture', play(() => { l.post.cut(mid, 0.4, 1); })], ['Darken', play(() => l.post.dim(1, 1))], ['Ink: night', play(() => l.post.ink('night', 0.5, true))], ['Ink: snow', play(() => l.post.ink('snow', 0.5, true))], ['Ink: negative', play(() => l.post.ink('negative', 0.5, true))], ['Silhouettes', play(() => l.silhouette(0.5, undefined, true))]]],
        ['CAMERA', [['Super shots', play(() => { l.film(0); l.director.play(SUPER_SHOTS(1.75), training.f[0].x / 1000, 1); })], ['Heavy blow 1', play(() => l.director.play([BLOW_SHOTS[0]!(1.1)], 0, 1))], ['Heavy blow 2', play(() => l.director.play([BLOW_SHOTS[1]!(1.1)], 0, 1))], ['Heavy blow 3', play(() => l.director.play([BLOW_SHOTS[2]!(1.1)], 0, 1))], ['Parry', play(() => l.director.play(PARRY_SHOT(1.1), training.f[0].x / 1000, 1))], ['K.O.', play(() => l.director.play(KO_SHOTS(1.1), 0, 1))], ['Winner', play(() => { training.f[0].state = 'win'; training.f[0].frame = 0; l.film(0); l.director.play(WIN_SHOTS(1.75).slice(0, 2), training.f[0].x / 1000, 1); })], ['Shake', play(() => l.director.shake(1))]]],
      ];
    },
    Interface: () => [
      ['CALLS', [['Round 1', play(() => l.hud.call('round', '1'))], ['Last round', play(() => l.hud.call('final'))], ['Fight', play(() => l.hud.call('fight'))], ['K.O.', play(() => l.hud.call('ko'))], ['Time', play(() => l.hud.call('time'))], ['Super name', play(() => l.hud.cutin(ROSTER[ALL[who]!]!.names.L!, 0))], ['Super name, right', play(() => l.hud.cutin(ROSTER[ALL[who]!]!.names.L2!, 1))]]],
      ['FIGHT', [['HUD arrives', play(() => { place(); l.hud.enter(); })], ['Struck, light', play(() => l.hud.struck(1, false))], ['Struck, heavy', play(() => l.hud.struck(1, true))], ['Move name', play(() => l.hud.say(0, ROSTER[ALL[who]!]!.strings[Math.floor(Math.random() * 9)]!.name))], ['Parry name', play(() => l.hud.say(0, 'Parry', 'parry'))], ['Style +1 mark', play(() => { const f = training.f[0], n = f.style >= 850 ? 0 : f.style >= 550 ? 3 : f.style >= 250 ? 2 : 1; f.style = [0, 250, 550, 850][n]!; l.hud.rank(0, n, n > 0); })], ['Blocked', play(() => l.hud.guarded(1))], ['Combo +1', play(() => { const f = training.f[0]; f.combo = Math.max(1, f.combo) + 1; f.comboDamage += 37; })], ['Low health', play(() => { training.f[0].hp = 200; })], ['Last 10 seconds', play(() => { training.timer = 10 * 60; training.training = false; })], ['Win a round', play(() => { training.wins[0] = training.wins[0] ? 0 : 1; if (!training.wins[0]) l.hud.setup(training, 0); })]]],
      ['SCREENS', [['Opening', () => { l.toTitle(); }], ['Menu', () => { l.toMenu(); }], ['Pick yourself', () => { l.toSelect(0); }], ['Pick a rival', () => { l.toSelect(1); }], ['Fruit', () => { l.toPlay('cut'); }], ['Ice', () => { l.toPlay('ice'); }], ['Standoff', () => { l.toPlay('draw'); }], ['Games', () => { l.toGames(); }], ['Two players', () => { l.toFriends(); }], ['Where', () => { l.askPlace(() => l.toMenu()); }], ['Arcade', () => { l.startArcade('lofi'); }], ['The wall', () => { l.toWall(); }], ['Sign the wall', () => { l.toSign('cut', 120, null); }], ['VS', () => { l.toVs({ kind: 'versus', you: ALL[who]!, foe: l.CAST[(who + 1) % l.CAST.length]!, level: 4 }); }], ['Story, chapter 1', () => { l.startChapter(0); }], ['Story, chapter 2', () => { l.startChapter(1); }], ['Tutorial', () => { l.startLesson(() => stageUp()); }], ['The end', () => { l.toEnd(); }], ['Difficulty', () => { l.askHard(() => stageUp()); }], ['Send a ghost (really sends)', () => { l.rite(ALL[who]!); }], ['Win', () => { result(0); }], ['Lose', () => { result(1); }], ['Pause', () => { stageUp(); l.hud.pause([{ label: 'RESUME', run: () => l.hud.resume() }, { label: 'MOVE LIST', run: () => l.hud.moves(ALL[who]!, () => l.hud.resume()) }, { label: 'RESTART', run: () => l.hud.resume() }, { label: 'FIGHTERS', run: () => l.hud.resume() }]); }], ['Move list', () => l.hud.moves(ALL[who]!, () => l.hud.resume())], ['Back to the lab', stageUp]]],
      ['PLACES', ['shrine', 'river', 'road', 'ring', 'gate', 'market', 'bamboo', 'lake', 'cave'].map((n): Entry => [n, () => { scene = n; stageUp(); }])],
      ['TRANSITIONS', (['cut', 'shatter', 'brush', 'dive'] as WipeKind[]).map((k): Entry => [k, play(() => l.go(k, () => {}))])],
    ],
    Sounds: () => [
      ['EVENTS', (['hit', 'guard', 'swish', 'clash', 'parry', 'ice', 'quake', 'superStart', 'thunder', 'ko', 'slam', 'dash', 'step', 'tick', 'pick', 'page'] as const).map((n): Entry => [n, play(() => l.sound[n]())]).concat([['hit, heavy', play(() => l.sound.hit(true))], ['swing', play(() => l.sound.swing())], ['swing, heavy', play(() => l.sound.swing(true))]])],
      ['MUSIC, BY PLACE', [...(Object.keys(TUNES) as TuneName[]).map((n): Entry => [n, () => l.sound.music(n, true)]), ['Next song', () => l.sound.onward()], ['Stop', () => l.sound.music(null)], ['Under water', play(() => l.sound.duck(1))]]],
      ['SONGS', SONG_NAMES.map((n): Entry => [n, () => l.sound.hear(n)])],
      ['SINGLE TAKES', l.sound.names.map((n): Entry => [n, play(() => l.sound.play(n))])],
    ],
  };
  const result = (w: number) => { stageUp(); training.wins = w ? [0, 2] : [2, 0]; l.bout = { kind: 'versus', you: ALL[who]!, foe: l.CAST[(who + 1) % l.CAST.length]!, level: 4 }; l.toResult(); };
  let dq: number[] = [];

  function draw() {
    tabs.innerHTML = '';
    for (const [i, c] of ALL.entries()) { const b = document.createElement('button'); b.textContent = ROSTER[c]!.name; b.classList.toggle('on', who === i); b.onclick = () => { who = i; act = null; l.wish = null; stageUp(); draw(); }; tabs.append(b); }
    tabs.append(Object.assign(document.createElement('span'), { style: 'flex-basis:100%' }));
    for (const t of Object.keys(TABS)) { const b = document.createElement('button'); b.textContent = t; b.classList.toggle('on', t === tab); b.onclick = () => { tab = t; draw(); }; tabs.append(b); }
    list.innerHTML = '';
    for (const [title, entries, wide] of TABS[tab]!()) {
      const h = document.createElement('h5'); h.textContent = title; const g = document.createElement('div'); g.className = `grid ${wide ? 'one' : ''}`;
      for (const [label, run, note] of entries) { const b = document.createElement('button'); b.innerHTML = `${label}${note ? `<small>${note}</small>` : ''}`; b.onclick = run; g.append(b); }
      list.append(h, g);
    }
  }
  draw();

  // ---- hit boxes, drawn as lines in the stage
  const lines = [0x58bdf2, 0x58bdf2, 0xffffff, 0xffffff].map((c) => { const m = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1)), new THREE.LineBasicMaterial({ color: c, depthTest: false })); m.renderOrder = 99; m.visible = false; l.scene.add(m); return m; });
  const boxesNow = () => training.f.flatMap((p) => [hurtbox(p) ? world(p, hurtbox(p)!) : null]).concat(training.f.map((p) => (hitbox(p) ? world(p, hitbox(p)!) : null)));

  function one() {
    if (l.game !== training) return;
    const [a, b] = training.f;
    const mine = queue.length ? queue.shift()! : l.controls.read();
    const facing = b.facing, away = facing === 1 ? LEFT : RIGHT, m = moveOf(a);
    let theirs = dq.length ? dq.shift()! : 0;
    if (!theirs && !dq.length) {
      if (dummy === 'block') theirs = m?.level === 'low' ? away | DOWN : away;
      else if (dummy === 'parry') theirs = m && a.frame === m.startup - 4 ? ATK : 0;
      else if (dummy === 'attack') theirs = training.frame % 70 === 0 ? ATK : 0;
      else if (dummy === 'fight back') theirs = cpuInput(training, 1, brain);
    }
    training.phase = training.phase === 'over' || (training.phase === 'ko' && training.phaseFrame > 150) ? (stageUp(), 'fight') : training.phase;
    step(training, [mine, theirs]);
    l.afterStep();
    if (loop && act && !queue.length && a.state === 'idle' && b.state === 'idle' && training.hitstop === 0) { if (++wait > 34) { wait = 0; act(); } } else wait = 0;
    const q = training.f[0], mv = moveOf(q);
    info.textContent = `${q.state} ${q.move} ${q.frame}${mv ? `/${moveLength(mv)}` : ''}\nfreeze ${String(training.hitstop + training.freeze).padStart(2)}   taps ${q.taps || '-'}\n${mv ? `start ${mv.startup}  active ${mv.active}  recover ${mv.recovery}  dmg ${mv.damage}${mv.finish ? `+${mv.finish}` : ''}` : `x ${q.x}  y ${q.y}  combo ${q.combo}`}`;
    const bs = boxesNow();
    lines.forEach((m2, i) => { const r = bs[i]; m2.visible = boxes && !!r; if (r) { m2.position.set((r[0] + r[2]) / 2000, (r[1] + r[3]) / 2000, 0.4); m2.scale.set((r[2] - r[0]) / 1000, (r[3] - r[1]) / 1000, 1); } });
  }
  l.tick = () => { if (!l.held) one(); };
}
