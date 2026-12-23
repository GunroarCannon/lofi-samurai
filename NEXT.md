# Where things stand (2026-12-23)

Start the game: `npm run dev -- --port 5193`, then http://localhost:5193 (`/dev` has the test buttons).
Last full test run: 181 of 181 passed, production build fine.

## Left to do

### Fix first
1. Done 2026-12-23. Black result page: when the graphics process crashes, the browser wipes canvases kept on the chip, and the emptied backdrop drew as solid black. Texture canvases now stay in main memory (`KEPT` in `src/view/brush.ts`). Unchosen words have a light edge.
2. Done 2026-12-23. Disk space: 70 GB free.
3. Main menu: look once more at the last spacing change (smaller logo, list moved down so STORY clears it).

### Not checked yet
4. Done 2026-12-23. The whole new story, bear included, walked by a tapping bot on an emulated phone; all 17 tutorial steps on desktop.
5. The three mini games actually played (only their first pages were seen). An arcade run of several fights.
6. Online: a full match to the end, rematch, one side leaving, two different networks.
7. A real phone (touch, layout and speed were only checked in an emulated one, 844x390 and 390x844), a real gamepad in hand, sound by ear (footsteps above all). Frame rate on this machine: 60 fps, Sudeng against Try-Hard.
8. Win rates against the CPU since specials became random. Before that: easy first fights on Normal, about 20% at the end for a beginner bot.
9. Blub's tail fins in idle, Walrus' punches, water and fire columns, the ghost page.
10. Score board: never tried against the real network. Plan: one test score, "AAA", to the test address.

### Then
11. Credits (controller drawing `public/ui/controller.png` from the owner's once-upon-a-brawl, Anton, Barlow Condensed, PeerJS, sound sources), README, remove unused fonts.
12. Sui: install the CLI, compile and publish `move/` (the owner holds the keys). It has never been compiled.
13. Host on Walrus Sites, video, submit by Dec 30.

## Done

### 2026-12-23, night
- Every place has a sound of its own: beds, small sounds now and then, what the ground says to a foot, echo (`src/view/air.ts`, played by `Sound`). Every scene has its sounds (`src/view/foley.ts`, one entry per picture, same order as `scenes.ts`).
- Each character has several takes of each cry plus wordless talk (`hm`) with every line. Every play is thrown anew in code: pitch, length, contour, brightness, now and then doubled. Lofi is 18% deeper with a rasp and a second voice below (`TONE` in `src/view/audio.ts`).
- Lightning is forked strokes with a core, a colour and a dark line (`src/view/arcs.ts`), for full aura, storms and the FULL AURA label (`src/view/crackle.ts`). Characters keep their own colours in full aura.
- Blub's wave is a closed body of water with light through it (`src/view/wave.ts`), about 1 ms a frame here; phones draw fewer ripples.
- Nobody has judged any of the sound by ear yet.

### 2026-12-23, evening
- Full aura: 4th difficulty in the story, a switch on the fighter page for versus, arcade, two players and online (`Game.glow`). 30% faster on foot, 25% harder hits, quicker recovery, style and meter stay full (`src/sim/glow.test.ts`). The word crackles (`src/view/crackle.ts`).
- Story can be started over (STORY, then START OVER). `page` is where the reader is, `told` the furthest they got.
- Grunts and cries without words for all eight (`tools/pipeline/voices.mjs`, `Sound.voice`). Nobody has judged them by ear yet.
- Blub's wave is a breaker with a hollow under the crest (`src/view/wave.ts`). The market is built and painted in `src/view/market.ts`, 30 draw calls.
- The bear is a bear market: red candles and falling charts (`src/view/ticker.ts`), move names to match.
- Walking in scenes: every walk clip is measured (`roads` in `src/view/fighter.ts`), the planted foot stays where it is.
- Blast Girl keeps riding the rocket for six passes (6K, then attack on every landing), and dances '9mm'.
- Phones: only A1 and A2, and a swipe, joystick or D-pad for the left thumb. All texts follow the device in hand.

### 2026-12-23
- Blast Girl (`blast`): helmet that is knocked off, bounces and rolls (`hard` in `src/view/hat.ts`), hair on bones with springs (`src/view/hair.ts`), blasts (`Move.travel`, `src/view/shots.ts`).
- Her ray gun and rocket are built in code (`src/view/toys.ts`), no model files. She rides the rocket in 6K, HEAVEN and METEOR (`fx: 'ride'`), fires a small one in IAI (`fx: 'missile'`), and it is the giant at the end of her supers. Meshy had 0 credits; a generated gun could replace `blasterModel`.
- She dances (`src/view/dance.ts`, poses written as numbers on a beat): when she wins, on the select and result pages, over a rival on the floor, and when bored. KK is a hip check (`fx: 'bump'`).
- Bear (`bear`), chapter 7. His giant is a red candle (`fx.solid`).
- Phones: round touch buttons, safe areas, half-size fighter textures, second forms loaded only when met, m4a music for iPhones.
- Vercel: `sh tools/deploy.sh` builds and sends only `dist` to the project `lofi-samurai`.
- No generated pictures in the game, by order of the owner. How he slept, the theft and THE END are now scenes (`PROLOGUE` and `ENDING` in `src/view/scenes.ts`). The old pictures lie in `assets/source/art`, outside the build.
- Lofi thaws out of a capsule of ice that cracks and bursts (`src/view/setpieces.ts`).
- Try-Hard floats in an aura and glides instead of walking (`float` in LOOKS, `src/view/aura.ts`).
- The CPU jumps about twice as often (13 to 16 a minute, was 7 to 8) and follows up in the air more on the harder levels (`src/sim/air.test.ts`).
- Attacks on a guard do no damage and push the attacker away. The invisible leash between the fighters is gone; ropes at both ends show where the stage stops (`src/view/edge.ts`).
- Steps sound when a foot comes down (`footfall`). In scenes a walker goes round whoever stands in the way.
- CONTROLS page with the pad drawn on it; keys on screen become pad buttons when a pad is used (`src/view/pads.ts`).
- Bodies rebuilt from the full models at 110,000 triangles (`tools/pipeline/dense_fighter.mjs`).
- Blub up close: his light rolls off instead of breaking into stains (`soft` in LOOKS), the torn skin on his flank is closed (`node tools/pipeline/dense_fighter.mjs blub 110000 60`, then `clean_fighter.mjs`; the last number spreads the bone weights), and talk shots leave room for big heads (`nextLine` in `src/view/main.ts`).
- The story is the owner's text, word for word: `src/story.ts`, compared with `story.txt` by `src/story.test.ts`. Progress is kept under a new name (`told`), so old progress starts over.
- Super Lofi against super Try-Hard: in chapter 10 Try-Hard catches fire and Lofi answers with WIDE AWAKE (`kindle` in `src/view/main.ts`, `Fuel` in `src/view/blaze.ts`). Once the story is finished it also happens in the arcade boss fight.
- Height: double jumps, high jumps (down, then up), jump after someone you threw up, up to four air cuts, HEAVEN and METEOR for everyone. The CPU does it too. Four new tutorial steps.
- Story scenes with their own camera (`src/view/scenes.ts`) (the drawn pages are gone, see below).
- Developer only: type 1234678 fast in a story fight for full health, frost and style, and blows that take 30%. Again to switch it off. It is not in the production build.
- Straw hat that flies off, FOMO's candlestick club, printed look for the versus page, smoother changes between motions (`flow` in `src/view/fighter.ts`).
- Bodies: small holes closed, stray flecks repainted, normals smoothed (`tools/pipeline/clean_fighter.mjs`). Lofi's ink line was 100 times too thin because his skeleton counts in centimetres; anything pushed along a normal must divide by the model's scale.
- Pictures for the launch are in `launch/`.

### Modes
- Story of 10 chapters with dialogue, second forms and mini games between; Versus with stage select (9 places or ANYWHERE); Arcade (one life, health carries over, harder each fight); Training; Moves; three mini games; score wall.
- Two players: one keyboard or gamepads, and online by link or four letters. Two browsers played 1,211 frames in step.
- Same fighter twice: the second one gets other colours.

### Fighting
- Easier CPU, easy first fight on Normal; difficulty changes only how clever they are.
- Block comes up at once, and a block is never a parry. Parry has its own button. A standing guard stops lows with a small nick.
- Heavy or super with no direction gives a random special, never the same twice running; holding a direction still picks one.
- The two bigger supers end with keys to press. Style meter drains. Cooldowns between attacks.
- Spins stop at one turn, around the hips. No camera cuts or heavy effects on basic strikes.
- Camera further back; a marker over your fighter.

### Look
- New main menu: slanted list, brush stroke behind the chosen word, real logo, no portraits.
- Lofi and Try-Hard hold the sword low, clear of the headband. Try-Harder burns.
- KO in the winner's colour. MAIN MENU after every fight and in pause.
- New places: market, bamboo, frozen lake, ice cave. Paper-cut crowds.
- Fighter select redone; tutorial keys no longer cover Lofi; the dummy has a portrait.

## Good to know
- Brush strokes end in torn tongues (`torn` in `src/view/brush.ts`), laid along the stroke so they bend with the loading ring.
- ANYWHERE cuts between places while it is chosen, under three a second on purpose (flashing), slower with reduced motion.
- In Git Bash, put `MSYS_NO_PATHCONV=1` before `shot.mjs` when passing a path such as `/`, or it opens a wrong address and stays blank.
- Is the ghost on chain? It is a public file on Walrus testnet, registered on Sui testnet by the public publisher. Our own Move package is not published.
- Scores are whatever the player's browser sends; they are not proof.
- Online uses PeerJS' public server to connect; it gets only a random room code. The two browsers then connect directly and can see each other's network address.
- Run browser checks two at a time at most, and never beside the tests.
- Meshy only for weapons, props and background. Mixamo arm space 70. Never call `skeleton.pose()` on the fighters.
