# Lofi: Thawed — CLAY Hackathon Round 3 plan

Track: **Mini-Game featuring Lofi**. Deadline: end of 2026 (timezone unconfirmed — submit a day early).
Written 2026-12-20, updated 2026-12-22. About 9 working days left (submit by Dec 30, Dec 31 is buffer).

## 1. The game

A 2.5D arcade weapon fighter (Three.js, 3D models on a 2D fighting plane).
A ladder of 6 duels, a story card before each, about 6 minutes per full run.
A judge can play a full run alone against the CPU, with no wallet and no account.

### Controls

One input model for keyboard and touch: each frame the sim gets a direction and an attack flag.
No motion inputs and no perfect timing.

**Keyboard (default on PC)**

| Input | Action |
|---|---|
| A / D | Move (double-tap to dash) |
| W | Jump |
| S, or hold away from opponent | Block |
| **J** | **Attack.** Direction is whatever is held when J is pressed, or was pressed in the last 6 frames (about 100 ms). |
| K | Special. One button, direction variants (neutral, forward, down). |
| L | Destiny super. Works only when the meter is full (2 bars). |

**Attack directions (J + direction)**

| Direction + J | Ground | Air |
|---|---|---|
| Neutral | Horizontal slash. Tap again for a 3-hit chain with a heavy finisher. | Air slash |
| Forward | Lunging thrust that moves you forward | Diagonal dive slash |
| Up | Rising slash, launches (anti-air) | Upward slash for juggles |
| Down | Low sweep, hits low | Plunge strike straight down |
| Back | Retreating slash, safe for spacing | Backward slash against cross-ups |

- One air attack per jump.
- Optional later: a 3-frame window for a direction pressed just after J. It delays neutral attacks by about 50 ms, so only add it if "held or just before" feels wrong.
- Every direction gets a matching slash trail (horizontal arc, rising arc, low sweep, thrust streak, downward slam), tinted per fighter.

**Touch (default on touch devices; switchable in settings)**

- Left half of screen: drag to move. Flick up to jump, flick down to block.
- Right half: tap to attack. A flick in a direction makes that directional attack, and the slash follows the swipe.
  Two-thumb players can hold a direction with the move thumb and tap to attack with it.
- Two small buttons: special and super.
- First fight only: a small on-screen control hint.

Every fighter has the same buttons and a different weapon and special set. Gamepad optional.
Mouse option (stretch): left click attack, right click special, middle click or Space super.

### Cast (Sui ecosystem champions, frozen by the Liquidated when the glacier cracked)

Designs come from the Moody board "Lofi Samurai". The Sui mascots are third-party:
redraw them in our own style, credit them as a fan tribute in the README, and ask the Lofi team
or the projects before using them prominently. Reference games on the board (Guilty Gear, KOF,
Black Myth and others) are inspiration only; do not copy their characters or art.

| Fight | Fighter | Look | Weapon and gimmick |
|---|---|---|---|
| Hero | **Lofi the Yeti** | Umbrella yeti, blue face | Katana, "Sword of Destiny". Frost slash special. Destiny Strike super with blue lightning. |
| 1 | **Fud the Pug** | Pug in a suit and tie | Cane. Fearless counter stance: he parries then hits back. Teaches blocking. |
| 2 | **Sudeng the Hippo** | Hoodie hippo with a Sui droplet (Moo Deng inspired; the board's coin is $HIPPO) | Giant hammer. Command grab that beats blocking, beaten by jumping. Nearly screen-filling next to Lofi. |
| 3 | **BLUB** | Muscular boxing fish, red gloves | Fists as the weapon. Fast jabs and dodges. Super is a crowned, caped "King BLUB". |
| 4 | **Walrus** | Teal walrus, sunglasses, purple beanie, white tee, purple shorts | Harpoon, long reach. Special "Store and Retrieve": K throws a blob that stays on screen, K again pulls it back to hit from behind. Super recalls a screen of stored blobs. His AI loads the player's Walrus memory profile. |
| 5 | **Bull / Bear** | Bull mask flips to bear mask, green and red candle aura | Two-phase mini-boss fought in a boxing ring. Bull phase is fast charges (Bull Run, bounces off the ropes, stunned if it hits the wall). Bear phase is slow and armored (Dump overhead slam). Also Bull Trap (fake guard drop) and ATH (launcher super). |
| Boss | **LOFI // TRY-HARD** | Dark Lofi, red-candle katana, same skeleton as Lofi | Learns the player's habits. Phase 2 draws a second sword. Over-Leveraged Overdrive: a Bull Run stampede across the arena to jump. Unlocks as a playable fighter after the run. |

Non-fighters and extras:
- **MIU the cloud cat**: cameo assist, a giant cloud-cat paw swipe.
- **The Droplet**: floating water spirit narrator (generic drop, no copied logo).
- **Mr. Up Only** (optional): faceless smiling muscle man as the tutorial training dummy.
- **HODL Knight** (optional): plate-armor fighter with super armor you must break.

### Story

The glacier cracked and Lofi walked out of the ice. The Liquidated, the bear market made of frost,
walked out with him and froze the ecosystem's champions. Lofi frees each one by beating them,
and they join his side. Walrus, who keeps the memory tide, is frozen too, which is why Try-Hard
(Lofi's own frost, with zero chill) knows how Lofi fights. Ending: the freed allies stand with Lofi,
the Droplet says the water is clean again, and the last card teases the next CLAY round.

Each fight gets a "Meet the..." intro card (name, three traits, one dry narrator line):

1. The glacier cracked. Lofi did not ask for any of this.
2. Fud the Pug, frozen mid-bark. Lofi cuts him loose.
3. Sudeng, frozen mid-stomp. Heavy, and very sorry afterwards.
4. BLUB, frozen in the shallows. Slippery, even as ice.
5. Walrus remembers everything. Including you.
6. Everything was going up. Then everything froze. (Bull / Bear)
7. Try-Hard, Lofi's own frost, with zero chill.

### Presentation and juice (from the Moody board)

- **Arcade-hall main menu** (the Sui arcade poster): each fight is a cabinet, Walrus runs the desk and keeps scores.
- **Stage palette**: red lantern light against cold ice blue. Lofi is blue, Try-Hard is red. Night shrine with mist for fight 1, boxing ring for fight 5.
- **Ink-brush slash trails** for the five direction attacks, tinted per fighter.
- **Smear and duplicated frames**: hold or duplicate key frames on fast strikes, add a smear mesh on the fastest ones. This keeps the shared Mixamo clips from looking floaty.
- **Impact**: white flash with radial lines on heavy hits, plus hitstop.
- **Clash**: two attacks landing on the same frame trigger a lightning flash (blue for Lofi, red for Try-Hard), pushback and meter gain.
- **Versus screen**: giant names across the screen ("LOFI vs SUDENG").
- **Silhouette character select**: freed allies fill in with color as you beat them.
- **Size contrast**: Sudeng and Lofi side by side.

### Extra mechanics

- Armor break and super armor (Sudeng, HODL Knight if built).
- Command grab (Sudeng), countered by jumping.
- Counter stance (Fud).
- Dodge and weave (BLUB).
- Rope bounce in the ring stage (Bull / Bear).
- Store and Retrieve blobs (Walrus).
- Meter name "Stamina" as a nod to the Round 3 tweet graphic (shows 99.9).

## 2. Tech rules

- Sim and view split. The sim is pure logic at a fixed 60 FPS: integers only, a seed for randomness,
  `step(state, inputs)` / `save()` / `load()`. No Three.js or DOM in the sim.
- Moves are data: startup, active, recovery, damage, hitstun, blockstun, hitstop, pushback.
  Hitboxes and hurtboxes are integer rectangles.
- Anti-infinite basics: damage scaling per hit and a juggle budget.
- Hitstop of 8 frames (light) to 14 (heavy).
- Keep the old project's name out of this repo.

## 3. Meshy and Mixamo pipeline

Meshy balance on 2026-12-20: 956 credits, Pro plan, unlimited downloads.
Per character: about 30 credits. Six rigs (Lofi, Fud, Sudeng, BLUB, Walrus, Bull/Bear) with retries is about 300-400.
Animal-headed bipeds must be generated humanoid, in a T-pose, so Mixamo can rig them.

1. Concept image per fighter (`text_to_image`, 9 credits). Check it before spending on 3D.
2. Build the character empty-handed in a T-pose. Meshy fused arms to ribs when weapons were generated into the model.
   Generate each weapon as a separate small model and attach it to the hand bone in the game.
   Characters are drawn with hollow grip fists baked in (fingers not rigged: Mixamo's no-fingers skeleton).
   Each weapon's origin is moved to its grip in Blender. Two-handed weapons use Great Sword clips.
   Concept prompts and the full weapon-holding plan: `art/PROMPTS.md`.
3. Geometry `meshy-t2.5` (5 credits), texture `meshy-n1` (10 credits) from the reference image.
4. `check_rigging`, then `rig_model`.
5. Mixamo. The user signs in personally. Upload, place markers, user sets arm-space.
   Download one shared clip set that every humanoid fighter reuses (verify names in Mixamo):
   - Movement: fighting idle, walk forward and back, jump, crouch, dash.
   - Defense: block, light and heavy hit reactions, knockdown, get up, KO.
   - Attacks: about 10 clips shared by all fighters, one per direction move: 5 ground
     (neutral slash, lunging thrust, rising slash, low sweep, retreating slash) and 4-5 air
     (air slash, diagonal dive, upward slash, plunge, backward slash). Look in the Sword-and-Shield,
     Great-Sword and "Standing Melee Attack" families.
   - Fighters differ by weapon, trail color, move data and clip playback speed. Heavy fighters
     get a slower clip and a longer wind-up. Pick or hand-pose a different clip for one or two
     signature moves per fighter (e.g. a two-handed overhead for the maul) so the basics don't look identical.
   - Flavor: taunt, win pose.
6. Specials and supers are hand-posed own clips. Mixamo covers locomotion and basic strikes.
7. Try-Hard reuses Lofi's rig, with a re-texture or recolor.

## 4. Sui integration

- **Walrus enemy memory (main demo moment).** After each duel, save a small habit profile
  (dodge side, block timing, button spam counts). Walrus (fight 4) is the first opponent to use it
  and says so; Try-Hard uses it hardest. They open by countering your favorite moves.
  localStorage first, so the game never waits on the network.
  Walrus blobs are public, so store combat stats only.
- **Move package.** `PlayerMemoryRef` points at the latest Walrus blob ID, plus an arcade-clear record.
  This gives the Package ID for the submission form.
- **Walrus Sites** to host the game.
- **Wallet is optional**, asked for only after the first win (@mysten/dapp-kit).
- DeepBook volatility as arena weather is optional and last. It is gimmicky.

**Network decision: everything on testnet (costs nothing).**
- Move package, Walrus storage and Walrus Sites all go on testnet, using free faucet tokens.
  The network is one environment setting, never hard-coded, so switching later is a config change.
- Players and judges can try the on-chain features with a faucet, which is the main way this impresses judges.
- Mainnet is optional and only at the very end (Dec 29-30): run `sui client publish --dry-run` first,
  and publish to mainnet only if the cost is negligible and the owner approves. The owner funds and signs.
  Never put keys or seed phrases in the repo.
- If mainnet is skipped, the README says the package is on testnet and the video shows the testnet explorer.

## 5. Schedule (Dec 22 to Dec 31)

| Dates | Work |
|---|---|
| Dec 22-23 | Scaffold, sim core, Lofi on a placeholder model, CPU opponent, round flow. Meshy concepts and models in parallel. |
| Dec 24-25 | Rig and Mixamo, shared clip set, Lofi and Fud on real models, direction attacks and slash trails. |
| Dec 26-27 | Sudeng and Walrus, arcade ladder, story cards, HUD, hit feedback, arcade menu. |
| Dec 28 | Move package, Walrus memory, wallet, Walrus Sites deploy. |
| Dec 29 | Try-Hard, polish, tutorial, performance and load check. BLUB and Bull/Bear only if ahead. |
| Dec 30 | Public README with Package ID and live link, 3-5 minute demo video, logo (1:1), submit. |
| Dec 31 | Buffer only. |

## 6. Cut order (last cut first)

1. Lofi, Fud and one real fight with hit feedback.
2. Sudeng and Walrus.
3. Try-Hard boss that uses habit counters.
4. Local memory.
5. Move package and wallet.
6. Walrus upload.
7. BLUB.
8. Bull / Bear (give Try-Hard the two phases instead).
9. Versus mode and playable Try-Hard.
10. Clash, MIU cameo, joke fighters, super animations.
11. DeepBook weather.

## 7. Winning edge (what judges see and score)

Judging criteria are not on the page we have. Check the hackathon site or ask the Lofi team before
locking priorities. Until then, assume judges skim a lot of entries, watch the video, click the live link
and check whether Sui is really used.

**Playable in 10 seconds**
- Live link works with no wallet, no login, no install. Mobile and PC.
- Title screen to first hit in under 10 seconds. First fight is the tutorial (Fud).
- Total download kept small (target under 5 MB to first fight, lazy-load later fighters). Show a real loading bar.
- Never block a frame on a Sui or Walrus call. If either is down, the game still works and says so politely.

**Sui depth that is visible**
- Walrus memory is the headline: fight Walrus twice in the video, first with spammed moves, then show him countering them.
- Move package deployed, with the Package ID in the README and the form.
- Walrus Sites hosting the game (or a mirror), and a line in the README saying so.
- Show the explorer transaction and the Walrus blob ID on screen in the video.
- Optional: zkLogin (Google sign-in) so non-crypto judges can try the on-chain part. Verify it before promising it.
- Stretch: a `DestinyKatana` Move object that levels up from wins, changing the slash trail color.

**Demo video (3-5 minutes, YouTube)**

| Time | Content |
|---|---|
| 0:00-0:20 | Hook: Lofi thawing out and the first big hit. No talking head, no logo screen. |
| 0:20-1:30 | Gameplay: direction attacks, slash trails, a clash, one boss intro card. |
| 1:30-2:30 | The memory moment: spam a move, lose to Walrus, rematch, he counters it. |
| 2:30-3:30 | Under the hood: Move package, Walrus blob, Walrus Sites, explorer transaction. |
| 3:30-4:00 | Roadmap and CLAY thanks. End on the live URL. |

Record at the end with a fresh browser profile, a clean desktop and good audio. Cut hard.

**README (the repo is judged too)**
- One-line pitch, a GIF, the live link, the video link and the Package ID at the very top.
- A short "How Sui is used" section with a small diagram (game, Walrus memory, Move pointer).
- Controls, how to run locally, credits (fan tribute for the Sui mascots, asset licenses).
- No keys, no scratch or reference files in the repo.

**Community fit (hackathon is Lofi-hosted)**
- Lofi is the hero, the story uses the Lofi lore (thawed from the glacier, clean water), and the cast is the Sui ecosystem.
- A "share my run" button that makes a score card image and a link.
- A leaderboard (local first, on-chain if time allows).
- Post clips on X and Telegram and tag Lofi while building. Check whether the hackathon has community voting.

**Reliability before submit**
- Test in a fresh incognito window, a second browser, and a real phone.
- Test with the wallet extension missing, with testnet slow, and with no network after load.
- Check licenses: Meshy plan terms, Mixamo terms, fonts, audio, and any art from the Moody board (inspiration only, never shipped).

## 8. Submission checklist

- [ ] Project title and description (concise: what it does and why it matters)
- [ ] 1:1 logo (JPG or PNG)
- [ ] Public GitHub repo with a clean README
- [ ] Additional documentation (README or GitBook)
- [ ] Demo video, 3-5 minutes, YouTube link
- [ ] Live website link (strongly recommended)
- [ ] Package ID (Move package on Sui testnet or mainnet)
- [ ] Pick the Mini-Game track if the form asks
- [ ] Confirm the deadline timezone and submit a day early
- [ ] Do not ship reference or scratch material

## 9. Open decisions

- Final game name (working title: Lofi: Thawed).
- Confirm the deadline timezone.
- Find the judging criteria and whether there is community voting.
- Mainnet publish at the end: decided as optional, only if the dry-run cost is negligible. Default is testnet.
- Permission from the Lofi team or the projects to use the Sui mascots prominently.
- Whether to build the optional extras (MIU, Mr. Up Only, HODL Knight).
