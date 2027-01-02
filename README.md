# Supa Pro Wrestling

A 3D arcade wrestling game that runs in a browser, in the spirit of the early-nineties cabinets: huge characters, a TV broadcast wrapped around every match, and a grapple you win on timing.

## Play

```bash
npm start
```

Then open <http://localhost:5173>. There is nothing to install and no build step. Any static web server works too.

| | One player | Player 1 (two players) | Player 2 (two players) | Gamepad |
|---|---|---|---|---|
| Move | WASD or arrows | WASD | Arrows | Stick or d-pad |
| Punch | J | F | J | X / Square |
| Kick | K | G | K | Y / Triangle |
| Grapple | L | H | L | A / Cross |
| Run | O or Shift | R | O | RB or RT |
| Star | I | T | I | B / Circle |
| Switch camera | Q | Q | Q |
| Block | H | Space | U | LB or LT |
| Pause | Esc or P | Esc or P | Esc or P | Start |

Punch, kick, grapple, a click or a tap skips an entrance, promo or replay.

Star does whatever fits the moment: pin a downed opponent, climb when you are in a corner, leave the ring when you lean on the ropes, roll back in from outside, taunt anywhere else, and hit your finisher from a lock-up in SUPA MODE. Phones and tablets get an on-screen stick and buttons.

Screen shake can be turned down or off in Options.

Hold block to guard. Tap it with a direction to dodge.

## How a match works

**Lock-ups.** One marker crosses a bar once, in under a second, for both wrestlers. The action slows for a beat first, and presses don't count until the marker moves, so mashing out of a combo is safe. Each button is a move: whip, quick, power, finisher. They share a centre line, and harder moves have smaller zones. If both wrestlers land in a zone, the press closest to the centre wins, every time. The winner's bar lights up in their colour and the other goes dark.

Everything else changes the size of your zones, which you can see before you press: momentum and technique widen them, fatigue shrinks them, and so does being groggy or caught while blocking or getting hit.

Hold a direction to switch between three quick and three power moves. Hold a direction on a whip to aim it. If neither wrestler lands in a zone, the hold breaks.

**Momentum.** Damage you deal without taking any snowballs the meter through Warmed Up, Rolling and On Fire. Each tier makes you faster, hits harder and widens your zones. Getting hit wipes most of it, and it drains if you stall. A full meter lights SUPA MODE: 13 seconds, best boosts, finisher unlocked, your theme music on the speakers.

**Strikes.** Fights are a trade. Take a hit while you are fresh and you recover before whoever threw it, so you can hit back, block, or dodge. The fuller your daze meter, the slower you answer, until they can land a second before you swing. You can always get a block up in time.

Punch and kick each have three levels. Tap for a quick hit, press a little longer for a strong one, or hold until your wrestler glows gold and let go for a power strike, which goes straight through a block. Bigger hits hurt more but leave you open for longer, and getting hit while holding knocks you out of it.

**The top rope.** Star in a corner climbs it: about 0.6 seconds for the lightest wrestler, 2.6 for the heaviest. Then they play to the crowd for two seconds before they can leap (press early and they go as soon as it ends). A leap hurts in proportion to the wrestler's weight. Slams keep people down longer than strikes, so a power slam on someone a quarter hurt gives El Cometa just enough time, while Kodiak and Big Bill need an opponent who is nearly finished. `climbTime`, `POSE`, `splashScale` and `SLAMMED` in `js/game/rules.js` set all this. A computer wrestler who is back on their feet tries to step or dodge clear (`splashDodge`).

**Getting up.** The more hurt you are, the longer you stay down: under a second when fresh, over four when nearly finished, and longer after a finisher. The GET UP! meter fills by itself, and every press fills it more, as long as it isn't the same button as your last one. Getting stomped sets it back. Computer wrestlers play by the same rules with no meter shown: their presses come faster the more momentum they have, or had just before the hit (`heart` in `js/game/rules.js`). `downTime`, `PUSH` and `cpuPushes` there set the timing.

**The daze meter.** Every clean hit fills the other wrestler's yellow bar, bigger hits by more. Landing one of your own clears a little of yours, and it fades if you stay out of trouble. When it is full they go groggy: wobbling, seeing stars and wide open until they shake it off by mashing. Two quick hits are free, and a third, or any strong one, puts them on the mat. Grappling a groggy opponent shrinks their zones.

Three unanswered taps make the fourth a strong one. Away and kick is a leg sweep, which only trips someone already dazed. After landing a hit, away and punch is an uppercut. Hold sideways and press kick for a gut kick, which dazes more than it hurts. On the mat, tap to stomp or hold to drop on them. Presses are remembered for a moment, so early ones still count.

**The grapple meter.** The orange bar under your momentum. A grapple uses half of it and a rope throw a quarter. Run it dry and you can't grab anyone until it is back past the notch. It refills slowly on its own and faster when your strikes land, and SUPA MODE fills it at once.

**Finishers.** In SUPA MODE the gold zone appears. Land any slam or hold in it, or press the special button there, and it becomes your finisher. Outside the gold you get the normal move.

**Mix it up.** The same grapple move does full damage twice, then 75%, 55%, 40% and 30% each time in a row. Any other slam or hold brings it back. Whips and strikes in between don't, and finishers never wear out. The lock-up shows what a worn move is worth. The numbers are `WORN` in `js/game/rules.js`.

**Defence.** Strikes beat grabs, grabs beat blocks, blocks beat strikes. A block takes a sliver of damage and wears down a guard meter; an empty meter means a broken guard. A block raised in the last sixth of a second is a parry and leaves the attacker groggy. The attacker is slow to recover from a block, and hitting back right away does half as much damage again. A dodge avoids everything for a moment. Grapple just before a strike lands still catches it, and grapple as someone charges is a back body drop.

**The ropes.** Hold away and grapple to reach for a throw. They run straight past you from where they stand, or straight up, down, left or right if you hold that way, and they can't stop until they have bounced off both sides. A block shrugs it off and a quick strike beats it. At a run, punch and kick are different attacks: both take them off their feet, and kicks send them higher.

**Corners.** Hold a diagonal on a throw to send them into the buckles, where they hang. Work them over with strikes, or run and strike for a splash.

**Outside the ring.** Lean on the ropes and press Star to climb out (if your opponent is within reach, Star flips them over the ropes instead), and press it again beside the ring to roll back in under the bottom rope. Whip someone while either of you is up against the ropes and they go over the top, unless you are holding a direction back into the ring. A hip toss, arm drag or back body drop sends them out too when your back is close to the ropes. Landing on the floor does twice the damage of landing on the mat, for everyone: slams, drops, dives, missed dives and falls. A running attack, or a full-power strike on someone groggy, sends them over too if they are near the ropes. Out there you can fight as usual, throw them into the barricade, the steps or the announce table, or throw them back in. You can also dive on them from a corner. Nobody can be pinned on the floor.

**The table and the steps.** Slam, whip or throw someone over the ropes into the announcers' table and it breaks under them, for extra damage. It stays broken until the next match. Press grapple beside the steel steps to lift them overhead, then punch, kick or grapple to throw them, or block to put them down. Getting hit while you carry them makes you drop them. A dodge avoids thrown steps; a block only softens them. They can be picked up again wherever they land. The logic is in `js/game/gear.js` and the models in `js/world/furniture.js`.

**The count.** Stay out for a count of 20 and you lose. The referee is usually slow to start, four to nine seconds, and quicker each time someone goes out. Each wrestler has their own count, and if both reach 20 together nobody wins. He holds the last number until a move has finished. The numbers are in `RingCount` in `js/game/rules.js`.

**Pins.** The pinned wrestler gets one press per count, in a green zone that shrinks with damage and with whatever just hit them.

## Modes

- **Title Ladder**: four contenders, then the champion. Progress is saved in the browser.
- **Exhibition**: you against the CPU.
- **Two Players**: one keyboard, or gamepads.

Options cover difficulty, picture style (clean HD, arcade pixels, CRT cabinet), quality, volumes and button help.

## Layout

| Path | What is there |
|---|---|
| `js/main.js` | Boot, main loop, running order of the show |
| `js/game/` | Rules, match flow, CPU wrestlers, referee |
| `js/anim/` | Poses, clips and two-person moves |
| `js/model/` | Sculpted bodies, painted textures, toon shading |
| `js/world/` | Arena, crowd, lights, particles, picture effects |
| `js/tv/` | Cameras, graphics, menus, commentary, replays |
| `js/data/` | The roster and the commentary script |
| `tools/` | Dev server, model lab, audio and voice generators |

To add a wrestler, add an entry to `js/data/roster.js`. To rebalance, start with the tables in `js/game/rules.js`.

```bash
npm test
```

## Credits

- [three.js](https://threejs.org) (MIT, `vendor/THREE-LICENSE.txt`)
- Fonts: Barlow Condensed, Anton, Bowlby One, Dela Gothic One, Racing Sans One (SIL Open Font License, `fonts/LICENSES.txt`)
- Music and effects are synthesised by `tools/make_audio.py`
- Voices are AI-generated with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0) by `tools/make_voices.py`

All wrestlers, names and logos are original.

## Using your own 3D models

Any wrestler can wear an imported body instead of the sculpted one. Start from a GLB in a T or A pose, facing forward, on a Mixamo skeleton, with a colour texture.

```bash
python3 tools/import_model.py wrestler.glb models/name
```

Then add `model: 'name'` to that wrestler in `js/data/roster.js`. The game fits the body to its own skeleton as it loads, so all moves work. Take the line out, or lose the files, and the sculpted body is back. `modelFit: { head: .9 }` changes the head size.

**The crowd.** `art/fans-*.png` are the fan sheets: 4x4 on bright green, one fan per row, columns watching, clapping, cheering, booing. `python3 tools/make_fans.py` cuts them out into `models/fans.webp`, with a mask so shirts and skin can be recolored. For more sheets, add the files, run it again, set `sheets` in `js/world/arena.js` and add the fans to `FANS` there. How the fans behave is in the vertex shader there.

**The lighting.** `js/world/rig.js` runs the moving lights. `LOOKS` there says how bright everything is in a normal match, SUPA MODE, a finisher, a pin, an entrance and a celebration. `js/world/shade.js` has the soft shadows, and `js/world/post.js` the contact shading where things touch. Quality sets how much is drawn: Fastest has the beams and hard shadows only, High adds soft shadows, coloured spotlights and contact shading, Ultra draws the same more finely. Auto starts at High (Fastest on phones) and steps down if the game runs slowly.

**The surfaces.** `js/world/surface.js` draws the bump maps (riveted steel, twisted rope, canvas, padding, cloth, wood, floor tiles) in code, so there are no image files to edit. `shiny()` gives a plain material reflections, and the `shine` option does the same for `toon()`. Both use a live picture of the arena taken from the middle of the ring. The mat and the floor also mirror the wrestlers. Fastest keeps the bumps and skips the reflections.

## Recorded motions

`tools/import_motion.py` turns the animations in a GLB from Meshy (Skeleton template: Mixamo) into `models/motions.json`, which any wrestler can play whatever their size:

```bash
python3 tools/import_motion.py new.glb                                      # list what is inside
python3 tools/import_motion.py new.glb models/motions.json Backflip=backflip   # add one, or several
```

In `js/anim/motion.js`, `CUTS` says how each one plays (trim, speed, face, whether it covers ground). They join the hand-keyed clips as `m_<name>`. Each wrestler picks up to three in `casual` in `js/data/roster.js`: those are their taunts, and what they do now and then while standing in the menus, before the match and when left alone. Otherwise they stand in the `rest` clip, and put their fists up (`idle`) only when the other one is close and on their feet. How a celebration pays momentum is `SHOW` in `js/game/match.js`.

## Character builder

Open `builder.html`. One MakeHuman person (`models/human.json`) blends between skinny, muscular and heavy, past MakeHuman's own limits, and everything else is settings:

```js
import { loadCharacters, Character } from './js/character/character.js';
await loadCharacters(); const c = new Character({ height: .6, muscle: .9, fat: .2, hair: 'slick', gear: ['shades', 'belt'] });
c.set({ fat: .8 }); c.wear('boa'); c.express('pain'); c.secondary(dt); // once a frame
```

To put one in the game, give a roster entry `built: { ...settings }` (see `frankie` and `brisket` at the end of `js/data/roster.js`). `js/model/make.js` then makes them from `js/character/built.js`, which picks their face from what is happening in the match, and puts on the entrance gear and title belt.

It has the same bones and methods as `Wrestler`, so `Rig` and every clip work on it. In `js/character/`, `human.js` fits the body to the game's skeleton, `face.js` mixes MakeHuman's face movements into expressions, `hair.js` grows short hair and beards, `jiggle.js` hangs the gut, chest and seat on springs (looser with fat; `secondary(dt)` runs them), and `gear.js` has the clothes and gear: straps are cut from the skin and hard pieces are pinned to it, so both fit any body. `tools/character_lab.html` draws contact sheets.

`tools/bake_human.py` makes `models/human.json` from four OBJ exports of one MakeHuman person (low and high weight, low and high muscle; same height, pose and export settings) and the shape changes in the `makehuman` 1.3.2 package. How far past the originals the extremes go is at `MUS` and `FAT` there. MakeHuman shares its meshes and shape changes under CC0 (static.makehumancommunity.org/about/license.html).

`tools/bake_muscle.py` draws the muscles: grooves listed as lines on the strong body become `models/muscle.webp` (slopes in red and green, groove depth in blue, one half mirrored) and `models/muscle.json` (where the skin sits on it). `definition()` in `character.js` sets how strongly it shows, from muscle, fat and the `cut` setting. The same lines press the real surface in as well (`dent`), more with muscle. Run it again after changing the strong body in `bake_human.py`. A built body has its own proportions, `LENGTHS` in `human.js`: `shapeOf({ len })` carries them in `shape.dim`, which `Rig` and the model fitting read, so wrestlers of different proportions can share every clip.
