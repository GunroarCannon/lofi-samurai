# Gemini image prompts for Meshy

One image per prompt. Paste each prompt as it is: every one already includes the pose, hands,
style and background rules. Save the image you pick to `art/ref/<name>.png` (for example
`art/ref/lofi.png`) and I'll upload it to Meshy from there.

## How weapons are held (read this first)

Meshy fuses anything held in the hands into the body, so characters and weapons are made separately.

1. **Characters have grip fists baked in.** Every character is drawn in a T-pose with empty hands
   closed into loose fists, with a hollow tunnel through each fist as if holding an invisible
   broomstick that points forward. In game, the weapon handle goes through that fist.
   If Meshy closes the hole, that's fine: at game scale the handle just passes into the fist.
2. **Fingers are not animated.** In Mixamo, pick the skeleton option with no fingers.
   The fist shape is baked into the mesh, so the hands always look like they are gripping something.
3. **Weapons are separate models** drawn side-on and flat, handle on the left. I then use Blender to
   put each weapon's origin at the centre of its grip and point the blade along one axis.
4. **In game**, each weapon is attached to the right-hand bone, with a per-fighter offset and
   rotation kept in the fighter data. I tune these once in a debug view.
5. **Two-handed weapons** (katana, hammer, harpoon) follow the right hand. We use Mixamo's
   Great Sword clips, which keep both hands together on the handle. If the left hand drifts off,
   a small left-arm IK onto a second grip point on the weapon fixes it (stretch).
6. **Unarmed fighters** (BLUB, Bull / Bear) use solid fists instead of hollow ones.
7. Hitboxes come from the move data, never from the weapon mesh.

## Reject an image if

- the arms are not straight out and level, or touch the body
- the fingers are spread open, or anything is in the hands
- the feet or the top of the head are cut off
- the camera is tilted, from above, or at an angle (it must be straight front-on)
- there are cast shadows, a floor, a coloured background or text
- a body part is duplicated or missing

If Gemini keeps getting the hands wrong, reply in the same chat with:
`Same image, but make both hands closed fists with a hollow hole through each fist, like gripping an invisible stick. Change nothing else.`

---

## Characters

### 1. Lofi the Yeti (hero)

```
Lofi, a friendly white yeti samurai. Shaggy white fur all over the body in big soft clumpy tufts. A pale blue face with a calm, sleepy, slightly unimpressed expression, half-lidded eyes and a small flat mouth. Blue hands and blue feet. A short dark navy samurai vest (haori) open at the front over the shoulders, and a navy sash (obi) tied around the waist with the knot at the front. No hat. Medium heroic build, slightly big head.

Full body, front view, straight-on orthographic camera at chest height, character centered with empty space all around, whole figure visible from the top of the head to the feet. Strict T-pose: arms straight out to the sides at shoulder height, perfectly horizontal, elbows straight, palms facing down, a clear empty gap between the arms and the torso. Legs straight, feet shoulder-width apart, a clear gap between the legs. Both hands empty, closed into loose fists with a round hollow tunnel through each fist, as if gripping an invisible broomstick that points forward toward the camera, thumbs wrapped over the fingers. Nothing in the hands, no weapons, no props, no scabbard.

Stylized 3D cartoon game character, chunky readable shapes, soft matte materials like a painted vinyl toy, clean flat colors, simple painted textures. Flat even studio lighting, no cast shadows, no rim light, no ground shadow. Plain pure white background. No text, no logo, no watermark, no frame.
```

### 2. LOFI // TRY-HARD (boss, recolor of Lofi)

Do this as an **edit of the Lofi image you picked**, in the same Gemini chat (or upload it).
It is not a new model: Meshy re-textures Lofi's mesh with it, so the shape must not change.

```
Edit this image. Keep exactly the same character, pose, body shape, proportions, outline, camera and framing. Change only the colors and the face paint: the fur becomes charcoal black-grey with frosty white tips, the face, hands and feet become deep crimson red, the eyes glow red with angry slanted brows painted on, the vest and sash become black with thin red trim. Keep the plain white background, the flat even lighting and the empty hollow fists. No weapons.
```

### 3. Fud the Pug (fight 1)

```
Fud, an anthropomorphic pug gentleman. Fawn tan fur, a black wrinkly squashed muzzle, big round dark glossy eyes, a smug fearless expression, small floppy black ears, a little curly tail. Wears a navy blue business suit with the jacket buttoned, a white shirt, a red tie and black dress shoes. Short and stocky, a bit shorter than an average fighter, big head.

Full body, front view, straight-on orthographic camera at chest height, character centered with empty space all around, whole figure visible from the top of the head to the feet. Strict T-pose: arms straight out to the sides at shoulder height, perfectly horizontal, elbows straight, palms facing down, a clear empty gap between the arms and the torso. Legs straight, feet shoulder-width apart, a clear gap between the legs. Both hands empty, closed into loose fists with a round hollow tunnel through each fist, as if gripping an invisible broomstick that points forward toward the camera, thumbs wrapped over the fingers. Nothing in the hands, no weapons, no props, no cane.

Stylized 3D cartoon game character, chunky readable shapes, soft matte materials like a painted vinyl toy, clean flat colors, simple painted textures. Flat even studio lighting, no cast shadows, no rim light, no ground shadow. Plain pure white background. No text, no logo, no watermark, no frame.
```

### 4. Sudeng the Hippo (fight 2)

```
Sudeng, an enormous anthropomorphic baby pygmy hippo. Smooth glossy dark grey-purple skin, pink cheeks, small round ears, small eyes, a wide snout with a cheeky little grin, a big round belly and short thick legs. Wears an oversized light blue hoodie with the hood down and a simple white water-droplet emblem on the chest, and black shorts. Very wide and heavy, about twice as wide as a normal fighter and a head taller. The thick arms are held straight out with a clear gap above the belly.

Full body, front view, straight-on orthographic camera at chest height, character centered with empty space all around, whole figure visible from the top of the head to the feet. Strict T-pose: arms straight out to the sides at shoulder height, perfectly horizontal, elbows straight, palms facing down, a clear empty gap between the arms and the torso. Legs straight, feet shoulder-width apart, a clear gap between the legs. Both hands empty, closed into loose fists with a round hollow tunnel through each fist, as if gripping an invisible broomstick that points forward toward the camera, thumbs wrapped over the fingers. Nothing in the hands, no weapons, no props, no hammer.

Stylized 3D cartoon game character, chunky readable shapes, soft matte materials like a painted vinyl toy, clean flat colors, simple painted textures. Flat even studio lighting, no cast shadows, no rim light, no ground shadow. Plain pure white background. No text, no logo, no watermark, no frame.
```

### 5. BLUB (fight 3, unarmed)

```
BLUB, a muscular anthropomorphic fish boxer. A round blue-grey fish head with big round eyes, fat pouty pink lips and small fins on the sides of the head, a small dorsal fin on the upper back. A very muscular humanoid body with light blue scaly skin and a pale belly. Red boxing shorts with a white waistband, and big red boxing gloves on both hands. Bare webbed fish feet.

Full body, front view, straight-on orthographic camera at chest height, character centered with empty space all around, whole figure visible from the top of the head to the feet. Strict T-pose: arms straight out to the sides at shoulder height, perfectly horizontal, elbows straight, a clear empty gap between the arms and the torso. Legs straight, feet shoulder-width apart, a clear gap between the legs. The boxing gloves face down and are the hands. Nothing held, no props.

Stylized 3D cartoon game character, chunky readable shapes, soft matte materials like a painted vinyl toy, clean flat colors, simple painted textures. Flat even studio lighting, no cast shadows, no rim light, no ground shadow. Plain pure white background. No text, no logo, no watermark, no frame.
```

### 6. Walrus (fight 4)

```
Walrus, a cool laid-back anthropomorphic walrus. Mint teal skin, two long white tusks, a bushy white moustache of whiskers, small black rectangular sunglasses, a purple knit beanie. Wears a loose oversized white t-shirt, lavender purple shorts and chunky purple-and-white sneakers. Big round body, confident.

Full body, front view, straight-on orthographic camera at chest height, character centered with empty space all around, whole figure visible from the top of the head to the feet. Strict T-pose: arms straight out to the sides at shoulder height, perfectly horizontal, elbows straight, palms facing down, a clear empty gap between the arms and the torso. Legs straight, feet shoulder-width apart, a clear gap between the legs. Both hands empty, closed into loose fists with a round hollow tunnel through each fist, as if gripping an invisible broomstick that points forward toward the camera, thumbs wrapped over the fingers. Nothing in the hands, no weapons, no props, no harpoon.

Stylized 3D cartoon game character, chunky readable shapes, soft matte materials like a painted vinyl toy, clean flat colors, simple painted textures. Flat even studio lighting, no cast shadows, no rim light, no ground shadow. Plain pure white background. No text, no logo, no watermark, no frame.
```

### 7. Bull / Bear (fight 5, unarmed, masks are separate)

The body wears a plain hood so the bull and bear masks (props below) can snap onto the head bone
and flip between phases without a second model.

```
A huge muscular anthropomorphic brawler for a market-themed boxing match. The head is covered by a tight plain black full-head wrestling hood with only two eye holes, no other features. A bare, very muscular torso with green and red candlestick-chart tattoos on the chest and arms. Boxing trunks split vertically, left half green and right half red, a wide gold champion belt, white wrapped hand tapes, and tall boots, one green and one red. Big and powerful, broad shoulders.

Full body, front view, straight-on orthographic camera at chest height, character centered with empty space all around, whole figure visible from the top of the head to the feet. Strict T-pose: arms straight out to the sides at shoulder height, perfectly horizontal, elbows straight, palms facing down, a clear empty gap between the arms and the torso. Legs straight, feet shoulder-width apart, a clear gap between the legs. Both hands closed into solid tight fists. Nothing in the hands, no props.

Stylized 3D cartoon game character, chunky readable shapes, soft matte materials like a painted vinyl toy, clean flat colors, simple painted textures. Flat even studio lighting, no cast shadows, no rim light, no ground shadow. Plain pure white background. No text, no logo, no watermark, no frame.
```

### 7b. The Bear (fight 5, unarmed; alternative to the hooded brawler)

A real cartoon bear boxer, like the bear in the boxing-ring reference on the board.
If we use this one, the Bear phase is the bear's own face, and the Bull phase snaps the bull mask
(P1) over its head with a green aura. It's still one model and one rig, and the bear mask (P2) isn't needed.

```
The Bear, a big anthropomorphic brown bear boxer, the champion of a market-themed boxing match. Thick shaggy dark brown fur, a lighter tan muzzle and a tan belly, small round ears, small dark eyes, heavy brows and a grumpy scowl. Wears red boxing trunks with a white waistband and a wide gold champion belt, red hand wraps, and red ankle tape over bare bear feet. Huge, broad-shouldered and heavy, a head taller than a normal fighter, standing upright on two legs.

Full body, front view, straight-on orthographic camera at chest height, character centered with empty space all around, whole figure visible from the top of the head to the feet. Strict T-pose: arms straight out to the sides at shoulder height, perfectly horizontal, elbows straight, palms facing down, a clear empty gap between the arms and the torso. Legs straight, feet shoulder-width apart, a clear gap between the legs. Both paws closed into solid tight fists. Nothing in the hands, no gloves, no props.

Stylized 3D cartoon game character, chunky readable shapes, soft matte materials like a painted vinyl toy, clean flat colors, simple painted textures. Flat even studio lighting, no cast shadows, no rim light, no ground shadow. Plain pure white background. No text, no logo, no watermark, no frame.
```

---

## Weapons and props

All weapons are drawn flat and side-on, handle on the left, so I can find the grip and set the pivot.

### W1. Lofi's katana, "Sword of Destiny" (two hands)

```
A single katana, the Sword of Destiny. A gently curved steel blade with a pale ice-blue glowing edge and a faint frost pattern, a round dark blue guard (tsuba) shaped like a snowflake, a navy wrapped handle with a white diamond wrap pattern, long enough for two hands, and a small silver pommel cap.

Single object only, laid out horizontally across the frame, perfectly side-on orthographic view, the whole object visible with margin, handle on the left and tip on the right, the cutting edge facing down. The handle is a straight round grip of even thickness. Stylized 3D cartoon game prop, chunky readable shapes, slightly thicker than real life, soft matte painted materials, clean flat colors. Flat even studio lighting, no shadows, plain pure white background. No hands, no character, no stand, no scabbard, no text, no watermark.
```

### W2. Try-Hard's red-candle katana (two hands; one model, used twice in phase 2)

```
A single katana with a straight blade made of glowing translucent red crystal. The back of the blade is shaped like a row of small red candlestick-chart bars with thin wicks, stepping upward toward the tip. A black jagged guard (tsuba), a black wrapped handle with a red diamond wrap pattern, long enough for two hands, and a red pommel cap.

Single object only, laid out horizontally across the frame, perfectly side-on orthographic view, the whole object visible with margin, handle on the left and tip on the right, the cutting edge facing down. The handle is a straight round grip of even thickness. Stylized 3D cartoon game prop, chunky readable shapes, slightly thicker than real life, soft matte painted materials, clean flat colors. Flat even studio lighting, no shadows, plain pure white background. No hands, no character, no stand, no scabbard, no text, no watermark.
```

### W3. Fud's cane (one hand)

```
A single gentleman's fighting cane. A straight glossy black shaft, a round polished gold knob on top, a thin gold band just below the knob, and a gold metal tip at the bottom. The grip is the straight part of the shaft just under the knob.

Single object only, laid out horizontally across the frame, perfectly side-on orthographic view, the whole object visible with margin, the gold knob on the left and the tip on the right. Stylized 3D cartoon game prop, chunky readable shapes, slightly thicker than real life, soft matte painted materials, clean flat colors. Flat even studio lighting, no shadows, plain pure white background. No hands, no character, no stand, no text, no watermark.
```

### W4. Sudeng's giant hammer (two hands)

```
A single giant cartoon war mallet. A huge barrel-shaped head of light blue painted wood with two dark iron bands and a simple white water-droplet emblem painted on the flat face, and a long thick straight wooden handle with white grip tape along the lower half, long enough for two hands.

Single object only, laid out horizontally across the frame, perfectly side-on orthographic view, the whole object visible with margin, handle end on the left and the hammer head on the right. The handle is a straight round grip of even thickness. Stylized 3D cartoon game prop, chunky readable shapes, soft matte painted materials, clean flat colors. Flat even studio lighting, no shadows, plain pure white background. No hands, no character, no stand, no text, no watermark.
```

### W5. Walrus's harpoon (two hands, long reach)

```
A single long harpoon spear, about two meters long and slim. A straight teal-painted wooden shaft with two brown leather grip wraps, one near the back end and one near the middle, a barbed steel harpoon head at the front, and a short loop of rope tied just behind the head.

Single object only, laid out horizontally across the frame, perfectly side-on orthographic view, the whole object visible with margin, back end on the left and the harpoon head on the right. The shaft is a straight round grip of even thickness. Stylized 3D cartoon game prop, chunky readable shapes, soft matte painted materials, clean flat colors. Flat even studio lighting, no shadows, plain pure white background. No hands, no character, no stand, no text, no watermark.
```

### P1. Bull mask (attaches to Bull / Bear's head)

```
A single full-head wrestling mask shaped like an angry cartoon bull's head, green with gold horns, glowing gold eyes, flared nostrils and a gold nose ring, open at the back like a helmet, big and rounded enough to fit over a bear's head.

Single object only, three-quarter front view from slightly to the left, centered with margin, straight camera, no tilt. Stylized 3D cartoon game prop, chunky readable shapes, soft matte painted materials, clean flat colors. Flat even studio lighting, no shadows, plain pure white background. No head inside, no character, no stand, no text, no watermark.
```

### P2. Bear mask (Bull / Bear phase 2)

```
A single full-head wrestling mask shaped like a grumpy cartoon bear's head, dark red-brown fur, round ears, heavy brows, glowing red eyes and a snarling muzzle, open at the back like a helmet.

Single object only, three-quarter front view from slightly to the left, centered with margin, straight camera, no tilt. Stylized 3D cartoon game prop, chunky readable shapes, soft matte painted materials, clean flat colors. Flat even studio lighting, no shadows, plain pure white background. No head inside, no character, no stand, no text, no watermark.
```

### P3. Lofi's scabbard (optional, hangs on the hip bone)

```
A single empty katana scabbard (saya), dark navy lacquer with a white cord tied near the top and a small silver cap at the end, gently curved.

Single object only, laid out horizontally across the frame, perfectly side-on orthographic view, the whole object visible with margin, opening on the left. Stylized 3D cartoon game prop, chunky readable shapes, soft matte painted materials, clean flat colors. Flat even studio lighting, no shadows, plain pure white background. No sword, no hands, no character, no stand, no text, no watermark.
```

### P4. Lofi's umbrella (optional, intro and win pose)

```
A single large open umbrella, a wide dark steel-blue canopy, a thin straight black shaft and a curved hook handle at the bottom, seen from the side and slightly below.

Single object only, centered with margin, straight camera, no tilt. Stylized 3D cartoon game prop, chunky readable shapes, soft matte painted materials, clean flat colors. Flat even studio lighting, no shadows, plain pure white background. No hands, no character, no rain, no text, no watermark.
```

---

## Order

1. Lofi, the katana, Fud and the cane first (cut-order item 1).
2. Then Sudeng and the hammer, Walrus and the harpoon.
3. Try-Hard recolor and the red katana.
4. BLUB, Bull / Bear and the masks only if we are ahead. Scabbard and umbrella last.
