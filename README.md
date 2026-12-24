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
| Strike | J | F | J | X / Square |
| Grapple | K | G | K | A / Cross |
| Run | L | H | L | B / Circle |
| Star | I | T | I | Y / Triangle |
| Pause | Esc or P | Esc or P | Esc or P | Start |

Strike, grapple, star, a click or a tap skips an entrance, promo or replay.

Star does whatever fits the moment: pin a downed opponent, climb when you are in a corner, taunt anywhere else, and hit your finisher from a lock-up in SUPA MODE. Phones and tablets get an on-screen stick and buttons.

## How a match works

**Lock-ups.** One marker sweeps a bar for both wrestlers. Each button is a move: whip, quick, power, finisher. They share a centre, and harder moves have smaller zones. The best total performs the move:

`timing (0-100) + difficulty (0, -7 or -10) + momentum (0 to +16) + skill`

Hold a direction to switch between three quick and three power moves. If neither wrestler lands in a zone, the hold breaks.

**Momentum.** Damage you deal without taking any snowballs the meter through Warmed Up, Rolling and On Fire. Each tier makes you faster, hits harder and widens your zones. Getting hit wipes most of it, and it drains if you stall. A full meter lights SUPA MODE: 13 seconds, best boosts, finisher unlocked, your theme music on the speakers.

**Counters.** Press grapple just before a strike lands to catch it, or as someone charges you for a back body drop.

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
