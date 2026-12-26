<p align="center">
  <a href="https://lofi-samurai.vercel.app"><img src="docs/promo/pillow.webp" width="100%" alt="Lofi Samurai. He wants his pillow back. Made for round 3 of the CLAY Hackathon."></a>
</p>

<p align="center">
  <a href="https://lofi-samurai.vercel.app"><img src="docs/promo/play_it_now.webp" width="62%" alt="Play it now: free, in your browser, on a phone too"></a>
</p>

# Lofi Samurai

A 2.5D weapon fighter in the browser. Try-Hard sealed Lofi the Yeti in the ice and took his pillow. The ice cracked, Lofi picked up a sword, and now he is walking up the mountain to get it back.

**Play: https://lofi-samurai.vercel.app** (no wallet, account or install, on a computer or a phone)

**Play offline:** INSTALL in the main menu puts the game on your home screen or desktop and saves all of it (about 50 MB), so it opens with no internet. On an iPhone, use Share, then Add to Home Screen.

<p align="center">
  <a href="https://lofi-samurai.vercel.app"><img src="docs/promo/eight_fighters.webp" width="49%" alt="Eight fighters: swords, fists, a trident, a hammer, a rocket"></a>
  <a href="https://lofi-samurai.vercel.app/?demo&amp;a=blast&amp;b=blub"><img src="docs/promo/rocket.webp" width="49%" alt="She brought a rocket to a sword fight. Opens a fight the computer plays."></a>
  <a href="#how-walrus-and-sui-are-used"><img src="docs/promo/copy_of_you.webp" width="49%" alt="They fight a copy of you: your habits, saved on Walrus, sent as a link"></a>
  <a href="https://lofi-samurai.vercel.app"><img src="docs/promo/one_rival.webp" width="49%" alt="One link, one rival: play a friend, no account, no install"></a>
</p>

Sui testnet package: `0x64a03a4bed7c387589e3bcbc4004eff272af2221e9ad4e789f4f2ecb08f8c889`

## Controls

| | Keyboard | Gamepad | Phone |
|---|---|---|---|
| Move | A / D | stick or D-pad | swipe or hold on the left half |
| Dash | Shift, or the same way twice | B / ○ | swipe the same way twice |
| Jump, crouch | W, S | up, down | swipe up, down |
| Light attack, with any direction | J or Space | X / □ | A1, or flick it |
| Heavy or special, with any direction | K | Y / △ | A2, or flick it |
| Super | J and K together | X and Y together | A1 and A2 together |
| Block | hold away | hold away | hold away |
| Parry | attack once when their weapon flashes | the same | the same |

On a phone the left thumb can also be a joystick or a D-pad: CONTROLS in the main menu.

<p align="center"><img src="docs/promo/full_aura_plain.webp" width="80%" alt="Full aura: everybody burns and nobody slows down"></p>

**Full aura** (a difficulty in the story, a switch on the fighter page elsewhere): everyone burns, moves faster, hits harder, and style and super never run dry. They fight a little better than on Hard.

**Sword Saint** (the difficulty after Hard): no mistakes, no mercy. It parries, it punishes, and it keeps you in the air.

**Dojo** (under Training): pick two fighters and try everything, with full bars. Pause to choose what the other one does: stand still, block, parry, parry and hit back, attack slowly, fight back, or a parry drill that counts you in and tells you if you were early or late.

## Run it

```bash
npm install
npm run dev      # http://localhost:5193
npm test         # fight logic, whole CPU matches, player memory
npm run build
```

`/?demo` lets the CPU play both sides.

## How Walrus and Sui are used

- **Player memory.** After each duel the game keeps a small count of the moves you lean on, and the CPU guards your favourites. It lives on your device first, so the game never waits on a network.
- **Walrus.** The result card can save that memory as a public Walrus blob (testnet). `/?ghost=<blob id>` lets anyone fight a copy of that player, who also fights about as well as they do. Only combat numbers are stored: move counts, fights, wins and a skill from 0 to 10.
- **Sui.** `move/` holds `PlayerMemoryRef`, an object that points at a player's latest memory blob and records arcade clears. A player who wants to can connect a Sui wallet (YOU page, behind the logo) and sign for it: `create` or `update` with their ghost's blob id, `record_clear` after an arcade run (`src/net/purse.ts`). Nothing in the game needs a wallet, and its code is only loaded when somebody opens that page. Live on Sui testnet as package [`0x64a03a4bed7c387589e3bcbc4004eff272af2221e9ad4e789f4f2ecb08f8c889`](https://testnet.suivision.xyz/package/0x64a03a4bed7c387589e3bcbc4004eff272af2221e9ad4e789f4f2ecb08f8c889); tests in `move/tests`.

Set `VITE_WALRUS_PUBLISHER`, `VITE_WALRUS_AGGREGATOR` and `VITE_WALRUS_EPOCHS` to change network.

## How it is built

- `src/sim/`: the fight itself. Integers only, 60 steps a second, same seed gives the same match.
- `src/view/`: Three.js drawing, HUD, sound and controls. It reads the sim and never changes it.
- `src/net/`: player memory and Walrus.
- `tools/pipeline/`: turns Mixamo and Meshy files into small game files (`npm run assets`, `build_fighter.sh`).
- `tools/check/`: takes pictures of the running game in a headless browser.

## Credits

<p align="center"><img src="docs/promo/everybody.webp" width="100%" alt="Bear, Walrus, Blub, Lofi, Try-Hard, Blast Girl, Sudeng and Fud"></p>

Characters rigged and animated with Mixamo. Props and weapons made with Meshy. The fighters' grunts were made with ElevenLabs. Built with Three.js, GSAP and PeerJS. Fonts: Anton and Barlow Condensed (SIL OFL). Music by Matthew Pablo, pickentcode, jobro, TAD, ISAo, majadroid, tgfcoder, dogchicken, omfgdude and Joth. Blast Girl's Japanese lines by RUOK.

**Everybody whose work is in here, with licences and links: [`CREDITS.txt`](CREDITS.txt).** The website serves the same text as `public/audio/CREDITS.txt`; keep the two alike.

The Sui ecosystem mascots appear as a fan tribute.
