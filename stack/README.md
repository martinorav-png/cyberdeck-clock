# Stack

A physical model of three Waveshare 7-inch screens, and the mood the pictures on them should carry.

The course file has several other clock ideas. They are not this object. This note is only the rack and the radiation board.

Figma: [meistriklass — aja kujutamine ebakonventsionaalselt](https://www.figma.com/design/ow0pgB1MxDhrNiUYpYFaJp/meistriklass--aja-kujutamine-ebakonventsionaalselt). The moodboard is the frame named **radiation direction**.

## The object

Three landscape panels, about 165 × 100 × 7 mm, 1024 × 600. They face up. They are the same size, stacked on one vertical axis, with a clear gap between them.

Each one tilts on its own. The hinge is on the left and right edges, so the screen stays attached while it tips. Forward and back is about ±15°. A smaller side tilt is about ±5°. At rest they are level.

The frame is only the two side structures. Posts, side rails, and the diagonals on the left and the right. The front and back bars were taken out on purpose. It should keep reading as an open stick frame, not a shelf and not a box. The posts can lean. They run past the top screen and down into feet.

`stack/src/config.js` holds the millimetres: screen size, spacing, tube thickness, how far the posts lean, and the tilt limits.

## The mood

Radiation direction is the moodboard. It is about a warning that has to work without words, for a long time, and that the warning itself should feel like it can hurt you.

On that board:

- A field of black spikes, with a person small against them. The shapes are the message.
- A drawing labelled spike field, and another of leaning stone spikes: granite, basalt, joints, water, a body for scale.
- A comic that tests whether a skull and crossbones is understood.
- A line diagram of a burst, a blocked slab, and two bodies. The danger is drawn as something that reaches the body.
- A ruined industrial building, seen through a round viewport. Old film, not a clean render.
- Landscape of Thorns: a random forest of concrete thorns, about 15 m high, shaped to suggest bodily harm. Concept by Mike Brill, drawing by Safdar Abidi.
- The blue marker sketch of this rack, on the same board.
- Three 1024 × 600 panels stacked in the file. One of them is filled with the thorn field. The other two are still empty.

The palette on the board is dust, bone, black, and the dirty color of old photographs. A dark red-brown sits with the references. It is not a neon dashboard and not a soft orange glow.

The spikes matter more than a pretty heatmap. A hotzone should feel like a place you should not put your hand.

## How a picture uses the three screens

The three screens are one field, cut by air. Whatever is shown starts on one panel and arrives at the others. The same event, the same place on the glass, moving through the height of the rack.

Two directions have been tried:

- A hotzone that pops on the bottom screen and climbs to the top.
- A rain of splinters that starts on the top screen and falls to the bottom. That is what the page does now. It borrowed the thorn drawing: short, sharp, grey, not a blob of light.

The climb is closer to “a warning rising through the stack.” The rain is closer to the thorn field itself, debris falling through the frame. Either can stay. Neither should become three unrelated pictures.

## Realism and simulation

**Realism** draws only on the glass. The gaps stay empty, the way the real screens will.

**Simulation** also draws the passage between the screens, so you can see that it is one journey and not three copies. The marks in the air are a tool for designing. They are not part of the physical object.

## What this is not

The same Figma page holds other studies. Leave them alone unless the work is explicitly about them.

- **Aeg = laul(u pikkus).** Time as the length of a song. Three panels, each a track: cover, clock time, title.
- **Aeg = tehte tulemus.** Time as the result of an expression.
- **Aeg = värv.** Time as a color that is already leaning into the next hour. Between 20 and 21. More 8 than 7. It is 9, but 10 is faintly there.
- A 24-hour clock drawn as 24 rings of minute marks.
- Notes about pulling in outside data, such as satellite positions, and about turning a song’s length into a waveform.

`sketches/aken.md` is a related thought from the clock sketches: one picture, cut into three panes, with something that crosses the cuts. It is not the specification for this rack.

## Where the code is

`stack/index.html` is the model. Open it from a local server (`python -m http.server` in the project folder, then `/stack/`).

- `src/config.js` — sizes and limits
- `src/frame.js` — side posts, rails, diagonals
- `src/display.js` — the three panels and their hinges
- `src/radiation.js` — whatever is currently moving across the screens
- `src/ui.js` — tilt, the realism / simulation switch, and the view
