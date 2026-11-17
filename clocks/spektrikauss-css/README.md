# Spektrikauss (CSS): how the code works

A bowl of colour that shows the time of day. It has 24 rings, one for every hour, and every ring has
60 cells, one for every minute. The cells are coloured like a colour wheel. The rings of hours that
have passed are full of colour, the ring of the current hour fills up with the minutes, and the
rings of later hours are still empty.

It is built the way the class clocks (`tund-3`) are built: the teacher's `TIME`, CSS variables, and
the drawing done by CSS. There is no canvas.

Live: https://martinorav-png.github.io/cyberdeck-clock/clocks/spektrikauss-css/

To try another time, add this to the address: `?time=09:41` or `?time=23:58&speed=20`

The three files:

- `index.html`: the page, almost empty
- `script.js`: makes the 24 rings and passes the time to the CSS
- `style.css`: draws everything

## The big picture

1. **Each file has one job.** `index.html` is the structure, `style.css` is how it looks, and
   `script.js` only passes the time along. The script never draws anything.
2. **JavaScript and CSS talk through variables.** `script.js` writes `--hour`, `--minute` and
   `--second` onto the page, and the CSS reads them with `var(--hour)`. This is the same trick as in
   the class `script.js`.

## `index.html`

3. **Load order matters.** The order is `utilities.js`, then `time.js`, then `script.js`. `time.js`
   uses `pad()` from `utilities.js`, so it breaks if the order is wrong.
4. **The HTML is almost empty.** It only has the stage, the glow and an empty `#bowl`. The 24 rings
   are created by the script.

## `script.js`

5. **Wait for the page.** `DOMContentLoaded` means we build the rings only when `#bowl` exists.
6. **Make repeated things with a loop.** `for (let i = 0; i < 24; i++)` creates a `div` and appends
   it, instead of writing 24 divs by hand.
7. **Give each element its own number.** `ring.style.setProperty("--i", i)` means every ring knows
   which hour it is. The CSS uses `--i` in its formulas.
8. **Update on the tick.** `TIME.on("second", ...)` runs the function every second. Nothing else in
   the JavaScript changes.

## `style.css`

9. **Numbers have no units until you add them.** `--minute` is just `32`. You write `* 6` or
   `* 360deg` or `* 100%` to turn it into an angle or a percentage.
10. **`calc()` does the maths.** Every size, brightness and angle is a sum of variables, like
    `calc(0.22 + 0.78 * var(--i) / 24)`.
11. **`clamp(0, ..., 1)` keeps a number between 0 and 1.** It handles "full", "partly full" and
    "empty" with one formula, so there is no if-statement: `hour + minute/60 + second/3600 - i`.
12. **`min()` and `max()` turn a distance into a yes/no.** `--is-current` is 1 for the current ring
    and 0 for the others, and it is used to make that ring brighter.
13. **`sin()` makes a smooth hill.** Rings around midnight are dark and the ring around noon is
    bright, with no table of values.
14. **Hue is an angle.** `conic-gradient` goes round a circle, and `hsl(0)` to `hsl(360)` is the
    colour wheel. 60 minutes x 6 degrees = 360 degrees, so the minute and the colour line up.
15. **Stack several backgrounds.** The first one is on top. The order is dark lines, then the cover
    over the unfilled part, then the colour wheel.
16. **Repeating gradients make patterns.** `repeating-conic-gradient(... 6deg)` draws one dark line
    per cell, 60 times round the ring.
17. **A `mask` cuts shapes out.** The ring is drawn as a full disc, and a radial mask makes the
    middle see-through, so it becomes a ring.
18. **Sizes are fractions of the bowl.** `--outer` and `--inner` are numbers from 0 to 1. A ring's
    inner edge is the previous ring's outer edge, so the rings fit together exactly.
19. **Perspective is what makes it 3D.** `perspective` on the stage makes near things bigger.
    `rotateX(58deg)` tips the flat disc, and `transform-style: preserve-3d` keeps the 3D when the
    rings are inside it.
20. **`translateZ` gives depth.** Each ring is lifted `i * 4px`, so the outside is higher than the
    middle, which makes a bowl.
21. **`@property` plus `transition` animates a number.** Telling the browser that `--fill` is a
    `<number>` lets it slide smoothly from 0.53 to 0.54 over one second.
22. **A gradient makes the glow.** `radial-gradient` fading to `transparent` is a soft light, and its
    hue is the minute again.
23. **Respect `prefers-reduced-motion`.** If the computer asks for less motion, the transition is
    switched off.

## Testing

24. **The teacher's `TIME` can fake the time.** `?time=09:41` or `?speed=20` in the address lets you
    see any time without waiting, and it needs no extra code from us.

## The four that do most of the work

If you only explain a few, take these: **11** (the one formula for how full a ring is), **14** (hue
is an angle, so the minute is the colour), **17** (the mask that turns a disc into a ring) and
**19** (perspective and `rotateX`, which make it 3D).
