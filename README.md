# Becoming — at the edge of chaos

Life, even as it breaks, still strives to hold itself together.

The ◯ stands for the overinflated bubble of today's financial economy. Financial globalism has unified the world into a single superorganism. Beginning in the medieval West, it has expanded over several hundred years by preying on what lay outside it. Now that the physical limits of the Earth have left it no outside, its body creaks and its collapse draws near. In local corners of the world, cracks of conflict appear. Speculative money, all pretense, eats into the real.

Yet life, even as it collapses, regenerates and strives to sustain its membrane. This is the inner force that Bergson called the *élan vital*.

Life strives to sustain itself through homeostasis. But when that becomes excessive, the possibility of transformation is lost, and life moves toward a rigid death.

As Yuk Hui argues in *Recursivity and Contingency*, to evolve, life must tolerate noise (contingency). A crack is collapse, and at the same time a possibility of evolution. Christopher Langton said that life dwells between rigidity and chaos, at the edge of chaos.

Becoming.  
Not a completed being (Being), but something always on the way: ceaselessly changing, becoming something.

preview  
https://sw-sw-sw.github.io/agony_of_evolution/

For parameter adjustment  
https://sw-sw-sw.github.io/agony_of_evolution/_index.html

日本語: [readme_jp.md](readme_jp.md)

## Overview

On thin ice, a membrane on the verge of breaking keeps breathing. Each time a crack runs, the membrane warps, and after a while the crack shrinks back and vanishes. A generative artwork that keeps breaking and repairing itself.

## How to run

On a Mac, double-click `start.command` to open the finished version (`index.html`) in your browser. The finished version (Play) is the exhibition version without the tuning panel. At startup it loads `timeline.json` (which pattern to use at each point in the BGM) and the patterns it names from `patterns/`. Click or tap the screen once to start the BGM and sound. Press F to toggle fullscreen. p5.js is loaded from a CDN (cdnjs), so an internet connection is required.

Because it loads `timeline.json` and `patterns/`, open it through the bundled server (`serve.py`) rather than opening the file directly (`start.command` does this for you). On other systems, start the server like this and open it in your browser:

```sh
cd agony_of_evolution
python3 serve.py
# → open http://localhost:8000/index.html (Ctrl+C to quit)
```

## Controls

| Action | Response |
| --- | --- |
| Tap / click the screen | A large crack runs from that spot. The membrane trembles more, and cracks come more often |
| First tap | Starts the BGM and crack sounds (on iPhone/iPad, it takes effect when you lift your finger) |
| F key (finished version) | Toggle fullscreen |
| "音を出す" button, bottom right (Edit) | Sound and BGM on/off |
| H key (Edit) | Hide / show the tuning panel |
| Space, M, ← →, Delete, L, ⌘S (Arrange) | Play/pause, add a cue, previous/next cue, delete, loop the selected section, save |

When you stop tapping, the membrane settles down over about 10 seconds.

## What you see

- **Membrane (the circle)**: A large circle in the middle of the screen. Its radius breathes ±8% on a 4-second cycle, and its edge pulses slowly with noise and several waves. Where a crack starts, or where a crack touches the edge, it dents in (or bulges out) strongly. Fine jagged edges appear for a moment and smooth out in about 0.2 seconds; the dent itself recovers over a few seconds.
- **Cracks**: They start one at a time near the edge of the circle, wind along noise, sometimes bend sharply, and branch as they grow. Their roots are thicker. After a while they retract from the branch tips toward the root, each branch at its own speed, growing thinner and fainter as they vanish.
- **BGM**: Wataru Iwata, "Meta-polyphonic remix." `timeline.json` switches patterns to match the quiet and intense parts of the piece.
- **Crack sounds**: Heard only when a crack appears. The sharp snap of the break and the crackle of tiny fractures that follow are synthesized fresh each time with Web Audio. Cracks retract in silence.

## Workflow (Edit → Arrange → Play)

There are three screens; switch between them with the tabs at the top.

| Screen | File | What you do |
| --- | --- | --- |
| Edit | `_index.html` | Make a pattern (a set of parameter values) with the sliders |
| Arrange | `arrange.html` | Place patterns on the BGM waveform and save `timeline.json` |
| Play | `index.html` | Plays automatically from `timeline.json`, with no UI (this is what gets published) |

### Data

- `patterns/<author_name>.json`: one pattern per file. The file name (the id) is "author_name" in lowercase ASCII letters, digits and hyphens.
- `patterns/index.json`: the list of patterns. `serve.py` rebuilds it on every save (GitHub Pages cannot list a folder).
- `timeline.json`: `cues` lists "from `t` seconds use `pattern`, moving from the previous pattern over `xfade` seconds (0 switches at once)". BGM and sound-effect volumes are in `mix`. Cues refer to patterns by id instead of copying values, so fixing a pattern updates the whole timeline.

### Collaborators make patterns

1. Open the Edit screen on GitHub Pages (`https://sw-sw-sw.github.io/agony_of_evolution/_index.html`). No git or server needed.
2. Enter an author name (ASCII) and a pattern name, then tune the sliders. "パターンを開く" loads an existing pattern as a starting point.
3. Send the file downloaded with "JSON を書き出す".

### Import and arrange (local)

Double-click `tune.command` (Edit) or `arrange.command` (Arrange) to start `serve.py` and open the browser. On other systems:

```sh
cd agony_of_evolution
python3 serve.py
# → Play http://localhost:8000/index.html, Edit http://localhost:8000/_index.html,
#   Arrange http://localhost:8000/arrange.html (Ctrl+C to quit)
```

1. Drop the received JSON on the lower left of the Arrange screen (or use "JSON を取り込む…"). The format, author, value ranges and duplicate ids are checked before it is saved to `patterns/`. If the id already exists, choose overwrite or save under a new name.
2. Press M during playback to add a cue, or drag a pattern from the library onto the timeline. Click a cue to change its pattern, transition (cut, or crossfade and its length) and memo on the right. Drag a cue line to move it.
3. Set the BGM and sound-effect volumes with the sliders at the bottom.
4. Save with "timeline.json に保存" (⌘S), check it, and push with git.

Opened through `serve.py`, the Edit screen can also save straight to `patterns/`. Keeping git in the hands of the person who imports avoids conflicting files.

## Files

```
agony_of_evolution/
├── index.html         Play: finished version (no UI). Runs from timeline.json and patterns/
├── _index.html        Edit: make patterns with the tuning panel on the right
├── arrange.html       Arrange: place patterns on the BGM waveform (arrange.js)
├── sketch.js          The artwork (drawing, cracks, sound, data loading, Edit and Play)
├── arrange.js         The Arrange screen
├── serve.py           Local server for saving to patterns/ and timeline.json
├── start.command      Starts serve.py and opens the finished version (double-click on Mac)
├── tune.command       Starts serve.py and opens Edit (double-click on Mac)
├── arrange.command    Starts serve.py and opens Arrange (double-click on Mac)
├── patterns/          Patterns (one per file) and the list index.json
├── timeline.json      Mapping from BGM playback position to patterns, and volumes
├── 4_Wataru_Iwata (Meta-polyphonic remix)_M.wav   BGM
├── class-diagram.md   Class diagram and per-frame flow (Mermaid; from an early version)
├── README.md          This file
└── readme_jp.md       Japanese version
```

## Code structure

| Part | Role |
| --- | --- |
| `setup()` / `draw()` | p5.js global mode. Draws in 16:9 world coordinates (about 1778×1000) and scales to fit the screen |
| `Bubble` | The central membrane. `edge()` computes the outline's radius, `jag()` the fine jaggedness right after an impact. `hit()` receives impacts |
| `CrackTip` | The growing tip of a crack. Records segments per branch and branches from time to time |
| `creakAt()` / `drawIce()` | Creates cracks as "events," draws them, and retracts them from tip to root. Lines are batched into `Path2D` objects by width and opacity |
| `PARAMS` | The adjustable values (name, range, default). Used for the Edit sliders and for checking imports |
| `loadTimelineData()` / `paramsAt()` / `updateTimeline()` | Load `timeline.json` and its patterns, and work out the values at the BGM's playback position |
| `initEdit()` | The Edit screen (sliders, exporting / saving / opening patterns) |
| `initPlay()` | Startup for Play (the finished version) |
| `arrange.js` | The Arrange screen (library, import, timeline, cue settings, saving) |
| `creakSound()` etc. | Web Audio synthesis of cracking ice |
| `onPointerDown()` / `unlockAudio()` | Handles taps with pointer events. Works around iOS audio restrictions |

## Main adjustable values

The values you can change on the Edit screen, with their ranges and defaults, are gathered in `PARAMS` in `sketch.js`: time until cracks fade, smoothness, length, amount of branching, root thickness, growth and retraction speed, variation in how cracks vanish, thinning and fading, automatic crack frequency, spread from the circle's edge, minimum interval between cracks, circle line width, fine wobble of the circle, and jaggedness of the circle. BGM and sound-effect (crack sound) volumes are set in Arrange and saved to `timeline.json`.

## Requirements

- Recent Chrome, Safari, Firefox or Edge
- Safari on iPhone/iPad (taps are handled with pointer events)
- Due to browser rules, sound does not play until the user interacts once

## Libraries

- [p5.js](https://p5js.org/) 1.9.4 (LGPL-2.1)
- Web Audio API (built into browsers)
