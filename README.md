# Lofi: Thawed

A 2.5D weapon fighter in the browser. The glacier cracked, Lofi the Yeti walked out, and now he has to cut his frozen friends loose.

**Play: https://lofi-samurai.vercel.app** (no wallet, account or install, on a computer or a phone)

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
| Parry | attack just after they do | the same | the same |

On a phone the left thumb can also be a joystick or a D-pad: CONTROLS in the main menu.

**Full aura** (a difficulty in the story, a switch on the fighter page elsewhere): everyone burns, moves faster, hits harder, and style and super never run dry.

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

Characters rigged and animated with Mixamo. Props and weapons made with Meshy. The fighters' grunts were made with ElevenLabs. Built with Three.js, GSAP and PeerJS. Fonts: Anton and Barlow Condensed (SIL OFL). Music by Matthew Pablo, pickentcode, jobro, TAD, ISAo, majadroid, tgfcoder, dogchicken, omfgdude and Joth. Blast Girl's Japanese lines by RUOK.

**Everybody whose work is in here, with licences and links: [`CREDITS.txt`](CREDITS.txt).** The website serves the same text as `public/audio/CREDITS.txt`; keep the two alike.

The Sui ecosystem mascots appear as a fan tribute.
