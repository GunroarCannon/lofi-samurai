# Where things stand (2026-12-24)

Start the game: `npm run dev -- --port 5193`, then http://localhost:5193 (`/dev` has the test buttons).
Last full test run: 203 of 203 passed, production build fine.

## Left to do

### Fix first
1. Done 2026-12-23. Black result page: when the graphics process crashes, the browser wipes canvases kept on the chip, and the emptied backdrop drew as solid black. Texture canvases now stay in main memory (`KEPT` in `src/view/brush.ts`). Unchosen words have a light edge.
2. Done 2026-12-23. Disk space: 70 GB free.
3. Main menu: look once more at the last spacing change (smaller logo, list moved down so STORY clears it).

### Not checked yet
4. Done 2026-12-23. The whole new story, bear included, walked by a tapping bot on an emulated phone; all 17 tutorial steps on desktop.
5. The three mini games actually played (only their first pages were seen). An arcade run of several fights.
6. Online: passed 2026-12-23 in two browsers on one computer (match, rematch, one side leaving). PeerJS' free relay servers are GONE (their addresses no longer exist), so two players whose networks refuse a direct line (many mobile networks) cannot meet; the guest is now told so. Fix: a relay (TURN) account, free tiers exist (Cloudflare, Metered), its address goes into `new Peer(..., { config })` in `src/net/link.ts`. `node tools/check/online.mjs <outDir> relay` tests it. The same three things passed between a computer and an emulated phone.
7. A real phone (touch, layout and speed were only checked in an emulated one, 844x390 and 390x844), a real gamepad in hand, sound by ear (footsteps above all). Frame rate on this machine: 60 fps, Sudeng against Try-Hard.
8. Win rates against the CPU since specials became random. Before that: easy first fights on Normal, about 20% at the end for a beginner bot.
9. Blub's tail fins in idle, Walrus' punches, water and fire columns, the ghost page.
10. Done 2026-12-23. Score board: a test score ("AAA", 123) sent to a separate test address on Walrus and read back through Sui 3 seconds later, with the code of `src/net/scores.ts`. The real wall is still empty.

### Then
11. Done 2026-12-23. Credits (`public/audio/CREDITS.txt`, README), unused fonts removed. The owner says all remaining sound packs are CC0.
12. Sui: published on testnet 2026-12-23, package `0x64a03a4bed7c387589e3bcbc4004eff272af2221e9ad4e789f4f2ecb08f8c889` (`move/Published.toml`), 5 of 5 tests pass, tried for real (create, record_clear). Publisher address `0xb0f7...a5d4`; its key is only in `%USERPROFILE%/.sui/lofi-testnet`, never in the repo. The game calls it since 2026-12-24, for players who connect a wallet. Still to do by hand: one real signature with a real wallet (needs a person; the three calls were simulated on testnet and accepted).
13. Hosted on Vercel (`sh tools/deploy.sh`), the owner's choice; no Walrus Sites. Logos: `node tools/logos.mjs` writes `launch/logos`. The form wants a PUBLIC repo, a square logo and a 3 to 5 minute video (YouTube). Submit by Dec 30.
14. Done 2026-12-23. The video: `launch/lofi-samurai-demo.mp4` (3:14, not in git), filmed from the game with `tools/film.mjs`. Still the owner's: YouTube, a public repo, the form.

## Done

### 2026-12-24
- Optional Sui wallet (`src/net/purse.ts`, pages `toPurse` and `toKeep` in `src/view/main.ts`), testnet only. Loaded when the page is opened. Slush is always offered: its web page works without an extension. The browser may only open that page right after a press, so everything is prepared first and SIGN is a press of its own. A finished arcade run waits in `lofi-samurai.clear` until it is signed.
- Settings have their own page (YOU, then SETTINGS). First page: STORY, FIGHT, SCORES, TRAINING, CONTROLS.
- New music, ten songs (`SONGS` and `TUNES` in `src/view/audio.ts`, made by `tools/pipeline/songs.py`); a loop goes round twice and hands over. Blast Girl also speaks (`WORDS` in `tools/pipeline/voices.mjs`). Whose work it is: `CREDITS.txt`, the same file in `public/audio/`. Look at its TO CHECK marks before publishing anywhere else.
- Clips for the trailer are in `launch/clips`, animated words in `launch/text` (`transparent` for editors that know alpha, `green` for the others).
- Each place has its own barrier at both ends (`src/view/ends.ts`): carp streamers, snowed-in fence, shop curtain, tied cane, lake ice, cave chains, burning stakes. The shrine keeps its rope, the ring its ropes.
- Full aura changes clothes and lights the eyes of everyone (`SWAPS` and `EYES` in `src/view/blaze.ts`, places measured on each model). It shows in menus and scenes too.
- Blast Girl: Lift Off and Overkill use the rocket, Full Auto redone, voice steadier and lighter. The bear's market is painted.
- Shift does nothing any more: five presses open the Sticky Keys box of Windows, which takes the keyboard. Dash is a double tap. When the page loses the keyboard it says so.
- First page: SCORES and the leader of the wall; moves are inside CONTROLS; the logo opens stats (`src/stats.ts`, this device only) and settings. Long lists shrink to fit (`Hud.fit`).
- Loaders while signing, sending a ghost, reading the wall and waiting for a friend.
- The camera stops near the ends. Blub carries the trident beside the body (`carry` in `LOOKS`).
- A ghost copies which moves a player likes and how well they fight: `judge` in `src/net/memory.ts` compares blows given and taken with the level of the rival, `skill` (0 to 10) moves a third of the way with every fight, and the ghost thinks on that level. Old ghosts without it fight at 2.5.
- Try-Hard hangs in an aura (`float`), but stands and walks on the ground wherever everything is a black shape (`grounded`).
- A fighter who finishes loading during a fight has the portrait taken afterwards (`unseen` in `src/view/main.ts`): it used to put out the aura of the two who were fighting.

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
- Block comes up at once, and a block is never a parry. There is no parry button: swing just after they do. A standing guard stops lows with a small nick.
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
- Is the ghost on chain? It is a public file on Walrus testnet, registered on Sui testnet by the public publisher. Only a player who signs with a wallet also has a pointer to it, in their own name.
- Scores are whatever the player's browser sends; they are not proof.
- Online uses PeerJS' public server to connect; it gets only a random room code. The two browsers then connect directly and can see each other's network address.
- Run browser checks two at a time at most, and never beside the tests.
- Meshy only for weapons, props and background. Mixamo arm space 70. Never call `skeleton.pose()` on the fighters.
